import type { AcceptanceCriterion, Project, Requirement } from '../types/briefready';

export function isExplicitExclusion(description: string) {
  return /^(?:(?:please |we )?(?:do not|don't|must not)\s+(?:build|include|implement|add|support|provide)|exclude\b|out of scope\b)|\bis (?:excluded|out of scope)\b/i.test(description.trim());
}

export function clarificationSummary(project: Project): string {
  const gaps = project.requirements.filter(r => r.status !== 'confirmed');
  const pending = project.proposedChanges.filter(c => c.status === 'pending').length;
  const open = project.clarificationQuestions.filter(q => q.status === 'open').length;
  const notes: string[] = [];
  if (gaps.length) notes.push('Requirements needing clarification: ' + gaps.map(r => r.code).join(', ') + '.');
  if (pending) notes.push('Proposals awaiting human approval: ' + pending + '.');
  if (open) notes.push('Open questions: ' + open + '.');
  if (!project.clarificationQuestions.length) notes.push('No clarification questions generated.');
  if (!notes.length && project.clarificationQuestions.some(q => q.status === 'answered')) {
    return 'Answered questions still require review.';
  }
  return notes.join(' ') || 'All known clarification blockers resolved.';
}

export function reviewedBrief(project: Project) {
  const brief = { ...project.finalBrief };
  for (const key of ['objectives', 'deliverables', 'inScope', 'outOfScope', 'dependencies'] as const) {
    brief[key] = brief[key].flatMap(item => {
      if (item.provenance !== 'source_backed' || !item.sourceEvidenceCode?.startsWith('REQ-')) return [item];
      const req = project.requirements.find(r => r.code === item.sourceEvidenceCode);
      if (req?.status !== 'confirmed') return [];
      if (item.derivedFrom === 'title') return [{ ...item, text: req.title }];
      if (item.derivedFrom === 'category-title') return [{ ...item, text: req.category + ': ' + req.title }];
      return [item];
    });
  }
  // A gap may become confirmed only after intake, so it had no original scope row.
  for (const req of project.requirements) {
    if (req.status !== 'confirmed' || req.provenance !== 'clarification_backed') continue;
    if (project.scopeChanges.some(s => s.createdRequirementId === req.id)) continue;
    if ([...brief.inScope, ...brief.outOfScope].some(item => item.sourceEvidenceCode === req.code)) continue;
    const scope = isExplicitExclusion(req.description) ? brief.outOfScope : brief.inScope;
    scope.push({ id: 'reviewed_' + req.id, text: req.description,
      sourceEvidenceCode: req.code, provenance: 'source_backed' });
  }
  return brief;
}

export function criterionEligible(ac: AcceptanceCriterion, requirements: Requirement[]) {
  if (!ac.requirementId && !ac.requirementCode) return true;
  return requirements.some(r => (ac.requirementId ? r.id === ac.requirementId : r.code === ac.requirementCode) && r.status === 'confirmed');
}

export function reviewCriteria(project: Project, requirements: Requirement[]) {
  return project.acceptanceCriteria.map(ac => {
    if (!ac.approved || (!ac.requirementId && !ac.requirementCode)) return ac;
    const linked = (r: Requirement) => ac.requirementId ? r.id === ac.requirementId : r.code === ac.requirementCode;
    const before = project.requirements.find(linked);
    const after = requirements.find(linked);
    if (after?.status === 'confirmed' && before?.status === 'confirmed' && before.title === after.title &&
        before.description === after.description && before.category === after.category) return ac;
    return { ...ac, approved: false };
  });
}
