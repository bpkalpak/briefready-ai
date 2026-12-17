// Uses three owner-provisioned, distinct, confirmed synthetic accounts. No model endpoint is called.
import 'dotenv/config';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {once} from 'node:events';
import {createApiApp} from '../server/app.ts';
const target='https://tapchehtzrwhglnsekzz.supabase.co';
async function main(){
 assert.deepEqual(process.argv.slice(2),['--confirmed-synthetic']);
 assert.equal(process.env.SUPABASE_URL,target);
 assert.ok(process.env.SUPABASE_PUBLISHABLE_KEY?.startsWith('sb_publishable_'));
 assert.notEqual(process.env.NODE_TLS_REJECT_UNAUTHORIZED,'0');
 const accounts=['MANAGER','CLIENT','OUTSIDER'].map(role=>{
   const email=process.env['BR_TEST_'+role+'_EMAIL'], password=process.env['BR_TEST_'+role+'_PASSWORD'];
   if(!email || !password)throw Error('Missing '+role+' fixture settings');
   return {email,password};
 });
 assert.equal(new Set(accounts.map(a=>a.email.toLowerCase())).size,3);
 process.env.BRIEFREADY_DEMO_ONLY='true';
 const app=createApiApp({disableRequestLogs:true});
 const server=app.listen(0,'127.0.0.1');
 let stage='startup';
 try{
   await once(server,'listening');
   const base='http://127.0.0.1:'+server.address().port+'/api/connect/';
   async function request(url,bearer,body,direct=false){
     const headers={'Content-Type':'application/json'};
     if(bearer)headers.Authorization='Bearer '+bearer;
     if(direct)headers.apikey=process.env.SUPABASE_PUBLISHABLE_KEY;
     const response=await fetch(url,{method:body===undefined?'GET':'POST',headers,body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(25000)});
     return {status:response.status,data:await response.json()};
   }
   const keys=[];
   stage='three independent Auth logins';
   for(const a of accounts){
     const res=await request(base+'signin',null,a);
     assert.equal(res.status,200);assert.ok(res.data.access_token);keys.push(res.data.access_token);
   }
   const [manager,client,outsider]=keys;
   const cmd=(key,body)=>request(base+'commands',key,body);
   const direct=(key,fn,body)=>request(target+'/rest/v1/rpc/'+fn,key,body,true);
   const newCmd=(op,data,scope={})=>({op,data,request_id:randomUUID(),...scope});
   stage='atomic create and duplicate request';
   const create=newCmd('create',{title:'Phase 13 synthetic canteen '+new Date().toISOString()});
   const created=await Promise.all([cmd(manager,create),cmd(manager,create)]);
   assert.deepEqual(created.map(r=>r.status),[200,200]);assert.deepEqual(created[0].data,created[1].data);
   const p=created[0].data.project;
   const get=(key)=>request(base+p,key);
   assert.equal((await get(manager)).data.role,'manager');
   stage='recipient-bound invitation';
   const token=randomBytes(32).toString('hex');
   assert.equal((await cmd(manager,newCmd('invite',{email:accounts[1].email,token},{p,expected:1}))).status,200);
   assert.equal((await cmd(outsider,newCmd('redeem',{token}))).status,403);
   const joined=await Promise.all([cmd(client,newCmd('redeem',{token})),cmd(client,newCmd('redeem',{token}))]);
   assert.deepEqual(joined.map(r=>r.status).sort(),[200,403]);
   const project=(await get(manager)).data;
   assert.equal(project.revision,3);assert.equal(project.clients.length,1);
   stage='published clarification and client reply';
   const pub=await cmd(manager,newCmd('publish',{recipient:project.clients[0].id,question:'When does pickup close?',evidence:'The pickup cutoff is undecided.'},{p,expected:3}));
   assert.equal(pub.status,200);const packet=pub.data.packet;
   const c=(await get(client)).data;assert.equal(c.role,'client');assert.equal(c.packets[0].id,packet);
   const answer=newCmd('respond',{packet,reply:'Pickup closes at 11 AM.'},{p,expected:4});
   const replies=await Promise.all([cmd(client,answer),cmd(client,answer)]);
   assert.deepEqual(replies.map(r=>r.status),[200,200]);
   stage='Express and direct database authorization';
   assert.equal((await cmd(client,newCmd('signoff',{packet},{p,expected:5}))).status,200);
   const approve=newCmd('approve',{packet},{p,expected:6});
   for(const key of [outsider,client]){
     assert.equal((await cmd(key,approve)).status,403);
     assert.equal((await direct(key,'br_command',approve)).status,403);
   }
   assert.equal((await get(outsider)).status,403);
   assert.equal((await direct(outsider,'br_space',{p})).status,403);
   stage='concurrent decisions and stale revisions';
   const race=await Promise.all([cmd(manager,approve),cmd(manager,{...approve,request_id:randomUUID()})]);
   assert.deepEqual(race.map(r=>r.status).sort(),[200,409]);
   stage='fresh sessions and persisted audit';
   for(let i=0;i<2;i++){
     const fresh=await request(base+'signin',null,accounts[i]);assert.equal(fresh.status,200);
     const result=await get(fresh.data.access_token);assert.equal(result.status,200);
     assert.equal(result.data.revision,7);
     assert.equal(result.data.packets[0].reply,answer.data.reply);
     assert.equal(result.data.packets[0].state,'approved');
     assert.equal(result.data.history.filter(e=>e.action==='approve').length,1);
   }
   console.log('PASS three confirmed Auth sessions, dual authorization, concurrent commands, approval and persistence. Synthetic project:',p);
 }catch(e){console.error('FAIL stage:',stage,'category:',e.code||e.cause?.code||e.name);process.exitCode=1;}
 finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
}
main().catch(e=>{console.error('STOP preflight:',e.message?.startsWith('Missing ')?e.message:e.code||e.name);process.exitCode=1});
