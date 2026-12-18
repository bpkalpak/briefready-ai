import test from 'node:test';
import assert from 'node:assert/strict';
import { SYNTHETIC_SCENARIOS } from '../src/data/syntheticFixtures.ts';
import { planInput } from '../src/utils/executionPlan.ts';

const base = SYNTHETIC_SCENARIOS[0].createProject();
const space = '10000000-0000-4000-8000-000000000001';
const at = '2026-12-18T04:00:00.000Z';

test('planning input is pinned to the reviewed baseline, project, workspace and revision', () => {
  assert.ok(base.approvedBaseline);
  const input = planInput(base, space, 13, at);
  assert.equal(input.version, 1);
  assert.equal(input.sourceRevision, 13);
  assert.equal(input.generatedAt, at);
  assert.equal(input.workspaceId, space);
  assert.equal(input.projectId, base.id);
  assert.equal(input.baseline.id, base.approvedBaseline.id);
  assert.ok(input.requirements.length);
  for (const req of input.requirements) {
    assert.ok(base.approvedBaseline.approvedRequirementIds.includes(req.id));
    assert.equal(base.requirements.find(r => r.id === req.id)?.status, 'confirmed');
  }
  assert.throws(() => planInput({...base, approvedBaseline:null}, space, 13, at));
  assert.throws(() => planInput(base, space, 0, at));
});

test('planning input excludes speculative and foreign edges and ignores unverified evidence', () => {
  const [a,b] = base.requirements.filter(r => r.status === 'confirmed' && base.approvedBaseline?.approvedRequirementIds.includes(r.id));
  const edge = {from:a.id,to:b.id,spaceId:space,evidence:a.evidenceRefs[0].quote,origin:'manual',kind:'data',explanation:'Catalog feeds checkout',uncertainty:'Review',status:'approved'} as const;
  const input = planInput({...base,dependencies:[{...edge,status:'rejected'},{...edge,status:'proposed'},{...edge,spaceId:'other'},edge]},space,13,at);
  assert.deepEqual(input.dependencies.map(d => [d.from,d.to]),[[a.id,b.id]]);
  assert.ok(input.requirements.find(r=>r.id===a.id)?.evidence.length);
});

import {generatePlan,traceRows,planExport,affectedRequirements} from '../src/utils/executionPlan.ts';
test('waves order independent chains, block cycles and propagate material changes',()=>{
 const input=planInput(base,space,13,at);
 const [a,b]=input.requirements;
 const c={...a,id:'c'}, d={...a,id:'d'};
 input.requirements=[a,b,c,d];
 input.requirements.forEach(r=>{r.conflicts=[];r.evidence=a.evidence;});
 const edge=(from:string,to:string)=>({from,to,kind:'data' as const,evidence:'fixture'});
 input.dependencies=[edge(a.id,b.id),edge('c',b.id),edge(b.id,'d')];
 const tasks=()=>generatePlan(input).items.filter(i=>i.kind==='task');
 assert.deepEqual(tasks().map(t=>t.wave),[1,2,1,3]);
 const now=structuredClone(input);now.requirements[0].title+=' revised';
 assert.deepEqual(new Set(affectedRequirements(input,now)),new Set([a.id,b.id,'d']));
 input.dependencies.push(edge(b.id,a.id));
 assert.deepEqual(tasks().map(t=>t.wave),[null,null,1,null]);
});
test('exports preserve review and neutralize spreadsheet formula cells; test coverage remains explicit',()=>{
 const plan=generatePlan(planInput(base,space,13,at));
 plan.items[0].text='=SUM(1,1)';
 plan.items.filter(i=>i.kind==='task').forEach(i=>i.review='rejected');
 assert.ok(traceRows(plan).every(row=>row.warnings.includes('No implementation task')));
 const record={plan,sequence:2,at,actor:'manager',approved:true};
 assert.ok(planExport(record,'csv').includes(`"'=SUM(1,1)"`));
 const json=JSON.parse(planExport(record,'json'));assert.equal(json.testExecution,'drafted only');assert.equal(json.plan.input.sourceRevision,13);
});

import express from 'express';
import {once} from 'node:events';
import {planRouter} from '../server/executionPlans.ts';
test('assisted generation accepts exact mocked IDs and recovers from invalid IDs or provider failure',async()=>{
 const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_PUBLISHABLE_KEY;
 process.env.SUPABASE_URL='https://offline.supabase.co';process.env.SUPABASE_PUBLISHABLE_KEY='fixture';
 const direct=globalThis.fetch;
 let scenario='valid',saved:{provenance:string;edits:Record<string,unknown>}|undefined;
 globalThis.fetch=async(input,init)=>{
   if(String(input).endsWith('/br_space'))return Response.json({role:'manager',workspace:base,revision:13});
   assert.ok(String(input).endsWith('/br_plan'));saved=JSON.parse(String(init?.body)).data;
   return Response.json({latest:1,history:[]});
 };
 const app=express();app.use(express.json(),planRouter({model:'mock',isAvailable:()=>true,generateStructuredJson:async req=>{
   if(scenario==='failure')throw Error('mock unavailable');
   return JSON.parse(req.userPrompt).map((r:{id:string})=>({id:scenario==='valid'?r.id:'unknown',text:'Verify and implement fixture task'}));
 }},()=>true));
 const server=app.listen(0,'127.0.0.1');
 try{
  await once(server,'listening');const addr=server.address();assert.ok(addr&&typeof addr==='object');
  for(scenario of ['valid','invalid','failure']){
   const r:Response=await direct('http://127.0.0.1:'+addr.port,{method:'POST',headers:{authorization:'Bearer fixture','content-type':'application/json'},body:JSON.stringify({p:space,op:'generate',mode:'assisted',rev:13,expected:0,rid:crypto.randomUUID()})});
   assert.equal(r.status,200);assert.equal(saved?.provenance,scenario==='valid'?'gemini_assisted':'deterministic_recovery');
   assert.equal(Object.keys(saved!.edits).length,scenario==='valid'?planInput(base,space,13,at).requirements.length:0);
  }
 }finally{globalThis.fetch=direct;server.closeAllConnections();server.close();if(url===undefined)delete process.env.SUPABASE_URL;else process.env.SUPABASE_URL=url;if(key===undefined)delete process.env.SUPABASE_PUBLISHABLE_KEY;else process.env.SUPABASE_PUBLISHABLE_KEY=key;}
});
