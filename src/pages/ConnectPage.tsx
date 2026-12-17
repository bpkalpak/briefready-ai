import React, { useEffect, useRef, useState } from 'react';

type Space = {id:string;title:string;role:'manager'|'client'};
type Packet = {id:string;question:string;evidence:string;state:string;reply:string|null};
type Detail = Space & {revision:number;clients:{id:string;email:string}[];packets:Packet[];history:{revision:number;action:string;at:string}[]};
const sessionKey='br.connect.session';
const activeKey='br.connect.active';
const inputStyle='swiss-input px-3 py-2';
const buttonStyle='btn-swiss-secondary';
function Field({name,label,type='text',max=1000}:{name:string;label:string;type?:string;max?:number}) {
  return <label className="block">{label}<input className={inputStyle} name={name} type={type} maxLength={max} required /></label>;
}
function Form({children,submit}:{children:React.ReactNode;submit:(d:FormData)=>Promise<boolean>}) {
  return <form className="space-y-2" onSubmit={async e=>{e.preventDefault();const form=e.currentTarget;
    if(await submit(new FormData(form))) form.reset();}}>{children}</form>;
}
export function ConnectPage(){
  const [session,setSession]=useState<string>(()=>sessionStorage.getItem(sessionKey)||'');
  const [spaces,setSpaces]=useState<Space[]>([]);
  const [listLoaded,setListLoaded]=useState(false);
  const [space,setSpace]=useState<Detail|null>(null);
  const [busy,setBusy]=useState(false), lock=useRef(false);
  const [error,setError]=useState(''),[notice,setNotice]=useState(''),[invite,setInvite]=useState('');
  const [register,setRegister]=useState(false);
  const pending=useRef<{fingerprint:string;id:string} | null>(null);
  const invitationAttempt=useRef<{project:string;email:string;token:string}|null>(null);
  const alive=useRef(true);
  function signout(){sessionStorage.removeItem(sessionKey);sessionStorage.removeItem(activeKey);setSession('');setSpace(null);setListLoaded(false);setSpaces([]);setInvite('');pending.current=null;invitationAttempt.current=null;}
  async function api(path:string,body?:unknown){
    const res=await fetch('/api/connect/'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json',...(session?{Authorization:'Bearer '+session}:{})},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
    const data=await res.json();
    if(!res.ok){if(res.status===401) signout();throw new Error(data.error || 'Request failed. Refresh the workspace.');}
    return data;
  }
  async function refresh(id=sessionStorage.getItem(activeKey)){
    const list:Space[]=await api('spaces');
    const selected=list.find(s=>s.id===id) ?? list[0];
    const detail:Detail|null=selected?await api(selected.id):null;
    if(!alive.current)return;
    setSpaces(list);setSpace(detail);setListLoaded(true);
    if(detail) sessionStorage.setItem(activeKey,detail.id);
  }
  async function run(fn:()=>Promise<void>){
    if(lock.current)return false;lock.current=true;setBusy(true);setError('');setNotice('');
    try{await fn();return true;}catch(e){setError(e instanceof Error?e.message:'Could not complete the request.');return false;}
    finally{lock.current=false;setBusy(false);}
  }
  useEffect(()=>{alive.current=true;if(session)void run(()=>refresh());return()=>{alive.current=false;};},[session]);
  async function change(op:string,data:Record<string,unknown>,project=true){
    const args={op,data,...(project?{p:space?.id,expected:space?.revision}:{})};
    const fingerprint=JSON.stringify(args);
    if(pending.current?.fingerprint!==fingerprint) pending.current={fingerprint,id:crypto.randomUUID()};
    const result=await api('commands',{...args,request_id:pending.current.id});
    await refresh(result.project);pending.current=null;
  }
  return <section className="max-w-4xl mx-auto space-y-5">
    <h1 className="font-display text-4xl">Client Portal</h1>
    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    {busy && <p role="status">Working…</p>}
    <fieldset disabled={busy} className="space-y-4">
    {!session ? <div className="swiss-card space-y-3">
      <p>Sign in to share a clarification or respond to a project invitation.</p>
      <Form submit={d=>run(async()=>{const result=await api(register?'signup':'signin',Object.fromEntries(d));
        if(result.confirmation){setNotice('Check your email to confirm your account, then sign in.');setRegister(false);return;}
        sessionStorage.setItem(sessionKey,result.access_token);setSession(result.access_token);})}>
        <Field name="email" label="Email" type="email" max={254}/><Field name="password" label="Password" type="password" max={256}/>
        <button className={buttonStyle}>{register?'Register':'Sign in'}</button>
      </Form><button className={buttonStyle} onClick={()=>setRegister(!register)}>{register?'Use existing account':'Create account'}</button>
    </div> : <>
    <div className="swiss-card space-y-3">
      <button className={buttonStyle} onClick={()=>{signout();setNotice('Signed out of this tab.');}}>Sign out</button>
      <Form submit={d=>run(()=>change('create',{title:d.get('title')},false))}><Field name="title" label="New project name" max={120}/><button className={buttonStyle}>Create project</button></Form>
      <Form submit={d=>run(()=>change('redeem',{token:String(d.get('token')).trim()},false))}><Field name="token" label="Invitation code from your manager" max={64}/><button className={buttonStyle}>Join project</button></Form>
    </div>
    <div className="swiss-card space-y-3">
      {!listLoaded ? null : spaces.length===0?<p>No projects yet. Create one or enter your invitation code above.</p>:<label>Project<select className={inputStyle} value={space?.id||''} onChange={e=>{setInvite('');void run(()=>refresh(e.target.value));}}>{spaces.map(s=><option key={s.id} value={s.id}>{s.title} ({s.role})</option>)}</select></label>}
      <button className={buttonStyle} onClick={()=>void run(()=>refresh())}>Refresh project</button>
    </div>
    {space && <React.Fragment key={space.id}><div className="swiss-card space-y-3"><h2>{space.title} · Revision {space.revision} · {space.role}</h2>
    {space.role==='manager' && <>
      <Form submit={d=>run(async()=>{const email=String(d.get('email')).trim().toLowerCase();
        if(invitationAttempt.current?.email!==email || invitationAttempt.current.project!==space.id){
          const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');
          invitationAttempt.current={project:space.id,email,token};
        }
        const {token}=invitationAttempt.current;
        await change('invite',{email,token});setInvite(token);invitationAttempt.current=null;})}><Field name="email" label="Client’s confirmed email" type="email" max={254}/><button className={buttonStyle}>Create 24-hour invitation</button></Form>
      {invite && <label>Share this code privately with the invited client<input className={inputStyle} value={invite} readOnly onFocus={e=>e.target.select()}/></label>}
      {space.clients.length===0?<p>Once your client joins, refresh to publish their first question.</p>:
      <Form submit={d=>run(()=>change('publish',Object.fromEntries(d)))}><label>Client<select className={inputStyle} name="recipient">{space.clients.map(c=><option key={c.id} value={c.id}>{c.email}</option>)}</select></label>
      <Field name="evidence" label="Source excerpt to share" max={4000}/><Field name="question" label="Clarification question"/><button className={buttonStyle}>Publish to client</button></Form>}
    </>}</div>
    <div className="swiss-card space-y-3"><h2>Published clarifications</h2>{!space.packets.length && <p>No questions published yet.</p>}
    {space.packets.map(q=><article className="border-t py-3 space-y-2" key={q.id}><h3>{q.question}</h3><blockquote>{q.evidence}</blockquote><p>Status: {q.state}</p>{q.reply && <p>Client reply: {q.reply}</p>}
      {q.state==='open' && space.role==='client' && <Form submit={d=>run(()=>change('respond',{packet:q.id,reply:d.get('reply')}))}><Field name="reply" label="Your clarification" max={4000}/><button className={buttonStyle}>Submit reply</button></Form>}
      {q.state==='answered' && space.role==='manager' && <div className="flex gap-2">{['approve','reject'].map(op=><button key={op} className={buttonStyle} onClick={()=>void run(()=>change(op,{packet:q.id}))}>{op==='approve'?'Approve reply':'Reject reply'}</button>)}</div>}
    </article>)}</div>
    <div className="swiss-card"><h2>Decision history</h2>{space.history.length===0?<p>No published decisions yet.</p>:<ol>{space.history.map(e=><li key={e.revision}>Revision {e.revision} · {e.action} · {new Date(e.at).toLocaleString()}</li>)}</ol>}</div>
    </React.Fragment>}</>}</fieldset></section>;
}
