import React from 'react';
import { ArrowRight, FlaskConical, Info, Layers } from 'lucide-react';
import { useProjectStore } from '../context/ProjectStoreContext';
import { SYNTHETIC_SCENARIOS } from '../data/syntheticFixtures';
import { AppPage } from '../types/briefready';
import { JudgeDemo } from '../components/JudgeDemo';

export const DemoWorkspacePage: React.FC = () => {
  const { activeProject, loadScenarioProject, setCurrentPage } = useProjectStore();

  const jumpTargets: Array<{ label: string; page: AppPage }> = [
    { label: 'Evidence Workspace', page: 'workspace' },
    { label: 'Clarification Diffs', page: 'clarifications' },
    { label: 'Risk & Conflicts', page: 'risk-monitor' },
    { label: 'Final Brief', page: 'final-brief' },
  ];

  return (
    <div className="space-y-8">
      <div className="pb-6 border-b border-[var(--border)]">
        <p className="swiss-label">
          Synthetic Demonstration Fixtures · Instant zero-quota walkthrough of all 7 innovations
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-[-0.04em] leading-[0.95] text-[var(--ink)] mt-3">
          Demo Workspace
        </h1>
      </div>

      <JudgeDemo />

      {/* Explicit Synthetic Fixture Transparency Banner */}
      <div className="swiss-card bg-[var(--surface)] p-5 flex items-start gap-3.5">
        <Info className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
        <div className="text-xs text-[var(--ink-muted)] leading-relaxed">
          <p className="font-mono text-[11px] uppercase tracking-[0.08em] font-bold text-[var(--ink)]">
            Transparent Synthetic Fixtures (Zero-Quota Walkthrough)
          </p>
          <p className="mt-1.5">
            These three pre-built scenarios load curated synthetic data in memory without consuming
            Gemini quota. To analyze a custom project request, open <strong className="font-semibold text-[var(--ink)]">New Project</strong>.
          </p>
        </div>
      </div>

      {/* Scenario Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        {SYNTHETIC_SCENARIOS.map((scenario) => {
          const isLoadedActive = activeProject.fixtureScenarioKey === scenario.key;
          return (
            <article
              key={scenario.key}
              className={`rounded-2xl border p-6 flex flex-col justify-between bg-[var(--panel)] transition-colors ${
                isLoadedActive ? 'border-[var(--accent)]' : 'border-[var(--border)]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 swiss-label">
                  <span
                    className="inline-flex items-center gap-1.5 font-bold"
                    style={{ color: 'var(--accent)' }}
                  >
                    <FlaskConical className="w-3.5 h-3.5" aria-hidden="true" />
                    Synthetic Fixture
                  </span>
                  <span>{scenario.domainTag}</span>
                </div>

                <h2 className="font-display text-xl font-semibold text-[var(--ink)] mt-3">
                  {scenario.title}
                </h2>
                <p className="text-xs text-[var(--ink-muted)] mt-2 leading-relaxed">
                  {scenario.subtitle}
                </p>

                <ul className="mt-5 pt-4 border-t border-[var(--border)] space-y-2 text-xs text-[var(--ink)]">
                  {scenario.highlights.map((h, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="font-mono font-bold" style={{ color: 'var(--accent)' }} aria-hidden="true">
                        ·
                      </span>
                      <span className="leading-relaxed">{h}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6 pt-5 border-t border-[var(--border)] space-y-3">
                <button
                  type="button"
                  onClick={() => loadScenarioProject(scenario.key, 'workspace')}
                  className="btn-swiss-primary w-full"
                >
                  <span>{isLoadedActive ? 'Reset & Open Scenario' : 'Load Scenario'}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>

                <div className="grid grid-cols-2 gap-2">
                  {jumpTargets.map((target) => (
                    <button
                      key={target.page}
                      type="button"
                      onClick={() => loadScenarioProject(scenario.key, target.page)}
                      className="btn-swiss-secondary py-1.5 px-2 text-[10px] truncate"
                    >
                      {target.label}
                    </button>
                  ))}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Seven Innovations Quick Map */}
      <section className="swiss-card space-y-4">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          <h2 className="swiss-label text-[var(--ink)]">
            Seven Core Innovations in BriefReady AI
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {[
            { name: '01. Click-to-Source Evidence', page: 'workspace' as AppPage },
            { name: '02. Ranked Clarification Questions', page: 'clarifications' as AppPage },
            { name: '03. Clarification Diff Engine', page: 'clarifications' as AppPage },
            { name: '04. Scope Readiness Score', page: 'dashboard' as AppPage },
            { name: '05. Conflict Detection Engine', page: 'risk-monitor' as AppPage },
            { name: '06. Scope Creep Detector', page: 'risk-monitor' as AppPage },
            { name: '07. Smart Acceptance Criteria', page: 'final-brief' as AppPage },
          ].map((item) => (
            <button
              key={item.name}
              type="button"
              onClick={() => setCurrentPage(item.page)}
              className="flex items-center justify-between gap-2 px-3.5 py-3 rounded-xl border border-[var(--border)] hover:border-[var(--accent)] bg-[var(--surface)] text-left text-[var(--ink)] transition-colors"
            >
              <span className="font-medium truncate">{item.name}</span>
              <ArrowRight className="w-3.5 h-3.5 text-[var(--ink-muted)] shrink-0" />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
