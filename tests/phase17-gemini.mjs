import 'dotenv/config';
import assert from 'node:assert/strict';
import {openSync,writeSync,closeSync} from 'node:fs';
import {getServerConfig} from '../server/config.ts';
import {createLiveGeminiProvider} from '../server/geminiClient.ts';
import {suggestDependencies} from '../server/dependencySuggestions.ts';
import {suggestPlanTasks} from '../server/executionPlans.ts';
import {planInput} from '../src/utils/executionPlan.ts';
import {SYNTHETIC_SCENARIOS} from '../src/data/syntheticFixtures.ts';

// Operator must separately confirm the key's exact Google project, billing state and quota.
async function main(){
 assert.deepEqual(process.argv.slice(2),['--authorized-two-calls','--confirmed-unbilled-project-and-quota']);
 const cfg=getServerConfig();
 assert.equal(cfg.geminiModel,'gemini-4-hydrogen');
 assert.equal(cfg.dailyGeminiRequestLimit,2);
 const live=createLiveGeminiProvider(cfg);assert.ok(live.isAvailable());
 const fixture=SYNTHETIC_SCENARIOS[0].createProject();assert.equal(fixture.isSyntheticFixture,true);
 const space='10000000-0000-4000-8000-000000000017';
 const input=planInput(fixture,space,1,new Date().toISOString());
 const fd=openSync('phase17-gemini-dispatch.jsonl','wx');
 const log=(operation,status,details={})=>writeSync(fd,JSON.stringify({at:new Date().toISOString(),model:cfg.geminiModel,operation,status,...details})+'\n');
 let count=0,operation;
 const provider={model:live.model,isAvailable:()=>live.isAvailable(),generateStructuredJson:async req=>{
  if(++count>2)throw Error();log(operation,'dispatch');return live.generateStructuredJson(req);
 }};
 try{
  operation='ImpactGraph';
  const edges=await suggestDependencies(provider,fixture,space,AbortSignal.timeout(25000));
  assert.ok(edges.every(e=>e.origin==='gemini' && e.status==='proposed'));
  log(operation,'validated',{proposedEdges:edges.length});
  operation='Brief2Build';
  const edits=await suggestPlanTasks(provider,input,AbortSignal.timeout(25000));
  assert.ok(Object.values(edits).every(edit=>Object.keys(edit).length===1 && typeof edit.text==='string'));
  log(operation,'validated',{suggestedTasks:Object.keys(edits).length});
 }catch{log(operation,'failed');process.exitCode=1;}finally{closeSync(fd);}
}
main().catch(()=>{console.error('Controlled verification preflight failed.');process.exitCode=1;});
