import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeProjectDeterministic, generateClarificationDiffDeterministic } from '../server/deterministicAnalyzer';
import {
  applyAcceptProposedChange, applyAddMissingOrUnclearRequirement, applyLockScopeBaseline,
  applyRecordClarificationReply, applyRejectProposedChange, applyUndoProposedChange, applyUpdateRequirement,
} from '../src/utils/projectTransitions';
import { reviewedBrief, clarificationSummary, criterionEligible } from '../src/utils/briefReview';
import { exportProjectBriefAsMarkdown, exportProjectBriefAsPlainText } from '../src/utils/exportBrief';

const signIn = 'Staff sign-in requirements are not yet finalized.';
const request = [
  'We need a mobile-friendly college canteen website where students can browse the daily food menu with prices, place food pre-orders, and view their order status.',
  'Canteen staff should be able to update menu availability and manage incoming orders.',
  signIn, 'The project budget is ₹50,000, and we want to launch within four weeks.',
].join(' ');
function analyze(requestText = request) {
  return analyzeProjectDeterministic({ requestText, projectName: 'Phase 8C Synthetic Canteen',
    clientName: 'Synthetic Canteen Client', domainTag: 'Education', mode: 'deterministic', simulateFailure: false });
}

test('canteen ambiguity retains exact offsets and a linked question without confirming sign-in', () => {
  const p = analyze(), r = p.requirements[2], e = r.evidenceRefs[0];
  assert.equal(r.status, 'unclear');
  assert.equal(request.slice(e.startOffset, e.endOffset), signIn);
  assert.ok(p.clarificationQuestions.some(q => q.linkedRequirementIds.includes(r.id)));
  assert.ok(!p.acceptanceCriteria.some(c => c.requirementId === r.id));
  for (const phrase of ['is undecided','is unspecified','is pending','remains unresolved']) {
    assert.equal(analyze('The authentication policy ' + phrase + '.').requirements[0].status,'unclear');
  }
});

test('explicit exclusions and confirmed negative constraints retain their meaning', () => {
  const p = analyze('Do not include biometric sign-in. Staff must not see student card details.');
  assert.ok(p.requirements.slice(0,2).every(r=>r.status==='confirmed'));
  assert.ok(p.finalBrief.outOfScope.some(i=>i.sourceEvidenceCode==='REQ-01'));
  assert.ok(p.finalBrief.inScope.some(i=>i.sourceEvidenceCode==='REQ-02'));
});

test('relative launch target, exact budget and menu operations survive analysis', () => {
  const p=analyze();
  assert.equal(p.finalBrief.timeline,'Requested target: launch within four weeks');
  assert.equal(p.finalBrief.budget,'₹50,000');
  assert.equal(p.requirements[1].category,'Operations & Admin');
  assert.ok(p.requirements[3].evidenceRefs[0].quote.endsWith('launch within four weeks.'));
  assert.match(analyze('Deliver the website in six days.').finalBrief.timeline,/six days/);
});

test('manual downgrades and gaps get distinct ranked questions and preserve applied history', () => {
  let p=analyze();
  const id=p.requirements[0].id;
  p=applyUpdateRequirement(p,id,{status:'unclear'}).project;
  const active=()=>p.clarificationQuestions.filter(q=>q.status==='open' && q.linkedRequirementIds.includes(id));
  assert.equal(active().length,1);
  const first=active()[0];
  assert.ok(first.rankingScore && first.impactExplanation.includes('REQ-01'));
  p=applyUpdateRequirement(p,id,{status:'missing'}).project;
  assert.equal(active()[0].id,first.id);
  p.clarificationQuestions=p.clarificationQuestions.map(q=>q.id===first.id?{...q,status:'applied'}:q);
  p=applyUpdateRequirement(p,id,{status:'unclear'}).project;
  assert.ok(p.clarificationQuestions.some(q=>q.id===first.id && q.status==='applied'));
  assert.notEqual(active()[0].id,first.id);
  for(const status of ['missing','unclear'] as const){
    p=applyAddMissingOrUnclearRequirement(p,{title:'Confirm holiday service',description:'Holiday coverage unknown',category:'Operations',status}).project;
    const r=p.requirements[p.requirements.length-1];
    assert.equal(p.clarificationQuestions.filter(q=>q.linkedRequirementIds.includes(r.id)).length,1);
  }
  assert.equal(new Set(p.clarificationQuestions.map(q=>q.code)).size,p.clarificationQuestions.length);
});

