import { z } from 'zod';

export const AnalysisModeSchema = z.enum(['auto', 'gemini', 'deterministic']);

export const AnalyzeProjectRequestSchema = z.object({
  projectName: z.string().trim().min(2, 'Project name must be at least 2 characters.').max(120),
  clientName: z.string().trim().max(120).optional().default('Client Stakeholder'),
  domainTag: z.string().trim().max(80).optional().default('Custom Request'),
  requestText: z
    .string()
    .trim()
    .min(30, 'Client request must be at least 30 characters to extract verifiable requirements.')
    .max(6000, 'Client request exceeds the 6,000 character maximum limit.'),
  mode: AnalysisModeSchema.optional().default('auto'),
  simulateFailure: z.boolean().optional().default(false),
});

export const ClarificationDiffRequestSchema = z.object({
  projectId: z.string().trim().min(1).max(80),
  projectName: z.string().trim().min(1).max(120),
  originalMessage: z.string().min(1).max(6000),
  question: z.object({
    id: z.string().trim().min(1).max(80),
    code: z.string().trim().min(1).max(20),
    question: z.string().trim().min(1).max(1000),
    category: z.string().trim().min(1).max(120),
    priority: z.enum(['critical', 'high', 'medium', 'low']),
    linkedRequirementIds: z.array(z.string()).max(20),
  }),
  targetRequirement: z.object({
    id: z.string().trim().min(1).max(80),
    code: z.string().trim().min(1).max(20),
    title: z.string().trim().min(1).max(240),
    description: z.string().trim().min(1).max(10000),
    status: z.enum(['confirmed', 'unclear', 'missing']),
    category: z.string().trim().min(1).max(120),
    uncertaintyReason: z.string().max(1000).optional(),
  }),
  replyText: z
    .string()
    .trim()
    .min(3, 'Client reply must be at least 3 characters.')
    .max(2000, 'Client reply exceeds 2,000 characters.'),
  currentBudget: z.string().max(300),
  currentTimeline: z.string().max(300),
  mode: AnalysisModeSchema.optional().default('auto'),
});

const ScopeRequirementSchema = z.object({
  id: z.string().max(80),
  code: z.string().max(20),
  title: z.string().max(240),
  description: z.string().max(10000),
  status: z.enum(['confirmed', 'unclear', 'missing']),
  category: z.string().max(120),
});

export const ScopeCreepRequestSchema = z.object({
  projectId: z.string().trim().min(1).max(80),
  projectName: z.string().trim().min(1).max(120),
  approvedBaseline: z
    .object({
      version: z.string().max(40),
      summary: z.string().max(500),
      baselineBudget: z.string().max(200),
      baselineTimeline: z.string().max(200),
      approvedRequirements: z.array(ScopeRequirementSchema).max(60).optional(),
      approvedRequirementIds: z.array(z.string()).max(60),
    })
    .nullable(),
  existingRequirements: z.array(ScopeRequirementSchema).max(60),
  followUpText: z
    .string()
    .trim()
    .min(5, 'Follow-up request must be at least 5 characters.')
    .max(3000, 'Follow-up request exceeds 3,000 characters.'),
  existingScopeChangeCount: z.number().int().min(0).max(200).optional().default(0),
  mode: AnalysisModeSchema.optional().default('auto'),
});

export const AcceptanceCriteriaRequestSchema = z.object({
  projectId: z.string().trim().min(1).max(80),
  projectName: z.string().trim().min(1).max(120),
  requirements: z
    .array(
      z.object({
        id: z.string().max(80),
        code: z.string().max(20),
        title: z.string().max(240),
        description: z.string().max(10000),
        category: z.string().max(120),
        status: z.enum(['confirmed', 'unclear', 'missing']),
      })
    )
    .min(1)
    .max(60),
  existingCriteriaCount: z.number().int().min(0).max(200).optional().default(0),
  existingRequirementIds: z.array(z.string()).max(60).optional().default([]),
  mode: AnalysisModeSchema.optional().default('auto'),
});

