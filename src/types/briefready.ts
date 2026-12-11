export type AppPage =
  | 'dashboard'
  | 'new-project'
  | 'workspace'
  | 'clarifications'
  | 'risk-monitor'
  | 'final-brief'
  | 'demos';

export type RequirementStatus = 'confirmed' | 'unclear' | 'missing';

export type RequirementProvenance =
  | 'source_backed'
  | 'clarification_backed'
  | 'manual_unverified'
  | 'synthetic_gap';

export type SuggestionProvenance =
  | 'source_backed'
  | 'gemini_suggestion'
  | 'deterministic_suggestion'
  | 'synthetic_suggestion'
  | 'user_authored';

export type ClarificationPriority = 'critical' | 'high' | 'medium' | 'low';

export type ClarificationQuestionStatus = 'open' | 'answered' | 'applied' | 'dismissed';

export type ProposedChangeStatus = 'pending' | 'accepted' | 'rejected' | 'reverted';

export type ConflictSeverity = 'high' | 'medium';

export type ScopeChangeDecision = 'pending' | 'approved' | 'deferred' | 'rejected';

export interface SourceMessage {
  id: string;
  projectId: string;
  senderLabel: string;
  channel: 'email' | 'slack' | 'meeting_notes' | 'form';
  receivedAt: string;
  originalText: string;
  isPrimary: boolean;
  isSyntheticFixture: boolean;
}

export interface EvidenceReference {
  id: string;
  sourceMessageId: string;
  quote: string;
  startOffset: number;
  endOffset: number;
  confidenceLabel: 'exact_quote' | 'clarification_quote' | 'inferred_gap';
}

export interface Requirement {
  id: string;
  projectId: string;
  code: string;
  title: string;
  description: string;
  category: string;
  status: RequirementStatus;
  provenance: RequirementProvenance;
  evidenceRefs: EvidenceReference[];
  uncertaintyReason?: string;
  updatedAt: string;
}

export interface ClarificationQuestion {
  id: string;
  projectId: string;
  code: string;
  question: string;
  priority: ClarificationPriority;
  category: string;
  impactExplanation: string;
  linkedRequirementIds: string[];
  status: ClarificationQuestionStatus;
  suggestedReplyExample?: string;
  rankingScore?: number;
  rankingReason?: string;
}

export interface ClarificationReply {
  id: string;
  projectId: string;
  questionId: string;
  replyText: string;
  receivedAt: string;
  isSyntheticFixture: boolean;
}

export interface RequirementSnapshot {
  title: string;
  description: string;
  status: RequirementStatus;
  category: string;
  uncertaintyReason?: string;
}

export type AnalysisExecutionMode = 'gemini_live' | 'deterministic_fallback' | 'synthetic_fixture';

export interface ProposedChange {
  previousFieldOwners?: Partial<Record<'budget' | 'timeline', string>>;
  id: string;
  projectId: string;
  questionId: string;
  replyId: string;
  requirementId: string;
  requirementCode: string;
  before: RequirementSnapshot;
  after: RequirementSnapshot;
  newEvidenceQuote: string;
  briefFieldUpdates: Partial<Pick<FinalBriefDocument, 'timeline' | 'budget' | 'outOfScope'>>;
  previousBriefFieldValues: Partial<Pick<FinalBriefDocument, 'timeline' | 'budget' | 'outOfScope'>>;
  status: ProposedChangeStatus;
  createdAt: string;
  resolvedAt?: string;
  contradictsOriginal?: boolean;
  contradictionNote?: string;
  analysisMode?: AnalysisExecutionMode;
  baseRequirementUpdatedAt?: string;
  acceptedRequirementUpdatedAt?: string;
  priorBriefProvenance?: Pick<FinalBriefDocument, 'budgetProvenance' | 'timelineProvenance'>;
  createdConflictId?: string;
}

export type ScopeRequirement = Pick<Requirement, 'id' | 'code' | 'title' | 'description' | 'category' | 'status'>;

export interface ApprovedScopeBaseline {
  approvedRequirements?: ScopeRequirement[];
  id: string;
  projectId: string;
  version: string;
  lockedAt: string;
  approvedBy: string;
  approvedRequirementIds: string[];
  baselineBudget: string;
  baselineTimeline: string;
  summary: string;
}

