import type {
  ClarificationPriority,
  ClarificationQuestion,
  Conflict,
  Requirement,
} from '../types/briefready';

const STOP_WORDS = new Set([
  'the',
  'a',
  'an',
  'and',
  'or',
  'for',
  'to',
  'of',
  'in',
  'on',
  'with',
  'is',
  'are',
  'be',
  'do',
  'does',
  'you',
  'your',
  'what',
  'which',
  'how',
  'when',
  'should',
  'can',
  'will',
  'this',
  'that',
  'it',
]);

export function normalizeSemanticTokens(text: string): Set<string> {
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !STOP_WORDS.has(t));
  return new Set(tokens);
}

export function jaccardTokenSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection += 1;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

interface DimensionWeight {
  dimension: string;
  weight: number;
  regex: RegExp;
}

const RANKING_DIMENSIONS: DimensionWeight[] = [
  {
    dimension: 'Conflict / Scope Blocker',
    weight: 30,
    regex: /(conflict|contradict|defer|phase 1|phase 2|scope|exclude|out of scope)/i,
  },
  {
    dimension: 'Budget & Commercials',
    weight: 26,
    regex: /(budget|cost|price|cap|₹|\$|usd|inr|payment|commission|milestone|gst|tax)/i,
  },
  {
    dimension: 'Delivery & Timeline',
    weight: 22,
    regex: /(deadline|launch|timeline|date|week|month|delivery|rush|cutoff|schedule)/i,
  },
  {
    dimension: 'Ownership & Dependencies',
    weight: 18,
    regex: /(owner|domain|account|merchant|kyc|provider|third-party|dependency|copy|photo|role|admin|auth)/i,
  },
  {
    dimension: 'Acceptance & Measurability',
    weight: 14,
    regex: /(metric|measurable|target|criteria|sla|speed|latency|filter|permission|privacy|compliance)/i,
  },
];

export function scoreAndExplainQuestion(
  q: ClarificationQuestion,
  requirements: Requirement[],
  conflicts: Conflict[]
): { priority: ClarificationPriority; score: number; reason: string } {
  const combinedText = `${q.category} ${q.question} ${q.impactExplanation}`;
  const matchedDimensions = RANKING_DIMENSIONS.filter((d) => d.regex.test(combinedText));

  let score = matchedDimensions.reduce((sum, d) => sum + d.weight, 0);
  if (score === 0) score = 12;

  const linkedReqs = requirements.filter((r) => q.linkedRequirementIds.includes(r.id));
  const hasMissingReq = linkedReqs.some((r) => r.status === 'missing');
  const hasUnclearReq = linkedReqs.some((r) => r.status === 'unclear');
  const allLinkedConfirmed =
    linkedReqs.length > 0 && linkedReqs.every((r) => r.status === 'confirmed');

  const touchesOpenConflict = conflicts.some(
    (c) =>
      c.status === 'open' &&
      (q.linkedRequirementIds.includes(c.requirementAId) ||
        q.linkedRequirementIds.includes(c.requirementBId))
  );

  const reasons: string[] = [];
  if (touchesOpenConflict) {
    score += 32;
    reasons.push('blocks open conflict resolution');
  }
  if (hasMissingReq) {
    score += 24;
    reasons.push('addresses missing requirement gap');
  } else if (hasUnclearReq) {
    score += 14;
    reasons.push('clarifies ambiguous clause');
  } else if (allLinkedConfirmed) {
    // Linked items were already clarified/confirmed, so lower priority
    score = Math.max(10, score - 22);
    reasons.push('linked requirement already confirmed');
  }

  matchedDimensions.slice(0, 2).forEach((d) => {
    reasons.push(d.dimension.toLowerCase());
  });

  if (q.status === 'applied' || q.status === 'dismissed') {
    return {
      priority: 'low',
      score: 0,
      reason: 'Resolved via approved clarification or dismissed',
    };
  }

  let priority: ClarificationPriority = 'low';
  if (score >= 62 || touchesOpenConflict) {
    priority = 'critical';
  } else if (score >= 38) {
    priority = 'high';
  } else if (score >= 22) {
    priority = 'medium';
  }

  const uniqueReasons = Array.from(new Set(reasons));
  return {
    priority,
    score,
    reason:
      uniqueReasons.length > 0
        ? `Ranked ${priority.toUpperCase()} (${score} pts): ${uniqueReasons.join(' + ')}`
        : `Ranked ${priority.toUpperCase()} (${score} pts): general acceptance clarity`,
  };
}

/**
 * Deduplicates redundant questions (preserving higher-ranked items) and assigns deterministic priority/reasons.
 */
export function rankAndDeduplicateQuestions(
  questions: ClarificationQuestion[],
  requirements: Requirement[],
  conflicts: Conflict[]
): ClarificationQuestion[] {
  const scored = questions.map((q) => {
    const res = scoreAndExplainQuestion(q, requirements, conflicts);
    return {
      ...q,
      priority: res.priority,
      rankingScore: res.score,
      rankingReason: res.reason,
    };
  });

  scored.sort((a, b) => (b.rankingScore ?? 0) - (a.rankingScore ?? 0));

  const kept: ClarificationQuestion[] = [];
  const keptTokens: Set<string>[] = [];

  for (const item of scored) {
    const tokens = normalizeSemanticTokens(item.question);
    const isDuplicate = keptTokens.some((existing, idx) => {
      const sim = jaccardTokenSimilarity(existing, tokens);
      const sameTarget =
        kept[idx].linkedRequirementIds.every((id) => item.linkedRequirementIds.includes(id)) &&
        item.linkedRequirementIds.length === kept[idx].linkedRequirementIds.length;
      return item.status === 'open' && kept[idx].status === 'open' && sameTarget && sim >= (item.linkedRequirementIds.length ? 0.45 : 0.68);
    });

    if (!isDuplicate) {
      kept.push(item);
      keptTokens.push(tokens);
    }
  }

  return kept.map((q, idx) => ({
    ...q,
    code: q.code || `Q-${String(idx + 1).padStart(2, '0')}`,
  }));
}
