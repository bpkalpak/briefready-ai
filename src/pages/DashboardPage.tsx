import React from 'react';
import {
  ArrowRight,
  FilePlus2,
  FlaskConical,
  MessageSquareQuote,
} from 'lucide-react';
import { useProjectStore } from '../context/ProjectStoreContext';
import { calculateScopeReadiness } from '../utils/scoring';

export const DashboardPage: React.FC = () => {
  const { projects, activeProject, setActiveProjectId, setCurrentPage, navigateToEvidence } =
    useProjectStore();

  const readiness = calculateScopeReadiness(activeProject);
  const totalReqs = activeProject.requirements.length || 1;
  const confirmedPct = Math.round((readiness.confirmedCount / totalReqs) * 100);
  const unclearPct = Math.round((readiness.unclearCount / totalReqs) * 100);
  const missingPct = Math.max(0, 100 - confirmedPct - unclearPct);

  const readinessColor =
    readiness.score >= 80
      ? 'var(--success)'
      : readiness.score >= 55
      ? 'var(--warning)'
      : 'var(--danger)';

  const openBlockers = [
    ...activeProject.conflicts
      .filter((c) => c.status === 'open')
      .map((c) => ({
        id: c.id,
        code: c.code,
        title: c.title,
        reason: c.explanation || 'Contradictory requirement conflict',
        targetPage: 'risk-monitor' as const,
        severity: c.severity === 'high' ? 'Critical' : 'Medium',
      })),
    ...activeProject.clarificationQuestions
      .filter((q) => q.status === 'open' && (q.priority === 'critical' || q.priority === 'high'))
      .map((q) => ({
        id: q.id,
        code: q.code,
        title: q.question,
        reason: q.impactExplanation,
        targetPage: 'clarifications' as const,
        severity: q.priority === 'critical' ? 'Critical' : 'High',
      })),
  ];

  return (
    <div className="space-y-8">
      {/* Swiss Header Row */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 pb-6 border-b border-[var(--border)]">
        <div className="min-w-0 max-w-3xl">
          <p className="swiss-label">
            Project Title · {activeProject.clientName} · {activeProject.domainTag}
            {activeProject.isSyntheticFixture ? ' · Synthetic Fixture' : ''}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold tracking-[-0.04em] leading-[0.94] text-[var(--ink)] mt-3 text-balance">
            {activeProject.name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setCurrentPage('demos')}
            className="btn-swiss-secondary"
          >
            <FlaskConical className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Load Demo Scenario</span>
          </button>
          <button
            type="button"
            onClick={() => setCurrentPage('new-project')}
            className="btn-swiss-primary"
          >
            <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Start New Project</span>
          </button>
        </div>
      </div>

      {/* Swiss 2-Column Structural Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Card 1: Readiness Score */}
        <section
          aria-labelledby="readiness-heading"
          className="swiss-card flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between gap-3">
              <h2 id="readiness-heading" className="swiss-label">
                Readiness Score
              </h2>
              <button
                type="button"
                onClick={() => setCurrentPage('risk-monitor')}
                className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--ink)] hover:text-[var(--accent)] transition-colors whitespace-nowrap shrink-0"
              >
                Full Formula →
              </button>
            </div>

            <div className="mt-5 flex items-baseline gap-3">
              <span className="font-mono text-6xl sm:text-[5rem] font-bold leading-none tracking-tight text-[var(--ink)] tabular-nums">
                {readiness.score}
              </span>
              <span className="font-mono text-sm text-[var(--ink-muted)] tabular-nums">
                / 100
              </span>
            </div>

            <p
              className="mt-3 font-display text-sm font-bold uppercase tracking-[0.06em]"
              style={{ color: readinessColor }}
            >
              {readiness.band}
            </p>
            <p className="mt-1.5 text-xs text-[var(--ink-muted)]">{readiness.indicatorNote}</p>
          </div>

          <div className="mt-6 pt-4 border-t border-[var(--border)] space-y-2.5">
            {readiness.factors.map((factor) => (
              <div
                key={factor.id}
                className="flex items-center justify-between gap-3 text-xs"
              >
                <span className="text-[var(--ink-muted)] truncate">{factor.label}</span>
                <span
                  className="font-mono font-bold tabular-nums shrink-0"
                  style={{
                    color: factor.points >= 0 ? 'var(--success)' : 'var(--danger)',
                  }}
                >
                  {factor.points >= 0 ? `+${factor.points}` : factor.points} pts
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Card 2: Status Breakdown */}
        <section
          aria-labelledby="breakdown-heading"
          className="swiss-card flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between gap-3">
              <h2 id="breakdown-heading" className="swiss-label">
                Status Breakdown
              </h2>
              <button
                type="button"
                onClick={() => setCurrentPage('workspace')}
                className="inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--ink)] hover:text-[var(--accent)] transition-colors whitespace-nowrap shrink-0"
              >
                <span>Open Workspace</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {/* Proportional 10px Swiss Signal Bar */}
            <div className="mt-6 flex gap-1.5 h-2.5 w-full rounded-full overflow-hidden">
              {readiness.confirmedCount > 0 && (
                <div
                  className="rounded-full"
                  style={{ width: `${confirmedPct}%`, backgroundColor: 'var(--success)' }}
                  title={`Confirmed: ${readiness.confirmedCount}`}
                />
              )}
              {readiness.unclearCount > 0 && (
                <div
                  className="rounded-full"
                  style={{ width: `${unclearPct}%`, backgroundColor: 'var(--warning)' }}
                  title={`Unclear: ${readiness.unclearCount}`}
                />
              )}
              {readiness.missingCount > 0 && (
                <div
                  className="rounded-full"
                  style={{ width: `${missingPct}%`, backgroundColor: 'var(--danger)' }}
                  title={`Missing: ${readiness.missingCount}`}
                />
              )}
            </div>

            <div className="grid grid-cols-3 gap-4 mt-7">
              <div className="p-3.5 rounded-xl bg-[var(--surface)] border border-[var(--border)]">
                <div className="swiss-label" style={{ color: 'var(--success)' }}>
                  Confirmed
                </div>
                <p className="font-mono text-3xl font-bold text-[var(--ink)] mt-2 tabular-nums">
                  {readiness.confirmedCount}
                </p>
                <p className="font-mono text-[11px] text-[var(--ink-muted)] mt-1 tabular-nums">
                  {confirmedPct}%
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--surface)] border border-[var(--border)]">
                <div className="swiss-label" style={{ color: 'var(--warning)' }}>
                  Unclear
                </div>
                <p className="font-mono text-3xl font-bold text-[var(--ink)] mt-2 tabular-nums">
                  {readiness.unclearCount}
                </p>
                <p className="font-mono text-[11px] text-[var(--ink-muted)] mt-1 tabular-nums">
                  {unclearPct}%
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--surface)] border border-[var(--border)]">
                <div className="swiss-label" style={{ color: 'var(--danger)' }}>
                  Missing
                </div>
                <p className="font-mono text-3xl font-bold text-[var(--ink)] mt-2 tabular-nums">
                  {readiness.missingCount}
                </p>
                <p className="font-mono text-[11px] text-[var(--ink-muted)] mt-1 tabular-nums">
                  {missingPct}%
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--ink-muted)]">
            <span className="font-mono text-[11px]">
              Baseline: {activeProject.approvedBaseline?.version ?? 'Not locked'} · Budget:{' '}
              {activeProject.finalBrief.budget}
            </span>
            <button
              type="button"
              onClick={() => setCurrentPage('final-brief')}
              className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--ink)] hover:text-[var(--accent)] transition-colors"
            >
              Preview Final Brief →
            </button>
          </div>
        </section>

        {/* Card 3 (Span 2): Outstanding Blockers */}
        <section aria-labelledby="blockers-heading" className="swiss-card lg:col-span-2">
          <div className="flex items-center justify-between gap-3 mb-2">
            <h2 id="blockers-heading" className="swiss-label">
              Outstanding Blockers ({openBlockers.length})
            </h2>
            <button
              type="button"
              onClick={() => setCurrentPage('clarifications')}
              className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--ink)] hover:text-[var(--accent)] transition-colors whitespace-nowrap shrink-0"
            >
              Clarification Center →
            </button>
          </div>

          {openBlockers.length === 0 ? (
            <div className="py-10 text-center text-sm text-[var(--ink-muted)]">
              No high-severity blockers remaining. Ready to review Final Brief.
            </div>
          ) : (
            <div>
              {openBlockers.slice(0, 5).map((item, idx, arr) => (
                <div
                  key={item.id}
                  className={`py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    idx < arr.length - 1 ? 'border-b border-[var(--border)]' : 'pb-1'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 font-mono text-[11px]">
                      <span className="font-bold" style={{ color: 'var(--accent)' }}>
                        {item.code}
                      </span>
                      <span className="text-[var(--ink-muted)]">· {item.severity}</span>
                    </div>
                    <h3 className="font-display text-lg sm:text-[1.25rem] font-semibold text-[var(--ink)] mt-1">
                      {item.title}
                    </h3>
                    <p className="text-xs text-[var(--ink-muted)] mt-1 line-clamp-2 max-w-3xl">
                      {item.reason}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCurrentPage(item.targetPage)}
                    className="btn-swiss-secondary self-start sm:self-center"
                  >
                    Resolve
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Card 4: Recent Clarification & Scope Activity */}
        <section aria-labelledby="activity-heading" className="swiss-card flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 id="activity-heading" className="swiss-label">
                Recent Clarification & Scope Activity
              </h2>
              <MessageSquareQuote className="w-4 h-4 text-[var(--ink-muted)]" aria-hidden="true" />
            </div>

            <div className="divide-y divide-[var(--border)]">
              {activeProject.activityLog.slice(0, 5).map((event) => (
                <div key={event.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[var(--ink-muted)]">
                    <span className="font-bold text-[var(--ink)]">{event.actor}</span>
                    <span className="tabular-nums">{event.timestamp}</span>
                  </div>
                  <p className="text-xs text-[var(--ink-muted)] mt-1 leading-relaxed">
                    {event.summary}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Card 5: In-Memory Projects */}
        <section aria-label="In-Memory Projects" className="swiss-card flex flex-col justify-between">
          <div>
            <div className="swiss-label mb-4">
              In-Memory Projects ({String(projects.length).padStart(2, '0')})
            </div>
            <div className="space-y-2">
              {projects.map((proj) => {
                const isCurrent = proj.id === activeProject.id;
                const s = calculateScopeReadiness(proj).score;
                return (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() => {
                      setActiveProjectId(proj.id);
                      if (proj.requirements[0]) {
                        navigateToEvidence(proj.requirements[0].id);
                        setCurrentPage('dashboard');
                      }
                    }}
                    className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl text-xs text-left border transition-colors ${
                      isCurrent
                        ? 'border-[var(--accent)] bg-[var(--surface)] text-[var(--ink)]'
                        : 'border-[var(--border)] hover:border-[var(--ink)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    <span className="truncate font-semibold">{proj.name}</span>
                    <span className="font-mono text-[11px] font-bold tabular-nums shrink-0">
                      {s}/100
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