export interface Conflict {
  alternatives?: { original: Requirement; proposed: Requirement };
  resolutionBefore?: Requirement[];
  resolutionAfter?: Requirement[];
  id: string;
  projectId: string;
  code: string;
  title: string;
  severity: ConflictSeverity;
  explanation: string;
  requirementAId: string;
  requirementBId: string;
  evidenceA: EvidenceReference;
  evidenceB: EvidenceReference;
  status: 'open' | 'resolved';
  resolutionChoice?: 'keep_a' | 'keep_b' | 'custom';
  resolutionNote?: string;
  previousReqAStatus?: RequirementStatus;
  previousReqBStatus?: RequirementStatus;
  previousReqAUncertainty?: string;
  previousReqBUncertainty?: string;
}

export interface ScopeChange {
  id: string;
  projectId: string;
  code: string;
  title: string;
  description: string;
  sourceQuote: string;
  detectedAt: string;
  impactEstimate: string;
  riskLevel: 'high' | 'medium' | 'low';
  decision: ScopeChangeDecision;
  decisionNote?: string;
  createdRequirementId?: string;
  classification?: 'existing' | 'modified' | 'new_feature' | 'scope_creep';
  potentialConflict?: string;
  relatedRequirementCodes?: string[];
  analysisMode?: AnalysisExecutionMode;
}

export interface AcceptanceCriterion {
  id: string;
  projectId: string;
  code: string;
  requirementId?: string;
  requirementCode?: string;
  given: string;
  when: string;
  then: string;
  verificationMethod: string;
  provenance: SuggestionProvenance;
  approved: boolean;
}

export interface BriefListItem {
  derivedFrom?: 'title' | 'category-title';
  id: string;
  text: string;
  provenance: SuggestionProvenance;
  sourceEvidenceCode?: string;
}

export interface FinalBriefDocument {
  fieldOwners?: Partial<Record<'budget' | 'timeline', string>>;
  overview: string;
  overviewProvenance: SuggestionProvenance;
  objectives: BriefListItem[];
  deliverables: BriefListItem[];
  inScope: BriefListItem[];
  outOfScope: BriefListItem[];
  timeline: string;
  timelineProvenance: SuggestionProvenance;
  budget: string;
  budgetProvenance: SuggestionProvenance;
  dependencies: BriefListItem[];
}

export interface ActivityEvent {
  id: string;
  projectId: string;
  timestamp: string;
  actor: string;
  summary: string;
  targetPage: AppPage;
  kind: 'analysis' | 'clarification' | 'conflict' | 'scope' | 'brief';
}

export interface Project {
  id: string;
  name: string;
  clientName: string;
  domainTag: string;
  createdAt: string;
  isSyntheticFixture: boolean;
  fixtureScenarioKey?: 'bakery' | 'ecommerce' | 'mobile';
  analysisMode?: AnalysisExecutionMode;
  analysisModel?: string;
  sourceMessages: SourceMessage[];
  requirements: Requirement[];
  clarificationQuestions: ClarificationQuestion[];
  clarificationReplies: ClarificationReply[];
  proposedChanges: ProposedChange[];
  approvedBaseline: ApprovedScopeBaseline | null;
  conflicts: Conflict[];
  scopeChanges: ScopeChange[];
  acceptanceCriteria: AcceptanceCriterion[];
  finalBrief: FinalBriefDocument;
  activityLog: ActivityEvent[];
}

export interface ScoreFactor {
  id: string;
  label: string;
  formulaText: string;
  points: number;
  kind: 'positive' | 'penalty';
}

export interface ScopeReadinessCalculation {
  score: number;
  band: 'Ready for Sign-Off' | 'Needs Clarification' | 'High Scope Risk';
  confirmedCount: number;
  unclearCount: number;
  missingCount: number;
  openCriticalCount: number;
  openConflictCount: number;
  pendingCreepCount: number;
  cappedByMissingCritical?: boolean;
  indicatorNote: string;
  factors: ScoreFactor[];
}
