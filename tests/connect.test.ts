import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createApiApp} from '../server/app.ts';

const p='20000000-0000-4000-8000-000000000001';
const payload={op:'approve',p,expected:2,request_id:p,data:{packet:p}};
async function check(path:string, body:unknown, bearer:string, role:string, configured=true){
  const endpoint=process.env.SUPABASE_URL, key=process.env.SUPABASE_PUBLISHABLE_KEY;
  process.env.SUPABASE_URL=configured?'https://offline.supabase.co':'';
  process.env.SUPABASE_PUBLISHABLE_KEY='sb_publishable_offline';
  const direct=globalThis.fetch;
  let writes=0;
  globalThis.fetch=async(input,init)=>{
    assert.ok(String(input).startsWith('https://offline.supabase.co/'));
    assert.equal((init?.headers as Record<string,string>).Authorization,'Bearer fixture');
    if(String(input).endsWith('/user'))return Response.json({}, {status:role==='invalid'?401:200});
    if(String(input).endsWith('/br_space'))return Response.json({role},{status:role==='outsider'?403:200});
    writes++;
    return Response.json({project:p});
  };
  const server=createApiApp({disableRequestLogs:true}).listen(0,'127.0.0.1');
  try{
    await once(server,'listening');const addr=server.address();assert.ok(addr && typeof addr==='object');
    const response=await direct('http://127.0.0.1:'+addr.port+'/api/connect/'+path,{
      method:body?'POST':'GET',headers:{'Content-Type':'application/json',Authorization:bearer},body:body?JSON.stringify(body):undefined});
    return [response.status,writes];
  }finally{
    globalThis.fetch=direct;server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));
    if(endpoint===undefined)delete process.env.SUPABASE_URL;else process.env.SUPABASE_URL=endpoint;
    if(key===undefined)delete process.env.SUPABASE_PUBLISHABLE_KEY;else process.env.SUPABASE_PUBLISHABLE_KEY=key;
  }
}
test('Connect unavailable independently of anonymous project workflow',async()=>assert.deepEqual(await check('spaces',null,'','',false),[503,0]));
test('Connect requires a bearer session',async()=>assert.deepEqual(await check('spaces',null,'',''),[401,0]));
test('Connect rejects an invalid GoTrue session',async()=>assert.deepEqual(await check('commands',payload,'Bearer fixture','invalid'),[401,0]));
test('Connect rejects browser-supplied actor fields',async()=>assert.deepEqual(await check('commands',{...payload,actor:p},'Bearer fixture','manager'),[400,0]));
test('Connect denies an unrelated user before issuing the database command',async()=>assert.deepEqual(await check('commands',payload,'Bearer fixture','outsider'),[403,0]));
test('Connect denies client approvals before issuing the database command',async()=>assert.deepEqual(await check('commands',payload,'Bearer fixture','client'),[403,0]));
test('Connect forwards a manager decision with the user bearer',async()=>assert.deepEqual(await check('commands',payload,'Bearer fixture','manager'),[200,1]));

test('client can sign off but manager cannot sign for the client',async()=>{
  const body={...payload,op:'signoff'};
  assert.deepEqual(await check('commands',body,'Bearer fixture','client'),[200,1]);
  assert.deepEqual(await check('commands',body,'Bearer fixture','manager'),[403,0]);
});
test('only the manager can revoke an invitation',async()=>{
  const body={...payload,op:'revoke',data:{invitation:p}};
  assert.deepEqual(await check('commands',body,'Bearer fixture','client'),[403,0]);
  assert.deepEqual(await check('commands',body,'Bearer fixture','manager'),[200,1]);
});
test('private workspace edits require a manager membership',async()=>{
  assert.deepEqual(await check('commands',{...payload,op:'save',data:{workspace:{id:p}}},'Bearer fixture','outsider'),[403,0]);
});
