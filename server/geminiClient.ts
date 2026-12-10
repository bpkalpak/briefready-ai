import { GoogleGenAI, Type } from '@google/genai';
import type { ServerConfig } from './config.ts';

export type ApiErrorCode =
  | 'API_UNAVAILABLE'
  | 'QUOTA_EXHAUSTED'
  | 'INVALID_AI_OUTPUT'
  | 'UPSTREAM_ERROR'
  | 'VALIDATION_ERROR'
  | 'RATE_LIMITED'
  | 'REQUEST_TIMEOUT';

export class GeminiGatewayError extends Error {
  readonly code: ApiErrorCode;
  readonly httpStatus: number;
  readonly retryable: boolean;

  constructor(code: ApiErrorCode, message: string, httpStatus: number, retryable: boolean) {
    super(message);
    this.name = 'GeminiGatewayError';
    this.code = code;
    this.httpStatus = httpStatus;
    this.retryable = retryable;
  }
}

export interface GeminiJsonRequest {
  systemInstruction: string;
  userPrompt: string;
  responseSchema: Record<string, unknown>;
  abortSignal?: AbortSignal;
}

export interface GeminiProvider {
  readonly model: string;
  isAvailable(): boolean;
  getUnavailableReason?(): string | undefined;
  generateStructuredJson(request: GeminiJsonRequest): Promise<unknown>;
}

export function mapSdkErrorToGatewayError(err: unknown): GeminiGatewayError {
  if (err instanceof GeminiGatewayError) {
    return err;
  }

  const name = err instanceof Error ? err.name : '';
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  const status =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : undefined;

  if (status === 503) {
    return new GeminiGatewayError(
      'UPSTREAM_ERROR',
      'Gemini is temporarily unavailable (provider HTTP 503). Try again later or choose Deterministic Fallback.',
      502,
      true
    );
  }

  if (
    name === 'AbortError' ||
    lower.includes('aborted') ||
    lower.includes('timed out') ||
    lower.includes('timeout')
  ) {
    return new GeminiGatewayError(
      'REQUEST_TIMEOUT',
      'Upstream Gemini analysis timed out and was cancelled cleanly. Retry or use Deterministic Fallback.',
      504,
      true
    );
  }

  if (
    status === 429 ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit')
  ) {
    return new GeminiGatewayError(
      'QUOTA_EXHAUSTED',
      'Free-tier Gemini quota has been reached. You can retry later or run the Deterministic Fallback explicitly.',
      429,
      true
    );
  }

  if (
    status === 401 ||
    status === 403 ||
    lower.includes('api_key_invalid') ||
    lower.includes('permission_denied') ||
    lower.includes('api key not valid')
  ) {
    return new GeminiGatewayError(
      'API_UNAVAILABLE',
      'Server-side Gemini credentials are unavailable or unauthorized. Check server configuration or use Deterministic Fallback.',
      503,
      false
    );
  }

  if (err instanceof SyntaxError && !status) {
    return new GeminiGatewayError(
      'INVALID_AI_OUTPUT',
      'Gemini returned malformed structured output. Retry or switch to Deterministic Fallback.',
      502,
      true
    );
  }

  return new GeminiGatewayError(
    'UPSTREAM_ERROR',
    'Upstream Gemini analysis service is temporarily unavailable. Please retry or use Deterministic Fallback.',
    502,
    true
  );
}

