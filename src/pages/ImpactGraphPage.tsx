import React, { useEffect, useMemo, useState } from 'react';
import { useProjectStore } from '../context/ProjectStoreContext';
import { briefApiService, type RequestedAnalysisMode } from '../services/briefApiService';
import type { Project, Requirement } from '../types/briefready';
import {
  analyzeImpact,
  approvedGraph,
  collectVerifiedEvidenceQuotes,
  type Dependency,
  type DependencyKind,
} from '../utils/dependencyGraph';
import { requirementImpact } from '../utils/requirementImpact';

interface ImpactGraphPageProps {
  spaceId?: string;
  sessionToken?: string;
  onPersistProject?: (project: Project) => Promise<boolean>;
}

interface PositionedNode {
  req: Requirement;
  x: number;
  y: number;
  layer: number;
}

const NODE_WIDTH = 178;
const NODE_HEIGHT = 72;
const COL_GAP = 66;
const ROW_GAP = 34;
const PAD_X = 28;
const PAD_Y = 28;

function computeNodePositions(requirements: Requirement[], edges: Dependency[]): {
  nodes: PositionedNode[];
  width: number;
  height: number;
} {
  if (requirements.length === 0) {
    return { nodes: [], width: 640, height: 220 };
  }

  const reqIds = new Set(requirements.map((r) => r.id));
  const outgoing = new Map<string, string[]>();
  const inDegree = new Map<string, number>();
  for (const req of requirements) {
    outgoing.set(req.id, []);
    inDegree.set(req.id, 0);
  }
  for (const edge of edges) {
    if (edge.status === 'rejected') continue;
    if (!reqIds.has(edge.from) || !reqIds.has(edge.to) || edge.from === edge.to) continue;
    outgoing.get(edge.from)!.push(edge.to);
    inDegree.set(edge.to, (inDegree.get(edge.to) ?? 0) + 1);
  }

  // Kahn-inspired cycle-safe layering so upstream prerequisites sit left of dependents
  const layer = new Map<string, number>();
  const queue: string[] = [];
  for (const req of requirements) {
    if ((inDegree.get(req.id) ?? 0) === 0) {
      layer.set(req.id, 0);
      queue.push(req.id);
    }
  }
  const visitedCount = new Map<string, number>();
  for (let i = 0; i < queue.length; i++) {
    const curr = queue[i];
    const currLayer = layer.get(curr) ?? 0;
    for (const next of outgoing.get(curr) ?? []) {
      const nextLayer = Math.min(requirements.length - 1, Math.max(layer.get(next) ?? 0, currLayer + 1));
      layer.set(next, nextLayer);
      const nextIn = (inDegree.get(next) ?? 1) - 1;
      inDegree.set(next, nextIn);
      if (nextIn <= 0 && (visitedCount.get(next) ?? 0) === 0) {
        visitedCount.set(next, 1);
        queue.push(next);
      }
    }
  }
  // Place any nodes locked in cycles at deterministic fallback layers
  for (const req of requirements) {
    if (!layer.has(req.id)) {
      layer.set(req.id, 0);
    }
  }

  // Cap columns at 4 to avoid ultra-wide graphs; wrap overflow layers cleanly
  const buckets = new Map<number, Requirement[]>();
  for (const req of requirements) {
    const col = Math.min(3, layer.get(req.id) ?? 0);
    const list = buckets.get(col) ?? [];
    list.push(req);
    buckets.set(col, list);
  }

  const maxCol = Math.max(0, ...buckets.keys());
  const maxRows = Math.max(1, ...Array.from(buckets.values()).map((b) => b.length));
  const width = Math.max(640, PAD_X * 2 + (maxCol + 1) * NODE_WIDTH + maxCol * COL_GAP);
  const height = Math.max(240, PAD_Y * 2 + maxRows * NODE_HEIGHT + (maxRows - 1) * ROW_GAP);

  const nodes: PositionedNode[] = [];
  for (let col = 0; col <= maxCol; col++) {
    const colReqs = buckets.get(col) ?? [];
    colReqs.forEach((req, rowIdx) => {
      nodes.push({
        req,
        layer: col,
        x: PAD_X + col * (NODE_WIDTH + COL_GAP),
        y: PAD_Y + rowIdx * (NODE_HEIGHT + ROW_GAP),
      });
    });
  }

  return { nodes, width, height };
}

