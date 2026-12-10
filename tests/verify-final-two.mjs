import assert from 'node:assert/strict';
import { lookup } from 'node:dns/promises';
import { classifyTransportError } from './transport-diagnostics.mjs';
import { once } from 'node:events';
import { open, readFile } from 'node:fs/promises';
import dotenv from 'dotenv';
import { createApiApp } from '../server/app.ts';
import { getServerConfig } from '../server/config.ts';

const model = 'gemini-4-hydrogen';
const host = 'generativelanguage.googleapis.com';
const target = { id:'room', code:'REQ-001', title:'Study room reservations', description:'Students must reserve a study room online.', category:'Booking', status:'confirmed' };
const replyText = 'Only registered students may reserve a room.';
const question = { id:'who', code:'Q-01', question:'Who may reserve a room?', category:'Access', priority:'high', linkedRequirementIds:[target.id] };
const common = { projectId:'synthetic-library', projectName:'Synthetic Library', mode:'gemini' };
const routes = [
  ['/api/clarifications/diff', { ...common, originalMessage:target.description, targetRequirement:target, replyText, question, currentBudget:'Unknown', currentTimeline:'Unknown' }],
  ['/api/brief/acceptance-criteria', { ...common, requirements:[target] }],
];
const allow = (value, choices) => choices.includes(value) ? value : 'unknown';
function verify(index, result) {
  assert.equal(result.meta?.mode, 'gemini_live');
  assert.equal(result.meta.model, model);
  if (index === 0) {
    const change = result.proposedChange;
    assert.equal(change.projectId, common.projectId);
    assert.equal(change.requirementId, target.id);
    assert.equal(change.requirementCode, target.code);
    assert.equal(change.before.description, target.description);
    assert.equal(change.questionId, question.id);
    assert.equal(change.replyId, result.reply.id);
    assert.equal(change.status, 'pending');
    assert.equal(change.analysisMode, 'gemini_live');
    assert.ok(change.newEvidenceQuote && replyText.includes(change.newEvidenceQuote));
    assert.deepEqual(change.briefFieldUpdates, {});
  } else {
    assert.ok(result.criteria.length > 0);
    for (const c of result.criteria) {
      assert.equal(c.projectId, common.projectId);
      assert.equal(c.requirementId, target.id);
      assert.equal(c.requirementCode, target.code);
      assert.equal(c.provenance, 'gemini_suggestion');
      assert.equal(c.approved, false);
      assert.ok([c.given,c.when,c.then,c.verificationMethod].every(v => typeof v === 'string' && v.trim()));
    }
  }
}

