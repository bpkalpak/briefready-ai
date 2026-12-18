import { z } from 'zod';
import {
  AcceptanceCriterion,
  AnalysisExecutionMode,
  ClarificationQuestion,
  ClarificationReply,
  Project,
  ProposedChange,
  ScopeChange,
} from '../types/briefready';
import type { Dependency } from '../utils/dependencyGraph';

export type RequestedAnalysisMode = 'auto' | 'gemini' | 'deterministic';

export interface AnalyzeRequestInput {
  projectName: string;
  clientName: string;
  domainTag: string;
  requestText: string;
  mode?: RequestedAnalysisMode;
  simulateFailure?: boolean;
}

export interface ServiceMetadata {
  mode: AnalysisExecutionMode;
  model?: string;
  notice: string;
}

export interface BackendHealthStatus {
  demoOnly?: boolean;
  ok: boolean;
  geminiConfigured: boolean;
  model: string;
  modelAllowlisted?: boolean;
  modelValidationError?: string;
  budget: {
    used: number;
    limit: number;
    remaining: number;
    scope?: string;
  };
}

export interface AnalyzeProjectResponse {
  project: Project;
  meta: ServiceMetadata;
}

export interface GenerateDiffResponse {
  proposedChange: ProposedChange;
  reply: ClarificationReply;
  meta: ServiceMetadata;
}

export interface DetectScopeCreepResponse {
  scopeChange: ScopeChange;
  meta: ServiceMetadata;
}

export interface GenerateCriteriaResponse {
  criteria: AcceptanceCriterion[];
  meta: ServiceMetadata;
}

export interface SuggestDependenciesResponse {
  dependencies: Dependency[];
  meta: ServiceMetadata;
}

export type BriefApiErrorCode =
  | 'API_UNAVAILABLE'
  | 'QUOTA_EXHAUSTED'
  | 'INVALID_AI_OUTPUT'
  | 'UPSTREAM_ERROR'
  | 'VALIDATION_ERROR'
  | 'RATE_LIMITED'
  | 'REQUEST_TIMEOUT'
  | 'NETWORK_ERROR';

export class BriefApiError extends Error {
  readonly code: BriefApiErrorCode;
  readonly httpStatus: number;
  readonly retryable: boolean;

  constructor(code: BriefApiErrorCode, message: string, httpStatus: number, retryable: boolean) {
    super(message);
    this.name = 'BriefApiError';
    this.code = code;
    this.httpStatus = httpStatus;
    this.retryable = retryable;
  }
}

const ServiceMetaSchema = z.object({
  mode: z.enum(['gemini_live', 'deterministic_fallback', 'synthetic_fixture']),
  model: z.string().optional(),
  notice: z.string(),
});

const HealthResponseSchema = z.object({
  demoOnly: z.boolean().optional(),
  ok: z.boolean(),
  geminiConfigured: z.boolean(),
  model: z.string(),
  modelAllowlisted: z.boolean().optional(),
  modelValidationError: z.string().optional(),
  budget: z.object({
    used: z.number(),
    limit: z.number(),
    remaining: z.number(),
    scope: z.string().optional(),
  }),
});

const ApiErrorPayloadSchema = z.object({
  error: z.object({
    code: z.enum([
      'API_UNAVAILABLE',
      'QUOTA_EXHAUSTED',
      'INVALID_AI_OUTPUT',
      'UPSTREAM_ERROR',
      'VALIDATION_ERROR',
      'RATE_LIMITED',
      'REQUEST_TIMEOUT',
    ]),
    message: z.string(),
    retryable: z.boolean(),
  }),
});

const RequirementSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  code: z.string(),
  title: z.string(),
  description: z.string(),
  category: z.string(),
  status: z.enum(['confirmed', 'unclear', 'missing']),
  provenance: z.enum(['source_backed', 'clarification_backed', 'manual_unverified', 'synthetic_gap']),
  evidenceRefs: z.array(
    z.object({
      id: z.string(),
      sourceMessageId: z.string(),
      quote: z.string(),
      startOffset: z.number(),
      endOffset: z.number(),
      confidenceLabel: z.enum(['exact_quote', 'clarification_quote', 'inferred_gap']),
    })
  ),
  uncertaintyReason: z.string().optional(),
  updatedAt: z.string(),
});

