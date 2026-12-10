import assert from 'node:assert/strict';
import { lookup } from 'node:dns/promises';
import { classifyTransportError } from './transport-diagnostics.mjs';
import { mkdir, open, readFile } from 'node:fs/promises';
import { once } from 'node:events';
import dotenv from 'dotenv';
import { createApiApp } from '../server/app.ts';
import { getServerConfig } from '../server/config.ts';

function fixtureOutput(route, data) {
  const description = 'Students must reserve a study room online.';
  switch (route) {
    case '/api/projects/analyze':
      return {requirements:[{title:'Study room',description,category:'Booking',status:'confirmed',evidenceQuote:description}],
        clarificationQuestions:[],conflicts:[],scopeChanges:[],acceptanceCriteria:[],
        briefSummary:{overview:description,objectives:[],deliverables:[],dependencies:[]}};
    case '/api/clarifications/diff':
      return {proposedTitle:'Study room',proposedDescription:data.replyText,proposedStatus:'confirmed',
        newEvidenceQuote:data.replyText,contradictsOriginal:false};
    case '/api/scope/detect-creep':
      return {classification:'new_feature',title:'Video calls',description:data.followUpText,sourceQuote:data.followUpText,
        impactAssessment:'Requires a separate application',riskLevel:'high'};
    case '/api/brief/acceptance-criteria':
      return {criteria:[{requirementCode:data.requirements[0].code,given:'An available room',when:'A student reserves it',
        then:'The booking is recorded',verificationMethod:'Inspect the reservation'}]};
    default: throw new Error('Unknown fixture route');
  }
}

