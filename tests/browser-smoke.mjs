import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, readdir } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const port = Number(process.env.SMOKE_PORT || 43206);
const demo = process.argv.includes('--demo');
const origin = 'http://127.0.0.1:' + port;
const server = spawn(process.execPath, ['--import','tsx','server.ts'], {
  env: {...process.env, ...(demo ? {BRIEFREADY_DEMO_ONLY:'true'} : {}), NODE_ENV:'production', PORT:String(port), GEMINI_API_KEY:'', GEMINI_DAILY_REQUEST_LIMIT:'0'}, stdio:'inherit',
});
let browser, ws;
async function wait(find) {
  let last;
  for(let i=0;i<75;i++){
    try {last=await find(); if(last)return last;} catch(e){last=e;}
    await delay(150);
  }
  throw new Error('Timed out waiting for '+find.toString().slice(0,120)+' ('+last+')');
}
browserChecks: try {
  await wait(async()=> (await fetch(origin+'/api/health')).ok);
  const health=await (await fetch(origin+'/api/health')).json();
  assert.equal(health.geminiConfigured,false);
  assert.equal(health.budget.limit,0);
  const html=await (await fetch(origin+'/workspace')).text();
  assert.ok(html.includes('<div id="root">'));
  for(const [,url] of html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g))assert.equal((await fetch(origin+url)).status,200);
  assert.equal((await fetch(origin+'/api/unknown')).status,404);
  console.log('Production health, SPA, assets and API 404 passed');
  const dir=await mkdtemp(path.join(os.tmpdir(),'briefready-edge-'));
  const debugPort=port+1;
  browser=spawn(process.env.BROWSER_BINARY || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    ['--headless=new','--disable-gpu','--no-first-run','--disable-background-networking','--user-data-dir='+dir,'--remote-debugging-port='+debugPort,'about:blank'],{stdio:'ignore'});
  browser.on('error',e=>console.error(e.message));
  const targets=await Promise.race([
    wait(async()=> (await fetch('http://127.0.0.1:'+debugPort+'/json/list', {signal:AbortSignal.timeout(600)})).json()),
    new Promise((_,reject)=>browser.once('exit',code=>reject(new Error('Edge exited before debugger connection: '+code)))),
  ]);
  ws=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);
  await new Promise((ok,no)=>{ws.onopen=ok;ws.onerror=no;});
  let id=0;
  const pending=new Map(),errors=[];
  ws.onmessage=({data})=>{const m=JSON.parse(data);if(m.id){pending.get(m.id)?.resolve(m);}
    if(m.method==='Runtime.exceptionThrown'||(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')) errors.push(m.method);};
  ws.addEventListener('close', () => {
    for (const request of pending.values()) request.reject(Error('Browser debugger closed'));
    pending.clear();
  });
  async function call(method,params={}){
    const n=++id;
    let timer;
    try {
      const m = await new Promise((resolve, reject) => {
        pending.set(n, {resolve, reject});
        timer = setTimeout(() => reject(Error('Debugger command timed out: ' + method)), 30000);
        ws.send(JSON.stringify({id:n,method,params}));
      });
      if (m.error) throw Error(m.error.message);
      return m.result;
    } finally {
      clearTimeout(timer);
      pending.delete(n);
    }
  }
  async function js(expression){const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});
    if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;}
  const q=JSON.stringify;
  async function click(selector){const el='document.querySelector('+q(selector)+')';await wait(()=>js('!!'+el));await js(el+'.click()');await delay(160);}
  async function btn(label){const el="Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim().toLowerCase().includes("+q(label.toLowerCase())+"))";await wait(()=>js('!!('+el+')'));await js(el+'.click()');await delay(250);}
  async function fill(selector,value){await js("(()=>{const el=document.querySelector("+q(selector)+");Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,"+q(value)+");el.dispatchEvent(new Event('input',{bubbles:true}))})()");}
  async function nav(i){if(await js("document.querySelector('[aria-label=\"Open workspace navigation\"]')?.offsetWidth>0"))await click('[aria-label="Open workspace navigation"]');await click('[title$="(Alt+'+i+')"]');}
  await call('Runtime.enable');await call('Page.enable');await call('Page.navigate',{url:origin});
  await wait(()=>js("document.querySelector('h1')?.innerText"));
  const layouts=[];
  const focused = process.argv.includes('--final-two');
  if (!focused && !demo) {
    for(const [width,height] of [[1440,900],[768,1024],[390,844]]){
      await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
      for(const theme of ['dark','light']){
        if((await js("document.documentElement.classList.contains('dark')"))!==(theme==='dark'))await click('[aria-label="Switch to '+theme+' theme"]');
        for(let i=1;i<=7;i++){
          await nav(i);const heading=await js("document.querySelector('h1')?.innerText");
          const overflow=await js("document.documentElement.scrollWidth-innerWidth");
          assert.ok(heading);layouts.push({width,theme,i,heading,overflow});if(overflow>1)console.log('OVERFLOW',width,i,overflow,await js("Array.from(document.querySelectorAll('main *')).filter(e=>e.getBoundingClientRect().right>innerWidth+2).map(e=>[e.tagName,e.className?.toString().slice(0,100),e.textContent.slice(0,32)]).slice(0,9)"));
        }
      }
    }
    assert.equal(new Set(layouts.map(x=>x.heading)).size,7);
    console.log('Page renders',layouts.length,'horizontal overflow cases',layouts.filter(x=>x.overflow>1).length);
  }
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  if (process.argv.includes('--correctness')) {
    assert.equal(health.demoOnly, true);
    await nav(2);
    await fill('#project-name-input', 'Phase 8D Synthetic Canteen');
    await fill('#client-request-textarea', [
      'We need a mobile-friendly college canteen website where students can browse the daily food menu with prices, place food pre-orders, and view their order status.',
      'Canteen staff should be able to update menu availability and manage incoming orders.',
      'Staff sign-in requirements are not yet finalized.',
      'The project budget is \u20b950,000, and we want to launch within four weeks.',
    ].join(' '));
    await click('button[type=submit]');
    await wait(()=>js("document.body.textContent.includes('Deterministic Fallback (Not Gemini AI)')"));
    await nav(6);
    const main = await js("document.querySelector('main').innerText");
    assert.match(main, /Requested target: launch within four weeks/i);
    assert.match(main, /requirements needing clarification: REQ-03/i);
    await btn('Edit');
    await fill('textarea', 'Phase 8D saved canteen overview.');
    await btn('Save Overview');
    await call('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:dir});
    const files = [];
    for (const ext of ['.md','.txt']) {
      await btn('Download '+ext);
      const file = await wait(async () => (await readdir(dir)).find(name => name.endsWith(ext)));
      files.push(await readFile(path.join(dir,file),'utf8'));
    }
    assert.match(files[0], /Project Overview \[Human-authored\]/);
    assert.match(files[0], /Phase 8D saved canteen overview/);
    assert.doesNotMatch(files[0], /Staff sign-in requirements are not yet finalized.*Confirmed Source/);
    assert.match(files[0], /Requirements needing clarification: REQ-03/);
    assert.equal(files[0].replace(/^#{1,3}\s+/gm,'').replace(/\*\*/g,'').replace(/^>\s+/gm,''), files[1]);
    assert.deepEqual(errors,[]);
    console.log('Canteen Final Brief, edited overview, unresolved status, requested timeline and both downloaded files passed');
    break browserChecks;
  }
  await nav(2);await fill('#project-name-input','Night School Canteen');await fill('#client-name-input','Synthetic Judge');await fill('#domain-tag-input','Education');
  await fill('#client-request-textarea','Students must pre-order dinner for campus pickup. Use static HTML for the ordering site. We also need a custom websocket for kitchen updates. The budget is undecided.');
  const normalHandler=ws.onmessage;
  if (demo) {
    assert.equal(health.demoOnly,true);
    assert.ok(await js("Array.from(document.querySelectorAll('button')).some(b=>b.disabled && b.textContent.includes('Gemini Live'))"));
    await click('button[type=submit]');
    await wait(()=>js("document.body.textContent.includes('Deterministic Fallback (Not Gemini AI)')"));
  } else {
    // Simulate an exhausted provider response in the browser only. Fallback still calls the real local API.
    await call('Fetch.enable',{patterns:[{urlPattern:'*/api/projects/analyze',requestStage:'Request'}]});
    ws.onmessage=event=>{
      const message=JSON.parse(event.data);
      if(message.method==='Fetch.requestPaused'){
        void call('Fetch.fulfillRequest',{requestId:message.params.requestId,responseCode:429,
          responseHeaders:[{name:'Content-Type',value:'application/json'}],
          body:Buffer.from(JSON.stringify({error:{code:'QUOTA_EXHAUSTED',message:'Fixture quota exhausted',retryable:true}})).toString('base64')});
      }else normalHandler(event);
    };
    await click('button[type=submit]');await wait(()=>js("document.querySelector('[role=alert]')?.textContent.includes('Fixture quota exhausted')"));
    await call('Fetch.disable');ws.onmessage=normalHandler;
    await btn('Use Deterministic Fallback');
  }
  await btn('Inspect Evidence Workspace');await click('[title^="Click to inspect"]');console.log('Created project and inspected source');
  async function checkUnavailable(route, submit, stateExpression) {
    const before = await js(stateExpression);
    let calls = 0;
    const message = 'Gemini is temporarily unavailable (provider HTTP 503). Try again later or choose Deterministic Fallback.';
    await call('Fetch.enable',{patterns:[{urlPattern:'*'+route,requestStage:'Request'}]});
    ws.onmessage=event=>{
      const packet=JSON.parse(event.data);
      if(packet.method!=='Fetch.requestPaused') return normalHandler(event);
      calls++;
      void call('Fetch.fulfillRequest',{requestId:packet.params.requestId,responseCode:502,
        responseHeaders:[{name:'Content-Type',value:'application/json'}],
        body:Buffer.from(JSON.stringify({error:{code:'UPSTREAM_ERROR',message,retryable:true}})).toString('base64')});
    };
    await submit();
    await wait(()=>js("document.querySelector('[role=alert]')?.textContent.includes('provider HTTP 503')"));
    assert.equal(await js(stateExpression),before);
    assert.equal(calls,1);
    await call('Fetch.disable');ws.onmessage=normalHandler;
    await btn('Use Deterministic Fallback');
  }
  await nav(4);await fill('[aria-label="Client reply text"]','The approved budget is INR 35000 for this phase.');
  if (focused) {
    await checkUnavailable('/api/clarifications/diff',()=>click('form button[type=submit]'),
      `JSON.stringify([document.querySelector('[aria-label="Client reply text"]').value,Array.from(document.querySelectorAll('button')).filter(b=>b.textContent.includes('Accept Diff')).length])`);
  } else await click('form button[type=submit]');
  await btn('Accept Diff');await btn('Undo Decision');await btn('Reject');await btn('Undo Decision');await btn('Accept Diff');console.log('Diff accept/reject/undo passed');
  if (focused) {
    await nav(6);
    await checkUnavailable('/api/brief/acceptance-criteria',()=>btn('Generate Smart Criteria'),
      "JSON.stringify(Array.from(document.querySelectorAll('button')).filter(b=>b.textContent.includes('Criterion')).map(b=>b.parentElement.textContent))");
    await btn('Approve Criterion');
    assert.deepEqual(errors,[]);console.log('Draft generation and human approval passed');
    break browserChecks;
  }
  await nav(5);await btn('Keep Option A');await wait(()=>js("!!document.querySelector('#score-audit-heading')"));await btn('Lock');await fill('input[placeholder^="Paste a follow-up"]','Please add a native iOS app and multi-language translation to this phase.');await click('form button[type=submit]');await btn('Defer');console.log('Resolved conflict, locked baseline and triaged scope');
  await nav(6);await btn('Generate Smart Criteria');await btn('Approve Criterion');await btn('Edit');await fill('textarea','Night school canteen pilot.');await btn('Save Overview');
  await call('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:dir});
  await btn('Download .md');await btn('Download .txt');
  for(const ext of ['.md','.txt']){const file=await wait(async()=>(await readdir(dir)).find(x=>x.endsWith(ext)));assert.match(await readFile(path.join(dir,file),'utf8'),/Night school canteen pilot/i);}
  await call('Page.bringToFront');await call('Emulation.setFocusEmulationEnabled',{enabled:true});
  await call('Browser.grantPermissions',{origin,permissions:['clipboardReadWrite','clipboardSanitizedWrite']});
  await btn('Copy Markdown');assert.match(await js('navigator.clipboard.readText()'),/Night school canteen pilot/i);
  console.log('Approved criterion, edited brief, verified downloads and clipboard');
  await call('Input.dispatchKeyEvent',{type:'keyDown',key:'7',code:'Digit7',modifiers:1,windowsVirtualKeyCode:55});
  await call('Input.dispatchKeyEvent',{type:'keyUp',key:'7',code:'Digit7',modifiers:1});
  await btn('Load Scenario');
  assert.ok(await js("document.querySelector('[title^=\"Click to inspect\"]') !== null"));
  console.log('Keyboard navigation and synthetic project switching passed');
  await nav(1);await btn('Night School Canteen');await nav(5);
  let delayedRequest;
  await call('Fetch.enable',{patterns:[{urlPattern:'*/api/scope/detect-creep',requestStage:'Response'}]});
  ws.onmessage = event => {
    const message=JSON.parse(event.data);
    if(message.method==='Fetch.requestPaused') delayedRequest=message.params.requestId;
    else normalHandler(event);
  };
  const marker='Unique canteen request for a campus delivery wristband.';
  await fill('input[placeholder^="Paste a follow-up"]',marker);
  await click('form button[type=submit]');await wait(()=>delayedRequest);
  await nav(1);await btn('Crumb & Hearth');await nav(5);
  await call('Fetch.continueResponse',{requestId:delayedRequest});await call('Fetch.disable');
  ws.onmessage=normalHandler;
  await delay(250);
  assert.equal(await js('document.body.textContent.includes('+q(marker)+')'),false);
  await nav(1);await btn('Night School Canteen');await nav(5);
  await wait(()=>js('document.body.textContent.includes('+q(marker)+')'));
  console.log('Delayed scope response stayed with its originating project');
  if (demo) {
    await nav(7);await btn('01. Click-to-Source Evidence');
    await wait(()=>js("document.body.textContent.includes('Students must pre-order dinner')"));
    await nav(7);await btn('Load Scenario');
    for (const [route, page, submit] of [
      ['/api/clarifications/diff',4,async()=>{await fill('[aria-label="Client reply text"]','The synthetic budget is INR 42000.');await click('form button[type=submit]');}],
      ['/api/scope/detect-creep',5,async()=>{await fill('input[placeholder^="Paste a follow-up"]','Add a synthetic satellite service to the bakery.');await click('form button[type=submit]');}],
      ['/api/brief/acceptance-criteria',6,async()=>btn('Generate Smart Criteria')],
    ]) {
      await nav(page);
      let paused;
      ws.onmessage=event=>{
        const packet=JSON.parse(event.data);
        if(packet.method==='Fetch.requestPaused') paused=packet.params.requestId;
        else normalHandler(event);
      };
      await call('Fetch.enable',{patterns:[{urlPattern:'*'+route,requestStage:'Response'}]});
      await submit();await wait(()=>paused);
      await nav(7);await btn('Reset & Open Scenario');await nav(page);
      const fresh=await js('document.querySelector("main").innerText');
      await call('Fetch.continueResponse',{requestId:paused});
      await call('Fetch.disable');ws.onmessage=normalHandler;
      await delay(500);
      assert.equal(await js('document.querySelector("main").innerText'),fresh,route);
    }
    console.log('Quick map preserved project and three pending responses left reset fixtures untouched');
  }
  assert.deepEqual(errors,[]);console.log('No uncaught exceptions or console.error calls');assert.equal(layouts.filter(x=>x.overflow>1).length,0);
} finally {
  if(ws?.readyState===WebSocket.OPEN) ws.send(JSON.stringify({id:999999,method:'Browser.close'}));
  ws?.close();browser?.kill();server.kill();
}