const AnalyzeResponseSchema = z.object({
  project: z.object({
    id: z.string(),
    name: z.string(),
    clientName: z.string(),
    domainTag: z.string(),
    createdAt: z.string(),
    isSyntheticFixture: z.boolean(),
    analysisMode: z.enum(['gemini_live', 'deterministic_fallback', 'synthetic_fixture']).optional(),
    analysisModel: z.string().optional(),
    sourceMessages: z.array(z.any()).min(1),
    requirements: z.array(RequirementSchema).min(1),
    clarificationQuestions: z.array(z.any()),
    clarificationReplies: z.array(z.any()),
    proposedChanges: z.array(z.any()),
    approvedBaseline: z.any().nullable(),
    conflicts: z.array(z.any()),
    scopeChanges: z.array(z.any()),
    acceptanceCriteria: z.array(z.any()),
    finalBrief: z.any(),
    activityLog: z.array(z.any()),
  }),
  meta: ServiceMetaSchema,
});

const DiffResponseSchema = z.object({
  proposedChange: z.object({
    id: z.string(),
    projectId: z.string(),
    questionId: z.string(),
    replyId: z.string(),
    requirementId: z.string(),
    requirementCode: z.string(),
    before: z.any(),
    after: z.any(),
    newEvidenceQuote: z.string(),
    briefFieldUpdates: z.any(),
    previousBriefFieldValues: z.any(),
    status: z.enum(['pending', 'accepted', 'rejected', 'reverted']),
    createdAt: z.string(),
    contradictsOriginal: z.boolean().optional(),
    contradictionNote: z.string().optional(),
    analysisMode: z.enum(['gemini_live', 'deterministic_fallback', 'synthetic_fixture']).optional(),
  }),
  reply: z.object({
    id: z.string(),
    projectId: z.string(),
    questionId: z.string(),
    replyText: z.string(),
    receivedAt: z.string(),
    isSyntheticFixture: z.boolean(),
  }),
  meta: ServiceMetaSchema,
});

const ScopeCreepResponseSchema = z.object({
  scopeChange: z.object({
    id: z.string(),
    projectId: z.string(),
    code: z.string(),
    title: z.string(),
    description: z.string(),
    sourceQuote: z.string(),
    detectedAt: z.string(),
    impactEstimate: z.string(),
    riskLevel: z.enum(['high', 'medium', 'low']),
    decision: z.enum(['pending', 'approved', 'deferred', 'rejected']),
    classification: z.enum(['existing', 'modified', 'new_feature', 'scope_creep']).optional(),
    potentialConflict: z.string().optional(),
    relatedRequirementCodes: z.array(z.string()).optional(),
    analysisMode: z.enum(['gemini_live', 'deterministic_fallback', 'synthetic_fixture']).optional(),
  }),
  meta: ServiceMetaSchema,
});

const CriteriaResponseSchema = z.object({
  criteria: z.array(
    z.object({
      id: z.string(),
      projectId: z.string(),
      code: z.string(),
      requirementId: z.string().optional(),
      requirementCode: z.string().optional(),
      given: z.string(),
      when: z.string(),
      then: z.string(),
      verificationMethod: z.string(),
      provenance: z.enum([
        'source_backed',
        'gemini_suggestion',
        'deterministic_suggestion',
        'synthetic_suggestion',
      ]),
      approved: z.boolean(),
    })
  ),
  meta: ServiceMetaSchema,
});

const DependencySuggestionsResponseSchema = z.object({
  dependencies: z.array(
    z.object({
      spaceId: z.string(),
      from: z.string(),
      to: z.string(),
      kind: z.enum(['prerequisite', 'data', 'constraint']),
      explanation: z.string(),
      uncertainty: z.string(),
      evidence: z.string(),
      origin: z.enum(['manual', 'deterministic', 'gemini']),
      status: z.enum(['proposed', 'approved', 'rejected']),
    })
  ),
  meta: ServiceMetaSchema,
});