async function run() {
  const mode = process.argv[2];
  assert.ok(process.argv.length === 3 && ['--mock','--live-unbilled','--criteria-mock','--criteria-live-unbilled'].includes(mode));
  const criteriaOnly = mode.startsWith('--criteria-');
  const mock = mode.endsWith('-mock');
  const selected = criteriaOnly ? routes.slice(1) : routes;
  const limit = selected.length;
  const ledgerPath = criteriaOnly ? 'build/briefready-criteria-only-authorization.log' : 'build/briefready-final-two-authorization.log';
  if (criteriaOnly && !mock) {
    const prior = (await readFile('build/briefready-final-two-authorization.log','utf8')).trim().split(/\r?\n/).map(line => JSON.parse(line));
    assert.equal(prior.length,3);
    assert.equal(prior[0].authorized,2);
    assert.equal(prior[0].mode,'live');
    assert.deepEqual(prior[1],{route:routes[0][0],dispatch:1});
    assert.equal(prior[2].route,routes[0][0]);
    assert.equal(prior[2].attempts,1);
    assert.equal(prior[2].validation,'failed');
  }
  let key = 'offline-fixture';
  if (!mock) {
    const local = dotenv.parse(await readFile('.env'));
    assert.equal(local.GEMINI_MODEL,model);
    assert.equal(local.GEMINI_DAILY_REQUEST_LIMIT,'4');
    assert.ok(local.GEMINI_API_KEY?.trim());
    key = local.GEMINI_API_KEY.trim();
    await lookup(host);
  }
  assert.ok(!process.env.GOOGLE_GEMINI_BASE_URL && !process.env.GOOGLE_VERTEX_BASE_URL);
  const config = { ...getServerConfig(), geminiApiKey:key, geminiModel:model, dailyGeminiRequestLimit:limit };
  assert.ok(config.modelAllowlisted);
  const nativeFetch = globalThis.fetch;
  const app = createApiApp({config, disableRequestLogs:true});
  const server = app.listen(0,'127.0.0.1');
  await once(server,'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  let ledger, active, attempts = 0;
  async function record(data) {
    const line = JSON.stringify(data);
    if (ledger) { await ledger.writeFile(line+'\n'); await ledger.sync(); }
    console.log(line);
  }
  try {
    if (!mock) ledger = await open(ledgerPath,'wx');
    await record({mode:mock?'mock':'live', authorized:limit, model});
    globalThis.fetch = async (input, init) => {
      const req = new Request(input,init);
      assert.equal(req.url,'https://'+host+'/v1beta/models/'+model+':generateContent');
      assert.equal(req.method,'POST');
      assert.ok(active && attempts === active.index && attempts < limit);
      attempts++;
      await record({route:active.route, dispatch:attempts});
      const started = performance.now();
      try {
        let response;
        if (mock) {
          const body = await req.json();
          assert.equal(body.generationConfig.responseMimeType,'application/json');
          assert.ok(body.generationConfig.responseSchema);
          const fixture = active.route === routes[0][0] ?
            {proposedTitle:target.title, proposedDescription:replyText, proposedStatus:'confirmed', newEvidenceQuote:replyText, contradictsOriginal:false} :
            {criteria:[{requirementCode:target.code,given:'A registered student',when:'A reservation is submitted',then:'The room is reserved',verificationMethod:'Inspect the reservation'}]};
          response = Response.json({modelVersion:model,candidates:[{finishReason:'STOP',content:{role:'model',parts:[{text:JSON.stringify(fixture)}]}}]});
        } else response = await nativeFetch(req,{redirect:'error'});
        const json = await response.clone().json().catch(()=>({}));
        active.upstream = response.status;
        active.finish = allow(json?.candidates?.[0]?.finishReason,['STOP','MAX_TOKENS','SAFETY','RECITATION','OTHER','BLOCKLIST','PROHIBITED_CONTENT','SPII','MALFORMED_FUNCTION_CALL']);
        active.providerCategory = json?.error ? allow(json.error.status,['INVALID_ARGUMENT','PERMISSION_DENIED','NOT_FOUND','RESOURCE_EXHAUSTED','INTERNAL','UNAVAILABLE','DEADLINE_EXCEEDED','UNAUTHENTICATED']) : undefined;
        active.modelMatches = json?.modelVersion ? json.modelVersion === model || json.modelVersion.startsWith(model+'-') : undefined;
        return response;
      } catch (err) {
        active.transportError = classifyTransportError(err);
        throw err;
      } finally {
        active.durationMs = Math.round(performance.now()-started);
      }
    };
    const initial = await (await nativeFetch(base+'/api/health')).json();
    assert.equal(initial.budget.used,0);
    assert.equal(initial.budget.remaining,limit);
    for (const [index,[route,data]] of selected.entries()) {
      active = {index,route,model,validation:'failed'};
      try {
        const res = await nativeFetch(base+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
        active.http = res.status;
        const result = await res.json();
        if (result.error) {
          active.category = allow(result.error.code,['INVALID_AI_OUTPUT','UPSTREAM_ERROR','VALIDATION_ERROR','REQUEST_TIMEOUT','QUOTA_EXHAUSTED','API_UNAVAILABLE']);
          active.message = allow(result.error.message, ['Gemini returned non-JSON structured output.','Gemini returned an empty response body.','Gemini did not complete the structured response.','The model returned evidence absent from the client message.','Gemini acceptance criteria output failed schema validation.','Gemini clarification diff output failed schema validation.','Gemini returned no criteria for the selected requirements.']);
        }
        assert.equal(active.http,200);
        assert.equal(active.upstream,200);
        assert.equal(active.finish,'STOP');
        assert.notEqual(active.modelMatches,false);
        verify(route === routes[0][0] ? 0 : 1,result);
        assert.equal(attempts,index+1);
        const health = await (await nativeFetch(base+'/api/health')).json();
        assert.equal(health.budget.used,attempts);
        active.validation = 'passed';
      } finally { await record({...active,attempts}); }
    }
  } finally {
    globalThis.fetch = nativeFetch;
    server.closeAllConnections();
    server.close();
    await ledger?.close();
  }
}
run().catch(err=>{
  console.error('Stopped:',allow(err?.code,['ENOTFOUND','EAI_AGAIN','EEXIST','ERR_ASSERTION','ENOENT']));
  process.exitCode=1;
});
