import { reviewCriteria } from './briefReview';
import {
  containsInventedNumericEstimate,
  type Dependency,
  dependencyEdgeKey,
  validEvidence,
} from './dependencyGraph';
import {
  AcceptanceCriterion,
  ActivityEvent,
  AppPage,
  ApprovedScopeBaseline,
  ClarificationReply,
  ClarificationQuestion,
  Conflict,
  FinalBriefDocument,
  Project,
  ProposedChange,
  Requirement,
  RequirementStatus,
  ScopeChangeDecision,
} from '../types/briefready';
import type { ServiceMetadata } from '../services/briefApiService';
import { rankAndDeduplicateQuestions } from './clarificationRanking';
import { createStableId } from './scoring';

export interface TransitionResult {
  project: Project;
  ok: boolean;
  error?: string;
}

export function appendActivityEvent(
  project: Project,
  actor: string,
  summary: string,
  targetPage: AppPage,
  kind: ActivityEvent['kind']
): ActivityEvent[] {
  const event: ActivityEvent = {
    id: createStableId('act'),
    projectId: project.id,
    timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
    actor,
    summary,
    targetPage,
    kind,
  };
  return [event, ...project.activityLog].slice(0, 25);
}

function questionsForReview(project: Project, requirements: Requirement[], target: Requirement) {
  const questions = [...project.clarificationQuestions];
  const active = questions.some(q => q.linkedRequirementIds.includes(target.id) &&
    (q.status === 'open' || project.proposedChanges.some(c => c.questionId === q.id && c.status === 'pending')));
  if (target.status !== 'confirmed' && !active) {
    const number = 1 + Math.max(0, ...questions.map(q => Number(/^Q-(\d+)$/.exec(q.code)?.[1] ?? 0)));
    const question: ClarificationQuestion = {
      id: createStableId('cq'), projectId: project.id, code: 'Q-' + String(number).padStart(2, '0'),
      question: 'What should the agreed scope and acceptance conditions be for "' + target.title + '"?',
      priority: 'high', category: target.category, status: 'open', linkedRequirementIds: [target.id],
      impactExplanation: 'Defines ' + target.code + ' before it can be estimated or included in approved scope.',
    };
    questions.push(question);
  }
  return rankAndDeduplicateQuestions(questions, requirements, project.conflicts);
}

export function applyUpdateRequirement(
  project: Project,
  reqId: string,
  updates: Partial<Pick<Requirement, 'title' | 'description' | 'category' | 'status' | 'uncertaintyReason'>>
): TransitionResult {
  const existing = project.requirements.find((r) => r.id === reqId);
  if (!existing) {
    return { project, ok: false, error: 'Requirement not found.' };
  }

  const claimChanged = (updates.title !== undefined && updates.title.trim() !== existing.title.trim()) ||
    (updates.description !== undefined && updates.description.trim() !== existing.description.trim());
  const nextStatus = claimChanged && (updates.status ?? existing.status) === 'confirmed'
    ? 'unclear' : updates.status ?? existing.status;
  if (nextStatus === 'confirmed' && existing.evidenceRefs.length === 0) {
    return {
      project,
      ok: false,
      error:
        'Cannot mark a requirement as Confirmed without verbatim source or clarification evidence.',
    };
  }

  const updatedReqs = project.requirements.map((req) => {
    if (req.id !== reqId) return req;
    let nextProvenance = req.provenance;
    if (nextStatus === 'confirmed' && req.evidenceRefs.length > 0 && req.provenance === 'manual_unverified') {
      nextProvenance = 'source_backed';
    }
    return {
      ...req,
      ...updates,
      status: nextStatus,
      provenance: claimChanged ? 'manual_unverified' as const : nextProvenance,
      evidenceRefs: claimChanged ? [] : req.evidenceRefs,
      updatedAt: new Date().toISOString(),
    };
  });

  const rerankedQuestions = questionsForReview(project, updatedReqs, updatedReqs.find(r => r.id === reqId)!);

  return {
    ok: true,
    project: {
      ...project,
      requirements: updatedReqs,
      acceptanceCriteria: reviewCriteria(project, updatedReqs),
      dependencies: reviewDependencies(project, updatedReqs),
      clarificationQuestions: rerankedQuestions,
      activityLog: appendActivityEvent(
        project,
        'Requirement Editor',
        `Updated ${existing.code} (${nextStatus}).`,
        'workspace',
        'analysis'
      ),
    },
  };
}

