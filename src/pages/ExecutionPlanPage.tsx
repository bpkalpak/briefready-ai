import React,{useEffect,useState} from 'react';
import {planExport,traceRows,type PlanRecord,type PlanItem} from '../utils/executionPlan';

type Result={record:PlanRecord|null;latest:number;history:number[];affected:string[]};
export function ExecutionPlanPage({spaceId,revision,sessionToken}:{spaceId:string;revision:number;sessionToken:string}){
 const [view,setView]=useState<Result>(),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[error,setError]=useState(''),[status,setStatus]=useState(''),[priority,setPriority]=useState('');
 async function call(op:string,fields:Record<string,unknown>={}){
  setBusy(true);setError('');setNotice('');
  try{
   const response=await fetch('/api/plans',{method:'POST',headers:{Authorization:'Bearer '+sessionToken,'Content-Type':'application/json'},body:JSON.stringify({p:spaceId,op,...(op==='read'?{}:{rev:revision,expected:view?.latest??0,rid:crypto.randomUUID()}),...fields})});
   const result=await response.json();if(!response.ok)throw Error(result.error||'Planning unavailable.');
   setView(result);if(op!=='read')setNotice('Saved plan version '+result.latest+'.');
  }catch(e){setError(e instanceof Error?e.message:'Planning unavailable.');}finally{setBusy(false);}
 }
 useEffect(()=>{void call('read');},[spaceId,revision]);
 const record=view?.record,plan=record?.plan,editable=record?.sequence===view?.latest && plan?.input.sourceRevision===revision;
 function download(format:'json'|'csv'){
  if(!record)return;const url=URL.createObjectURL(new Blob([planExport(record,format)],{type:format==='json'?'application/json':'text/csv;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;link.download='brief2build-v'+record.sequence+'.'+format;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 const action=(id:string,patch:Partial<PlanItem>)=>void call('edit',{id,patch});
 return <section className="swiss-card space-y-4" aria-busy={busy}><h2>Brief2Build AI</h2>
 <p>Generate an internal execution plan from the saved scope baseline. Review suggestions before approving a version.</p>
 {error&&<p role="alert">{error}</p>}<p role="status">{busy?'Loading plan…':notice}</p>
 <fieldset disabled={busy} className="space-y-4"><button className="btn-swiss-secondary" onClick={()=>void call('read')}>Refresh latest</button>
 {view&&(!record||plan?.input.sourceRevision!==revision)&&<button className="btn-swiss-primary" onClick={()=>void call('generate',{mode:'deterministic'})}>Generate deterministic plan</button>}
 {view&&!record&&<p>No saved execution plan.</p>}
 {record&&plan&&<><h3>Version {record.sequence} · {record.approved?'Approved':'Draft'}</h3>
 <p>Source revision {plan.input.sourceRevision} · baseline {plan.input.baseline.version} · {plan.provenance}</p>
 {plan.input.sourceRevision!==revision&&<p role="status">Source revision changed. Review affected requirements and their downstream tasks and tests: {view?.affected.join(', ')||'No material difference detected'}.</p>}
 <label>Approved history <select value={record.approved?record.sequence:''} onChange={e=>void call('read',{expected:Number(e.target.value)})}><option value="" disabled>Select version</option>{view?.history.map(v=><option key={v}>{v}</option>)}</select></label>
 <div className="flex flex-wrap gap-2">{(['csv','json'] as const).map(f=><button className="btn-swiss-secondary" key={f} onClick={()=>download(f)}>Export {f.toUpperCase()}</button>)}</div>
 <p>{plan.definitionOfDone}</p><p>Items in the same wave can proceed in parallel once their prerequisites are complete. Test cases are drafts.</p>
 <label>Status <select value={status} onChange={e=>setStatus(e.target.value)}>{['','To Do','In Progress','Blocked','Done'].map(v=><option key={v} value={v}>{v||'All statuses'}</option>)}</select></label>
 <label>Priority <select value={priority} onChange={e=>setPriority(e.target.value)}>{['','high','normal'].map(v=><option key={v} value={v}>{v||'All priorities'}</option>)}</select></label>
 {plan.items.filter(i=>(!status||status===i.status)&&(!priority||priority===i.priority)).map(i=><article className="swiss-card" key={i.id} id={'item-'+i.id}><h4>{i.kind} · {i.requirementId}</h4>{view?.affected.includes(i.requirementId)&&<p>Source changed: review this {i.kind}.</p>}<p>{i.text}</p><p>{i.review} · {i.status} · {i.priority} priority · {i.wave?'Wave '+i.wave:'Blocked'}</p>
 <p>{i.blockers.join(' · ')||i.prerequisiteIds.join(', ')}</p>
 {editable&&<div className="flex flex-wrap gap-2"><button onClick={()=>action(i.id,{review:'approved'})}>Approve item</button><button onClick={()=>action(i.id,{review:'rejected'})}>Reject item</button>
 {i.kind==='task'&&<form onSubmit={e=>{e.preventDefault();const d=new FormData(e.currentTarget);action(i.id,{text:String(d.get('text')),status:String(d.get('status')) as PlanItem['status'],review:'suggested'});}}><input aria-label="Task description" name="text" required maxLength={1500} defaultValue={i.text}/><select aria-label="Task status" name="status" defaultValue={i.status}>{['To Do','In Progress','Blocked','Done'].map(v=><option key={v}>{v}</option>)}</select><button>Save task</button></form>}</div>}</article>)}
 <h3>Traceability matrix</h3>{traceRows(plan).map(r=><details key={r.requirementId}><summary>{r.requirementId} · {r.warnings.join(', ')||'Mapped'}</summary>{r.evidence.map(e=><blockquote key={e.id}>{e.quote} ({e.sourceMessageId})</blockquote>)}{r.criteria.map(c=><p key={c.id}>{c.id} · {c.then} · {c.approved?'Approved':'Awaiting approval'}</p>)}{[...r.stories,...r.tasks,...r.tests].map(id=><button key={id} className="btn-swiss-secondary" onClick={()=>{setStatus('');setPriority('');requestAnimationFrame(()=>document.getElementById('item-'+id)?.scrollIntoView());}}>{id}</button>)}</details>)}
 {editable&&!record.approved&&<button className="btn-swiss-primary" onClick={()=>void call('approve')}>Approve remaining suggestions and plan version</button>}</>}
 </fieldset></section>;
}
