import React from 'react';
import { useProjectStore } from '../context/ProjectStoreContext';
import type { Requirement, ClarificationQuestion } from '../types/briefready';

export function ShareRequirement({requirement,question}:{requirement?:Requirement;question?:ClarificationQuestion}) {
  const {activeProject,setCurrentPage}=useProjectStore();
  const reference=requirement?.evidenceRefs.find(e=>e.quote.trim() && activeProject.sourceMessages.some(m=>m.id===e.sourceMessageId && m.originalText.includes(e.quote)));
  if (!requirement || !reference) return null;
  return <button className="btn-swiss-secondary" onClick={()=>{
    sessionStorage.setItem('br.connect.selection',JSON.stringify({projectId:activeProject.id,requirementId:requirement.id,questionId:question?.id}));
    setCurrentPage('connect');
  }}>Share selected requirement with a client</button>;
}
