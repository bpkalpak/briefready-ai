import assert from 'node:assert/strict';
import test from 'node:test';
import { analyzeProjectDeterministic } from '../server/deterministicAnalyzer.ts';
import { getServerConfig } from '../server/config.ts';
import { calculateScopeReadiness } from '../src/utils/scoring.ts';
import { applyLockScopeBaseline } from '../src/utils/projectTransitions.ts';
import { SYNTHETIC_SCENARIOS } from '../src/data/syntheticFixtures.ts';

function intake(projectName: string, requestText: string) {
  return analyzeProjectDeterministic({ projectName, requestText, clientName: 'Fixture', domainTag: 'Audit', mode: 'deterministic', simulateFailure: false });
}

test('Restaurant pickup orders wait for human baseline approval', () => {
  const project = intake('Dinner orders', 'Customers must pre-order dinner for campus pickup. Staff must print the order slips.');
  assert.equal(project.approvedBaseline, null);
  const locked = applyLockScopeBaseline(project);
  assert.ok(locked.approvedBaseline?.approvedRequirementIds.length);
  assert.equal(calculateScopeReadiness(locked).factors.find(f => f.id === 'baseline-bonus')?.points, 15);
});

test('Educational portal criteria remain drafts linked to requirements', () => {
  const project = intake('Evening academy', 'Students must download weekly course materials. Teachers must publish assignment results.');
  assert.ok(project.acceptanceCriteria.length);
  for (const criterion of project.acceptanceCriteria) {
    assert.equal(criterion.approved, false);
    assert.ok(project.requirements.some(r => r.id === criterion.requirementId));
    assert.ok(criterion.given && criterion.when && criterion.then);
  }
});

test('Incompatible total budgets in one currency produce a sourced conflict', () => {
  const project = intake('Cap review','The total budget is USD 3000. The total budget is USD 4500.');
  const conflict = project.conflicts.find(c => c.title.includes('total budget'));
  assert.ok(conflict);
  assert.notEqual(conflict.requirementAId, conflict.requirementBId);
  assert.match(conflict.evidenceA.quote,/3000/);
  assert.match(conflict.evidenceB.quote,/4500/);
});

test('A zero daily allowance survives environment parsing', () => {
  const prior = process.env.GEMINI_DAILY_REQUEST_LIMIT;
  try {
    process.env.GEMINI_DAILY_REQUEST_LIMIT = '0';
    assert.equal(getServerConfig().dailyGeminiRequestLimit, 0);
  } finally {
    if (prior === undefined) delete process.env.GEMINI_DAILY_REQUEST_LIMIT;
    else process.env.GEMINI_DAILY_REQUEST_LIMIT = prior;
  }
});

test('A highly incomplete brief shows the exact floor adjustment', () => {
  const project = SYNTHETIC_SCENARIOS[0].createProject();
  project.requirements = project.requirements.map(r => ({...r, status:'missing'}));
  const calculation = calculateScopeReadiness(project);
  assert.equal(calculation.score,0);
  assert.equal(calculation.factors.reduce((s,f)=>s+f.points,0),0);
});

test('Pending scope holds a fully reviewed brief below sign-off', () => {
  const project = SYNTHETIC_SCENARIOS[0].createProject();
  project.requirements = project.requirements.filter(r => r.status === 'confirmed');
  project.clarificationQuestions = [];
  project.conflicts = [];
  assert.ok(project.scopeChanges.some(s => s.decision === 'pending'));
  const calculation = calculateScopeReadiness(project);
  assert.equal(calculation.score,69);
  assert.equal(calculation.factors.reduce((s,f)=>s+f.points,0),69);
});

test('Two clients submitting identical requests get independent workspaces', () => {
  const text = 'Visitors must book timed entry slots for an evening planetarium show.';
  const first = intake('Matinee',text);
  const second = intake('Evening',text);
  assert.notEqual(first.id,second.id);
  first.requirements[0].title = 'Private revision';
  assert.notEqual(second.requirements[0].title,first.requirements[0].title);
});