export function applyAddMissingOrUnclearRequirement(
  project: Project,
  input: { title: string; description: string; category: string; status: RequirementStatus }
): TransitionResult {
  if (input.status === 'confirmed') {
    return {
      project,
      ok: false,
      error:
        'Unsupported requirements without source evidence cannot be created as Confirmed. Choose Missing or Unclear.',
    };
  }

  const nextCode = `REQ-${String(project.requirements.length + 1).padStart(2, '0')}`;
  const newReq: Requirement = {
    id: createStableId('req'),
    projectId: project.id,
    code: nextCode,
    title: input.title.trim(),
    description: input.description.trim(),
    category: input.category.trim() || 'General Scope',
    status: input.status,
    provenance: 'synthetic_gap',
    evidenceRefs: [],
    uncertaintyReason: 'Manually logged gap without source message evidence.',
    updatedAt: new Date().toISOString(),
  };

  const nextReqs = [...project.requirements, newReq];
  return {
    ok: true,
    project: {
      ...project,
      requirements: nextReqs,
      clarificationQuestions: questionsForReview(project, nextReqs, newReq),
      activityLog: appendActivityEvent(
        project,
        'Scope Reviewer',
        `Logged ${nextCode} (${input.status}) without source quote.`,
        'workspace',
        'analysis'
      ),
    },
  };
}

export function applyRecordClarificationReply(
  project: Project,
  questionCode: string,
  questionId: string,
  reply: ClarificationReply,
  proposedChange: ProposedChange,
  meta: ServiceMetadata
): Project {
  const targetReq = project.requirements.find((r) => r.id === proposedChange.requirementId);
  const enrichedChange: ProposedChange = {
    ...proposedChange,
    baseRequirementUpdatedAt: proposedChange.baseRequirementUpdatedAt ?? targetReq?.updatedAt,
  };

  const updatedQuestions = project.clarificationQuestions.map((q) =>
    q.id === questionId ? { ...q, status: 'answered' as const } : q
  );

  return {
    ...project,
    clarificationReplies: [reply, ...project.clarificationReplies],
    proposedChanges: [enrichedChange, ...project.proposedChanges],
    clarificationQuestions: rankAndDeduplicateQuestions(
      updatedQuestions,
      project.requirements,
      project.conflicts
    ),
    activityLog: appendActivityEvent(
      project,
      meta.mode === 'gemini_live'
        ? `Clarification Engine (${meta.model ?? 'Gemini'})`
        : 'Clarification Engine (Fallback)',
      `Generated diff proposal for ${questionCode} -> ${proposedChange.requirementCode}.`,
      'clarifications',
      'clarification'
    ),
  };
}