export function ImpactGraphPage({ spaceId: propSpaceId, sessionToken, onPersistProject }: ImpactGraphPageProps) {
  const {
    activeProject,
    backendHealth,
    proposeDependency,
    addSuggestedDependencies,
    decideDependency,
    removeDependency,
  } = useProjectStore();

  const spaceId = propSpaceId || activeProject.id;
  const selectionStorageKey = `br.impact.selected.${spaceId}`;

  const [selectedId, setSelectedId] = useState<string>(() => {
    try {
      const saved = sessionStorage.getItem(selectionStorageKey);
      if (saved && activeProject.requirements.some((r) => r.id === saved)) return saved;
    } catch {
      // ignore sessionStorage unavailability
    }
    return activeProject.requirements[0]?.id ?? '';
  });

  useEffect(() => {
    if (!activeProject.requirements.some((r) => r.id === selectedId)) {
      setSelectedId(activeProject.requirements[0]?.id ?? '');
    }
  }, [activeProject.requirements, selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    try {
      sessionStorage.setItem(selectionStorageKey, selectedId);
    } catch {
      // ignore
    }
  }, [selectedId, selectionStorageKey]);

  const [manualFrom, setManualFrom] = useState<string>(activeProject.requirements[0]?.id ?? '');
  const [manualTo, setManualTo] = useState<string>(activeProject.requirements[1]?.id ?? '');
  const [manualKind, setManualKind] = useState<DependencyKind>('prerequisite');
  const [manualEvidence, setManualEvidence] = useState<string>('');
  const [manualExplanation, setManualExplanation] = useState<string>('');
  const [manualUncertainty, setManualUncertainty] = useState<string>(
    'Confirm dependency direction and coupling constraints with project stakeholders.'
  );

  const [busySuggest, setBusySuggest] = useState(false);
  const [busyPersist, setBusyPersist] = useState(false);
  const [feedbackError, setFeedbackError] = useState('');
  const [feedbackNotice, setFeedbackNotice] = useState('');
  const [selectedEdgeKey, setSelectedEdgeKey] = useState<string | null>(null);

  const reqById = useMemo(
    () => new Map(activeProject.requirements.map((r) => [r.id, r])),
    [activeProject.requirements]
  );

  const spaceDependencies = useMemo(
    () => (activeProject.dependencies ?? []).filter((d) => d.spaceId === spaceId),
    [activeProject.dependencies, spaceId]
  );

  const graph = useMemo(() => approvedGraph(activeProject, spaceId), [activeProject, spaceId]);
  const impact = useMemo(() => analyzeImpact(activeProject, spaceId, selectedId), [activeProject, spaceId, selectedId]);
  const selectedTrace = useMemo(() => requirementImpact(activeProject, selectedId), [activeProject, selectedId]);

  const directIds = useMemo(() => new Set(impact.direct.map((row) => row.id)), [impact.direct]);
  const indirectIds = useMemo(() => new Set(impact.indirect.map((row) => row.id)), [impact.indirect]);

  const verifiedQuotes = useMemo(
    () => collectVerifiedEvidenceQuotes(activeProject, manualFrom, manualTo),
    [activeProject, manualFrom, manualTo]
  );

  useEffect(() => {
    if (!reqById.has(manualFrom) && activeProject.requirements[0]) {
      setManualFrom(activeProject.requirements[0].id);
    }
    if (!reqById.has(manualTo) && activeProject.requirements[1]) {
      setManualTo(activeProject.requirements[1].id);
    }
  }, [activeProject.requirements, manualFrom, manualTo, reqById]);

  useEffect(() => {
    if (verifiedQuotes.length === 0) {
      setManualEvidence('');
    } else if (!verifiedQuotes.some((q) => q.quote === manualEvidence)) {
      setManualEvidence(verifiedQuotes[0].quote);
    }
  }, [verifiedQuotes, manualEvidence]);

  const layout = useMemo(
    () => computeNodePositions(activeProject.requirements, spaceDependencies),
    [activeProject.requirements, spaceDependencies]
  );
  const posById = useMemo(() => new Map(layout.nodes.map((n) => [n.req.id, n])), [layout.nodes]);

  const edgeLookup = useMemo(
    () => new Set(spaceDependencies.map((d) => `${d.from}->${d.to}`)),
    [spaceDependencies]
  );

  const impactedPairSet = useMemo(() => {
    const pairs = new Set<string>();
    for (const row of [...impact.direct, ...impact.indirect]) {
      for (let i = 0; i < row.path.length - 1; i++) {
        pairs.add(`${row.path[i]}->${row.path[i + 1]}`);
      }
    }
    return pairs;
  }, [impact.direct, impact.indirect]);

  async function persistIfConnected(nextProject?: Project): Promise<boolean> {
    if (!onPersistProject || !nextProject) return true;
    setBusyPersist(true);
    try {
      return await onPersistProject(nextProject);
    } finally {
      setBusyPersist(false);
    }
  }

  async function handleManualAdd(e: React.FormEvent) {
    e.preventDefault();
    setFeedbackError('');
    setFeedbackNotice('');
    const res = proposeDependency({
      spaceId,
      from: manualFrom,
      to: manualTo,
      kind: manualKind,
      explanation: manualExplanation,
      uncertainty: manualUncertainty,
      evidence: manualEvidence,
      origin: 'manual',
    });
    if (!res.ok) {
      setFeedbackError(res.error ?? 'Could not add dependency.');
      return;
    }
    const saved = await persistIfConnected(res.project);
    if (!saved) {
      setFeedbackError('Dependency could not be saved to the collaborative project. Refresh and retry.');
      return;
    }
    setManualExplanation('');
    setFeedbackNotice('Dependency proposed (awaiting human approval before entering authoritative impact analysis).');
  }

  async function handleSuggest(mode: RequestedAnalysisMode) {
    setFeedbackError('');
    setFeedbackNotice('');
    setBusySuggest(true);
    try {
      const response =
        sessionToken && propSpaceId
          ? await briefApiService.suggestDependencies({
              collaborative: true,
              spaceId,
              sessionToken,
              mode,
            })
          : await briefApiService.suggestDependencies({
              collaborative: false,
              spaceId,
              project: activeProject,
              mode,
            });

      if (response.dependencies.length === 0) {
        setFeedbackNotice(
          `${response.meta.notice} No new unsupported-free dependency pairs were detected.`
        );
        return;
      }

      const added = addSuggestedDependencies(
        spaceId,
        response.dependencies,
        response.meta.mode === 'gemini_live'
          ? `ImpactGraph AI (${response.meta.model ?? 'Gemini'})`
          : 'ImpactGraph AI (Deterministic)'
      );
      if (!added.ok) {
        setFeedbackError(added.error ?? 'Suggested edges already exist or could not be added.');
        return;
      }

      const saved = await persistIfConnected(added.project);
      if (!saved) {
        setFeedbackError('Suggestions were generated, but saving to the collaborative project failed. Refresh and retry.');
        return;
      }
      setFeedbackNotice(
        `Added ${added.addedCount} proposed dependency suggestion(s). ${response.meta.notice}`
      );
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : 'Dependency suggestion failed.');
    } finally {
      setBusySuggest(false);
    }
  }

  async function handleDecision(edge: Dependency, decision: 'approved' | 'rejected') {
    setFeedbackError('');
    setFeedbackNotice('');
    const res = decideDependency(spaceId, edge.from, edge.to, decision, 'Project Manager');
    if (!res.ok) {
      setFeedbackError(res.error ?? 'Could not update dependency decision.');
      return;
    }
    const saved = await persistIfConnected(res.project);
    if (!saved) {
      setFeedbackError('Decision could not be saved to the collaborative project. Refresh and retry.');
      return;
    }
    const fromCode = reqById.get(edge.from)?.code ?? edge.from;
    const toCode = reqById.get(edge.to)?.code ?? edge.to;
    setFeedbackNotice(`${decision === 'approved' ? 'Approved' : 'Rejected'} ${fromCode} -> ${toCode}.`);
  }

  async function handleRemove(edge: Dependency) {
    setFeedbackError('');
    setFeedbackNotice('');
    const res = removeDependency(spaceId, edge.from, edge.to);
    if (!res.ok) {
      setFeedbackError(res.error ?? 'Could not remove dependency.');
      return;
    }
    const saved = await persistIfConnected(res.project);
    if (!saved) {
      setFeedbackError('Removal could not be saved to the collaborative project. Refresh and retry.');
      return;
    }
    setFeedbackNotice('Removed dependency edge.');
  }

  const selectedReq = reqById.get(selectedId);
  const selectedEdge =
    spaceDependencies.find((d) => `${d.from}->${d.to}` === selectedEdgeKey) ?? spaceDependencies[0] ?? null;
  const geminiAllowed = backendHealth.ok && backendHealth.geminiConfigured && !backendHealth.demoOnly;

  return (
    <section className="space-y-6" aria-labelledby="impactgraph-heading">
      <div className="swiss-card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="swiss-label">Manager Dependency &amp; Impact Engine · A → B means B depends on A</p>
            <h2 id="impactgraph-heading" className="font-display text-2xl sm:text-3xl">
              ImpactGraph AI
            </h2>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-mono">
            <span className="px-2.5 py-1 rounded border border-[var(--border)] bg-[var(--surface)]">
              Confirmed nodes: {graph.requirements.length}/{activeProject.requirements.length}
            </span>
            <span className="px-2.5 py-1 rounded border border-[var(--border)] bg-[var(--surface)]">
              Approved edges: {graph.dependencies.length}
            </span>
            <span className="px-2.5 py-1 rounded border border-[var(--border)] bg-[var(--surface)]">
              Pending review: {spaceDependencies.filter((d) => d.status === 'proposed').length}
            </span>
          </div>
        </div>

        {feedbackError && (
          <p role="alert" className="p-3 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] text-sm">
            {feedbackError}
          </p>
        )}
        {feedbackNotice && (
          <p role="status" className="p-3 rounded-lg border border-[var(--success-border)] bg-[var(--success-bg)] text-sm">
            {feedbackNotice}
          </p>
        )}
        {(busySuggest || busyPersist) && (
          <p role="status" className="text-xs font-mono text-[var(--ink-muted)]">
            {busySuggest ? 'Analyzing evidence-backed dependency candidates…' : 'Saving dependency graph…'}
          </p>
        )}

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <label className="block flex-1 min-w-0">
            <span className="swiss-label block mb-1.5">Inspect requirement impact</span>
            <select
              aria-label="Inspect requirement impact"
              className="swiss-input px-3 py-2"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
            >
              {activeProject.requirements.map((req) => (
                <option key={req.id} value={req.id}>
                  {req.code} ({req.status}) · {req.title}
                </option>
              ))}
            </select>
          </label>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-swiss-secondary"
              disabled={busySuggest || busyPersist || activeProject.requirements.length < 2}
              onClick={() => void handleSuggest('deterministic')}
            >
              Suggest dependencies (Deterministic)
            </button>
            {geminiAllowed && (
              <button
                type="button"
                className="btn-swiss-primary"
                disabled={busySuggest || busyPersist || activeProject.requirements.length < 2}
                onClick={() => void handleSuggest('gemini')}
              >
                Suggest with Gemini
              </button>
            )}
          </div>
        </div>

        {impact.cycleDetected && (
          <p role="status" className="p-3 rounded-lg border border-[var(--warning-border)] bg-[var(--warning-bg)] text-xs">
            Cycle detected across {impact.cycleEdges.length} approved edge(s). Deterministic BFS traversal remains
            cycle-safe and terminates without infinite loops.
          </p>
        )}
      </div>

      {/* Interactive SVG Dependency Graph */}
      <div className="swiss-card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-xl">Directed Dependency Graph</h3>
          <div className="flex flex-wrap gap-3 text-[11px] font-mono text-[var(--ink-muted)]">
            <span>Selected: accent border</span>
            <span>Direct impact: warning highlight</span>
            <span>Indirect impact: dashed highlight</span>
            <span>Solid arrow: approved · Dashed: proposed</span>
          </div>
        </div>

        {activeProject.requirements.length === 0 ? (
          <p className="text-sm text-[var(--ink-muted)]">No requirements exist in this workspace yet.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2">
            <svg
              role="img"
              aria-label="Interactive requirement dependency graph"
              viewBox={`0 0 ${layout.width} ${layout.height}`}
              className="w-full h-auto max-h-[460px] min-w-[320px] select-none"
            >
              <defs>
                <marker id="arrow-approved" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ink)" />
                </marker>
                <marker id="arrow-impact" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--accent)" />
                </marker>
                <marker id="arrow-proposed" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--warning)" />
                </marker>
                <marker id="arrow-rejected" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ink-muted)" />
                </marker>
              </defs>

              {spaceDependencies.map((edge) => {
                const fromNode = posById.get(edge.from);
                const toNode = posById.get(edge.to);
                if (!fromNode || !toNode) return null;

                const isImpacted = impactedPairSet.has(`${edge.from}->${edge.to}`);
                const hasReverse = edgeLookup.has(`${edge.to}->${edge.from}`);
                const x1 = fromNode.x + NODE_WIDTH;
                const y1 = fromNode.y + NODE_HEIGHT / 2;
                const x2 = toNode.x;
                const y2 = toNode.y + NODE_HEIGHT / 2;
                const dx = x2 - x1;
                const curveOffset = hasReverse ? 28 : Math.abs(dx) < 20 ? 36 : 0;
                const cx1 = x1 + Math.max(40, Math.abs(dx) * 0.45);
                const cy1 = y1 - curveOffset;
                const cx2 = x2 - Math.max(40, Math.abs(dx) * 0.45);
                const cy2 = y2 - curveOffset;
                const pathD = `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`;

                const stroke = isImpacted
                  ? 'var(--accent)'
                  : edge.status === 'approved'
                    ? 'var(--ink)'
                    : edge.status === 'proposed'
                      ? 'var(--warning)'
                      : 'var(--ink-muted)';
                const markerEnd = isImpacted
                  ? 'url(#arrow-impact)'
                  : edge.status === 'approved'
                    ? 'url(#arrow-approved)'
                    : edge.status === 'proposed'
                      ? 'url(#arrow-proposed)'
                      : 'url(#arrow-rejected)';
                const dash = edge.status === 'approved' ? undefined : edge.status === 'proposed' ? '6 4' : '2 4';
                const edgeKey = `${edge.from}->${edge.to}`;

                return (
                  <g
                    key={edgeKey}
                    className="cursor-pointer"
                    onClick={() => setSelectedEdgeKey(edgeKey)}
                  >
                    <path
                      d={pathD}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={isImpacted || selectedEdgeKey === edgeKey ? 2.5 : 1.75}
                      strokeDasharray={dash}
                      opacity={edge.status === 'rejected' ? 0.45 : 0.92}
                      markerEnd={markerEnd}
                    />
                    <title>
                      {`${reqById.get(edge.from)?.code ?? edge.from} -> ${reqById.get(edge.to)?.code ?? edge.to} (${edge.kind}, ${edge.status})`}
                    </title>
                  </g>
                );
              })}

              {layout.nodes.map(({ req, x, y }) => {
                const isSelected = req.id === selectedId;
                const isDirect = directIds.has(req.id);
                const isIndirect = indirectIds.has(req.id);
                const confirmed = req.status === 'confirmed';

                const stroke = isSelected
                  ? 'var(--accent)'
                  : isDirect
                    ? 'var(--warning)'
                    : isIndirect
                      ? 'var(--success)'
                      : 'var(--border-strong)';
                const fill = isSelected
                  ? 'var(--panel)'
                  : confirmed
                    ? 'var(--panel)'
                    : 'var(--surface)';

                return (
                  <g
                    key={req.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`${req.code} ${req.title} (${req.status})`}
                    aria-pressed={isSelected}
                    className="cursor-pointer focus:outline-none"
                    onClick={() => setSelectedId(req.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedId(req.id);
                      }
                    }}
                  >
                    <rect
                      x={x}
                      y={y}
                      width={NODE_WIDTH}
                      height={NODE_HEIGHT}
                      rx={10}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={isSelected || isDirect || isIndirect ? 2.4 : 1.2}
                      strokeDasharray={isIndirect && !isSelected ? '5 3' : undefined}
                      opacity={confirmed ? 1 : 0.72}
                    />
                    <text
                      x={x + 12}
                      y={y + 22}
                      fill={isSelected ? 'var(--accent)' : 'var(--ink)'}
                      fontSize="12"
                      fontWeight="700"
                    >
                      {req.code} · {req.status.toUpperCase()}
                    </text>
                    <text x={x + 12} y={y + 42} fill="var(--ink)" fontSize="11">
                      {req.title.length > 24 ? `${req.title.slice(0, 23)}…` : req.title}
                    </text>
                    <text x={x + 12} y={y + 59} fill="var(--ink-muted)" fontSize="10">
                      {isSelected
                        ? 'Selected root'
                        : isDirect
                          ? 'Direct dependent'
                          : isIndirect
                            ? 'Indirect dependent'
                            : req.category.slice(0, 22)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </div>

      {/* Selected Requirement Impact Analysis & Linked Records */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="swiss-card space-y-4">
          <div>
            <p className="swiss-label">Downstream Impact Analysis</p>
            <h3 className="font-display text-xl">
              {selectedReq ? `${selectedReq.code} · ${selectedReq.title}` : 'Select a requirement'}
            </h3>
          </div>

          {impact.excludedReason === 'unconfirmed' ? (
            <p role="status" className="p-3 rounded-lg border border-[var(--warning-border)] bg-[var(--warning-bg)] text-sm">
              {selectedReq?.code} is currently <strong>{selectedReq?.status}</strong>. Only Confirmed requirements and
              explicitly Approved dependencies participate in authoritative graph impact traversal.
            </p>
          ) : (
            <>
              <div>
                <h4 className="swiss-label mb-2">Direct Dependents ({impact.direct.length})</h4>
                {impact.direct.length === 0 ? (
                  <p className="text-sm text-[var(--ink-muted)]">No approved direct downstream dependencies.</p>
                ) : (
                  <ul className="space-y-2">
                    {impact.direct.map((row) => {
                      const depReq = reqById.get(row.id);
                      return (
                        <li key={row.id} className="p-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-sm">
                          <div className="font-mono text-xs font-bold">
                            {row.path.map((id) => reqById.get(id)?.code ?? id).join(' → ')}
                            {row.edge && ` · ${row.edge.kind}`}
                          </div>
                          <div>{depReq?.title}</div>
                          {row.edge && <p className="text-xs text-[var(--ink-muted)] mt-1">{row.edge.explanation}</p>}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div>
                <h4 className="swiss-label mb-2">Indirect Dependents ({impact.indirect.length})</h4>
                {impact.indirect.length === 0 ? (
                  <p className="text-sm text-[var(--ink-muted)]">No indirect downstream dependencies.</p>
                ) : (
                  <ul className="space-y-2">
                    {impact.indirect.map((row) => {
                      const depReq = reqById.get(row.id);
                      return (
                        <li key={row.id} className="p-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-sm">
                          <div className="font-mono text-xs font-bold">
                            {row.path.map((id) => reqById.get(id)?.code ?? id).join(' → ')}
                          </div>
                          <div>{depReq?.title}</div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </>
          )}

          <div>
            <h4 className="swiss-label mb-2">
              Affected Acceptance Criteria ({impact.affectedAcceptanceCriteria.length})
            </h4>
            {impact.affectedAcceptanceCriteria.length === 0 ? (
              <p className="text-sm text-[var(--ink-muted)]">No acceptance criteria linked to this impact scope.</p>
            ) : (
              <ul className="space-y-2">
                {impact.affectedAcceptanceCriteria.map((ac) => (
                  <li key={ac.id} className="p-2.5 rounded-lg border border-[var(--border)] text-sm">
                    <div className="font-mono text-xs">
                      {ac.code} · {ac.requirementCode ?? 'Unlinked'} · {ac.impactScope} · {ac.approved ? 'approved' : 'draft'}
                    </div>
                    <p>{ac.then}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Read-only Requirement Traceability + Selected Edge Evidence */}
        <div className="swiss-card space-y-4">
          <div>
            <p className="swiss-label">Requirement Traceability</p>
            <h3 className="font-display text-xl">Linked Clarifications, Conflicts &amp; Scope</h3>
          </div>

          {selectedTrace.length === 0 ? (
            <p className="text-sm text-[var(--ink-muted)]">No linked records for this requirement.</p>
          ) : (
            <ul className="space-y-2">
              {selectedTrace.map((item) => (
                <li key={item.kind + item.id} className="p-2.5 rounded-lg border border-[var(--border)] text-sm">
                  <div className="font-mono text-xs font-bold">
                    {item.kind} · {item.status}
                  </div>
                  <p>{item.label}</p>
                </li>
              ))}
            </ul>
          )}

          {impact.linkedRecords.filter((rec) => rec.impactScope !== 'root').length > 0 && (
            <div>
              <h4 className="swiss-label mb-2">Downstream Linked Records</h4>
              <ul className="space-y-2">
                {impact.linkedRecords
                  .filter((rec) => rec.impactScope !== 'root')
                  .map((rec) => (
                    <li key={`${rec.requirementId}:${rec.kind}:${rec.id}`} className="p-2 rounded border border-[var(--border)] text-xs">
                      <strong>{rec.requirementCode}</strong> ({rec.impactScope}) · {rec.kind} · {rec.status}: {rec.label}
                    </li>
                  ))}
              </ul>
            </div>
          )}

          {selectedEdge && (
            <div className="p-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] space-y-1.5 text-sm">
              <p className="swiss-label">Selected Edge Evidence</p>
              <p className="font-mono text-xs font-bold">
                {reqById.get(selectedEdge.from)?.code ?? selectedEdge.from} →{' '}
                {reqById.get(selectedEdge.to)?.code ?? selectedEdge.to} ({selectedEdge.kind} · {selectedEdge.status} ·{' '}
                {selectedEdge.origin})
              </p>
              <p>{selectedEdge.explanation}</p>
              <blockquote className="border-l-2 border-[var(--accent)] pl-2.5 text-xs italic">
                {selectedEdge.evidence}
              </blockquote>
              <p className="text-xs text-[var(--ink-muted)]">Uncertainty: {selectedEdge.uncertainty}</p>
            </div>
          )}
        </div>
      </div>

      {/* Accessible List & Human Review Queue */}
      <div className="swiss-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="swiss-label">Accessible Graph Table &amp; Human Approval Gate</p>
            <h3 className="font-display text-xl">Dependency Relationships ({spaceDependencies.length})</h3>
          </div>
        </div>

        {spaceDependencies.length === 0 ? (
          <p className="text-sm text-[var(--ink-muted)]">
            No dependencies recorded yet. Run a suggestion or add an evidence-backed relationship below.
          </p>
        ) : (
          <ul className="space-y-3" aria-label="Dependency relationships list">
            {spaceDependencies.map((edge) => {
              const fromReq = reqById.get(edge.from);
              const toReq = reqById.get(edge.to);
              const bothConfirmed = fromReq?.status === 'confirmed' && toReq?.status === 'confirmed';
              return (
                <li
                  key={`${edge.from}->${edge.to}`}
                  className="p-3.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold">
                      {fromReq?.code ?? edge.from} → {toReq?.code ?? edge.to} · {edge.kind} · {edge.status.toUpperCase()} ·{' '}
                      {edge.origin}
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {edge.status !== 'approved' && (
                        <button
                          type="button"
                          className="btn-swiss-primary"
                          disabled={busyPersist || !bothConfirmed}
                          title={
                            bothConfirmed
                              ? 'Approve dependency for authoritative impact analysis'
                              : 'Both requirements must be Confirmed before approving'
                          }
                          onClick={() => void handleDecision(edge, 'approved')}
                        >
                          Approve
                        </button>
                      )}
                      {edge.status !== 'rejected' && (
                        <button
                          type="button"
                          className="btn-swiss-secondary"
                          disabled={busyPersist}
                          onClick={() => void handleDecision(edge, 'rejected')}
                        >
                          Reject
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn-swiss-secondary"
                        disabled={busyPersist}
                        onClick={() => void handleRemove(edge)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                  <p className="text-sm">{edge.explanation}</p>
                  <blockquote className="border-l-2 border-[var(--accent)] pl-2.5 text-xs italic">
                    Evidence: {edge.evidence}
                  </blockquote>
                  <p className="text-xs text-[var(--ink-muted)]">Uncertainty: {edge.uncertainty}</p>
                  {!bothConfirmed && edge.status !== 'approved' && (
                    <p className="text-xs text-[var(--warning)]">
                      Approval blocked until both {fromReq?.code} ({fromReq?.status}) and {toReq?.code} ({toReq?.status}) are Confirmed.
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Manual Dependency Creation */}
      <form className="swiss-card space-y-4" onSubmit={(e) => void handleManualAdd(e)}>
        <div>
          <p className="swiss-label">Manual Relationship Entry</p>
          <h3 className="font-display text-xl">Propose Directed Dependency</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <label className="block">
            <span className="swiss-label block mb-1">Prerequisite (A)</span>
            <select
              className="swiss-input px-3 py-2"
              value={manualFrom}
              onChange={(e) => setManualFrom(e.target.value)}
              required
            >
              {activeProject.requirements.map((req) => (
                <option key={req.id} value={req.id}>
                  {req.code} · {req.title}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="swiss-label block mb-1">Dependent (B)</span>
            <select
              className="swiss-input px-3 py-2"
              value={manualTo}
              onChange={(e) => setManualTo(e.target.value)}
              required
            >
              {activeProject.requirements.map((req) => (
                <option key={req.id} value={req.id}>
                  {req.code} · {req.title}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="swiss-label block mb-1">Dependency kind</span>
            <select
              className="swiss-input px-3 py-2"
              value={manualKind}
              onChange={(e) => setManualKind(e.target.value as DependencyKind)}
            >
              <option value="prerequisite">prerequisite</option>
              <option value="data">data</option>
              <option value="constraint">constraint</option>
            </select>
          </label>
        </div>

        <label className="block">
          <span className="swiss-label block mb-1">Verified evidence excerpt (from A or B)</span>
          {verifiedQuotes.length > 0 ? (
            <select
              className="swiss-input px-3 py-2"
              value={manualEvidence}
              onChange={(e) => setManualEvidence(e.target.value)}
              required
            >
              {verifiedQuotes.map((item) => (
                <option key={`${item.requirementId}:${item.quote}`} value={item.quote}>
                  [{item.requirementCode}] {item.quote}
                </option>
              ))}
            </select>
          ) : (
            <input
              className="swiss-input px-3 py-2"
              value={manualEvidence}
              onChange={(e) => setManualEvidence(e.target.value)}
              placeholder="No verbatim source or clarification quote available on these two requirements."
              required
            />
          )}
        </label>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="block">
            <span className="swiss-label block mb-1">Explanation</span>
            <input
              className="swiss-input px-3 py-2"
              maxLength={1500}
              value={manualExplanation}
              onChange={(e) => setManualExplanation(e.target.value)}
              placeholder="Explain why B depends on A (no invented cost/time estimates)"
              required
            />
          </label>
          <label className="block">
            <span className="swiss-label block mb-1">Uncertainty note</span>
            <input
              className="swiss-input px-3 py-2"
              maxLength={1000}
              value={manualUncertainty}
              onChange={(e) => setManualUncertainty(e.target.value)}
              required
            />
          </label>
        </div>

        <button
          type="submit"
          className="btn-swiss-primary"
          disabled={busyPersist || activeProject.requirements.length < 2 || !manualEvidence.trim()}
        >
          Propose dependency
        </button>
      </form>
    </section>
  );
}
