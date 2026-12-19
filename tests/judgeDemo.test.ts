import assert from 'node:assert/strict';
import test from 'node:test';
import { advanceDemo, demoImpact, demoPlan, exportDemoPlan, INITIAL_DEMO, type DemoState } from '../src/data/judgeDemo';

const connect = (choice: 0 | 1 = 0): DemoState => {
  let s = advanceDemo(INITIAL_DEMO, { type: 'reply', choice });
  s = advanceDemo(s, { type: 'sign' });
  return advanceDemo(s, { type: 'approve' });
};
const plan = (choice: 0 | 1 = 0) => advanceDemo(
  advanceDemo(advanceDemo(connect(choice), { type: 'edge' }), { type: 'edge' }), { type: 'generate' });

test('judge demo requires a reply and sign-off before approval; reset clears all state', () => {
  assert.strictEqual(advanceDemo(INITIAL_DEMO, { type: 'approve' }), INITIAL_DEMO);
  assert.strictEqual(advanceDemo(INITIAL_DEMO, { type: 'sign' }), INITIAL_DEMO);
  assert.equal(connect().approved, true);
  assert.equal(advanceDemo(connect(), { type: 'reply', choice: 1 }).reply, 0);
  assert.strictEqual(advanceDemo(plan(), { type: 'reset' }), INITIAL_DEMO);
});

test('judge graph traces approved direct and indirect dependencies and excludes unrelated work', () => {
  let s = advanceDemo(connect(), { type: 'edge' });
  assert.deepEqual(demoImpact(s).direct, ['REQ-02']);
  assert.deepEqual(demoImpact(s).indirect, []);
  s = advanceDemo(s, { type: 'edge' });
  assert.deepEqual(demoImpact(s).indirect, ['REQ-03']);
  assert.deepEqual(demoImpact(s).unaffected, ['REQ-04']);
});

test('judge exports contain only reviewed simulated work and unexecuted draft tests', () => {
  const draft = plan(1);
  assert.equal(exportDemoPlan(draft, 'json'), null);
  assert.match(demoPlan(draft)[0].task, /Hide the unverified label/);
  const reviewed = advanceDemo(draft, { type: 'review' });
  const csv = exportDemoPlan(reviewed, 'csv')!;
  const j = JSON.parse(exportDemoPlan(reviewed, 'json')!);
  assert.deepEqual(j.items.map((i: { requirement: string }) => i.requirement), ['REQ-01', 'REQ-02', 'REQ-03']);
  assert.equal(j.items[0].testExecution, 'Drafted, not run');
  assert.match(csv, /Synthetic simulation/);
  assert.match(csv, /Drafted, not run/);
  assert.equal(csv.trim().split('\r\n').length, 4);
  assert.doesNotMatch(csv, /REQ-04/);
});
