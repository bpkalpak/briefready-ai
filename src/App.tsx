import React from 'react';
import { AppShell } from './components/layout/AppShell';
import { ProjectStoreProvider, useProjectStore } from './context/ProjectStoreContext';
import { ClarificationCenterPage } from './pages/ClarificationCenterPage';
import { DashboardPage } from './pages/DashboardPage';
import { DemoWorkspacePage } from './pages/DemoWorkspacePage';
import { FinalBriefPage } from './pages/FinalBriefPage';
import { NewProjectPage } from './pages/NewProjectPage';
import { RequirementWorkspacePage } from './pages/RequirementWorkspacePage';
import { RiskScopeMonitorPage } from './pages/RiskScopeMonitorPage';

const ConnectPage = React.lazy(async () => ({ default: (await import('./pages/ConnectPage')).ConnectPage }));

type ConnectSummary = {title:string; role:string; revision:number};

const ActivePageRouter = ({onConnectChange}:{onConnectChange:(space:ConnectSummary|null)=>void}) => {
  const { currentPage } = useProjectStore();

  switch (currentPage) {
    case 'connect': return <React.Suspense fallback={<p role="status">Loading Client Portal…</p>}><ConnectPage onSpaceChange={onConnectChange} /></React.Suspense>;
    case 'dashboard':
      return <DashboardPage />;
    case 'new-project':
      return <NewProjectPage />;
    case 'workspace':
      return <RequirementWorkspacePage />;
    case 'clarifications':
      return <ClarificationCenterPage />;
    case 'risk-monitor':
      return <RiskScopeMonitorPage />;
    case 'final-brief':
      return <FinalBriefPage />;
    case 'demos':
      return <DemoWorkspacePage />;
    default:
      return <DashboardPage />;
  }
};

export default function App() {
  const [connectSpace,setConnectSpace] = React.useState<ConnectSummary|null>(null);
  return (
    <ProjectStoreProvider>
      <AppShell connectSpace={connectSpace}>
        <ActivePageRouter onConnectChange={setConnectSpace} />
      </AppShell>
    </ProjectStoreProvider>
  );
}
