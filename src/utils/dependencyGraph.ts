import type { AcceptanceCriterion, Project } from '../types/briefready';
import { type ImpactRecord, requirementImpact } from './requirementImpact';

export type DependencyKind = 'prerequisite' | 'data' | 'constraint';
export type DependencyOrigin = 'manual' | 'deterministic' | 'gemini';
export type DependencyStatus = 'proposed' | 'approved' | 'rejected';

export type Dependency = {
  spaceId: string;
  from: string;
  to: string;
  kind: DependencyKind;
  explanation: string;
  uncertainty: string;
  evidence: string;
  origin: DependencyOrigin;
  status: DependencyStatus;
  createdAt?: string;
  reviewedAt?: string;
  reviewedBy?: string;
};

export interface ImpactRow {
  id: string;
  path: string[];
  edge?: Dependency;
  records: ImpactRecord[];
}

export interface AffectedCriterion extends AcceptanceCriterion {
  impactScope: 'root' | 'direct' | 'indirect';
}

export interface ImpactAnalysisResult {
  root: ImpactRow | undefined;
  direct: ImpactRow[];
  indirect: ImpactRow[];
  affectedAcceptanceCriteria: AffectedCriterion[];
  linkedRecords: Array<ImpactRecord & { requirementId: string; requirementCode: string; impactScope: 'root' | 'direct' | 'indirect' }>;
  cycleDetected: boolean;
  cycleEdges: Array<{ from: string; to: string }>;
  excludedReason: 'not_found' | 'unconfirmed' | null;
}

const ESTIMATE_PATTERN = /(?:₹|\$|€|£)\s*\d+(?:[,.]\d+)*|\b\d+(?:\.\d+)?\s*(?:hours?|days?|weeks?|months?|years?)\b/gi;

export function dependencyEdgeKey(spaceId: string, from: string, to: string): string {
  return JSON.stringify([spaceId, from, to]);
}

export function containsInventedNumericEstimate(text: string, allowedContext: string[] = []): boolean {
  const matches = text.match(ESTIMATE_PATTERN);
  if (!matches) return false;
  const corpus = allowedContext.join('\n').toLowerCase();
  return matches.some((token) => !corpus.includes(token.trim().toLowerCase()));
}

export function validEvidence(project: Project, from: string, to: string, quote: string): boolean {
  if (!quote.trim() || from === to) return false;
  const ends = [from, to].map((id) => project.requirements.find((r) => r.id === id));
  if (!ends.every(Boolean)) return false;

  const replies = project.clarificationReplies ?? [];
  const scopeChanges = project.scopeChanges ?? [];
  return ends.some((r) =>
    r?.evidenceRefs.some(
      (e) =>
        e.quote === quote &&
        (project.sourceMessages.some((m) => m.id === e.sourceMessageId && m.originalText.includes(quote)) ||
          replies.some((reply) => `clarification_reply_${reply.id}` === e.sourceMessageId && reply.replyText.includes(quote)) ||
          scopeChanges.some((sc) => `scope_change_${sc.id}` === e.sourceMessageId && sc.sourceQuote.includes(quote)))
    )
  );
}

export function collectVerifiedEvidenceQuotes(
  project: Project,
  from: string,
  to: string
): Array<{ requirementId: string; requirementCode: string; quote: string }> {
  const results: Array<{ requirementId: string; requirementCode: string; quote: string }> = [];
  const seen = new Set<string>();
  for (const id of [from, to]) {
    const req = project.requirements.find((r) => r.id === id);
    if (!req) continue;
    for (const ref of req.evidenceRefs) {
      if (seen.has(ref.quote)) continue;
      if (validEvidence(project, from, to, ref.quote)) {
        seen.add(ref.quote);
        results.push({ requirementId: req.id, requirementCode: req.code, quote: ref.quote });
      }
    }
  }
  return results;
}

