import { Project, ScopeReadinessCalculation, ScoreFactor } from '../types/briefready';

export const SCOPE_READINESS_INDICATOR_NOTE =
  'Requirements completeness indicator based on verified evidence — not a guarantee of project delivery.';

/**
 * Transparent deterministic Scope Readiness Score (0-100):
 * - Positive factors (max 100):
 *   1. Evidence-Backed Confirmed Coverage: (evidenceBackedConfirmed / total) * 70
 *      (Manual unverified confirmations earn 0 confirmed coverage credit.)
 *   2. Specification Clarity Index: ((evidenceBackedConfirmed + 0.4 * unclear) / total) * 15
 *   3. Approved Scope Baseline Bonus: +15 if baseline locked
 * - Penalty factors:
 *   4. Missing Information Penalty: -6 per missing requirement
 *   5. Unanswered Clarification Blockers: -8 per open critical question, -3 per open high question
 *   6. Unresolved Requirement Conflicts: -10 per open conflict
 *   7. Unreviewed Scope Creep Requests: -7 per pending scope change
 * - Readiness Band Guardrail:
 *   Any missing requirement, open critical blocker, open conflict, or pending scope creep caps
 *   the score at 69 max and prevents "Ready for Sign-Off" classification.
 */
export function calculateScopeReadiness(project: Project): ScopeReadinessCalculation {
  const totalReqs = project.requirements.length;
  const confirmedCount = project.requirements.filter((r) => r.status === 'confirmed').length;
  const unclearCount = project.requirements.filter((r) => r.status === 'unclear').length;
  const missingCount = project.requirements.filter((r) => r.status === 'missing').length;

  const openCriticalCount = project.clarificationQuestions.filter(
    (q) => q.priority === 'critical' && (q.status === 'open' || (q.status === 'answered' &&
      project.proposedChanges.some(c => c.questionId === q.id && c.status === 'pending')))
  ).length;
  const openHighCount = project.clarificationQuestions.filter(
    (q) => q.status === 'open' && q.priority === 'high'
  ).length;
  const openConflictCount = project.conflicts.filter((c) => c.status === 'open').length;
  const pendingCreepCount = project.scopeChanges.filter((s) => s.decision === 'pending').length;

  const factors: ScoreFactor[] = [];

  if (totalReqs === 0) {
    return {
      score: 0,
      band: 'High Scope Risk',
      confirmedCount: 0,
      unclearCount: 0,
      missingCount: 0,
      openCriticalCount,
      openConflictCount,
      pendingCreepCount,
      cappedByMissingCritical: true,
      indicatorNote: SCOPE_READINESS_INDICATOR_NOTE,
      factors: [
        {
          id: 'empty',
          label: 'No analyzed requirements',
          formulaText: '0 requirements found',
          points: 0,
          kind: 'penalty',
        },
      ],
    };
  }

  // 1. Evidence-Backed Confirmed Coverage (up to 70 pts; unverified claims earn 0)
  const evidenceBackedConfirmed = project.requirements.filter(
    (r) =>
      r.status === 'confirmed' &&
      r.provenance !== 'manual_unverified' &&
      r.evidenceRefs.length > 0
  ).length;
  const unverifiedConfirmed = confirmedCount - evidenceBackedConfirmed;

  const confirmedPoints = Math.round((evidenceBackedConfirmed / totalReqs) * 70);
  factors.push({
    id: 'confirmed-coverage',
    label: 'Confirmed Requirement Coverage',
    formulaText:
      unverifiedConfirmed > 0
        ? `${evidenceBackedConfirmed} evidence-backed (${unverifiedConfirmed} unverified excluded) / ${totalReqs} total`
        : `${evidenceBackedConfirmed} evidence-backed / ${totalReqs} total`,
    points: confirmedPoints,
    kind: 'positive',
  });

  // 2. Partial Clarity Credit (up to 15 pts)
  const clarityPoints = Math.round(
    ((evidenceBackedConfirmed + unclearCount * 0.4) / totalReqs) * 15
  );
  factors.push({
    id: 'clarity-index',
    label: 'Specification Clarity Index',
    formulaText: `(${evidenceBackedConfirmed} confirmed + 0.4 × ${unclearCount} unclear) / ${totalReqs}`,
    points: clarityPoints,
    kind: 'positive',
  });

  // 3. Scope Baseline Locked Bonus (+15 pts)
  const baselinePoints = project.approvedBaseline ? 15 : 0;
  factors.push({
    id: 'baseline-bonus',
    label: 'Approved Scope Baseline',
    formulaText: project.approvedBaseline
      ? `Baseline ${project.approvedBaseline.version} locked`
      : 'No baseline locked yet',
    points: baselinePoints,
    kind: 'positive',
  });

  // Penalties
  const missingPenalty = missingCount * 6;
  if (missingPenalty > 0) {
    factors.push({
      id: 'missing-penalty',
      label: 'Missing Information Penalty',
      formulaText: `${missingCount} missing items × -6 pts`,
      points: -missingPenalty,
      kind: 'penalty',
    });
  }

  const blockerPenalty = openCriticalCount * 8 + openHighCount * 3;
  if (blockerPenalty > 0) {
    factors.push({
      id: 'blocker-penalty',
      label: 'Unanswered Clarification Blockers',
      formulaText: `${openCriticalCount} critical × -8, ${openHighCount} high × -3`,
      points: -blockerPenalty,
      kind: 'penalty',
    });
  }

  const conflictPenalty = openConflictCount * 10;
  if (conflictPenalty > 0) {
    factors.push({
      id: 'conflict-penalty',
      label: 'Unresolved Requirement Conflicts',
      formulaText: `${openConflictCount} open conflicts × -10 pts`,
      points: -conflictPenalty,
      kind: 'penalty',
    });
  }

  const creepPenalty = pendingCreepCount * 7;
  if (creepPenalty > 0) {
    factors.push({
      id: 'creep-penalty',
      label: 'Unreviewed Scope Creep Requests',
      formulaText: `${pendingCreepCount} pending requests × -7 pts`,
      points: -creepPenalty,
      kind: 'penalty',
    });
  }

  const rawScore =
    confirmedPoints +
    clarityPoints +
    baselinePoints -
    missingPenalty -
    blockerPenalty -
    conflictPenalty -
    creepPenalty;

  const hasSignOffBlocker =
    missingCount > 0 ||
    openCriticalCount > 0 ||
    openConflictCount > 0 ||
    pendingCreepCount > 0 ||
    !project.approvedBaseline;

  const boundedScore = Math.max(0, Math.min(100, rawScore));
  if (rawScore < 0) {
    factors.push({
      id: 'score-floor', label: 'Minimum score adjustment',
      formulaText: 'Negative totals are rounded up to zero',
      points: -rawScore, kind: 'positive',
    });
  }
  const score =
    missingCount > 0 || openCriticalCount > 0 || openConflictCount > 0 || pendingCreepCount > 0
      ? Math.min(boundedScore, 69)
      : boundedScore;

  const cappedByMissingCritical = boundedScore > 69 && score === 69;

  if (cappedByMissingCritical) {
    factors.push({
      id: 'readiness-cap',
      label: 'Critical Gap Sign-Off Cap',
      formulaText: 'Score capped at 69 while missing items, critical blockers, conflicts, or pending scope requests remain',
      points: score - boundedScore,
      kind: 'penalty',
    });
  }

  let band: ScopeReadinessCalculation['band'] = 'High Scope Risk';
  if (score >= 80 && !hasSignOffBlocker) {
    band = 'Ready for Sign-Off';
  } else if (score >= 55) {
    band = 'Needs Clarification';
  }

  return {
    score,
    band,
    confirmedCount,
    unclearCount,
    missingCount,
    openCriticalCount,
    openConflictCount,
    pendingCreepCount,
    cappedByMissingCritical,
    indicatorNote: SCOPE_READINESS_INDICATOR_NOTE,
    factors,
  };
}

export function createStableId(prefix: string): string {
  const randomPart = Math.random().toString(36).slice(2, 7);
  return `${prefix}_${Date.now().toString(36)}_${randomPart}`;
}
