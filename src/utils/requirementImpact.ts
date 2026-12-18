import type { Project } from '../types/briefready';

export interface ImpactRecord {
  kind: 'Clarification' | 'Requirement change' | 'Conflict' | 'Acceptance criterion' | 'Scope change';
  id: string;
  label: string;
  status: string;
}

export function requirementImpact(project: Project, requirementId: string): ImpactRecord[] {
  const requirement = project.requirements.find(item => item.id === requirementId);
  if (!requirement) return [];
  return [
    ...project.clarificationQuestions.filter(q => q.linkedRequirementIds.includes(requirementId))
      .map(q => ({kind: 'Clarification' as const, id:q.id, label:q.question, status:q.status})),
    ...project.proposedChanges.filter(change => change.requirementId === requirementId)
      .map(change => ({kind: 'Requirement change' as const, id:change.id, label:change.after.description, status:change.status})),
    ...project.conflicts.filter(conflict => [conflict.requirementAId, conflict.requirementBId].includes(requirementId))
      .map(conflict => ({kind: 'Conflict' as const, id:conflict.id, label:conflict.title, status:conflict.status})),
    ...project.acceptanceCriteria.filter(ac => ac.requirementId ? ac.requirementId === requirementId : ac.requirementCode === requirement.code)
      .map(ac => ({kind: 'Acceptance criterion' as const, id:ac.id, label:ac.then, status:ac.approved ? 'approved' : 'pending'})),
    ...project.scopeChanges.filter(change => change.relatedRequirementCodes?.includes(requirement.code) || change.createdRequirementId === requirementId)
      .map(change => ({kind: 'Scope change' as const, id:change.id, label:change.title, status:change.decision})),
  ];
}