export function validateProjectDependencies(
  project: Project,
  expectedSpaceId?: string
): { ok: boolean; error?: string } {
  if (project.dependencies === undefined) return { ok: true };
  if (!Array.isArray(project.dependencies)) {
    return { ok: false, error: 'Project dependencies must be an array.' };
  }

  const reqById = new Map(project.requirements.map((r) => [r.id, r]));
  const seen = new Set<string>();
  const validKinds = new Set<DependencyKind>(['prerequisite', 'data', 'constraint']);
  const validOrigins = new Set<DependencyOrigin>(['manual', 'deterministic', 'gemini']);
  const validStatuses = new Set<DependencyStatus>(['proposed', 'approved', 'rejected']);

  for (const edge of project.dependencies) {
    if (!edge || typeof edge !== 'object') {
      return { ok: false, error: 'Each dependency entry must be an object.' };
    }
    if (typeof edge.spaceId !== 'string' || !edge.spaceId.trim()) {
      return { ok: false, error: 'Dependency is missing a valid spaceId.' };
    }
    if (expectedSpaceId && edge.spaceId !== expectedSpaceId) {
      return { ok: false, error: 'Dependency spaceId does not match the authorized workspace.' };
    }
    if (typeof edge.from !== 'string' || typeof edge.to !== 'string' || !edge.from || !edge.to || edge.from === edge.to) {
      return { ok: false, error: 'Dependency endpoints must be distinct non-empty requirement IDs.' };
    }
    if (!validKinds.has(edge.kind) || !validOrigins.has(edge.origin) || !validStatuses.has(edge.status)) {
      return { ok: false, error: 'Dependency contains an invalid kind, origin, or status.' };
    }
    if (
      typeof edge.explanation !== 'string' ||
      !edge.explanation.trim() ||
      typeof edge.uncertainty !== 'string' ||
      !edge.uncertainty.trim() ||
      typeof edge.evidence !== 'string' ||
      !edge.evidence.trim()
    ) {
      return { ok: false, error: 'Dependency explanation, uncertainty, and evidence are required.' };
    }

    const fromReq = reqById.get(edge.from);
    const toReq = reqById.get(edge.to);
    if (!fromReq || !toReq) {
      return { ok: false, error: 'Dependency references an unknown requirement ID.' };
    }

    const key = dependencyEdgeKey(edge.spaceId, edge.from, edge.to);
    if (seen.has(key)) {
      return { ok: false, error: `Duplicate dependency from ${fromReq.code} to ${toReq.code}.` };
    }
    seen.add(key);

    if (!validEvidence(project, edge.from, edge.to, edge.evidence)) {
      return { ok: false, error: `Dependency ${fromReq.code} -> ${toReq.code} lacks valid verbatim evidence.` };
    }

    if (edge.status === 'approved' && (fromReq.status !== 'confirmed' || toReq.status !== 'confirmed')) {
      return {
        ok: false,
        error: `Approved dependency ${fromReq.code} -> ${toReq.code} requires both endpoints to be Confirmed.`,
      };
    }
  }

  return { ok: true };
}

