import assert from 'node:assert/strict';
import { openSync, closeSync, writeSync, fsyncSync } from 'node:fs';
import { getServerConfig } from '../server/config.ts';
import { createLiveGeminiProvider, GeminiGatewayError } from '../server/geminiClient.ts';
import { suggestDependencies } from '../server/dependencySuggestions.ts';
import { suggestPlanTasks } from '../server/executionPlans.ts';
import { generatePlan, planInput } from '../src/utils/executionPlan.ts';
import { SYNTHETIC_SCENARIOS } from '../src/data/syntheticFixtures.ts';

const model = 'gemini-3.5-flash-lite';
const ledger = new URL('../phase17b-flash-lite.jsonl', import.meta.url);
const offline = process.argv[2] === '--offline';
const args = offline ? ['--offline'] : ['--authorized-phase17b', '--confirmed-unbilled-project-and-quota'];
assert.deepEqual(process.argv.slice(2), args);

async function verify() {
  if (offline) process.env.GEMINI_API_KEY = 'offline-placeholder';
  else await import('dotenv/config');
  // Overrides exist only in this short-lived process.
  Object.assign(process.env, {
    GEMINI_MODEL: model, GEMINI_DAILY_REQUEST_LIMIT: '2', BRIEFREADY_DEMO_ONLY: 'false'
  });
  const config = getServerConfig();
  assert.ok(config.modelAllowlisted && config.geminiModel === model && config.dailyGeminiRequestLimit === 2);
  const provider = createLiveGeminiProvider(config);
  assert.ok(provider.isAvailable(), 'Existing key required');

  const fixture = SYNTHETIC_SCENARIOS[0].createProject();
  assert.equal(fixture.isSyntheticFixture, true);
  const space = '10000000-0000-4000-8000-000000000017';
  const input = planInput(fixture, space, 1, new Date().toISOString());
  const [first, second] = input.requirements;
  assert.ok(first?.evidence.length && second);
  const fd = offline ? undefined : openSync(ledger, 'wx');
  function record(status, details = {}) {
    const row = JSON.stringify({ at: new Date().toISOString(), model, operation, status, ...details });
    if (fd !== undefined) { writeSync(fd, row + '\n'); fsyncSync(fd); }
    console.log(row);
  }
  let operation = 'ImpactGraph';
  let calls = 0;
  const transport = globalThis.fetch;
  try {
    if (!offline) record('authorized', { maximum: 2, retries: 0, stopOnFailure: true });
    globalThis.fetch = async (resource, init) => {
      const request = new Request(resource, init);
      const expected = operation === 'ImpactGraph' ? 1 : 2;
      const url = new URL(request.url);
      assert.equal(url.origin, 'https://generativelanguage.googleapis.com');
      assert.equal(url.pathname, '/v1beta/models/' + model + ':generateContent');
      assert.equal(request.method, 'POST');
      const body = await request.clone().json();
      const schema = body.generationConfig.responseSchema;
      assert.equal(body.generationConfig.responseMimeType, 'application/json');
      assert.equal(schema.type, 'ARRAY');
      assert.deepEqual(schema.items.required, operation === 'ImpactGraph'
        ? ['from','to','kind','explanation','uncertainty','evidence','status'] : ['id','text']);
      assert.equal(++calls, expected);
      record(offline ? 'mock_transport' : 'dispatch', { attempt: calls });
      if (!offline) {
        const response = await transport(request, { redirect: 'error' });
        record('http_response', { httpStatus: response.status });
        return response;
      }
      const rows = operation === 'ImpactGraph' ? [{
        from: first.id, to: second.id, kind: 'prerequisite', explanation: 'Synthetic prerequisite.',
        uncertainty: 'Requires manager review.', evidence: first.evidence[0].quote, status: 'proposed'
      }] : input.requirements.map(r => ({ id: r.id, text: 'Implement ' + r.title }));
      return Response.json({ candidates: [{ finishReason: 'STOP', content: {
        role: 'model', parts: [{ text: JSON.stringify(rows) }]
      } }] });
    };
    const edges = await suggestDependencies(provider, fixture, space);
    assert.equal(calls, 1);
    assert.ok(edges.length && edges.every(e => e.origin === 'gemini' && e.status === 'proposed'));
    record('validated', { proposedEdges: edges.length });
    operation = 'Brief2Build';
    const edits = await suggestPlanTasks(provider, input);
    assert.equal(calls, 2);
    const tasks = generatePlan(input).items.filter(i => i.kind === 'task');
    assert.equal(tasks.length, input.requirements.length);
    for (const task of tasks) {
      assert.equal(task.review, 'suggested');
      assert.deepEqual(Object.keys(edits[task.id]), ['text']);
    }
    record('validated', { suggestedTasks: tasks.length });
  } catch (error) {
    record('failed', { category: error instanceof GeminiGatewayError ? error.code : 'VALIDATION_OR_RUNNER_FAILURE' });
    process.exitCode = 1;
  } finally {
    globalThis.fetch = transport;
    if (fd !== undefined) closeSync(fd);
  }
}
verify().catch(() => { console.error('Phase 17B preflight failed before dispatch.'); process.exitCode = 1; });