export function applyAcceptProposedChange(project: Project, changeId: string): TransitionResult {
  const change = project.proposedChanges.find((c) => c.id === changeId);
  if (!change) {
    return { project, ok: false, error: 'Clarification diff not found.' };
  }
  if (change.status !== 'pending') {
    return {
      project,
      ok: false,
      error: `Cannot accept diff ${change.requirementCode}: its current status is "${change.status}".`,
    };
  }

  const targetReq = project.requirements.find((r) => r.id === change.requirementId);
  if (!targetReq) {
    return { project, ok: false, error: 'Target requirement for this diff no longer exists.' };
  }

  // Reject stale proposals if the target requirement was modified after diff generation
  const updatedAtChanged =
    Boolean(change.baseRequirementUpdatedAt) &&
    targetReq.updatedAt !== change.baseRequirementUpdatedAt;
  const snapshotChanged =
    targetReq.title !== change.before.title ||
    targetReq.category !== change.before.category ||
    targetReq.status !== change.before.status ||
    targetReq.description !== change.before.description;

  const commercialChanged =
    (change.briefFieldUpdates.budget && change.previousBriefFieldValues.budget !== project.finalBrief.budget) ||
    (change.briefFieldUpdates.timeline && change.previousBriefFieldValues.timeline !== project.finalBrief.timeline);
  if (updatedAtChanged || snapshotChanged || commercialChanged) {
    return {
      project,
      ok: false,
      error: `Stale clarification proposal for ${change.requirementCode}: requirement state changed since diff generation. Reject and regenerate the diff.`,
    };
  }

  const reply = project.clarificationReplies.find((item) => item.id === change.replyId);
  const quoteStart = reply?.replyText.indexOf(change.newEvidenceQuote) ?? -1;
  if (!change.newEvidenceQuote.trim() || quoteStart < 0) {
    return { project, ok: false, error: 'This proposal has no matching clarification evidence.' };
  }

  const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const nowIso = new Date().toISOString();

  const updatedReqs = project.requirements.map((req) => {
    if (req.id !== change.requirementId) return req;
    const clarificationEvidence = {
      id: createStableId('ev'),
      sourceMessageId: 'clarification_reply_' + change.replyId,
      quote: change.newEvidenceQuote,
      startOffset: quoteStart,
      endOffset: quoteStart + change.newEvidenceQuote.length,
      confidenceLabel: 'clarification_quote' as const,
    };
    return {
      ...req,
      title: change.after.title,
      description: change.after.description,
      status: change.after.status,
      category: change.after.category,
      uncertaintyReason: change.after.uncertaintyReason,
      provenance: 'clarification_backed' as const,
      evidenceRefs: [...req.evidenceRefs, clarificationEvidence],
      updatedAt: nowIso,
    };
  });

  const updatedBrief = { ...project.finalBrief, fieldOwners: { ...project.finalBrief.fieldOwners } };
  for (const field of ['budget', 'timeline'] as const) {
    if (change.briefFieldUpdates[field]) updatedBrief.fieldOwners[field] = change.id;
  }
  if (change.briefFieldUpdates.budget) {
    updatedBrief.budget = change.briefFieldUpdates.budget;
    updatedBrief.budgetProvenance = 'source_backed';
  }
  if (change.briefFieldUpdates.timeline) {
    updatedBrief.timeline = change.briefFieldUpdates.timeline;
    updatedBrief.timelineProvenance = 'source_backed';
  }
  if (change.briefFieldUpdates.outOfScope) {
    updatedBrief.outOfScope = [
      ...updatedBrief.outOfScope,
      ...change.briefFieldUpdates.outOfScope,
    ];
  }

  let nextConflicts = project.conflicts;
  let createdConflictId = change.createdConflictId;
  if (change.contradictsOriginal && !createdConflictId) {
    createdConflictId = createStableId('conf');
    const origEv = targetReq.evidenceRefs[0] ?? {
      id: createStableId('ev'),
      sourceMessageId: project.sourceMessages[0]?.id ?? 'src_1',
      quote: targetReq.description,
      startOffset: 0,
      endOffset: targetReq.description.length,
      confidenceLabel: 'inferred_gap' as const,
    };
    const conflictEntry: Conflict = {
      id: createdConflictId,
      projectId: project.id,
      code: `CONF-${String(project.conflicts.length + 1).padStart(2, '0')}`,
      title: `Clarification reply contradicts ${targetReq.code}`,
      severity: 'high',
      explanation:
        change.contradictionNote ||
        `Client clarification reply reverses or contradicts the earlier statement for ${targetReq.code}.`,
      alternatives: { original: targetReq, proposed: updatedReqs.find(r => r.id === targetReq.id)! },
      requirementAId: targetReq.id,
      requirementBId: targetReq.id,
      evidenceA: origEv,
      evidenceB: {
        id: createStableId('ev'),
        sourceMessageId: 'clarification_reply_' + change.replyId,
        quote: change.newEvidenceQuote,
        startOffset: quoteStart,
        endOffset: quoteStart + change.newEvidenceQuote.length,
        confidenceLabel: 'clarification_quote',
      },
      status: 'open',
    };
    nextConflicts = [conflictEntry, ...project.conflicts];
  }

  const nextQuestions = rankAndDeduplicateQuestions(
    project.clarificationQuestions.map((q) =>
      q.id === change.questionId ? { ...q, status: 'applied' as const } : q
    ),
    updatedReqs,
    nextConflicts
  );

  return {
    ok: true,
    project: {
      ...project,
      requirements: updatedReqs,
      acceptanceCriteria: reviewCriteria(project, updatedReqs),
      finalBrief: updatedBrief,
      conflicts: nextConflicts,
      clarificationQuestions: nextQuestions,
      proposedChanges: project.proposedChanges.map((c) =>
        c.id === changeId
          ? {
              ...c, status: 'accepted', resolvedAt: now, acceptedRequirementUpdatedAt: nowIso, createdConflictId,
              previousFieldOwners: { ...project.finalBrief.fieldOwners },
              priorBriefProvenance: {
                budgetProvenance: project.finalBrief.budgetProvenance,
                timelineProvenance: project.finalBrief.timelineProvenance,
              },
            }
          : c
      ),
      activityLog: appendActivityEvent(
        project,
        'Clarification Diff Engine',
        `Accepted diff for ${change.requirementCode} (${change.before.status} -> ${change.after.status}).`,
        'clarifications',
        'clarification'
      ),
    },
  };
}

export function applyRejectProposedChange(project: Project, changeId: string): TransitionResult {
  const change = project.proposedChanges.find((c) => c.id === changeId);
  if (!change || change.status !== 'pending') {
    return { project, ok: false, error: 'Only pending clarification diffs can be rejected.' };
  }

  const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const nextQuestions = rankAndDeduplicateQuestions(
    project.clarificationQuestions.map((q) =>
      q.id === change.questionId ? { ...q, status: 'open' as const } : q
    ),
    project.requirements,
    project.conflicts
  );

  return {
    ok: true,
    project: {
      ...project,
      clarificationQuestions: nextQuestions,
      proposedChanges: project.proposedChanges.map((c) =>
        c.id === changeId ? { ...c, status: 'rejected', resolvedAt: now } : c
      ),
      activityLog: appendActivityEvent(
        project,
        'Human Reviewer',
        `Rejected proposed clarification diff for ${change.requirementCode}.`,
        'clarifications',
        'clarification'
      ),
    },
  };
}

