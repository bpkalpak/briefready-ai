import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  GitCompare,
  Lock,
  Plus,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { EmptyState } from '../components/common/EmptyState';
import { ScopeDecisionBadge } from '../components/common/StatusBadge';
import { useProjectStore } from '../context/ProjectStoreContext';
import { BriefApiError, type RequestedAnalysisMode } from '../services/briefApiService';
import { calculateScopeReadiness } from '../utils/scoring';

export const RiskScopeMonitorPage: React.FC = () => {
  const {
    activeProject,
    resolveConflict,
    reopenConflict,
    lockScopeBaseline,
    addFollowUpScopeRequest,
    decideScopeChange,
    undoScopeChangeDecision,
    navigateToEvidence,
    setCurrentPage,
  } = useProjectStore();

  const readiness = calculateScopeReadiness(activeProject);
  const [followUpInput, setFollowUpInput] = useState('');
  const [addingCreep, setAddingCreep] = useState(false);
  const [creepError, setCreepError] = useState<string | null>(null);
  const [customNotes, setCustomNotes] = useState<Record<string, string>>({});
  const inFlightRef = useRef(false);

  const missingReqs = activeProject.requirements.filter((r) => r.status === 'missing');

  const runFollowUpCheck = async (modeOverride?: RequestedAnalysisMode) => {
    if (!followUpInput.trim() || inFlightRef.current) return;
    inFlightRef.current = true;
    setAddingCreep(true);
    setCreepError(null);
    try {
      await addFollowUpScopeRequest(followUpInput, modeOverride);
      setFollowUpInput('');
    } catch (err) {
      setCreepError(
        err instanceof BriefApiError
          ? err.message
          : 'Unable to check follow-up request. Retry or use Deterministic Fallback.'
      );
    } finally {
      inFlightRef.current = false;
      setAddingCreep(false);
    }
  };

  const handleFollowUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runFollowUpCheck('auto');
  };

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-6 border-b border-[var(--border)]">
        <div>
          <p className="swiss-label">
            Transparent Scope Readiness · Side-by-Side Conflict Detection · Baseline & Scope Creep Controls
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-[-0.04em] leading-[0.95] text-[var(--ink)] mt-3">
            Risk & Scope Monitor
          </h1>
        </div>

        <button type="button" onClick={() => lockScopeBaseline()} className="btn-swiss-primary">
          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Lock Current Scope Baseline</span>
        </button>
      </div>

      {/* Section 1: Transparent Scope Readiness Calculation + Missing Info Blockers */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section aria-labelledby="score-audit-heading" className="lg:col-span-7 swiss-card">
          <div className="flex items-start justify-between gap-4 mb-6">
            <div>
              <h2 id="score-audit-heading" className="swiss-label text-[var(--ink)]">
                Scope Readiness Score Breakdown
              </h2>
              <p className="text-xs text-[var(--ink-muted)] mt-1">
                Deterministic transparent scoring—no opaque black-box rating.
              </p>
            </div>
            <div className="text-right shrink-0">
              <span className="font-mono text-3xl font-bold text-[var(--ink)] tabular-nums">
                {readiness.score}/100
              </span>
              <p className="swiss-label mt-1">{readiness.band}</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-strong)] swiss-label">
                  <th className="py-2.5 pr-3 font-bold">Factor</th>
                  <th className="py-2.5 px-3 font-bold">Calculation Basis</th>
                  <th className="py-2.5 pl-3 text-right font-bold">Impact</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)] text-xs">
                {readiness.factors.map((f) => (
                  <tr key={f.id}>
                    <td className="py-3 pr-3 font-medium text-[var(--ink)]">{f.label}</td>
                    <td className="py-3 px-3 text-[var(--ink-muted)] font-mono text-[11px]">
                      {f.formulaText}
                    </td>
                    <td
                      className="py-3 pl-3 text-right font-mono font-bold tabular-nums whitespace-nowrap"
                      style={{ color: f.points >= 0 ? 'var(--success)' : 'var(--danger)' }}
                    >
                      {f.points >= 0 ? `+${f.points}` : f.points}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-xs text-[var(--ink-muted)]">{readiness.indicatorNote}</p>
        </section>

        {/* Missing Info & Baseline Snapshot */}
        <section className="lg:col-span-5 space-y-6">
          {/* Approved Scope Baseline */}
          <div className="swiss-card">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="swiss-label text-[var(--ink)]">Approved Scope Baseline</h2>
              <ShieldCheck className="w-4 h-4" style={{ color: 'var(--success)' }} />
            </div>

            {activeProject.approvedBaseline ? (
              <div className="space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-2 swiss-label">
                  <span className="text-[var(--ink)] font-bold">
                    {activeProject.approvedBaseline.version}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Locked {activeProject.approvedBaseline.lockedAt}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {activeProject.approvedBaseline.approvedRequirementIds.length} requirements
                  </span>
                </div>
                <p className="text-[13px] text-[var(--ink)] leading-relaxed">
                  {activeProject.approvedBaseline.summary}
                </p>
                <p className="font-mono text-[11px] text-[var(--ink-muted)]">
                  Baseline Budget: {activeProject.approvedBaseline.baselineBudget} · Timeline:{' '}
                  {activeProject.approvedBaseline.baselineTimeline}
                </p>
              </div>
            ) : (
              <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                No baseline locked yet. Confirm core requirements and lock a baseline to detect scope creep.
              </p>
            )}
          </div>

          {/* Missing Information Blockers */}
          <div className="swiss-card">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="swiss-label text-[var(--ink)]">
                Missing Information ({missingReqs.length})
              </h2>
              <button
                type="button"
                onClick={() => setCurrentPage('clarifications')}
                className="font-mono text-[10px] uppercase tracking-[0.08em] font-bold hover:underline"
                style={{ color: 'var(--accent)' }}
              >
                Clarify gaps
              </button>
            </div>
            {missingReqs.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--success)' }}>
                All required operational and commercial dimensions are captured.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--border)] text-xs">
                {missingReqs.map((m) => (
                  <li key={m.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono text-[var(--ink-muted)] mr-2">{m.code}</span>
                      <span className="text-[var(--ink)] font-medium">{m.title}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigateToEvidence(m.id)}
                      className="font-mono text-[10px] uppercase tracking-[0.08em] font-bold hover:underline whitespace-nowrap shrink-0"
                      style={{ color: 'var(--accent)' }}
                    >
                      Inspect
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* Section 2: Contradictory Requirement Detection Engine */}
      <section aria-labelledby="conflict-engine-heading" className="space-y-4">
        <div className="border-b border-[var(--border)] pb-3">
          <h2 id="conflict-engine-heading" className="font-display text-2xl font-semibold text-[var(--ink)]">
            Contradictory Requirement Detection ({activeProject.conflicts.length})
          </h2>
          <p className="text-xs text-[var(--ink-muted)] mt-1">
            Side-by-side source quote comparison for mutually inconsistent client statements.
          </p>
        </div>

        {activeProject.conflicts.length === 0 ? (
          <EmptyState
            icon={GitCompare}
            title="No contradictory requirements detected"
            description="No conflicting commercial, timeline, or technical statements were found in the analyzed source messages."
          />
        ) : (
          <div className="space-y-4">
            {activeProject.conflicts.map((conflict) => {
              const reqA = activeProject.requirements.find((r) => r.id === conflict.requirementAId);
              const reqB = activeProject.requirements.find((r) => r.id === conflict.requirementBId);
              const noteVal = customNotes[conflict.id] ?? '';

              return (
                <article key={conflict.id} className="swiss-card space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 swiss-label">
                        <ShieldAlert className="w-3.5 h-3.5" style={{ color: 'var(--danger)' }} />
                        <span className="text-[var(--ink)] font-bold">{conflict.code}</span>
                        <span aria-hidden="true">·</span>
                        <span style={{ color: 'var(--danger)' }}>
                          {conflict.severity === 'high' ? 'High Severity' : 'Medium Severity'}
                        </span>
                      </div>
                      <h3 className="font-display text-xl font-semibold text-[var(--ink)] mt-1.5">
                        {conflict.title}
                      </h3>
                      <p className="text-xs text-[var(--ink-muted)] mt-1.5 leading-relaxed">
                        {conflict.explanation}
                      </p>
                    </div>

                    <span
                      className="font-mono text-[10px] uppercase tracking-[0.06em] px-2.5 py-1 rounded-md border font-bold whitespace-nowrap shrink-0"
                      style={{
                        color: conflict.status === 'resolved' ? 'var(--success)' : 'var(--danger)',
                        borderColor:
                          conflict.status === 'resolved'
                            ? 'var(--success-border)'
                            : 'var(--danger-border)',
                        backgroundColor:
                          conflict.status === 'resolved' ? 'var(--success-bg)' : 'var(--danger-bg)',
                      }}
                    >
                      {conflict.status === 'resolved' ? 'Resolved' : 'Open Conflict'}
                    </span>
                  </div>

                  {/* Side-by-Side Evidence Comparison */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 swiss-label">
                        <span className="text-[var(--ink)] font-bold">
                          Option A · {reqA?.code ?? 'REQ-A'}
                        </span>
                        <span>
                          Offset {conflict.evidenceA.startOffset}–{conflict.evidenceA.endOffset}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-[var(--ink)]">{reqA?.title}</p>
                      <blockquote className="text-xs italic text-[var(--ink-muted)] bg-[var(--panel)] p-3 rounded-lg border border-[var(--border)]">
                        “{conflict.evidenceA.quote}”
                      </blockquote>
                    </div>

                    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 swiss-label">
                        <span className="text-[var(--ink)] font-bold">
                          Option B · {reqB?.code ?? 'REQ-B'}
                        </span>
                        <span>
                          Offset {conflict.evidenceB.startOffset}–{conflict.evidenceB.endOffset}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-[var(--ink)]">{reqB?.title}</p>
                      <blockquote className="text-xs italic text-[var(--ink-muted)] bg-[var(--panel)] p-3 rounded-lg border border-[var(--border)]">
                        “{conflict.evidenceB.quote}”
                      </blockquote>
                    </div>
                  </div>

                  {/* Resolution Controls */}
                  {conflict.status === 'open' ? (
                    <div className="pt-4 border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <input
                        type="text"
                        value={noteVal}
                        onChange={(e) =>
                          setCustomNotes((prev) => ({ ...prev, [conflict.id]: e.target.value }))
                        }
                        placeholder="Optional decision note (e.g., Defer Option B to Phase 2)..."
                        className="swiss-input flex-1 px-3 py-2 text-xs"
                      />
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            resolveConflict(
                              conflict.id,
                              'keep_a',
                              noteVal || `Prioritized ${reqA?.code ?? 'Option A'} over ${reqB?.code ?? 'Option B'}`
                            )
                          }
                          className="btn-swiss-secondary py-1.5 px-3"
                        >
                          Keep Option A
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            resolveConflict(
                              conflict.id,
                              'keep_b',
                              noteVal || `Prioritized ${reqB?.code ?? 'Option B'} over ${reqA?.code ?? 'Option A'}`
                            )
                          }
                          className="btn-swiss-secondary py-1.5 px-3"
                        >
                          Keep Option B
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            resolveConflict(
                              conflict.id,
                              'custom',
                              noteVal || 'Resolved via custom stakeholder compromise'
                            )
                          }
                          className="btn-swiss-primary py-1.5 px-3.5"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Mark Resolved</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="pt-4 border-t border-[var(--border)] flex items-center justify-between gap-3 text-xs">
                      <p style={{ color: 'var(--success)' }}>Resolution: {conflict.resolutionNote}</p>
                      <button
                        type="button"
                        onClick={() => reopenConflict(conflict.id)}
                        className="btn-swiss-secondary py-1.5 px-3"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Undo / Reopen</span>
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 3: Scope Creep Detector */}
      <section aria-labelledby="creep-heading" className="space-y-4">
        <div className="border-b border-[var(--border)] pb-3">
          <h2 id="creep-heading" className="font-display text-2xl font-semibold text-[var(--ink)]">
            Scope Creep Detector & Human Review ({activeProject.scopeChanges.length})
          </h2>
          <p className="text-xs text-[var(--ink-muted)] mt-1">
            Flags newly requested features against the locked Approved Scope Baseline.
          </p>
        </div>

        {/* Follow-Up Client Addition Form */}
        <form onSubmit={handleFollowUpSubmit} className="swiss-card p-4 space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={followUpInput}
              onChange={(e) => setFollowUpInput(e.target.value)}
              placeholder="Paste a follow-up client message (e.g., 'Can we also add multi-language translation and an iOS app?')"
              className="swiss-input flex-1 px-3.5 py-2.5 text-xs"
            />
            <button
              type="submit"
              disabled={addingCreep || !followUpInput.trim()}
              className="btn-swiss-primary"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{addingCreep ? 'Checking Baseline...' : 'Check Follow-Up Request'}</span>
            </button>
          </div>
          {creepError && (
            <div
              role="alert"
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] text-xs"
            >
              <span className="flex items-center gap-1.5 text-[var(--ink)]">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--danger)' }} />
                {creepError}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void runFollowUpCheck('auto')}
                  className="font-mono text-[10px] uppercase underline"
                >
                  Retry
                </button>
                <button
                  type="button"
                  onClick={() => void runFollowUpCheck('deterministic')}
                  className="btn-swiss-primary py-1 px-2.5 text-[10px]"
                >
                  Use Deterministic Fallback
                </button>
              </div>
            </div>
          )}
        </form>

        {activeProject.scopeChanges.length === 0 ? (
          <EmptyState
            icon={AlertTriangle}
            title="No out-of-baseline scope additions flagged"
            description="Paste a follow-up client feature request above to test the Scope Creep Detector against your approved baseline."
          />
        ) : (
          <div className="space-y-4">
            {activeProject.scopeChanges.map((sc) => (
              <article key={sc.id} className="swiss-card p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 swiss-label">
                      <span className="text-[var(--ink)] font-bold">{sc.code}</span>
                      {sc.classification && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span style={{ color: 'var(--accent)' }}>
                            {sc.classification.replace('_', ' ')}
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{sc.impactEstimate}</span>
                      <span aria-hidden="true">·</span>
                      <span>Detected {sc.detectedAt}</span>
                    </div>
                    <h3 className="font-display text-xl font-semibold text-[var(--ink)] mt-1.5">
                      {sc.title}
                    </h3>
                    <p className="text-xs text-[var(--ink-muted)] mt-1.5 leading-relaxed">
                      {sc.description}
                    </p>
                    <p className="text-xs italic text-[var(--ink-muted)] mt-2">
                      Source quote: “{sc.sourceQuote}”
                    </p>
                  </div>

                  <ScopeDecisionBadge decision={sc.decision} />
                </div>

                <div className="pt-3 border-t border-[var(--border)] flex flex-wrap items-center justify-end gap-2">
                  {sc.decision === 'pending' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => decideScopeChange(sc.id, 'rejected')}
                        className="btn-swiss-secondary py-1.5 px-3"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => decideScopeChange(sc.id, 'deferred')}
                        className="btn-swiss-secondary py-1.5 px-3"
                      >
                        Defer to Phase 2
                      </button>
                      <button
                        type="button"
                        onClick={() => decideScopeChange(sc.id, 'approved')}
                        className="btn-swiss-primary py-1.5 px-3.5"
                      >
                        Approve into Scope
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => undoScopeChangeDecision(sc.id)}
                      className="btn-swiss-secondary py-1.5 px-3"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Undo Decision</span>
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