test('reviewed sections, criterion eligibility and exports follow decisions without rewriting a baseline or authored text', () => {
  let p=applyLockScopeBaseline(analyze(),'Human-approved scope');
  const baseline=structuredClone(p.approvedBaseline);
  const req=p.requirements[0], ac=p.acceptanceCriteria.find(c=>c.requirementId===req.id)!;
  p.finalBrief.overview='Edited canteen pilot overview.';
  p.finalBrief.dependencies.push({id:'dep',text:req.title,sourceEvidenceCode:req.code,provenance:'source_backed'});
  p.finalBrief.inScope.push({id:'manual',text:'Human-authored scope note',provenance:'synthetic_suggestion'});
  p.acceptanceCriteria=p.acceptanceCriteria.map(c=>({...c,approved:true}));
  p=applyUpdateRequirement(p,req.id,{status:'unclear'}).project;
  const reviewed=reviewedBrief(p);
  for(const group of [reviewed.objectives,reviewed.deliverables,reviewed.inScope,reviewed.dependencies]){
    assert.ok(!group.some(item=>item.sourceEvidenceCode===req.code));
  }
  assert.ok(reviewed.inScope.some(item=>item.id==='manual'));
  assert.equal(criterionEligible(ac,p.requirements),false);
  assert.equal(p.acceptanceCriteria.find(c=>c.id===ac.id)?.approved,false);
  assert.ok(p.acceptanceCriteria.filter(c=>c.requirementId!==req.id).every(c=>c.approved));
  assert.deepEqual(p.approvedBaseline,baseline);
  const md=exportProjectBriefAsMarkdown(p);
  assert.match(md,/Edited canteen pilot overview/);
  assert.match(md,/Blocked pending requirement review/);
  assert.doesNotMatch(md,/All clarification questions resolved/);
  assert.equal(md.replace(/^#{1,3}\s+/gm,'').replace(/\*\*/g,'').replace(/^>\s+/gm,''),exportProjectBriefAsPlainText(p));
  p=applyUpdateRequirement(p,req.id,{status:'confirmed'}).project;
  assert.equal(p.acceptanceCriteria.find(c=>c.id===ac.id)?.approved,false);
});

test('empty queues distinguish absent questions, unresolved requirements, proposals and completed review', () => {
  const p=analyze();
  const q=p.clarificationQuestions[0];
  p.clarificationQuestions=[];
  assert.match(clarificationSummary(p),/REQ-03/);
  p.requirements=[];
  assert.equal(clarificationSummary(p),'No clarification questions generated.');
  p.clarificationQuestions=[{...q,status:'applied'}];
  assert.match(clarificationSummary(p),/blockers resolved/);
  p.proposedChanges=[{status:'pending'} as typeof p.proposedChanges[number]];
  assert.match(clarificationSummary(p),/awaiting human approval/);
});

test('manual gap reply requires human acceptance, and reject and undo preserve reviewed scope', () => {
  let p=applyAddMissingOrUnclearRequirement(analyze(),{
    title:'Pickup authorization', description:'Who verifies pickup?', category:'Operations', status:'missing',
  }).project;
  const r=p.requirements[p.requirements.length-1];
  const q=p.clarificationQuestions.find(q=>q.linkedRequirementIds.includes(r.id))!;
  const {reply,proposedChange}=generateClarificationDiffDeterministic({
    projectId:p.id, projectName:p.name, originalMessage:request, question:q, targetRequirement:r,
    currentBudget:p.finalBrief.budget, currentTimeline:p.finalBrief.timeline, mode:'deterministic',
    replyText:'The shift supervisor verifies each pickup.',
  });
  p=applyRecordClarificationReply(p,q.code,q.id,reply,proposedChange,{mode:'deterministic_fallback',notice:'Local test'});
  assert.match(clarificationSummary(p),/awaiting human approval/);
  const decide=(fn:typeof applyAcceptProposedChange)=>{
    const result=fn(p,proposedChange.id);
    assert.equal(result.ok,true,result.error);
    p=result.project;
  };
  decide(applyRejectProposedChange);
  assert.equal(p.requirements.find(req=>req.id===r.id)?.status,'missing');
  decide(applyUndoProposedChange);
  decide(applyAcceptProposedChange);
  assert.ok(reviewedBrief(p).inScope.some(item=>item.sourceEvidenceCode===r.code));
  decide(applyUndoProposedChange);
  assert.ok(!reviewedBrief(p).inScope.some(item=>item.sourceEvidenceCode===r.code));
});

test('changing a confirmed requirement category refreshes generated deliverables and revokes its criterion approval', () => {
  const project = analyze();
  const req = project.requirements[0];
  const criterion = project.acceptanceCriteria.find(c => c.requirementId === req.id)!;
  criterion.approved = true;
  const edited = applyUpdateRequirement(project, req.id, { category: 'Pickup Operations' }).project;
  assert.equal(edited.requirements[0].status, 'confirmed');
  assert.equal(edited.acceptanceCriteria.find(c => c.id === criterion.id)?.approved, false);
  assert.equal(reviewedBrief(edited).deliverables.find(i => i.sourceEvidenceCode === req.code)?.text,
    'Pickup Operations: ' + req.title);
});