export function applyUndoProposedChange(project: Project, changeId: string): TransitionResult {
  const change = project.proposedChanges.find((c) => c.id === changeId);
  if (!change || (change.status !== 'accepted' && change.status !== 'rejected')) {
    return { project, ok: false, error: 'No decision to undo on this clarification diff.' };
  }

  if (change.status === 'accepted' && change.acceptedRequirementUpdatedAt) {
    const current = project.requirements.find((r) => r.id === change.requirementId);
    const overwritten = (['budget', 'timeline'] as const).some(field =>
      change.briefFieldUpdates[field] && project.finalBrief.fieldOwners?.[field] !== change.id);
    if (overwritten || current?.updatedAt !== change.acceptedRequirementUpdatedAt ||
        (change.briefFieldUpdates.budget && change.briefFieldUpdates.budget !== project.finalBrief.budget) ||
        (change.briefFieldUpdates.timeline && change.briefFieldUpdates.timeline !== project.finalBrief.timeline)) {
      return { project, ok: false, error: 'A later edit overlaps this decision. Review the current brief before reverting.' };
    }
  }
  const revertedReqs =
    change.status === 'accepted'
      ? project.requirements.map((req) => {
          if (req.id !== change.requirementId) return req;
          const remainingEv = req.evidenceRefs.filter(
            (ev) => ev.sourceMessageId !== 'clarification_reply_' + change.replyId
          );
          const nextProvenance = remainingEv.some((ev) => ev.confidenceLabel === 'exact_quote')
            ? ('source_backed' as const)
            : remainingEv.some((ev) => ev.confidenceLabel === 'clarification_quote')
            ? ('clarification_backed' as const)
            : ('synthetic_gap' as const);
          return {
            ...req,
            title: change.before.title,
            description: change.before.description,
            status: change.before.status,
            category: change.before.category,
            uncertaintyReason: change.before.uncertaintyReason,
            evidenceRefs: remainingEv,
            provenance: nextProvenance,
            updatedAt: change.baseRequirementUpdatedAt ?? new Date().toISOString(),
          };
        })
      : project.requirements;

  const restoredBrief = { ...project.finalBrief, fieldOwners: { ...project.finalBrief.fieldOwners } };
  for (const field of ['budget', 'timeline'] as const) {
    if (change.status === 'accepted' && change.briefFieldUpdates[field]) {
      restoredBrief.fieldOwners[field] = change.previousFieldOwners?.[field];
    }
  }
  if (change.status === 'accepted') {
    if (change.briefFieldUpdates.budget && change.previousBriefFieldValues.budget !== undefined) {
      restoredBrief.budget = change.previousBriefFieldValues.budget;
      if (change.priorBriefProvenance) {
        restoredBrief.budgetProvenance = change.priorBriefProvenance.budgetProvenance;
      } else if (/pending/i.test(restoredBrief.budget)) {
        restoredBrief.budgetProvenance = 'synthetic_suggestion';
      }
    }
    if (change.briefFieldUpdates.timeline && change.previousBriefFieldValues.timeline !== undefined) {
      restoredBrief.timeline = change.previousBriefFieldValues.timeline;
      if (change.priorBriefProvenance) {
        restoredBrief.timelineProvenance = change.priorBriefProvenance.timelineProvenance;
      } else if (/pending/i.test(restoredBrief.timeline)) {
        restoredBrief.timelineProvenance = 'synthetic_suggestion';
      }
    }
    if (change.briefFieldUpdates.outOfScope) {
      const addedIds = new Set(change.briefFieldUpdates.outOfScope.map(item => item.id));
      restoredBrief.outOfScope = restoredBrief.outOfScope.filter(item => !addedIds.has(item.id));
    }
  }

  const nextConflicts =
    change.status === 'accepted' && change.createdConflictId
      ? project.conflicts.filter((c) => c.id !== change.createdConflictId)
      : project.conflicts;

  const nextQuestions = rankAndDeduplicateQuestions(
    project.clarificationQuestions.map((q) =>
      q.id === change.questionId ? { ...q, status: 'answered' as const } : q
    ),
    revertedReqs,
    nextConflicts
  );

  return {
    ok: true,
    project: {
      ...project,
      requirements: revertedReqs,
      acceptanceCriteria: reviewCriteria(project, revertedReqs),
      dependencies: reviewDependencies(project, revertedReqs),
      finalBrief: restoredBrief,
      conflicts: nextConflicts,
      clarificationQuestions: nextQuestions,
      proposedChanges: project.proposedChanges.map((c) =>
        c.id === changeId
          ? { ...c, status: 'pending', resolvedAt: undefined, createdConflictId: undefined }
          : c
      ),
      activityLog: appendActivityEvent(
        project,
        'Human Reviewer',
        `Undid diff decision on ${change.requirementCode}; restored prior state.`,
        'clarifications',
        'clarification'
      ),
    },
  };
}

