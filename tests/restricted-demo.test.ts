import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { createApiApp } from '../server/app.ts';
import { SYNTHETIC_SCENARIOS } from '../src/data/syntheticFixtures.ts';
import { calculateScopeReadiness } from '../src/utils/scoring.ts';
import { rankAndDeduplicateQuestions } from '../src/utils/clarificationRanking.ts';
import { exportProjectBriefAsMarkdown } from '../src/utils/exportBrief.ts';

test('restricted server denies live mode and runs the judge operations for each synthetic fixture', async t => {
  const env = { ...process.env, BRIEFREADY_DEMO_ONLY:'true', GEMINI_API_KEY:'offline-sentinel', GEMINI_DAILY_REQUEST_LIMIT:'999' };
  const localFetch = globalThis.fetch;
  const intercepted = t.mock.method(globalThis,'fetch',async () => { throw new Error('Unexpected outbound request'); });
  const previous = process.env;
  process.env = env;
  let app;
  try { app = createApiApp({disableRequestLogs:true, config:{demoOnly:false, geminiApiKey:'dummy', dailyGeminiRequestLimit:8}}); } finally { process.env = previous; }
  const server = app.listen(0,'127.0.0.1');
  await once(server,'listening');
  const base = 'http://127.0.0.1:'+(server.address() as AddressInfo).port;
  // Use the original transport only for local HTTP. SDK fetch remains intercepted.
  try {
    async function post(route:string, data:object) {
      const send = (mode:string) => localFetch(base+route+'?model=gemini-4-hydrogen',{
        method:'POST', headers:{'Content-Type':'application/json','X-Gemini-Api-Key':'offline-sentinel'},
        body:JSON.stringify({...data,mode,demoOnly:false,dailyGeminiRequestLimit:999}),
      });
      const blocked = await send('gemini');
      assert.equal(blocked.status,503);
      assert.equal((await blocked.json()).error.code,'API_UNAVAILABLE');
      const res = await send('auto');
      assert.equal(res.status,200);
      const result = await res.json();
      assert.equal(result.meta.mode,'deterministic_fallback');
      assert.equal(result.meta.model,undefined);
      return result;
    }
    for (const scenario of SYNTHETIC_SCENARIOS) {
      const p = scenario.createProject();
      const source = p.sourceMessages[0].originalText;
      assert.ok(p.isSyntheticFixture && p.conflicts.length);
      assert.match(exportProjectBriefAsMarkdown(p),/synthetic demonstration fixture/i);
      assert.ok(calculateScopeReadiness(p).factors.length);
      const ranked = rankAndDeduplicateQuestions(p.clarificationQuestions,p.requirements,p.conflicts);
      const question = ranked.find(q=>q.linkedRequirementIds.length);
      assert.ok(question && question.rankingReason);
      const target = p.requirements.find(r=>r.id===question.linkedRequirementIds[0]);
      assert.ok(target);
      const common = {projectId:p.id,projectName:p.name};
      const {project} = await post('/api/projects/analyze',{projectName:p.name,requestText:source});
      assert.equal(project.analysisMode,'deterministic_fallback');
      assert.match(exportProjectBriefAsMarkdown(project),/deterministic fallback rules/i);
      assert.ok(p.requirements.some(r=>r.evidenceRefs.some(e=>e.quote && source.slice(e.startOffset,e.endOffset)===e.quote)));
      const replyText = 'The approved budget is INR 35000.';
      const {proposedChange} = await post('/api/clarifications/diff',{...common,originalMessage:source,
        question,targetRequirement:target,replyText,currentBudget:p.finalBrief.budget,currentTimeline:p.finalBrief.timeline});
      assert.equal(proposedChange.requirementId,target.id);
      assert.equal(proposedChange.status,'pending');
      assert.equal(proposedChange.newEvidenceQuote,replyText);
      const {scopeChange} = await post('/api/scope/detect-creep',{...common,approvedBaseline:p.approvedBaseline,
        existingRequirements:p.requirements,followUpText:'Please add an entirely new satellite navigation service.'});
      assert.equal(scopeChange.analysisMode,'deterministic_fallback');
      const {criteria} = await post('/api/brief/acceptance-criteria',{...common,requirements:p.requirements});
      assert.ok(criteria.length);
      for (const c of criteria) assert.ok(c.approved===false && c.provenance==='deterministic_suggestion' &&
        c.given && c.when && c.then && p.requirements.some(r=>r.id===c.requirementId));
    }
    const health = await (await localFetch(base+'/api/health')).json();
    assert.ok(health.demoOnly && !health.geminiConfigured);
    assert.equal(health.budget.limit,0);
    assert.equal(health.budget.used,0);
    assert.equal(intercepted.mock.callCount(),0);
  } finally { server.closeAllConnections(); server.close(); }
});
