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
 const log=(operation,status)=>writeSync(fd,JSON.stringify({at:new Date().toISOString(),model:cfg.geminiModel,operation,status})+'\n');
 let count=0,operation;
 const provider={model:live.model,isAvailable:()=>live.isAvailable(),generateStructuredJson:async req=>{
  if(++count>2)throw Error();log(operation,'dispatch');return live.generateStructuredJson(req);
 }};
 try{
  operation='ImpactGraph';await suggestDependencies(provider,fixture,space,AbortSignal.timeout(25000));log(operation,'validated');
  operation='Brief2Build';await suggestPlanTasks(provider,input,AbortSignal.timeout(25000));log(operation,'validated');
 }catch{log(operation,'failed');process.exitCode=1;}finally{closeSync(fd);}
}
main().catch(()=>{console.error('Controlled verification preflight failed.');process.exitCode=1;});
