import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { createApiApp } from '../server/app.ts';
import { getServerConfig } from '../server/config.ts';

test('production with no explicit daily allowance reserves zero by default', t => {
  const previous = { ...process.env };
  t.after(() => { process.env = previous; });
  process.env.NODE_ENV = 'production';
  delete process.env.GEMINI_DAILY_REQUEST_LIMIT;
  delete process.env.GEMINI_DAILY_BUDGET;
  delete process.env.BRIEFREADY_DEMO_ONLY;
  assert.equal(getServerConfig().dailyGeminiRequestLimit, 0);
});

test('concurrent live requests from one peer spend at most four slots; deterministic recovery still works', async () => {
  let dispatches = 0;
  const app = createApiApp({disableRequestLogs:true, config:{dailyGeminiRequestLimit:12},
    geminiProvider:{model:'gemini-3.5-flash-lite',isAvailable:()=>true,
      async generateStructuredJson(){ dispatches++; return {criteria:[{requirementCode:'REQ-01',given:'Lunch is available',when:'Students order',then:'Order is recorded',verificationMethod:'Inspect pickup list'}]}; }}});
  const server = app.listen(0,'127.0.0.1');
  await once(server,'listening');
  try {
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const post = (mode:string)=>fetch('http://127.0.0.1:'+address.port+'/api/brief/acceptance-criteria',{
      method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({mode,projectId:'test',projectName:'Campus canteen',
        requirements:[{id:'req',code:'REQ-01',title:'Pre-order lunch',description:'Students pre-order lunch.',category:'Ordering',status:'confirmed'}]})});
    const responses = await Promise.all(Array.from({length:6},()=>post('gemini')));
    assert.deepEqual(responses.map(r=>r.status).sort(),[200,200,200,200,429,429]);
    assert.equal(dispatches,4);
    const recovery = await post('deterministic');
    assert.equal(recovery.status,200);
    assert.equal((await recovery.json()).meta.mode,'deterministic_fallback');
    assert.equal(dispatches,4);
  } finally {server.closeAllConnections(); server.close();}
});

for (const dailyLimit of [0, 4]) {
  test('anonymous fallback on all four routes with ' + (dailyLimit ? 'provider unavailable' : 'daily quota exhausted'), async () => {
    const { SYNTHETIC_SCENARIOS } = await import('../src/data/syntheticFixtures.ts');
    const { mapSdkErrorToGatewayError } = await import('../server/geminiClient.ts');
    const project = SYNTHETIC_SCENARIOS[0].createProject();
    const question = project.clarificationQuestions.find(q => q.linkedRequirementIds.length);
    assert.ok(question);
    const common = { projectId: project.id, projectName: project.name };
    const source = project.sourceMessages[0].originalText;
    const operations = [
      ['projects/analyze', { projectName: project.name, requestText: source }],
      ['clarifications/diff', { ...common, originalMessage: source, question,
        targetRequirement: project.requirements.find(r => r.id === question.linkedRequirementIds[0]),
        replyText: 'The cutoff is 11 AM.', currentBudget: project.finalBrief.budget, currentTimeline: project.finalBrief.timeline }],
      ['scope/detect-creep', { ...common, approvedBaseline: project.approvedBaseline, existingRequirements: project.requirements,
        followUpText: 'Add a delivery tracking application.' }],
      ['brief/acceptance-criteria', { ...common, requirements: project.requirements }],
    ] as const;
    let dispatches = 0;
    const app = createApiApp({ disableRequestLogs: true, config: { dailyGeminiRequestLimit: dailyLimit },
      geminiProvider: { model: 'gemini-3.5-flash-lite', isAvailable: () => true, async generateStructuredJson() {
        dispatches++;
        throw mapSdkErrorToGatewayError(Object.assign(new Error('Simulated outage'), { status: 503 }));
      } } });
    const server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    try {
      const address = server.address();
      assert.ok(address && typeof address !== 'string');
      for (const [route, data] of operations) {
        const post = (mode: string): Promise<Response> => fetch('http://127.0.0.1:' + address.port + '/api/' + route, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...data, mode }),
        });
        const failure = await post('gemini');
        assert.equal(failure.status, dailyLimit ? 502 : 429, route);
        assert.equal((await failure.json()).error.code, dailyLimit ? 'UPSTREAM_ERROR' : 'QUOTA_EXHAUSTED');
        const recovered = await post('deterministic');
        assert.equal(recovered.status, 200, route);
        assert.equal((await recovered.json()).meta.mode, 'deterministic_fallback');
      }
      assert.equal(dispatches, dailyLimit);
    } finally { server.closeAllConnections(); server.close(); }
  });
}