const DependencyEvidenceRefSchema = z.object({
  id: z.string().max(160),
  sourceMessageId: z.string().max(160),
  quote: z.string().max(4000),
  startOffset: z.number().int().min(0),
  endOffset: z.number().int().min(0),
  confidenceLabel: z.enum(['exact_quote', 'clarification_quote', 'inferred_gap']),
});

const DependencyRequirementInputSchema = z.object({
  id: z.string().trim().min(1).max(160),
  projectId: z.string().max(160),
  code: z.string().trim().min(1).max(30),
  title: z.string().trim().min(1).max(240),
  description: z.string().trim().min(1).max(10000),
  category: z.string().max(120),
  status: z.enum(['confirmed', 'unclear', 'missing']),
  provenance: z.enum(['source_backed', 'clarification_backed', 'manual_unverified', 'synthetic_gap']),
  evidenceRefs: z.array(DependencyEvidenceRefSchema).max(40),
  uncertaintyReason: z.string().max(1000).optional(),
  updatedAt: z.string().max(80),
});

export const StoredDependencySchema = z.object({
  spaceId: z.string().trim().min(1).max(160),
  from: z.string().trim().min(1).max(160),
  to: z.string().trim().min(1).max(160),
  kind: z.enum(['prerequisite', 'data', 'constraint']),
  explanation: z.string().trim().min(1).max(1500),
  uncertainty: z.string().trim().min(1).max(1000),
  evidence: z.string().trim().min(1).max(4000),
  origin: z.enum(['manual', 'deterministic', 'gemini']),
  status: z.enum(['proposed', 'approved', 'rejected']),
  createdAt: z.string().max(80).optional(),
  reviewedAt: z.string().max(80).optional(),
  reviewedBy: z.string().max(160).optional(),
});

export const SuggestDependenciesProjectSchema = z.object({
  id: z.string().trim().min(1).max(160),
  name: z.string().trim().min(1).max(160),
  sourceMessages: z.array(z.object({
    id: z.string().max(160),
    originalText: z.string().max(20000),
  }).passthrough()).max(40),
  requirements: z.array(DependencyRequirementInputSchema).min(2).max(80),
  clarificationQuestions: z.array(z.object({
    id: z.string().max(160),
    question: z.string().max(1000),
    linkedRequirementIds: z.array(z.string().max(160)).max(40),
  }).passthrough()).max(100).default([]),
  clarificationReplies: z.array(z.object({
    id: z.string().max(160),
    replyText: z.string().max(4000),
  }).passthrough()).max(200).default([]),
  conflicts: z.array(z.object({
    id: z.string().max(160),
    explanation: z.string().max(1500),
    requirementAId: z.string().max(160),
    requirementBId: z.string().max(160),
  }).passthrough()).max(100).default([]),
  scopeChanges: z.array(z.object({
    id: z.string().max(160),
    sourceQuote: z.string().max(4000),
  }).passthrough()).max(200).default([]),
  dependencies: z.array(StoredDependencySchema).max(200).optional(),
}).passthrough();

export const SuggestDependenciesRequestSchema = z.union([
  z.object({
    collaborative: z.literal(true),
    spaceId: z.string().uuid(),
    mode: AnalysisModeSchema.optional().default('auto'),
  }).strict(),
  z.object({
    collaborative: z.literal(false).optional().default(false),
    spaceId: z.string().trim().min(1).max(160),
    project: SuggestDependenciesProjectSchema,
    mode: AnalysisModeSchema.optional().default('auto'),
  }).strict(),
]);

// Strict runtime validation schemas for raw Gemini structured JSON outputs

function normalizedEnum<const T extends readonly [string, ...string[]]>(values: T) {
  return z.preprocess(
    (v) => (typeof v === 'string' ? v.trim().toLowerCase() : v),
    z.enum(values)
  );
}