export function approvedGraph(project: Project, spaceId: string) {
  const requirements = project.requirements.filter((r) => r.status === 'confirmed');
  const confirmedIds = new Set(requirements.map((r) => r.id));
  const seen = new Set<string>();
  const dependencies = (project.dependencies ?? []).filter((e) => {
    if (e.spaceId !== spaceId || e.status !== 'approved' || e.from === e.to) return false;
    if (!confirmedIds.has(e.from) || !confirmedIds.has(e.to)) return false;
    if (!validEvidence(project, e.from, e.to, e.evidence)) return false;
    const key = JSON.stringify([e.from, e.to]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { version: 1 as const, spaceId, requirements, dependencies };
}

function detectCycleEdges(root: string, dependencies: Dependency[]): Array<{ from: string; to: string }> {
  const adjacency = new Map<string, string[]>();
  for (const edge of dependencies) {
    const list = adjacency.get(edge.from) ?? [];
    list.push(edge.to);
    adjacency.set(edge.from, list);
  }
  for (const list of adjacency.values()) {
    list.sort();
  }

  const state = new Map<string, 0 | 1 | 2>();
  const cycleEdges: Array<{ from: string; to: string }> = [];

  function dfs(node: string) {
    state.set(node, 1);
    for (const next of adjacency.get(node) ?? []) {
      const nextState = state.get(next) ?? 0;
      if (nextState === 1) {
        cycleEdges.push({ from: node, to: next });
      } else if (nextState === 0) {
        dfs(next);
      }
    }
    state.set(node, 2);
  }

  dfs(root);

  return cycleEdges;
}

export function analyzeImpact(project: Project, spaceId: string, root: string): ImpactAnalysisResult {
  const graph = approvedGraph(project, spaceId);
  const reqExists = project.requirements.some((r) => r.id === root);
  const isConfirmed = graph.requirements.some((r) => r.id === root);
  const excludedReason: ImpactAnalysisResult['excludedReason'] = !reqExists
    ? 'not_found'
    : !isConfirmed
      ? 'unconfirmed'
      : null;

  const adjacency = new Map<string, Set<string>>();
  const edgeByPair = new Map<string, Dependency>();
  for (const edge of graph.dependencies) {
    const next = adjacency.get(edge.from) ?? new Set<string>();
    next.add(edge.to);
    adjacency.set(edge.from, next);
    edgeByPair.set(JSON.stringify([edge.from, edge.to]), edge);
  }

  const paths = new Map<string, string[]>();
  const queue: string[] = [];
  if (isConfirmed) {
    paths.set(root, [root]);
    queue.push(root);
  }

  for (let head = 0; head < queue.length; head++) {
    const current = queue[head];
    for (const next of [...(adjacency.get(current) ?? [])].sort()) {
      if (paths.has(next)) continue;
      paths.set(next, [...paths.get(current)!, next]);
      queue.push(next);
    }
  }

  const rows: ImpactRow[] = queue.map((id) => {
    const path = paths.get(id)!;
    const edge = path.length >= 2 ? edgeByPair.get(JSON.stringify([path[path.length - 2], id])) : undefined;
    return { id, path, edge, records: requirementImpact(project, id) };
  });

  const reqMap = new Map(project.requirements.map((r) => [r.id, r]));
  const affectedCriteriaMap = new Map<string, AffectedCriterion>();
  const linkedRecords: ImpactAnalysisResult['linkedRecords'] = [];
  const seenRecordKeys = new Set<string>();

  for (const row of rows) {
    const scope: 'root' | 'direct' | 'indirect' =
      row.path.length <= 1 ? 'root' : row.path.length === 2 ? 'direct' : 'indirect';
    const req = reqMap.get(row.id);
    if (!req) continue;

    for (const ac of project.acceptanceCriteria) {
      const matches = ac.requirementId ? ac.requirementId === req.id : ac.requirementCode === req.code;
      if (matches && !affectedCriteriaMap.has(ac.id)) {
        affectedCriteriaMap.set(ac.id, { ...ac, impactScope: scope });
      }
    }

    for (const rec of row.records) {
      const recKey = `${row.id}:${rec.kind}:${rec.id}`;
      if (seenRecordKeys.has(recKey)) continue;
      seenRecordKeys.add(recKey);
      linkedRecords.push({
        ...rec,
        requirementId: req.id,
        requirementCode: req.code,
        impactScope: scope,
      });
    }
  }

  const cycleEdges = isConfirmed ? detectCycleEdges(root, graph.dependencies) : [];

  return {
    root: rows[0],
    direct: rows.filter((row) => row.path.length === 2),
    indirect: rows.filter((row) => row.path.length > 2),
    affectedAcceptanceCriteria: Array.from(affectedCriteriaMap.values()),
    linkedRecords,
    cycleDetected: cycleEdges.length > 0,
    cycleEdges,
    excludedReason,
  };
}

const PREREQUISITE_CUES: Array<{
  upstream: RegExp;
  downstream: RegExp;
  kind: DependencyKind;
  reason: string;
}> = [
  {
    upstream: /\b(menu|catalog|product|inventory|listing|item)\b/i,
    downstream: /\b(order|pre-order|preorder|checkout|cart|sold[- ]out|stock|payment)\b/i,
    kind: 'data',
    reason: 'supplies catalog and item records needed by',
  },
  {
    upstream: /\b(auth|login|sign[- ]in|account|role|registration)\b/i,
    downstream: /\b(admin|dashboard|profile|order|payout|seller|portal)\b/i,
    kind: 'prerequisite',
    reason: 'establishes authenticated actor context required before',
  },
  {
    upstream: /\b(order|pre-order|preorder|cart|checkout)\b/i,
    downstream: /\b(pay|payment|invoice|tax|receipt|notification|tracking|pickup)\b/i,
    kind: 'data',
    reason: 'creates order and transaction state consumed by',
  },
];

export function recoverySuggestion(project: Project, spaceId: string, from: string, to: string): Dependency | null {
  const a = project.requirements.find((r) => r.id === from);
  const b = project.requirements.find((r) => r.id === to);
  if (!a || !b || from === to) return null;

  const evidence = [...a.evidenceRefs, ...b.evidenceRefs].find((e) => validEvidence(project, from, to, e.quote))?.quote;
  if (!evidence) return null;

  const conflict = project.conflicts.find(
    (c) => [c.requirementAId, c.requirementBId].includes(from) && [c.requirementAId, c.requirementBId].includes(to)
  );
  const question = project.clarificationQuestions.find(
    (q) => q.linkedRequirementIds.includes(from) && q.linkedRequirementIds.includes(to)
  );

  const aText = `${a.title} ${a.description} ${a.category}`;
  const bText = `${b.title} ${b.description} ${b.category}`;
  const cue = PREREQUISITE_CUES.find((rule) => rule.upstream.test(aText) && rule.downstream.test(bText));

  if (!conflict && !question && a.category !== b.category && !cue) return null;

  const kind: DependencyKind = conflict ? 'constraint' : cue ? cue.kind : 'prerequisite';
  const explanation = conflict
    ? conflict.explanation
    : question
      ? question.question
      : cue
        ? `${a.code} (${a.title}) ${cue.reason} ${b.code} (${b.title}).`
        : `Both requirements concern ${a.category}. Review whether ${a.code} is needed before ${b.code}.`;

  return {
    spaceId,
    from,
    to,
    kind,
    status: 'proposed',
    origin: 'deterministic',
    evidence,
    explanation,
    uncertainty: 'Deterministic recovery match based on linked project context. Confirm dependency and direction before approving.',
  };
}

export function suggestDependenciesDeterministic(project: Project, spaceId: string): Dependency[] {
  const existing = new Set((project.dependencies ?? []).map((e) => JSON.stringify([e.from, e.to])));
  const proposedPairs = new Set<string>();
  const suggestions: Dependency[] = [];

  const reqs = [...project.requirements];
  for (let i = 0; i < reqs.length; i++) {
    for (let j = 0; j < reqs.length; j++) {
      if (i === j) continue;
      const from = reqs[i];
      const to = reqs[j];
      const pairKey = JSON.stringify([from.id, to.id]);
      const reverseKey = JSON.stringify([to.id, from.id]);
      if (existing.has(pairKey) || proposedPairs.has(pairKey) || proposedPairs.has(reverseKey)) continue;

      const candidate = recoverySuggestion(project, spaceId, from.id, to.id);
      if (!candidate) continue;

      // Avoid proposing a duplicate reverse direction if both share only category/conflict and earlier index already fits
      if (existing.has(reverseKey)) continue;

      proposedPairs.add(pairKey);
      suggestions.push(candidate);
      if (suggestions.length >= 24) return suggestions;
    }
  }

  return suggestions;
}