export function applyResolveConflict(
  project: Project,
  conflictId: string,
  choice: 'keep_a' | 'keep_b' | 'custom',
  resolutionNote: string
): TransitionResult {
  const conflict = project.conflicts.find((c) => c.id === conflictId);
  if (!conflict || conflict.status === 'resolved') {
    return { project, ok: false, error: 'Conflict not found or already resolved.' };
  }

  const reqA = project.requirements.find((r) => r.id === conflict.requirementAId);
  const reqB = project.requirements.find((r) => r.id === conflict.requirementBId);
  const nowIso = new Date().toISOString();

  const updatedReqs = project.requirements.map((r) => {
    if (conflict.alternatives && r.id === conflict.requirementAId && choice !== 'custom') {
      const selected = choice === 'keep_a' ? conflict.alternatives.original : conflict.alternatives.proposed;
      return { ...selected, status: selected.evidenceRefs.length ? 'confirmed' as const : selected.status,
        uncertaintyReason: undefined, updatedAt: nowIso };
    }
    if (choice === 'keep_a') {
      if (r.id === conflict.requirementAId) {
        return {
          ...r,
          status: r.evidenceRefs.length > 0 ? ('confirmed' as const) : r.status,
          uncertaintyReason: undefined,
          updatedAt: nowIso,
        };
      }
      if (r.id === conflict.requirementBId) {
        return {
          ...r,
          status: 'unclear' as const,
          uncertaintyReason: `Superseded in ${conflict.code}: ${resolutionNote}`,
          updatedAt: nowIso,
        };
      }
    }
    if (choice === 'keep_b') {
      if (r.id === conflict.requirementBId) {
        return {
          ...r,
          status: r.evidenceRefs.length > 0 ? ('confirmed' as const) : r.status,
          uncertaintyReason: undefined,
          updatedAt: nowIso,
        };
      }
      if (r.id === conflict.requirementAId) {
        return {
          ...r,
          status: 'unclear' as const,
          uncertaintyReason: `Superseded in ${conflict.code}: ${resolutionNote}`,
          updatedAt: nowIso,
        };
      }
    }
    return r;
  });

  const nextConflicts = project.conflicts.map((c) =>
    c.id === conflictId
      ? {
          ...c,
          status: 'resolved' as const,
          resolutionChoice: choice,
          resolutionNote,
          resolutionBefore: [reqA, reqB].filter((r): r is Requirement => !!r),
          resolutionAfter: updatedReqs.filter(r => r.id === reqA?.id || r.id === reqB?.id),
          previousReqAStatus: reqA?.status,
          previousReqBStatus: reqB?.status,
          previousReqAUncertainty: reqA?.uncertaintyReason,
          previousReqBUncertainty: reqB?.uncertaintyReason,
        }
      : c
  );

  const nextQuestions = rankAndDeduplicateQuestions(
    project.clarificationQuestions,
    updatedReqs,
    nextConflicts
  );

  return {
    ok: true,
    project: {
      ...project,
      requirements: updatedReqs,
      acceptanceCriteria: reviewCriteria(project, updatedReqs),
      dependencies: reviewDependencies(project, updatedReqs),
      conflicts: nextConflicts,
      clarificationQuestions: nextQuestions,
      activityLog: appendActivityEvent(
        project,
        'Conflict Resolution',
        `Resolved ${conflict.code} (${
          choice === 'keep_a'
            ? 'Kept Option A'
            : choice === 'keep_b'
            ? 'Kept Option B'
            : 'Custom compromise'
        }).`,
        'risk-monitor',
        'conflict'
      ),
    },
  };
}

export function applyReopenConflict(project: Project, conflictId: string): TransitionResult {
  const conflict = project.conflicts.find((c) => c.id === conflictId);
  if (!conflict || conflict.status !== 'resolved') {
    return { project, ok: false, error: 'Conflict is not currently resolved.' };
  }

  if (conflict.resolutionAfter?.some(snapshot =>
    JSON.stringify(project.requirements.find(r => r.id === snapshot.id)) !== JSON.stringify(snapshot))) {
    return { project, ok: false, error: 'A later decision changed a requirement in this conflict.' };
  }
  const nowIso = new Date().toISOString();
  const updatedReqs = project.requirements.map((r) => {
    if (conflict.resolutionChoice === 'custom') return r;
    const original = conflict.resolutionBefore?.find(snapshot => snapshot.id === r.id);
    if (original) return original;
    if (r.id === conflict.requirementAId && conflict.previousReqAStatus) {
      return {
        ...r,
        status: conflict.previousReqAStatus,
        uncertaintyReason: conflict.previousReqAUncertainty,
        updatedAt: nowIso,
      };
    }
    if (r.id === conflict.requirementBId && conflict.previousReqBStatus) {
      return {
        ...r,
        status: conflict.previousReqBStatus,
        uncertaintyReason: conflict.previousReqBUncertainty,
        updatedAt: nowIso,
      };
    }
    return r;
  });

  const nextConflicts = project.conflicts.map((c) =>
    c.id === conflictId
      ? {
          ...c,
          status: 'open' as const,
          resolutionChoice: undefined,
          resolutionNote: undefined,
        }
      : c
  );

  const nextQuestions = rankAndDeduplicateQuestions(
    project.clarificationQuestions,
    updatedReqs,
    nextConflicts
  );

  return {
    ok: true,
    project: {
      ...project,
      requirements: updatedReqs,
      acceptanceCriteria: reviewCriteria(project, updatedReqs),
      dependencies: reviewDependencies(project, updatedReqs),
      conflicts: nextConflicts,
      clarificationQuestions: nextQuestions,
      activityLog: appendActivityEvent(
        project,
        'Conflict Resolution',
        `Re-opened ${conflict.code} for further review.`,
        'risk-monitor',
        'conflict'
      ),
    },
  };
}