async function main() {
  const hostname = 'generativelanguage.googleapis.com';
  const flag = process.argv[2];
  const laptop = flag === '--flash38-laptop-unbilled';
  assert.ok(process.argv.length <= 3 && (laptop || [undefined,'--remaining-two','--flash38-live-unbilled','--flash38-mock'].includes(flag)));
  if (laptop) assert.notEqual(process.env.NODE_TLS_REJECT_UNAUTHORIZED,'0','Certificate verification must be enabled');
  const mock = flag === '--flash38-mock';
  const flash = mock || laptop || flag === '--flash38-live-unbilled';
  const model = flash ? 'gemini-3.8-flash' : 'gemini-4-hydrogen';
  if (!mock) await lookup(hostname);
  const local = mock ? {GEMINI_API_KEY:'offline-fixture', GEMINI_DAILY_REQUEST_LIMIT:'4'} : dotenv.parse(await readFile('.env'));
  assert.ok(local.GEMINI_API_KEY?.trim(), 'Missing local key');
  if (!flash) assert.equal(local.GEMINI_MODEL, model);
  assert.equal(local.GEMINI_DAILY_REQUEST_LIMIT,'4');
  // This runner selects its model only inside this isolated process.
  process.env.GEMINI_MODEL = model;
  process.env.GEMINI_API_KEY = local.GEMINI_API_KEY;
  process.env.GEMINI_DAILY_REQUEST_LIMIT = '4';
  const config = getServerConfig();
  assert.ok(config.modelAllowlisted);
  assert.ok(!process.env.GOOGLE_GEMINI_BASE_URL && !process.env.GOOGLE_VERTEX_BASE_URL);
  const directFetch = globalThis.fetch;
  const finishRemaining = process.argv.includes('--remaining-two');
  const runLimit = finishRemaining ? 2 : 4;
  let attempts = 0;
  let reserved = 0;
  let ledger;
  let transportValidated = false;
  let currentPayload;
  let currentRoute;
  async function record(line) {
    if (ledger) {
      await ledger.writeFile(line+'\n');
      await ledger.sync();
    }
  }
  globalThis.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.hostname === '127.0.0.1') return directFetch(input, init);
    assert.ok(url.origin === 'https://' + hostname && url.pathname.endsWith('/models/' + model + ':generateContent'));
    assert.ok(attempts < reserved && attempts < runLimit, 'No additional provider attempts authorized');
    const request = new Request(input,init);
    assert.equal(request.method,'POST');
    attempts++;
    if (flash) await record('Dispatch '+attempts+' '+currentRoute+' '+model);
    try {
      let response;
      if (mock) {
        const body = await request.json();
        assert.equal(body.generationConfig.responseMimeType,'application/json');
        assert.ok(body.generationConfig.responseSchema?.properties);
        const output = fixtureOutput(currentRoute,currentPayload);
        response = Response.json({modelVersion:model,candidates:[{finishReason:'STOP',content:{role:'model',parts:[{text:JSON.stringify(output)}]}}]});
      } else {
        response = await directFetch(request,{redirect:'error'});
      }
      if (flash) {
        const data = await response.clone().json().catch(()=>({}));
        const version = data?.modelVersion;
        transportValidated = response.status === 200 && typeof version === 'string' &&
          (version === model || version.startsWith(model+'-')) && data?.candidates?.[0]?.finishReason === 'STOP';
        await record('Provider HTTP '+response.status+'; model and finish verified='+transportValidated);
      }
      console.log('Gemini transport HTTP', response.status);
      return response;
    } catch (error) {
      const diagnostic = classifyTransportError(error);
      console.log('Gemini transport failure', diagnostic);
      if (flash) await record('Transport failure '+diagnostic);
      throw error;
    }
  };
  const app = createApiApp({ config, disableRequestLogs: true });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  let count = 0;
  const health = async () => (await fetch(base + '/api/health')).json();
  async function post(route, data) {
    assert.ok(count < runLimit);
    reserved = count + 1;
    currentRoute = route;
    currentPayload = data;
    transportValidated = false;
    await record('Reserved ' + (++count) + ' ' + route);
    const response = await fetch(base + route, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...data, mode: 'gemini' }),
    });
    console.log(route, 'HTTP', response.status);
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      const code = body.error?.code;
      const message = body.error?.message;
      const detail = message === 'Gemini clarification diff output failed schema validation.' ? 'schema validation'
        : message === 'The model returned evidence absent from the client message.' ? 'source evidence mismatch'
        : 'no further diagnostic';
      console.log('Category:', ['INVALID_AI_OUTPUT','UPSTREAM_ERROR','QUOTA_EXHAUSTED','REQUEST_TIMEOUT','API_UNAVAILABLE','VALIDATION_ERROR'].includes(code) ? code : 'UNKNOWN', detail);
      throw new Error('Endpoint failure');
    }
    if (flash) assert.ok(transportValidated,'Provider model or completion unverified');
    const result = await response.json();
    assert.equal(result.meta?.mode, 'gemini_live');
    assert.equal(result.meta.model, model);
    assert.equal(attempts, count);
    assert.equal((await health()).budget.used, count);
    return result;
  }
  try {
    const initial = await health();
    assert.ok(initial.geminiConfigured && initial.modelAllowlisted && initial.budget.limit === 4);
    await mkdir('build', { recursive: true });
    // Exclusive creation prevents repeats after interruption or a second invocation.
    const primaryLedger = 'build/briefready-four-call-authorization.log';
    const name = 'Synthetic library';
    const source = 'Students must reserve a study room online. Staff must see the reservation list. The budget has not been decided.';
    let confirmed;
    let projectId;
    if (finishRemaining) {
      const original = (await readFile(primaryLedger, 'utf8')).trim().split(/\r?\n/);
      assert.deepEqual(original, ['Reserved 1 /api/projects/analyze', 'Reserved 2 /api/clarifications/diff']);
      ledger = await open('build/briefready-remaining-two-authorization.log', 'wx');
      projectId = 'synthetic-library-audit';
      confirmed = [{id:'req-room',code:'REQ-001',category:'Booking',status:'confirmed',
        title:'Study room reservations',description:'Students must reserve a study room online.'}];
    } else {
      if (!mock) {
        const flashLedger = laptop ? 'build/briefready-flash38-laptop-authorization.log' : 'build/briefready-flash38-four-authorization.log';
        ledger = await open(flash ? flashLedger : primaryLedger, 'wx');
      }
      const { project } = await post('/api/projects/analyze', { projectName: name, requestText: source });
      if (flash) assert.equal(project.analysisModel, model);
      projectId = project.id;
      confirmed = project.requirements.filter(r => r.status === 'confirmed');
      assert.ok(confirmed.length > 0 && project.approvedBaseline === null);
      for (const req of confirmed) {
        assert.ok(req.evidenceRefs.length);
        for (const ev of req.evidenceRefs) assert.ok(ev.quote && source.slice(ev.startOffset, ev.endOffset) === ev.quote);
      }
      const target = confirmed[0];
      const common = {projectId, projectName: name};
      const replyText = 'Only registered students may reserve a room.';
      const { proposedChange } = await post('/api/clarifications/diff', {
        ...common, originalMessage: source, targetRequirement: target, replyText,
        question: {id:'q-audit', code:'Q-01', question:'Who can reserve a room?', category:'Scope', priority:'high', linkedRequirementIds:[target.id]},
        currentBudget:'Unconfirmed', currentTimeline:'Unconfirmed',
      });
      assert.equal(proposedChange.requirementId, target.id);
      if (flash) assert.equal(proposedChange.analysisMode,'gemini_live');
      assert.equal(proposedChange.status,'pending');
      assert.ok(proposedChange.newEvidenceQuote && replyText.includes(proposedChange.newEvidenceQuote));
    }
    const common = {projectId, projectName: name};
    const followUpText = 'Please also build a separate native iOS video conferencing app.';
    const {scopeChange} = await post('/api/scope/detect-creep', {
      ...common, followUpText, existingRequirements:confirmed,
      approvedBaseline:{version:'v1.0',summary:'Study room reservations only',baselineBudget:'Unconfirmed',baselineTimeline:'Unconfirmed',approvedRequirementIds:confirmed.map(r=>r.id)},
    });
    if (flash) assert.equal(scopeChange.analysisMode,'gemini_live');
    assert.ok(['scope_creep','new_feature'].includes(scopeChange.classification));
    assert.ok(scopeChange.sourceQuote && followUpText.includes(scopeChange.sourceQuote));
    const {criteria} = await post('/api/brief/acceptance-criteria',{...common,requirements:confirmed});
    assert.ok(criteria.length);
    for (const c of criteria) assert.ok(c.approved === false && c.provenance === 'gemini_suggestion' && confirmed.some(r=>r.id===c.requirementId) && c.given && c.when && c.then && c.verificationMethod);
    assert.equal((await health()).budget.remaining,4 - runLimit);
    if (flash) await record('PASS '+count+' route assertions; remaining allowance 0');
    console.log('PASS:', count, mock ? 'mocked endpoint responses validated' : 'live endpoint responses validated');
  } finally {
    await ledger?.close();
    globalThis.fetch = directFetch;
    server.closeAllConnections();
    server.close();
  }
}
main().catch(err => {
  // Never print provider bodies, request headers, keys or arbitrary assertion values.
  console.error('Live verification stopped:', err.code || err.name);
  process.exitCode = 1;
});