export function createLiveGeminiProvider(config: ServerConfig): GeminiProvider {
  const client =
    !config.demoOnly && config.geminiApiKey && config.modelAllowlisted
      ? new GoogleGenAI({
          apiKey: config.geminiApiKey,
          httpOptions: {
            retryOptions: { attempts: 1 },
            headers: {
              'User-Agent': 'aistudio-build',
            },
          },
        })
      : null;

  const getUnavailableReason = (): string | undefined => {
    if (config.demoOnly) return 'Live Gemini is disabled for this public demonstration. Use Deterministic Fallback.';
    if (!config.modelAllowlisted) {
      return (
        config.modelValidationError ??
        `Model "${config.geminiModel}" is not in the verified free-tier allowlist.`
      );
    }
    if (!config.geminiApiKey) {
      return 'Server-side GEMINI_API_KEY is not configured. Use Deterministic Fallback or configure GEMINI_API_KEY in server environment.';
    }
    return undefined;
  };

  return {
    model: config.geminiModel,
    isAvailable(): boolean {
      return client !== null && config.modelAllowlisted;
    },
    getUnavailableReason,
    async generateStructuredJson(request: GeminiJsonRequest): Promise<unknown> {
      if (!client || !config.modelAllowlisted) {
        throw new GeminiGatewayError(
          'API_UNAVAILABLE',
          getUnavailableReason() ?? 'Gemini provider is unavailable.',
          503,
          false
        );
      }

      const timeoutController = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        timeoutController.abort();
      }, config.requestTimeoutMs);

      const forwardExternalAbort = () => {
        timeoutController.abort();
      };
      if (request.abortSignal) {
        if (request.abortSignal.aborted) {
          clearTimeout(timer);
          throw new GeminiGatewayError(
            'REQUEST_TIMEOUT',
            'Request was cancelled before contacting Gemini.',
            504,
            true
          );
        }
        request.abortSignal.addEventListener('abort', forwardExternalAbort, { once: true });
      }

      try {
        const sdkPromise = client.models.generateContent({
          model: config.geminiModel,
          contents: request.userPrompt,
          config: {
            systemInstruction: request.systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: request.responseSchema,
            automaticContinuation: false,
            seed: 42,
            abortSignal: timeoutController.signal,
          },
        });

        const timeoutPromise = new Promise<never>((_resolve, reject) => {
          timeoutController.signal.addEventListener(
            'abort',
            () => {
              reject(
                new GeminiGatewayError(
                  'REQUEST_TIMEOUT',
                  timedOut
                    ? `Upstream Gemini request exceeded ${config.requestTimeoutMs}ms timeout and was cancelled.`
                    : 'Upstream Gemini request was cancelled.',
                  504,
                  true
                )
              );
            },
            { once: true }
          );
        });

        const response = await Promise.race([sdkPromise, timeoutPromise]);

        const finish = response.candidates?.[0]?.finishReason;
        if (finish !== 'STOP') {
          throw new GeminiGatewayError('INVALID_AI_OUTPUT', 'Gemini did not complete the structured response.', 502, true);
        }

        const rawText = (response.text ?? '').trim();
        if (!rawText) {
          throw new GeminiGatewayError(
            'INVALID_AI_OUTPUT',
            'Gemini returned an empty response body.',
            502,
            true
          );
        }

        try {
          return JSON.parse(rawText);
        } catch {
          throw new GeminiGatewayError(
            'INVALID_AI_OUTPUT',
            'Gemini returned non-JSON structured output.',
            502,
            true
          );
        }
      } catch (err) {
        throw mapSdkErrorToGatewayError(err);
      } finally {
        clearTimeout(timer);
        if (request.abortSignal) {
          request.abortSignal.removeEventListener('abort', forwardExternalAbort);
        }
      }
    },
  };
}