export function scopeSnapshot({ id, code, title, description, category, status }: Requirement) {
  return { id, code, title, description, category, status };
}

export function applyLockScopeBaseline(project: Project, summary?: string): Project {
  const confirmedIds = project.requirements
    .filter((r) => r.status === 'confirmed' && r.evidenceRefs.length > 0)
    .map((r) => r.id);
  const versionNum = project.approvedBaseline
    ? `v1.${Number(project.approvedBaseline.version.split('.')[1]?.replace(/\D/g, '') || 0) + 1}`
    : 'v1.0';
  const baseline: ApprovedScopeBaseline = {
    id: createStableId('base'),
    projectId: project.id,
    version: versionNum,
    lockedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
    approvedBy: 'Product Lead (Human Approval)',
    approvedRequirementIds: confirmedIds,
    approvedRequirements: project.requirements.filter(r => confirmedIds.includes(r.id)).map(scopeSnapshot),
    baselineBudget: project.finalBrief.budget,
    baselineTimeline: project.finalBrief.timeline,
    summary:
      summary?.trim() ||
      `Locked ${confirmedIds.length} verified confirmed requirements into ${versionNum} baseline.`,
  };

  return {
    ...project,
    approvedBaseline: baseline,
    activityLog: appendActivityEvent(
      project,
      'Baseline Control',
      `Locked Approved Scope Baseline ${versionNum} (${confirmedIds.length} confirmed items).`,
      'risk-monitor',
      'scope'
    ),
  };
}

export function applyDecideScopeChange(
  project: Project,
  scopeChangeId: string,
  decision: ScopeChangeDecision,
  note?: string
): TransitionResult {
  const target = project.scopeChanges.find((s) => s.id === scopeChangeId);
  if (!target || target.decision !== 'pending') {
    return { project, ok: false, error: 'Scope change is missing or already decided.' };
  }

  let nextReqs = project.requirements;
  let createdReqId = target.createdRequirementId;
  let nextBrief = project.finalBrief;

  if (decision === 'approved' && !createdReqId) {
    createdReqId = createStableId('req');
    const code = `REQ-${String(project.requirements.length + 1).padStart(2, '0')}`;
    nextReqs = [
      ...project.requirements,
      {
        id: createdReqId,
        projectId: project.id,
        code,
        title: target.title,
        description: target.description,
        category: 'Approved Scope Change',
        status: 'confirmed',
        provenance: 'clarification_backed',
        evidenceRefs: [
          {
            id: createStableId('ev'),
            sourceMessageId: 'scope_change_' + target.id,
            quote: target.sourceQuote,
            startOffset: 0,
            endOffset: target.sourceQuote.length,
            confidenceLabel: 'clarification_quote',
          },
        ],
        updatedAt: new Date().toISOString(),
      },
    ];
    nextBrief = {
      ...nextBrief,
      inScope: [
        ...nextBrief.inScope,
        {
          id: `sc_in_${target.id}`,
          sourceEvidenceCode: code,
          text: `${target.title} (Approved via ${target.code})`,
          provenance: 'source_backed',
        },
      ],
    };
  } else if (decision === 'deferred') {
    nextBrief = {
      ...nextBrief,
      outOfScope: [
        ...nextBrief.outOfScope,
        {
          id: `sc_out_${target.id}`,
          text: `Deferred to Phase 2 (${target.code}): ${target.title}`,
          provenance: 'source_backed',
        },
      ],
    };
  }

  return {
    ok: true,
    project: {
      ...project,
      requirements: nextReqs,
      finalBrief: nextBrief,
      scopeChanges: project.scopeChanges.map((s) =>
        s.id === scopeChangeId
          ? { ...s, decision, decisionNote: note, createdRequirementId: createdReqId }
          : s
      ),
      activityLog: appendActivityEvent(
        project,
        'Human Scope Review',
        `Marked ${target.code} as ${decision.toUpperCase()}.`,
        'risk-monitor',
        'scope'
      ),
    },
  };
}

