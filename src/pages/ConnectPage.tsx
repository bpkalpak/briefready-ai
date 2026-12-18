import { ConnectWorkspace } from './ConnectWorkspace';
import { useProjectStore } from '../context/ProjectStoreContext';
import { briefApiService } from '../services/briefApiService';
import { applyRecordClarificationReply, applyAcceptProposedChange } from '../utils/projectTransitions';
import type { Project } from '../types/briefready';
import React, { useEffect, useRef, useState } from 'react';

type Space = {id:string;title:string;role:'manager'|'client'};
type SharedRequirement={projectId:string;id:string;title:string;description:string;questionId:string};
type Packet = {approvedDescription?:string;requirement?:SharedRequirement;id:string;question:string;evidence:string;state:string;reply:string|null};
type Detail = Space & {revision:number;workspace:Project|null;invitations:{id:string;email:string;expires:string}[];clients:{id:string;email:string}[];packets:Packet[];history:{revision:number;action:string;actor:string;packet:string|null;at:string}[]};
const sessionKey='br.connect.session';
const activeKey='br.connect.active';
const inputStyle='swiss-input px-3 py-2';
const buttonStyle='btn-swiss-secondary max-w-full whitespace-normal!';
function Field({name,label,type='text',max=1000}:{name:string;label:string;type?:string;max?:number}) {
  return <label className="block">{label}<input className={inputStyle} name={name} type={type} maxLength={max} required /></label>;
}
function Form({children,submit}:{children:React.ReactNode;submit:(d:FormData)=>Promise<boolean>}) {
  return <form className="space-y-2" onSubmit={async e=>{e.preventDefault();const form=e.currentTarget;
    if(await submit(new FormData(form))) form.reset();}}>{children}</form>;
}
export function ConnectPage({onSpaceChange}:{onSpaceChange:(space:Detail|null)=>void}){
  const {activeProject}=useProjectStore();
  const [editor,setEditor]=useState(false);
  const [editorTab,setEditorTab]=useState<'workspace'|'clarifications'|'risk-monitor'|'dashboard'|'final-brief'|'impact'|'plan'>('workspace');
  const [source,setSource]=useState<Project|null>(null);
  const [review,setReview]=useState<{packet:string;revision:number;project:Project;before:string;after:string}|null>(null);
  const [linkToken,setLinkToken]=useState(()=>new URLSearchParams(location.hash.split('?')[1]).get('invite')||'');
  useEffect(()=>{if(linkToken) history.replaceState(null,'','#connect');},[]);
  const [session,setSession]=useState<string>(()=>sessionStorage.getItem(sessionKey)||'');
  const [spaces,setSpaces]=useState<Space[]>([]);
  const [listLoaded,setListLoaded]=useState(false);
  const [space,setSpace]=useState<Detail|null>(null);
  useEffect(()=>{onSpaceChange(space);return ()=>onSpaceChange(null);},[space,onSpaceChange]);
  const [busy,setBusy]=useState(false), lock=useRef(false);
  const [error,setError]=useState(''),[notice,setNotice]=useState(''),[invite,setInvite]=useState('');
  const [register,setRegister]=useState(false);
  const pending=useRef<{fingerprint:string;id:string} | null>(null);
  const invitationAttempt=useRef<{project:string;email:string;token:string}|null>(null);
  const alive=useRef(true);
  function signout(){setEditor(false);setEditorTab('workspace');setReview(null);setSource(null);sessionStorage.removeItem(sessionKey);sessionStorage.removeItem(activeKey);sessionStorage.removeItem('br.connect.selection');setSession('');setSpace(null);setListLoaded(false);setSpaces([]);setInvite('');pending.current=null;invitationAttempt.current=null;}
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
  const draft=JSON.parse(sessionStorage.getItem('br.connect.selection')||'null') as {projectId:string;requirementId:string;questionId?:string}|null;
  const selectedSource=source??(space?.workspace?.id===draft?.projectId ? space?.workspace : null)??activeProject;
  const selected=draft?.projectId===selectedSource.id ? selectedSource.requirements.find(r=>r.id===draft.requirementId):undefined;
  const question=selectedSource.clarificationQuestions.find(q=>q.id===draft?.questionId);
  const evidence=selected?.evidenceRefs.find(e=>e.quote.trim() && selectedSource.sourceMessages.some(m=>m.id===e.sourceMessageId && m.originalText.includes(e.quote)))?.quote;
  async function prepareReview(packet:Packet){
    const project=space?.workspace, shared=packet.requirement;
    if(!space || !project || !shared || !packet.reply) throw Error('Missing linked workspace or signed reply.');
    const req=project.requirements.find(r=>r.id===shared.id);
    if(!req || req.description!==shared.description) throw Error('This requirement changed. Publish its current version for review.');
    const original=project.clarificationQuestions.find(q=>q.id===shared.questionId);
    const q={...(original??{id:shared.questionId,code:req.code,category:req.category,priority:'medium' as const,status:'open' as const,impactExplanation:'Client clarification',projectId:project.id}),question:packet.question,linkedRequirementIds:[req.id]};
    const base=original?project:{...project,clarificationQuestions:[...project.clarificationQuestions,q]};
    const {proposedChange,reply,meta}=await briefApiService.generateClarificationDiff(base,q,packet.reply,'deterministic');
    const recorded=applyRecordClarificationReply(base,q.code,q.id,reply,proposedChange,meta);
    const decision=applyAcceptProposedChange(recorded,proposedChange.id);
    if(!decision.ok) throw Error(decision.error);
    setReview({packet:packet.id,revision:space.revision,project:decision.project,before:proposedChange.before.description,after:proposedChange.after.description});
  }
  return <section className="max-w-4xl min-w-0 mx-auto space-y-5 break-words">
    <h1 className="font-display text-4xl">Client Portal</h1>
    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    {busy && <p role="status">Working…</p>}
    <fieldset disabled={busy} className="min-w-0 space-y-4">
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
      <Form submit={d=>run(async()=>{await change('redeem',{token:String(d.get('token')).trim()},false);setLinkToken('');})}><label>Invitation code from your manager<input required className={inputStyle} name="token" maxLength={64} value={linkToken} onChange={e=>setLinkToken(e.target.value)} /></label><button className={buttonStyle}>Join project</button></Form>
    </div>
    <div className="swiss-card space-y-3">
      {!listLoaded ? null : spaces.length===0?<p>No projects yet. Create one or enter your invitation code above.</p>:<label>Project<select className={inputStyle} value={space?.id||''} onChange={e=>{setInvite('');setReview(null);setSource(null);setEditor(false);setEditorTab('workspace');void run(()=>refresh(e.target.value));}}>{spaces.map(s=><option key={s.id} value={s.id}>{s.title} ({s.role})</option>)}</select></label>}
      <button className={buttonStyle} onClick={()=>void run(()=>refresh())}>Refresh project</button>
    </div>
    {space && <React.Fragment key={space.id}><div className="swiss-card space-y-3"><p className="swiss-label">{space.role} workspace</p><h2>{space.title} · Revision {space.revision} · {space.role}</h2>
    <p>{space.role==='manager'?'Invite your client, then share a requirement from Requirements or Clarification. Refresh to review signed replies.':'Read the shared evidence, submit your reply, then sign off. Your manager reviews the signed reply.'}</p>
    {space.role==='manager' && <>
      <Form submit={d=>run(async()=>{const email=String(d.get('email')).trim().toLowerCase();
        if(invitationAttempt.current?.email!==email || invitationAttempt.current.project!==space.id){
          const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');
          invitationAttempt.current={project:space.id,email,token};
        }
        const {token}=invitationAttempt.current;
        await change('invite',{email,token});setInvite(token);invitationAttempt.current=null;})}><Field name="email" label="Client’s confirmed email" type="email" max={254}/><button className={buttonStyle}>Create 24-hour invitation</button></Form>
      {invite && <label>Share this invitation link privately with the invited client<input className={inputStyle} value={location.origin+location.pathname+'#connect?invite='+invite} readOnly onFocus={e=>e.target.select()}/></label>}
      {space.invitations?.map(i=><p key={i.id}>{i.email} · expires {new Date(i.expires).toLocaleString()} <button className={buttonStyle} onClick={()=>void run(()=>change('revoke',{invitation:i.id}))}>Revoke invitation</button></p>)}
      {space.workspace && <button className={buttonStyle} onClick={()=>setEditor(!editor)}>{editor?'Close requirement workspace':'Open collaborative requirement workspace'}</button>}
      {editor && space.workspace && <ConnectWorkspace revision={space.revision} key={space.id+space.revision} spaceId={space.id} sessionToken={session} activeTab={editorTab} onTabChange={setEditorTab} project={space.workspace} save={project=>run(()=>change('save',{workspace:project}))} share={project=>{setSource(project);setEditor(false);}}/>}
      {space.clients.length===0?<p>Once your client joins, refresh to publish their first question.</p>:
      <Form key={selected?.id??'manual'} submit={d=>run(async()=>{
        const fields=Object.fromEntries(d);
        if(draft && (!selected || !evidence)) throw Error('Return to Requirements and select a requirement with a matching source excerpt.');
        if(selected && evidence){
          if(space.workspace && space.workspace.id!==selectedSource.id) throw Error('Select the collaboration workspace linked to this source project.');
          await change('publish',{...fields,evidence,requirement:{id:selected.id,projectId:selectedSource.id,title:selected.title,description:selected.description,questionId:question?.id??crypto.randomUUID()},...(!space.workspace?{workspace:selectedSource}:{})});
          sessionStorage.removeItem('br.connect.selection');setSource(null);
        }else await change('publish',fields);
      })}><label>Client<select className={inputStyle} name="recipient">{space.clients.map(c=><option key={c.id} value={c.id}>{c.email}</option>)}</select></label>
       {selected && evidence ? <><h3>{selected.title}</h3><blockquote>{evidence}</blockquote><p>The client receives this requirement, excerpt and question. The full workspace is stored for managers.</p></>:<Field name="evidence" label="Source excerpt to share" max={4000}/>}
      <label>Clarification question<input className={inputStyle} name="question" maxLength={1000} required defaultValue={question?.question??''}/></label><button className={buttonStyle}>Publish to client</button></Form>}
    </>}</div>
    <div className="swiss-card space-y-3"><h2>Published clarifications</h2>{!space.packets.length && <p>No questions published yet.</p>}
    {space.packets.map(q=><article className="border-t py-3 space-y-2" key={q.id}><h3>{q.question}</h3>{q.requirement && <p>{q.requirement.title} · {q.requirement.description}</p>}<blockquote>{q.evidence}</blockquote><p>Status: {q.state}</p>{q.reply && <p>Client reply: {q.reply}</p>}
      {q.state==='open' && space.role==='client' && <Form submit={d=>run(()=>change('respond',{packet:q.id,reply:d.get('reply')}))}><Field name="reply" label="Your clarification" max={4000}/><button className={buttonStyle}>Submit reply</button></Form>}
      {q.state==='answered' && space.role==='client' && <button className={buttonStyle} onClick={()=>void run(()=>change('signoff',{packet:q.id}))}>Sign off on my reply</button>}
      {q.state==='signed' && space.role==='manager' && <div className="flex gap-2">{['approve','reject'].map(op=><button key={op} className={buttonStyle} onClick={()=>void run(async()=>{
        if(op==='approve' && q.requirement){await prepareReview(q);return;}
        await change(op,{packet:q.id});
      })}>{op==='approve'?'Approve reply':'Reject reply'}</button>)}</div>}
      {review?.packet===q.id && review.revision===space.revision && <section><h4>Review requirement change</h4><p>Before: {review.before}</p><p>Proposed: {review.after}</p><button className={buttonStyle} onClick={()=>void run(async()=>{await change('approve',{packet:q.id,workspace:review.project});setReview(null);})}>Approve and update requirement</button></section>}
    </article>)}</div>
    <div className="swiss-card"><h2>Decision history</h2>{space.history.length===0?<p>No published decisions yet.</p>:<ol>{space.history.map(e=><li key={e.revision}>Revision {e.revision} · {e.action} · {new Date(e.at).toLocaleString()} · {e.actor}{e.packet && <span> · {space.packets.find(q=>q.id===e.packet)?.question}</span>}{e.action==='approve' && e.packet && <span> · {space.packets.find(q=>q.id===e.packet)?.evidence}  to  {space.packets.find(q=>q.id===e.packet)?.reply}</span>}</li>)}</ol>}</div>
    </React.Fragment>}</>}</fieldset></section>;
}
