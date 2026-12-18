import { planRouter } from './executionPlans.ts';
import { connectRouter } from './connect.ts';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { getServerConfig, type ServerConfig } from './config.ts';
import { createLiveGeminiProvider, GeminiGatewayError, type GeminiProvider } from './geminiClient.ts';
import { BriefOrchestrator } from './orchestrator.ts';
import {
  AcceptanceCriteriaRequestSchema,
  AnalyzeProjectRequestSchema,
  ClarificationDiffRequestSchema,
  ScopeCreepRequestSchema,
  SuggestDependenciesProjectSchema,
  SuggestDependenciesRequestSchema,
} from './schemas.ts';
import type { Project } from '../src/types/briefready.ts';
import {
  applySecurityHeaders,
  createTimeoutMiddleware,
  GlobalRequestCapTracker,
  SlidingWindowRateLimiter,
} from './security.ts';

export interface CreateApiAppOptions {
  config?: Partial<ServerConfig>;
  geminiProvider?: GeminiProvider;
  disableRequestLogs?: boolean;
}

export function createApiApp(options: CreateApiAppOptions = {}): Express {
  const baseConfig = getServerConfig();
  const config: ServerConfig = {
    ...baseConfig,
    ...options.config,
  };

  config.demoOnly = baseConfig.demoOnly || config.demoOnly;
  if (config.demoOnly) {
    config.geminiApiKey = undefined;
    config.dailyGeminiRequestLimit = 0;
  }
  const geminiProvider = (!config.demoOnly && options.geminiProvider) || createLiveGeminiProvider(config);
  const requestCap = new GlobalRequestCapTracker(config.dailyGeminiRequestLimit);
  const rateLimiter = new SlidingWindowRateLimiter(
    config.rateLimitWindowMs,
    config.rateLimitMaxRequests
  );
  const livePeerLimiter = new SlidingWindowRateLimiter(60_000, 4);
  const liveServiceLimiter = new SlidingWindowRateLimiter(60_000, 8);
  const orchestrator = new BriefOrchestrator(geminiProvider, requestCap);

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', false);

  app.use('/api', applySecurityHeaders);
  app.use('/api', createTimeoutMiddleware(config.requestTimeoutMs));
  const standardBody = express.json({ limit: '64kb' });
  const requirementBody = express.json({ limit: '3mb' });
  app.use('/api', (req, res, next) => {
    const bulk = ['/connect/commands', '/scope/detect-creep', '/brief/acceptance-criteria', '/dependencies/suggest'].includes(req.path);
    (bulk ? requirementBody : standardBody)(req, res, next);
  });

  // Privacy-preserving request metadata logger (never logs req.body, client text, or API keys)
  if (!options.disableRequestLogs) {
    app.use('/api', (req: Request, res: Response, next: NextFunction) => {
      const started = Date.now();
      res.on('finish', () => {
        const ms = Date.now() - started;
        console.info(`[api] ${req.method} ${req.route?.path ?? 'unmatched'} -> ${res.statusCode} (${ms}ms)`);
      });
      next();
    });
  }

  // Rate limiting for mutating AI analysis routes (in-memory sliding window)
  const enforceRateLimit = (req: Request, res: Response, next: NextFunction): void => {
    if (res.locals.signal.aborted) return;
    const clientIp = req.ip || 'unknown';
    let decision = rateLimiter.check(clientIp);
    if (decision.allowed && req.body?.mode !== 'deterministic' && geminiProvider.isAvailable()) {
      decision = livePeerLimiter.check(clientIp);
      if (decision.allowed) decision = liveServiceLimiter.check('service');
    }
    res.setHeader('X-RateLimit-Remaining', String(decision.remaining));
    if (!decision.allowed) {
      res.setHeader('Retry-After', String(decision.retryAfterSeconds));
      res.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message: `Too many requests. Please wait ${decision.retryAfterSeconds}s before retrying.`,
          retryable: true,
        },
      });
      return;
    }
    next();
  };

  app.use('/api/plans', enforceRateLimit, planRouter(geminiProvider, () => requestCap.consume()));
  app.use('/api/connect', connectRouter());

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      demoOnly: config.demoOnly === true,
      geminiConfigured: geminiProvider.isAvailable(),
      model: geminiProvider.model,
      modelAllowlisted: config.modelAllowlisted,
      modelValidationError: config.modelValidationError,
      budget: requestCap.status(),
    });
  });

  app.post('/api/projects/analyze', enforceRateLimit, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = AnalyzeProjectRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: parsed.error.issues[0]?.message ?? 'Invalid project analysis request payload.',
            retryable: false,
          },
        });
        return;
      }

      const result = await orchestrator.analyzeProject(parsed.data, res.locals.signal);
      if (!res.locals.signal.aborted) res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/clarifications/diff', enforceRateLimit, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = ClarificationDiffRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: parsed.error.issues[0]?.message ?? 'Invalid clarification diff request payload.',
            retryable: false,
          },
        });
        return;
      }

      const result = await orchestrator.generateClarificationDiff(parsed.data, res.locals.signal);
      if (!res.locals.signal.aborted) res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/scope/detect-creep', enforceRateLimit, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = ScopeCreepRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: parsed.error.issues[0]?.message ?? 'Invalid scope creep request payload.',
            retryable: false,
          },
        });
        return;
      }

      const result = await orchestrator.detectScopeCreep(parsed.data, res.locals.signal);
      if (!res.locals.signal.aborted) res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post(
    '/api/brief/acceptance-criteria',
    enforceRateLimit,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const parsed = AcceptanceCriteriaRequestSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: {
              code: 'VALIDATION_ERROR',
              message:
                parsed.error.issues[0]?.message ?? 'Invalid acceptance criteria request payload.',
              retryable: false,
            },
          });
          return;
        }

        const result = await orchestrator.generateAcceptanceCriteria(parsed.data, res.locals.signal);
        if (!res.locals.signal.aborted) res.json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  app.post(
    '/api/dependencies/suggest',
    enforceRateLimit,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const parsed = SuggestDependenciesRequestSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: {
              code: 'VALIDATION_ERROR',
              message: parsed.error.issues[0]?.message ?? 'Invalid dependency suggestion request payload.',
              retryable: false,
            },
          });
          return;
        }

        const bearer = req.get('authorization');
        if (bearer && !parsed.data.collaborative) {
          res.status(400).json({
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Authenticated dependency suggestions must use collaborative workspace lookup.',
              retryable: false,
            },
          });
          return;
        }

        let targetProject: Project;
        const spaceId = parsed.data.spaceId;

        if (parsed.data.collaborative) {
          if (!bearer?.startsWith('Bearer ')) {
            res.status(401).json({
              error: {
                code: 'VALIDATION_ERROR',
                message: 'Sign in again to suggest collaborative dependencies.',
                retryable: false,
              },
            });
            return;
          }

          const base = process.env.SUPABASE_URL;
          const key = process.env.SUPABASE_PUBLISHABLE_KEY;
          if (!base || !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(base) || !key?.startsWith('sb_publishable_')) {
            res.status(503).json({
              error: {
                code: 'API_UNAVAILABLE',
                message: 'Connect is unavailable. Could not verify collaborative workspace.',
                retryable: true,
              },
            });
            return;
          }

          const callSupabase = (path: string, body?: unknown) =>
            fetch(base + path, {
              method: body === undefined ? 'GET' : 'POST',
              redirect: 'error',
              signal: AbortSignal.any([AbortSignal.timeout(10_000), res.locals.signal]),
              headers: {
                apikey: key,
                'Content-Type': 'application/json',
                Authorization: bearer,
              },
              body: body === undefined ? undefined : JSON.stringify(body),
            });

          const identity = await callSupabase('/auth/v1/user');
          if (identity.status >= 500) {
            res.status(503).json({
              error: {
                code: 'UPSTREAM_ERROR',
                message: 'Identity service temporarily unavailable.',
                retryable: true,
              },
            });
            return;
          }
          if (!identity.ok) {
            res.status(401).json({
              error: {
                code: 'VALIDATION_ERROR',
                message: 'Sign in again to continue.',
                retryable: false,
              },
            });
            return;
          }

          const access = await callSupabase('/rest/v1/rpc/br_space', { p: spaceId });
          if (!access.ok) {
            res.status(access.status === 403 ? 403 : 503).json({
              error: {
                code: access.status === 403 ? 'VALIDATION_ERROR' : 'UPSTREAM_ERROR',
                message: 'Workspace access denied or unavailable.',
                retryable: access.status !== 403,
              },
            });
            return;
          }

          const member = (await access.json()) as { role?: string; workspace?: unknown };
          if (member.role !== 'manager') {
            res.status(403).json({
              error: {
                code: 'VALIDATION_ERROR',
                message: 'Only project managers can generate collaborative dependency suggestions.',
                retryable: false,
              },
            });
            return;
          }

          const workspaceParsed = SuggestDependenciesProjectSchema.safeParse(member.workspace);
          if (!workspaceParsed.success) {
            res.status(400).json({
              error: {
                code: 'VALIDATION_ERROR',
                message: 'Collaborative workspace is missing valid requirements for dependency analysis.',
                retryable: false,
              },
            });
            return;
          }
          targetProject = member.workspace as Project;
        } else {
          targetProject = parsed.data.project as unknown as Project;
        }

        const result = await orchestrator.suggestDependencies(
          targetProject,
          spaceId,
          parsed.data.mode,
          res.locals.signal
        );
        if (!res.locals.signal.aborted) res.json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  // Unknown /api/* route handler
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'API endpoint not found.',
        retryable: false,
      },
    });
  });

  // Structured API error handler (never leaks raw client text or stack traces)
  app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (res.headersSent || res.destroyed) return;

    if (err instanceof GeminiGatewayError) {
      res.status(err.httpStatus).json({
        error: {
          code: err.code,
          message: err.message,
          retryable: err.retryable,
        },
      });
      return;
    }

    const bodyParserErr = err as { type?: string; status?: number };
    if (bodyParserErr?.type === 'entity.too.large' || bodyParserErr?.status === 413) {
      res.status(413).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Request payload exceeds the maximum allowed size for this endpoint.',
          retryable: false,
        },
      });
      return;
    }

    if (bodyParserErr?.type === 'entity.parse.failed' || bodyParserErr?.status === 400) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Malformed JSON request body.',
          retryable: false,
        },
      });
      return;
    }

    res.status(500).json({
      error: {
        code: 'UPSTREAM_ERROR',
        message: 'Unexpected server error while processing request.',
        retryable: true,
      },
    });
  });

  return app;
}