export function applyUndoScopeChangeDecision(
  project: Project,
  scopeChangeId: string
): TransitionResult {
  const target = project.scopeChanges.find((s) => s.id === scopeChangeId);
  if (!target || target.decision === 'pending') {
    return { project, ok: false, error: 'No scope decision to revert.' };
  }

  if (target.createdRequirementId && project.approvedBaseline?.approvedRequirementIds.includes(target.createdRequirementId)) {
    return { project, ok: false, error: 'The locked baseline includes this approved requirement.' };
  }
  const filteredReqs = target.createdRequirementId
    ? project.requirements.filter((r) => r.id !== target.createdRequirementId)
    : project.requirements;

  const filteredBrief: FinalBriefDocument = {
    ...project.finalBrief,
    inScope: project.finalBrief.inScope.filter(
      (item) =>
        item.id !== `sc_in_${target.id}`
    ),
    outOfScope: project.finalBrief.outOfScope.filter(
      (item) =>
        item.id !== `sc_out_${target.id}`
    ),
  };

  return {
    ok: true,
    project: {
      ...project,
      requirements: filteredReqs,
      acceptanceCriteria: reviewCriteria(project, filteredReqs),
      dependencies: reviewDependencies(project, filteredReqs),
      finalBrief: filteredBrief,
      scopeChanges: project.scopeChanges.map((s) =>
        s.id === scopeChangeId
          ? { ...s, decision: 'pending', decisionNote: undefined, createdRequirementId: undefined }
          : s
      ),
      activityLog: appendActivityEvent(
        project,
        'Human Scope Review',
        `Reverted decision on ${target.code} back to Pending Review.`,
        'risk-monitor',
        'scope'
      ),
    },
  };
}

export function applyRemoveAcceptanceCriterion(project: Project, criterionId: string): Project {
  const target = project.acceptanceCriteria.find((ac) => ac.id === criterionId);
  if (!target) return project;
  return {
    ...project,
    acceptanceCriteria: project.acceptanceCriteria.filter((ac) => ac.id !== criterionId),
    activityLog: appendActivityEvent(
      project,
      'Acceptance Reviewer',
      `Removed acceptance criterion ${target.code}.`,
      'final-brief',
      'brief'
    ),
  };
}

export function nextCriterionNumber(criteria: AcceptanceCriterion[]) {
  return criteria.reduce((highest, item) => Math.max(highest, Number(/^AC-(\d+)$/.exec(item.code)?.[1] ?? 0)), 0) + 1;
}

export function reviewDependencies(project: Project, requirements: Requirement[]): Dependency[] | undefined {
  if (!project.dependencies) return undefined;
  const candidateProject: Project = { ...project, requirements };
  const reqById = new Map(requirements.map((r) => [r.id, r]));
  return project.dependencies.map((edge) => {
    if (edge.status !== 'approved') return edge;
    const fromReq = reqById.get(edge.from);
    const toReq = reqById.get(edge.to);
    if (
      fromReq?.status === 'confirmed' &&
      toReq?.status === 'confirmed' &&
      validEvidence(candidateProject, edge.from, edge.to, edge.evidence)
    ) {
      return edge;
    }
    return { ...edge, status: 'proposed', reviewedAt: undefined, reviewedBy: undefined };
  });
}

export function applyProposeDependency(
  project: Project,
  input: {
    spaceId: string;
    from: string;
    to: string;
    kind: Dependency['kind'];
    explanation: string;
    uncertainty: string;
    evidence: string;
    origin: Dependency['origin'];
  }
): TransitionResult {
  const spaceId = input.spaceId.trim();
  if (!spaceId) {
    return { project, ok: false, error: 'Project scope identifier is missing.' };
  }
  if (input.from === input.to) {
    return { project, ok: false, error: 'A requirement cannot depend on itself.' };
  }
  const fromReq = project.requirements.find((r) => r.id === input.from);
  const toReq = project.requirements.find((r) => r.id === input.to);
  if (!fromReq || !toReq) {
    return { project, ok: false, error: 'Both source and target requirements must exist in the workspace.' };
  }

  const explanation = input.explanation.trim();
  const uncertainty = input.uncertainty.trim();
  const evidence = input.evidence.trim();
  if (!explanation || !uncertainty) {
    return { project, ok: false, error: 'Explanation and uncertainty notes are required.' };
  }

  const allowedContext = [
    fromReq.title,
    fromReq.description,
    toReq.title,
    toReq.description,
    evidence,
  ];
  if (
    containsInventedNumericEstimate(explanation, allowedContext) ||
    containsInventedNumericEstimate(uncertainty, allowedContext)
  ) {
    return {
      project,
      ok: false,
      error: 'Dependency descriptions must not invent cost, effort, or schedule estimates.',
    };
  }

  if (!validEvidence(project, input.from, input.to, evidence)) {
    return {
      project,
      ok: false,
      error: 'Dependency requires an exact verbatim evidence quote from one of the linked requirements.',
    };
  }

  const existing = project.dependencies ?? [];
  const key = dependencyEdgeKey(spaceId, input.from, input.to);
  if (existing.some((edge) => dependencyEdgeKey(edge.spaceId, edge.from, edge.to) === key)) {
    return {
      project,
      ok: false,
      error: `A dependency from ${fromReq.code} to ${toReq.code} already exists.`,
    };
  }

  const created: Dependency = {
    spaceId,
    from: input.from,
    to: input.to,
    kind: input.kind,
    explanation,
    uncertainty,
    evidence,
    origin: input.origin,
    status: 'proposed',
    createdAt: new Date().toISOString(),
  };

  return {
    ok: true,
    project: {
      ...project,
      dependencies: [...existing, created],
      activityLog: appendActivityEvent(
        project,
        input.origin === 'manual' ? 'Dependency Editor' : 'ImpactGraph AI',
        `Proposed ${input.kind} dependency ${fromReq.code} -> ${toReq.code} (awaiting approval).`,
        'workspace',
        'analysis'
      ),
    },
  };
}

