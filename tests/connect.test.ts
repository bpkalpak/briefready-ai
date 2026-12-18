import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createApiApp} from '../server/app.ts';
import { SYNTHETIC_SCENARIOS } from '../src/data/syntheticFixtures.ts';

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

test('Connect save rejects invalid dependency graphs before hitting Supabase and accepts valid manager graph', async () => {
  const baseProject = SYNTHETIC_SCENARIOS[0].createProject();
  const [a, b] = baseProject.requirements.filter((r) => r.status === 'confirmed');
  const unclear = baseProject.requirements.find((r) => r.status === 'unclear')!;
  const quote = a.evidenceRefs[0].quote;

  const invalidSpaceProject = {
    ...baseProject,
    dependencies: [{
      spaceId: 'other-project',
      from: a.id,
      to: b.id,
      kind: 'data',
      explanation: 'Cross-project injection',
      uncertainty: 'None',
      evidence: quote,
      origin: 'manual',
      status: 'approved',
    }],
  };
  assert.deepEqual(
    await check('commands', { ...payload, op: 'save', data: { workspace: invalidSpaceProject } }, 'Bearer fixture', 'manager'),
    [400, 0]
  );

  const unconfirmedApproved = {
    ...baseProject,
    dependencies: [{
      spaceId: p,
      from: a.id,
      to: unclear.id,
      kind: 'prerequisite',
      explanation: 'Unconfirmed approval bypass',
      uncertainty: 'High',
      evidence: quote,
      origin: 'manual',
      status: 'approved',
    }],
  };
  assert.deepEqual(
    await check('commands', { ...payload, op: 'save', data: { workspace: unconfirmedApproved } }, 'Bearer fixture', 'manager'),
    [400, 0]
  );

  const validGraphProject = {
    ...baseProject,
    dependencies: [{
      spaceId: p,
      from: a.id,
      to: b.id,
      kind: 'data',
      explanation: 'Menu catalog feeds checkout items.',
      uncertainty: 'Verify pricing sync.',
      evidence: quote,
      origin: 'manual',
      status: 'approved',
    }],
  };
  assert.deepEqual(
    await check('commands', { ...payload, op: 'save', data: { workspace: validGraphProject } }, 'Bearer fixture', 'manager'),
    [200, 1]
  );
  assert.deepEqual(
    await check('commands', { ...payload, op: 'save', data: { workspace: validGraphProject } }, 'Bearer fixture', 'client'),
    [403, 0]
  );
});

test('Connect validates malformed graph records only after membership authorization', async () => {
  const data = { workspace: { dependencies: [], requirements: [null], sourceMessages: [] } };
  const command = { ...payload, op: 'save', data };
  assert.deepEqual(await check('commands', command, 'Bearer fixture', 'manager'), [400, 0]);
  assert.deepEqual(await check('commands', command, 'Bearer fixture', 'outsider'), [403, 0]);
});

test('collaborative POST /api/dependencies/suggest enforces manager role and ignores browser snapshots', async () => {
  const endpoint = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  process.env.SUPABASE_URL = 'https://offline.supabase.co';
  process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_offline';

  const persistedProject = SYNTHETIC_SCENARIOS[0].createProject();
  const direct = globalThis.fetch;

  let currentRole = 'manager';
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.endsWith('/user')) return Response.json({}, { status: 200 });
    if (url.endsWith('/br_space')) {
      return Response.json(
        { role: currentRole, workspace: currentRole === 'manager' ? persistedProject : null },
        { status: currentRole === 'outsider' ? 403 : 200 }
      );
    }
    throw new Error('Unexpected fetch: ' + url);
  };

  const server = createApiApp({ disableRequestLogs: true, config: { demoOnly: true } }).listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const base = `http://127.0.0.1:${addr.port}`;

    // Missing bearer rejected with 401
    const noAuth = await direct(`${base}/api/dependencies/suggest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ collaborative: true, spaceId: p, mode: 'deterministic' }),
    });
    assert.equal(noAuth.status, 401);

    // Browser-supplied snapshot rejected when collaborative: true
    const withSnapshot = await direct(`${base}/api/dependencies/suggest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer fixture' },
      body: JSON.stringify({ collaborative: true, spaceId: p, project: persistedProject, mode: 'deterministic' }),
    });
    assert.equal(withSnapshot.status, 400);

    // Client and outsider rejected with 403
    for (const role of ['client', 'outsider']) {
      currentRole = role;
      const denied = await direct(`${base}/api/dependencies/suggest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer fixture' },
        body: JSON.stringify({ collaborative: true, spaceId: p, mode: 'deterministic' }),
      });
      assert.equal(denied.status, 403);
    }

    // Manager succeeds using persisted workspace from br_space
    currentRole = 'manager';
    const ok = await direct(`${base}/api/dependencies/suggest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer fixture' },
      body: JSON.stringify({ collaborative: true, spaceId: p, mode: 'deterministic' }),
    });
    assert.equal(ok.status, 200);
    const body = (await ok.json()) as { dependencies: Array<{ spaceId: string; status: string }>; meta: { mode: string } };
    assert.equal(body.meta.mode, 'deterministic_fallback');
    assert.ok(body.dependencies.length >= 1);
    assert.ok(body.dependencies.every((d) => d.spaceId === p && d.status === 'proposed'));
  } finally {
    globalThis.fetch = direct;
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (endpoint === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = endpoint;
    if (key === undefined) delete process.env.SUPABASE_PUBLISHABLE_KEY;
    else process.env.SUPABASE_PUBLISHABLE_KEY = key;
  }
});