async function postJson<T>(
  url: string,
  payload: unknown,
  schema: z.ZodType<T>,
  extraHeaders?: Record<string, string>
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(extraHeaders ?? {}) },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new BriefApiError(
      'NETWORK_ERROR',
      'Backend API server is unreachable. Verify the server is running or retry.',
      0,
      true
    );
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    throw new BriefApiError(
      'UPSTREAM_ERROR',
      `Server returned an unreadable response (HTTP ${response.status}).`,
      response.status,
      true
    );
  }

  if (!response.ok) {
    const parsedErr = ApiErrorPayloadSchema.safeParse(json);
    if (parsedErr.success) {
      throw new BriefApiError(
        parsedErr.data.error.code,
        parsedErr.data.error.message,
        response.status,
        parsedErr.data.error.retryable
      );
    }
    throw new BriefApiError(
      'UPSTREAM_ERROR',
      `Analysis request failed (HTTP ${response.status}).`,
      response.status,
      response.status >= 500 || response.status === 429
    );
  }

  const validated = schema.safeParse(json);
  if (!validated.success) {
    throw new BriefApiError(
      'INVALID_AI_OUTPUT',
      'Backend response failed client-side schema validation.',
      502,
      true
    );
  }

  return validated.data;
}

export const briefApiService = {
  async checkHealth(): Promise<BackendHealthStatus> {
    try {
      const res = await fetch('/api/health', { method: 'GET' });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = await res.json();
      const parsed = HealthResponseSchema.safeParse(json);
      if (!parsed.success) {
        throw new Error('Invalid health payload');
      }
      return parsed.data;
    } catch {
      return {
        ok: false,
        geminiConfigured: false,
        model: 'unavailable',
        budget: { used: 0, limit: 0, remaining: 0 },
      };
    }
  },

  async analyzeProjectRequest(input: AnalyzeRequestInput): Promise<AnalyzeProjectResponse> {
    const validated = await postJson(
      '/api/projects/analyze',
      {
        projectName: input.projectName,
        clientName: input.clientName,
        domainTag: input.domainTag,
        requestText: input.requestText,
        mode: input.mode ?? 'auto',
        simulateFailure: Boolean(input.simulateFailure),
      },
      AnalyzeResponseSchema
    );

    return {
      project: validated.project as Project,
      meta: validated.meta,
    };
  },

  async generateClarificationDiff(
    project: Project,
    question: ClarificationQuestion,
    replyText: string,
    mode: RequestedAnalysisMode = 'auto'
  ): Promise<GenerateDiffResponse> {
    const targetReq =
      project.requirements.find((r) => question.linkedRequirementIds.includes(r.id));
    if (!targetReq) {
      throw new BriefApiError('VALIDATION_ERROR', 'This question has no linked requirement. Select a linked question.', 400, false);
    }

    const originalMessage = project.sourceMessages[0]?.originalText ?? '';

    const validated = await postJson(
      '/api/clarifications/diff',
      {
        projectId: project.id,
        projectName: project.name,
        originalMessage,
        question: {
          id: question.id,
          code: question.code,
          question: question.question,
          category: question.category,
          priority: question.priority,
          linkedRequirementIds: question.linkedRequirementIds,
        },
        targetRequirement: {
          id: targetReq.id,
          code: targetReq.code,
          title: targetReq.title,
          description: targetReq.description,
          status: targetReq.status,
          category: targetReq.category,
          uncertaintyReason: targetReq.uncertaintyReason,
        },
        replyText,
        currentBudget: project.finalBrief.budget,
        currentTimeline: project.finalBrief.timeline,
        mode,
      },
      DiffResponseSchema
    );

    return {
      proposedChange: { ...(validated.proposedChange as ProposedChange), baseRequirementUpdatedAt: targetReq.updatedAt },
      reply: validated.reply as ClarificationReply,
      meta: validated.meta,
    };
  },

  async detectScopeCreepFromFollowUp(
    project: Project,
    followUpText: string,
    mode: RequestedAnalysisMode = 'auto'
  ): Promise<DetectScopeCreepResponse> {
    if (project.approvedBaseline && !project.approvedBaseline.approvedRequirements) {
      throw new BriefApiError('VALIDATION_ERROR', 'Review and lock the scope again to capture its approved text.', 400, false);
    }
    const validated = await postJson(
      '/api/scope/detect-creep',
      {
        projectId: project.id,
        projectName: project.name,
        approvedBaseline: project.approvedBaseline
          ? {
              version: project.approvedBaseline.version,
              summary: project.approvedBaseline.summary,
              baselineBudget: project.approvedBaseline.baselineBudget,
              baselineTimeline: project.approvedBaseline.baselineTimeline,
              approvedRequirementIds: project.approvedBaseline.approvedRequirementIds,
              approvedRequirements: project.approvedBaseline.approvedRequirements,
            }
          : null,
        existingRequirements: (project.approvedBaseline ? [] : project.requirements).map((r) => ({
          id: r.id,
          code: r.code,
          title: r.title,
          description: r.description,
          status: r.status,
          category: r.category,
        })),
        followUpText,
        existingScopeChangeCount: project.scopeChanges.length,
        mode,
      },
      ScopeCreepResponseSchema
    );

    return {
      scopeChange: validated.scopeChange as ScopeChange,
      meta: validated.meta,
    };
  },

  async generateSmartAcceptanceCriteria(
    project: Project,
    mode: RequestedAnalysisMode = 'auto'
  ): Promise<GenerateCriteriaResponse> {
    const validated = await postJson(
      '/api/brief/acceptance-criteria',
      {
        projectId: project.id,
        projectName: project.name,
        requirements: project.requirements.map((r) => ({
          id: r.id,
          code: r.code,
          title: r.title,
          description: r.description,
          category: r.category,
          status: r.status,
        })),
        existingCriteriaCount: project.acceptanceCriteria.length,
        existingRequirementIds: project.acceptanceCriteria
          .map((ac) => ac.requirementId)
          .filter((id): id is string => Boolean(id)),
        mode,
      },
      CriteriaResponseSchema
    );

    return {
      criteria: validated.criteria as AcceptanceCriterion[],
      meta: validated.meta,
    };
  },

  async suggestDependencies(
    options:
      | { collaborative: true; spaceId: string; sessionToken: string; mode?: RequestedAnalysisMode }
      | { collaborative?: false; spaceId: string; project: Project; mode?: RequestedAnalysisMode }
  ): Promise<SuggestDependenciesResponse> {
    if (options.collaborative) {
      const validated = await postJson(
        '/api/dependencies/suggest',
        {
          collaborative: true,
          spaceId: options.spaceId,
          mode: options.mode ?? 'auto',
        },
        DependencySuggestionsResponseSchema,
        { Authorization: `Bearer ${options.sessionToken}` }
      );
      return {
        dependencies: validated.dependencies as Dependency[],
        meta: validated.meta,
      };
    }

    const validated = await postJson(
      '/api/dependencies/suggest',
      {
        collaborative: false,
        spaceId: options.spaceId,
        project: {
          id: options.project.id,
          name: options.project.name,
          sourceMessages: options.project.sourceMessages,
          requirements: options.project.requirements,
          clarificationQuestions: options.project.clarificationQuestions,
          clarificationReplies: options.project.clarificationReplies,
          conflicts: options.project.conflicts,
          scopeChanges: options.project.scopeChanges,
          dependencies: options.project.dependencies,
        },
        mode: options.mode ?? 'auto',
      },
      DependencySuggestionsResponseSchema
    );

    return {
      dependencies: validated.dependencies as Dependency[],
      meta: validated.meta,
    };
  },
};
