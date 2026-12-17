import React from 'react';
import { ProjectStoreProvider, useProjectStore } from '../context/ProjectStoreContext';
import { RequirementWorkspacePage } from './RequirementWorkspacePage';
import { ClarificationCenterPage } from './ClarificationCenterPage';
import { RiskScopeMonitorPage } from './RiskScopeMonitorPage';
import { FinalBriefPage } from './FinalBriefPage';
import { DashboardPage } from './DashboardPage';
import type { AppPage, Project } from '../types/briefready';

type Props={project:Project; save:(project:Project)=>void; share:(project:Project)=>void};
function Editor({save,share}:Omit<Props,'project'>){
  const {currentPage,setCurrentPage,activeProject}=useProjectStore();
  React.useEffect(()=>{if(currentPage==='connect') share(activeProject);},[currentPage,activeProject,share]);
  const pages: [AppPage,string,React.ReactNode][]=[
    ['workspace','Requirements',<RequirementWorkspacePage/>],['clarifications','Clarifications',<ClarificationCenterPage/>],
    ['risk-monitor','Risk monitor',<RiskScopeMonitorPage/>],['dashboard','Readiness',<DashboardPage/>],['final-brief','Final brief',<FinalBriefPage/>]
  ];
  return <section><nav aria-label="Collaborative workflow" className="flex flex-wrap gap-2">{pages.map(([id,label])=><button key={id} className="btn-swiss-secondary" onClick={()=>setCurrentPage(id)}>{label}</button>)}</nav>
    <button className="btn-swiss-primary my-3" onClick={()=>save(activeProject)}>Save workspace edits</button>
    {pages.find(([id])=>id===currentPage)?.[2]}</section>;
}
export function ConnectWorkspace({project,...actions}:Props){
  return <ProjectStoreProvider initialProject={project}><Editor {...actions}/></ProjectStoreProvider>;
}