export const GeminiAnalyzeOutputSchema = z.object({
  requirements: z
    .array(
      z.object({
        title: z.string().min(2).max(240),
        description: z.string().min(4).max(1500),
        category: z.string().min(2).max(100),
        status: normalizedEnum(['confirmed', 'unclear', 'missing']),
        evidenceQuote: z.string().nullable().optional(),
        uncertaintyReason: z.string().nullable().optional(),
      })
    )
    .min(1)
    .max(20),
  clarificationQuestions: z
    .array(
      z.object({
        question: z.string().min(5).max(800),
        priority: normalizedEnum(['critical', 'high', 'medium', 'low']),
        category: z.string().min(2).max(100),
        impactExplanation: z.string().min(5).max(800),
        targetRequirementIndexes: z.array(z.number().int().min(0)).max(10).default([]),
        suggestedReplyExample: z.string().nullable().optional(),
      })
    )
    .max(15),
  conflicts: z
    .array(
      z.object({
        title: z.string().min(3).max(240),
        severity: normalizedEnum(['high', 'medium']),
        explanation: z.string().min(5).max(800),
        reqIndexA: z.number().int().min(0),
        reqIndexB: z.number().int().min(0),
      })
    )
    .max(10),
  scopeChanges: z
    .array(
      z.object({
        title: z.string().min(3).max(240),
        description: z.string().min(5).max(800),
        sourceQuote: z.string().min(3).max(800),
        impactAssessment: z.string().min(3).max(300),
        riskLevel: normalizedEnum(['high', 'medium', 'low']),
      })
    )
    .max(10),
  briefSummary: z.object({
    overview: z.string().min(10).max(1200),
    objectives: z.array(z.string().min(3).max(300)).max(10),
    deliverables: z.array(z.string().min(3).max(300)).max(10),
    timelineMentioned: z.string().nullable().optional(),
    budgetMentioned: z.string().nullable().optional(),
    dependencies: z.array(z.string().min(3).max(300)).max(10),
  }),
  acceptanceCriteria: z
    .array(
      z.object({
        reqIndex: z.number().int().min(0),
        given: z.string().min(3).max(500),
        when: z.string().min(3).max(500),
        then: z.string().min(3).max(500),
        verificationMethod: z.string().min(3).max(300),
      })
    )
    .max(10),
});

export const GeminiClarificationDiffOutputSchema = z.object({
  proposedTitle: z.string().min(2).max(240),
  proposedDescription: z.string().min(5).max(1600),
  proposedStatus: normalizedEnum(['confirmed', 'unclear']),
  newEvidenceQuote: z.string().min(1).max(1500),
  contradictsOriginal: z.boolean(),
  contradictionNote: z.string().nullable().optional(),
  budgetUpdate: z.string().nullable().optional(),
  timelineUpdate: z.string().nullable().optional(),
  outOfScopeAddition: z.string().nullable().optional(),
});

export const GeminiScopeCreepOutputSchema = z.object({
  classification: normalizedEnum(['existing', 'modified', 'new_feature', 'scope_creep']),
  title: z.string().min(3).max(240),
  description: z.string().min(5).max(1000),
  sourceQuote: z.string().min(3).max(1200),
  impactAssessment: z.string().min(5).max(400),
  riskLevel: normalizedEnum(['high', 'medium', 'low']),
  potentialConflict: z.string().nullable().optional(),
  relatedRequirementCodes: z.array(z.string().max(30)).max(10).default([]),
});

export const GeminiAcceptanceCriteriaOutputSchema = z.object({
  criteria: z
    .array(
      z.object({
        requirementCode: z.string().min(2).max(30),
        given: z.string().min(3).max(500),
        when: z.string().min(3).max(500),
        then: z.string().min(3).max(500),
        verificationMethod: z.string().min(3).max(300),
      })
    )
    .min(1)
    .max(10),
});
