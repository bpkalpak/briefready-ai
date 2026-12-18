import 'dotenv/config';
import assert from 'node:assert/strict';
import {briefApiService} from '../src/services/briefApiService.ts';
import {applyAcceptProposedChange,applyRecordClarificationReply} from '../src/utils/projectTransitions.ts';
import {analyzeImpact} from '../src/utils/dependencyGraph.ts';
const origin='http://127.0.0.1:3018';
const direct=fetch;
globalThis.fetch=(url,options)=>direct(new URL(String(url),String(url)==='/api/clarifications/diff'?'http://127.0.0.1:3019':origin),options);
async function api(path,key,body){
 const r=await fetch('/api/'+path,{method:body?'POST':'GET',headers:{'content-type':'application/json',...(key?{Authorization:'Bearer '+key}:{})},body:body?JSON.stringify(body):undefined,redirect:'error'});
 if(!r.ok){const msg=await r.json();throw Error(path+' HTTP '+r.status+' '+(typeof msg.error==='string'?msg.error:'validation error'));}
 return r.json();
}
async function run(){
 assert.deepEqual(process.argv.slice(2),['--confirmed-synthetic']);
 assert.equal(process.env.SUPABASE_URL,'https://tapchehtzrwhglnsekzz.supabase.co');
 assert.equal((await api('health')).demoOnly,true);
 const login=async role=>(await api('connect/signin',null,{email:process.env['BR_TEST_'+role+'_EMAIL'],password:process.env['BR_TEST_'+role+'_PASSWORD']})).access_token;
 const m=await login('MANAGER'),c=await login('CLIENT');
 const spaces=await api('connect/spaces',m);
 const p=spaces.find(s=>s.title==='Phase 14 bakery acceptance'&&s.role==='manager')?.id;
 assert.ok(p);
 const read=key=>api('connect/'+p,key);
 const plan=(op,extra={})=>api('plans',m,{op,p,...extra});
 const cmd=(op,key,expected,data)=>api('connect/commands',key,{op,p,expected,data,request_id:crypto.randomUUID()});
 const prev=(await plan('read',{expected:4})).record;
 assert.ok(prev.approved&&prev.plan.input.sourceRevision===13);
 const space=await read(m), project=space.workspace;
 const req=project.requirements.find(r=>r.id==='req_bak_1');
 const question='How should the catalog display a seasonal item whose dietary tags have not yet been verified?';
 const replyText='Show verified dietary tags next to each catalog price. If the tags for a seasonal item are unverified, display “Dietary information pending” instead of a dietary claim.';
 let packet=space.packets.find(q=>q.question===question);
 if(!packet){
  assert.equal(space.revision,13);
  const result=await cmd('publish',m,13,{recipient:space.clients.find(x=>x.email.toLowerCase()===process.env.BR_TEST_CLIENT_EMAIL.toLowerCase()).id,question,evidence:req.evidenceRefs[0].quote,requirement:{projectId:project.id,id:req.id,title:req.title,description:req.description,questionId:crypto.randomUUID()}});
  packet=(await read(m)).packets.find(q=>q.id===result.packet);
 }
 const id=packet.id, q={id:packet.requirement.questionId,projectId:project.id,code:req.code,category:req.category,priority:'medium',status:'open',impactExplanation:'Client clarification',question,linkedRequirementIds:[req.id]};
 const state=async()=> (await read(m)).revision;
 if(await state()===14)await cmd('respond',c,14,{packet:id,reply:replyText});
 if(await state()===15)await cmd('signoff',c,15,{packet:id});
 if(await state()===16){
 const base={...project,clarificationQuestions:[...project.clarificationQuestions,q]};
 const d=await briefApiService.generateClarificationDiff(base,q,replyText,'deterministic');
 const decision=applyAcceptProposedChange(applyRecordClarificationReply(base,q.code,q.id,d.reply,d.proposedChange,d.meta),d.proposedChange.id);
 assert.ok(decision.ok);const {SuggestDependenciesProjectSchema:S}=await import('../server/schemas.ts');const parsed=S.safeParse(decision.project);if(!parsed.success)console.log(parsed.error.issues.map(x=>[x.path,x.code]));await cmd('approve',m,16,{packet:id,workspace:decision.project});
 }
 const latest=await read(m);assert.equal(latest.revision,17);
 const updated=latest.workspace.requirements.find(r=>r.id===req.id);
 assert.ok(updated.evidenceRefs.some(e=>e.quote===replyText));
 const impact=analyzeImpact(latest.workspace,p,req.id);
 const stale=await plan('read',{expected:4});
 assert.deepEqual(stale.record,prev);
 assert.deepEqual(new Set(stale.affected),new Set(['req_bak_1','req_bak_2','req_bak_3','req_bak_4']));
 const current=await plan('read');
 if(current.latest===4)await plan('generate',{rev:17,expected:4,rid:crypto.randomUUID(),mode:'deterministic'});
 if((await plan('read')).latest===5)await plan('approve',{rev:17,expected:5,rid:crypto.randomUUID()});
 assert.equal((await plan('read')).record.approved,true);
 assert.deepEqual((await plan('read',{expected:4})).record,prev);
 console.log(JSON.stringify({revision:latest.revision,direct:impact.direct.map(r=>r.id),indirect:impact.indirect.map(r=>r.id),affected:stale.affected,approved:(await plan('read')).latest,previous:prev.sequence}));
}
run().catch(e=>{console.error(e.message);process.exitCode=1});