export const GEMINI_RESPONSE_SCHEMAS = {
  analyzeProject: {
    type: Type.OBJECT,
    properties: {
      requirements: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            description: { type: Type.STRING },
            category: { type: Type.STRING },
            status: { type: Type.STRING, enum: ['confirmed', 'unclear', 'missing'] },
            evidenceQuote: { type: Type.STRING, nullable: true },
            uncertaintyReason: { type: Type.STRING, nullable: true },
          },
          required: ['title', 'description', 'category', 'status'],
        },
      },
      clarificationQuestions: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            question: { type: Type.STRING },
            priority: { type: Type.STRING, enum: ['critical', 'high', 'medium', 'low'] },
            category: { type: Type.STRING },
            impactExplanation: { type: Type.STRING },
            targetRequirementIndexes: {
              type: Type.ARRAY,
              items: { type: Type.INTEGER },
            },
            suggestedReplyExample: { type: Type.STRING, nullable: true },
          },
          required: ['question', 'priority', 'category', 'impactExplanation'],
        },
      },
      conflicts: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            severity: { type: Type.STRING, enum: ['high', 'medium'] },
            explanation: { type: Type.STRING },
            reqIndexA: { type: Type.INTEGER },
            reqIndexB: { type: Type.INTEGER },
          },
          required: ['title', 'severity', 'explanation', 'reqIndexA', 'reqIndexB'],
        },
      },
      scopeChanges: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            description: { type: Type.STRING },
            sourceQuote: { type: Type.STRING },
            impactAssessment: { type: Type.STRING },
            riskLevel: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
          },
          required: ['title', 'description', 'sourceQuote', 'impactAssessment', 'riskLevel'],
        },
      },
      briefSummary: {
        type: Type.OBJECT,
        properties: {
          overview: { type: Type.STRING },
          objectives: { type: Type.ARRAY, items: { type: Type.STRING } },
          deliverables: { type: Type.ARRAY, items: { type: Type.STRING } },
          timelineMentioned: { type: Type.STRING, nullable: true },
          budgetMentioned: { type: Type.STRING, nullable: true },
          dependencies: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['overview', 'objectives', 'deliverables', 'dependencies'],
      },
      acceptanceCriteria: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            reqIndex: { type: Type.INTEGER },
            given: { type: Type.STRING },
            when: { type: Type.STRING },
            then: { type: Type.STRING },
            verificationMethod: { type: Type.STRING },
          },
          required: ['reqIndex', 'given', 'when', 'then', 'verificationMethod'],
        },
      },
    },
    required: [
      'requirements',
      'clarificationQuestions',
      'conflicts',
      'scopeChanges',
      'briefSummary',
      'acceptanceCriteria',
    ],
  },

  clarificationDiff: {
    type: Type.OBJECT,
    properties: {
      proposedTitle: { type: Type.STRING },
      proposedDescription: { type: Type.STRING },
      proposedStatus: { type: Type.STRING, enum: ['confirmed', 'unclear'] },
      newEvidenceQuote: { type: Type.STRING },
      contradictsOriginal: { type: Type.BOOLEAN },
      contradictionNote: { type: Type.STRING, nullable: true },
      budgetUpdate: { type: Type.STRING, nullable: true },
      timelineUpdate: { type: Type.STRING, nullable: true },
      outOfScopeAddition: { type: Type.STRING, nullable: true },
    },
    required: [
      'proposedTitle',
      'proposedDescription',
      'proposedStatus',
      'newEvidenceQuote',
      'contradictsOriginal',
    ],
  },

  scopeCreep: {
    type: Type.OBJECT,
    properties: {
      classification: {
        type: Type.STRING,
        enum: ['existing', 'modified', 'new_feature', 'scope_creep'],
      },
      title: { type: Type.STRING },
      description: { type: Type.STRING },
      sourceQuote: { type: Type.STRING },
      impactAssessment: { type: Type.STRING },
      riskLevel: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
      potentialConflict: { type: Type.STRING, nullable: true },
      relatedRequirementCodes: { type: Type.ARRAY, items: { type: Type.STRING } },
    },
    required: ['classification', 'title', 'description', 'sourceQuote', 'impactAssessment', 'riskLevel'],
  },

  acceptanceCriteria: {
    type: Type.OBJECT,
    properties: {
      criteria: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            requirementCode: { type: Type.STRING },
            given: { type: Type.STRING },
            when: { type: Type.STRING },
            then: { type: Type.STRING },
            verificationMethod: { type: Type.STRING },
          },
          required: ['requirementCode', 'given', 'when', 'then', 'verificationMethod'],
        },
      },
    },
    required: ['criteria'],
  },
};