export function applyAddSuggestedDependencies(
  project: Project,
  spaceId: string,
  suggestions: Dependency[],
  actorLabel = 'ImpactGraph AI'
): TransitionResult & { addedCount: number } {
  const existing = project.dependencies ?? [];
  const seen = new Set(existing.map((edge) => dependencyEdgeKey(edge.spaceId, edge.from, edge.to)));
  const additions: Dependency[] = [];

  for (const item of suggestions) {
    if (item.spaceId !== spaceId || item.from === item.to) continue;
    const key = dependencyEdgeKey(spaceId, item.from, item.to);
    if (seen.has(key)) continue;
    if (!validEvidence(project, item.from, item.to, item.evidence)) continue;
    const fromReq = project.requirements.find((r) => r.id === item.from);
    const toReq = project.requirements.find((r) => r.id === item.to);
    if (!fromReq || !toReq) continue;
    seen.add(key);
    additions.push({
      ...item,
      status: 'proposed',
      createdAt: item.createdAt ?? new Date().toISOString(),
    });
  }

  if (additions.length === 0) {
    return {
      project,
      ok: false,
      addedCount: 0,
      error: 'No new evidence-backed dependency suggestions were found for the current requirements.',
    };
  }

  return {
    ok: true,
    addedCount: additions.length,
    project: {
      ...project,
      dependencies: [...existing, ...additions],
      activityLog: appendActivityEvent(
        project,
        actorLabel,
        `Added ${additions.length} evidence-backed dependency suggestion(s) for human review.`,
        'workspace',
        'analysis'
      ),
    },
  };
}

export function applyDecideDependency(
  project: Project,
  spaceId: string,
  from: string,
  to: string,
  decision: 'approved' | 'rejected',
  actor = 'Project Manager'
): TransitionResult {
  const existing = project.dependencies ?? [];
  const target = existing.find((edge) => edge.spaceId === spaceId && edge.from === from && edge.to === to);
  if (!target) {
    return { project, ok: false, error: 'Dependency relationship not found in this workspace.' };
  }

  const fromReq = project.requirements.find((r) => r.id === from);
  const toReq = project.requirements.find((r) => r.id === to);
  if (!fromReq || !toReq) {
    return { project, ok: false, error: 'Referenced requirements are missing from this workspace.' };
  }

  if (decision === 'approved') {
    if (fromReq.status !== 'confirmed' || toReq.status !== 'confirmed') {
      return {
        project,
        ok: false,
        error: `Cannot approve ${fromReq.code} -> ${toReq.code}: both requirements must be Confirmed first.`,
      };
    }
    if (!validEvidence(project, from, to, target.evidence)) {
      return {
        project,
        ok: false,
        error: `Cannot approve ${fromReq.code} -> ${toReq.code}: evidence quote could not be verified.`,
      };
    }
  }

  const nowIso = new Date().toISOString();
  return {
    ok: true,
    project: {
      ...project,
      dependencies: existing.map((edge) =>
        edge.spaceId === spaceId && edge.from === from && edge.to === to
          ? { ...edge, status: decision, reviewedAt: nowIso, reviewedBy: actor }
          : edge
      ),
      activityLog: appendActivityEvent(
        project,
        actor,
        `${decision === 'approved' ? 'Approved' : 'Rejected'} dependency ${fromReq.code} -> ${toReq.code}.`,
        'workspace',
        'analysis'
      ),
    },
  };
}

export function applyRemoveDependency(
  project: Project,
  spaceId: string,
  from: string,
  to: string
): TransitionResult {
  const existing = project.dependencies ?? [];
  const target = existing.find((edge) => edge.spaceId === spaceId && edge.from === from && edge.to === to);
  if (!target) {
    return { project, ok: false, error: 'Dependency relationship not found.' };
  }
  const fromCode = project.requirements.find((r) => r.id === from)?.code ?? from;
  const toCode = project.requirements.find((r) => r.id === to)?.code ?? to;
  return {
    ok: true,
    project: {
      ...project,
      dependencies: existing.filter((edge) => !(edge.spaceId === spaceId && edge.from === from && edge.to === to)),
      activityLog: appendActivityEvent(
        project,
        'Dependency Editor',
        `Removed dependency ${fromCode} -> ${toCode}.`,
        'workspace',
        'analysis'
      ),
    },
  };
}
