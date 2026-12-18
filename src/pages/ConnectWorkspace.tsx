import React from 'react';
import { ImpactGraphPage } from './ImpactGraphPage';
import { ProjectStoreProvider, useProjectStore } from '../context/ProjectStoreContext';
import { RequirementWorkspacePage } from './RequirementWorkspacePage';
import { ClarificationCenterPage } from './ClarificationCenterPage';
import { RiskScopeMonitorPage } from './RiskScopeMonitorPage';
import { FinalBriefPage } from './FinalBriefPage';
import { DashboardPage } from './DashboardPage';
import type { AppPage, Project } from '../types/briefready';

export type CollaborativeTab = 'workspace' | 'clarifications' | 'risk-monitor' | 'dashboard' | 'final-brief' | 'impact';

type Props = {
  project: Project;
  spaceId: string;
  sessionToken: string;
  activeTab: CollaborativeTab;
  onTabChange: (tab: CollaborativeTab) => void;
  save: (project: Project) => Promise<boolean>;
  share: (project: Project) => void;
};

function Editor({
  spaceId,
  sessionToken,
  activeTab,
  onTabChange,
  save,
  share,
}: Omit<Props, 'project'>) {
  const { currentPage, setCurrentPage, activeProject } = useProjectStore();
  React.useEffect(() => {
    if (currentPage === 'connect') {
      share(activeProject);
    } else if (activeTab !== 'impact' && currentPage !== activeTab) {
      onTabChange(currentPage as CollaborativeTab);
    }
  }, [currentPage, activeProject, share, activeTab, onTabChange]);

  const pages: [Exclude<CollaborativeTab, 'impact'> & AppPage, string, React.ReactNode][] = [
    ['workspace', 'Requirements', <RequirementWorkspacePage />],
    ['clarifications', 'Clarifications', <ClarificationCenterPage />],
    ['risk-monitor', 'Risk monitor', <RiskScopeMonitorPage />],
    ['dashboard', 'Readiness', <DashboardPage />],
    ['final-brief', 'Final brief', <FinalBriefPage />],
  ];

  return (
    <section className="space-y-4">
      <nav aria-label="Collaborative workflow" className="flex flex-wrap gap-2">
        {pages.map(([id, label]) => (
          <button
            key={id}
            type="button"
            className="btn-swiss-secondary"
            aria-pressed={activeTab === id}
            style={activeTab === id ? { borderColor: 'var(--accent)', color: 'var(--accent)' } : undefined}
            onClick={() => {
              onTabChange(id);
              setCurrentPage(id);
            }}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          className="btn-swiss-secondary"
          aria-pressed={activeTab === 'impact'}
          style={activeTab === 'impact' ? { borderColor: 'var(--accent)', color: 'var(--accent)' } : undefined}
          onClick={() => onTabChange('impact')}
        >
          ImpactGraph AI
        </button>
      </nav>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn-swiss-primary" onClick={() => void save(activeProject)}>
          Save workspace edits
        </button>
      </div>
      {activeTab === 'impact' ? (
        <ImpactGraphPage spaceId={spaceId} sessionToken={sessionToken} onPersistProject={save} />
      ) : (
        pages.find(([id]) => id === currentPage)?.[2]
      )}
    </section>
  );
}

export function ConnectWorkspace({ project, ...actions }: Props) {
  const initialPage: AppPage = actions.activeTab === 'impact' ? 'workspace' : actions.activeTab;
  return (
    <ProjectStoreProvider initialProject={project}>
      <InitialTabSync initialPage={initialPage} />
      <Editor {...actions} />
    </ProjectStoreProvider>
  );
}

function InitialTabSync({ initialPage }: { initialPage: AppPage }) {
  const { setCurrentPage } = useProjectStore();
  React.useEffect(() => {
    setCurrentPage(initialPage);
  }, [initialPage, setCurrentPage]);
  return null;
}
