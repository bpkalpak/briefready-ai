import type { Project } from '../types/briefready';
import { approvedGraph } from './dependencyGraph';

export function planInput(project: Project, workspaceId: string, sourceRevision: number, generatedAt: string) {
  const baseline = project.approvedBaseline;
  if (!workspaceId || !Number.isSafeInteger(sourceRevision) || sourceRevision < 1 || !Number.isFinite(Date.parse(generatedAt))) {
    throw Error('A persisted project revision and generation time are required.');
  }
  if (!baseline || baseline.projectId !== project.id || !baseline.lockedAt) throw Error('Approve the scope baseline before planning.');
  const graph = approvedGraph(project, workspaceId);
  const sources = new Map<string,string>();
  project.sourceMessages.filter(s=>s.projectId===project.id).forEach(s=>sources.set(s.id,s.originalText));
  project.clarificationReplies.filter(s=>s.projectId===project.id).forEach(s=>sources.set('clarification_reply_'+s.id,s.replyText));
  project.scopeChanges.filter(s=>s.projectId===project.id && s.decision==='approved').forEach(s=>sources.set('scope_change_'+s.id,s.sourceQuote));
  const requirements = graph.requirements.filter(r=>r.projectId===project.id && baseline.approvedRequirementIds.includes(r.id)).map(r=>{
    const evidence = r.evidenceRefs.flatMap(e=>{
      const source=sources.get(e.sourceMessageId);
      if (!source || !e.quote.trim() || e.confidenceLabel==='inferred_gap') return [];
      const start=source.slice(e.startOffset,e.endOffset)===e.quote ? e.startOffset : source.indexOf(e.quote);
      return start<0 ? [] : [{id:e.id,sourceMessageId:e.sourceMessageId,quote:e.quote,startOffset:start,endOffset:start+e.quote.length}];
    });
    const criteria=project.acceptanceCriteria.filter(c=>c.projectId===project.id && (c.requirementId ? c.requirementId===r.id : c.requirementCode===r.code)).map(c=>({id:c.id,given:c.given,when:c.when,then:c.then,approved:c.approved,provenance:c.provenance}));
    const conflicts=project.conflicts.filter(c=>c.projectId===project.id && [c.requirementAId,c.requirementBId].includes(r.id)).map(c=>({id:c.id,title:c.title,status:c.status}));
    return {id:r.id,code:r.code,title:r.title,description:r.description,category:r.category,evidence,criteria,conflicts};
  });
  if(new Set(requirements.map(r=>r.id)).size!==requirements.length) throw Error('Duplicate requirement identifiers.');
  const eligible=new Set(requirements.map(r=>r.id));
  const dependencies=graph.dependencies.filter(e=>eligible.has(e.from)&&eligible.has(e.to)).map(({from,to,kind,evidence})=>({from,to,kind,evidence}));
  const blockers=graph.dependencies.filter(e=>eligible.has(e.to)&&!eligible.has(e.from)).map(e=>({requirementId:e.to,reason:'Prerequisite outside approved scope: '+e.from}));
  return {version:1 as const,workspaceId,projectId:project.id,sourceRevision,generatedAt,baseline:{id:baseline.id,version:baseline.version,lockedAt:baseline.lockedAt},requirements,dependencies,blockers};
}
export type PlanInput = ReturnType<typeof planInput>;

export type TaskStatus='To Do'|'In Progress'|'Blocked'|'Done';
export type Review='suggested'|'approved'|'rejected';
export type ItemKind='epic'|'story'|'task'|'milestone'|'test';
export interface PlanItem {
  id:string; kind:ItemKind; requirementId:string; text:string; review:Review; status:TaskStatus;
  priority:'high'|'normal'; criterionId?:string; prerequisiteIds:string[]; blockers:string[]; wave:number|null;
}
export interface ExecutionPlan {
  version:1; input:PlanInput; provenance:'deterministic'|'gemini_assisted'|'deterministic_recovery';
  items:PlanItem[]; definitionOfDone:string;
}
export function generatePlan(input:PlanInput):ExecutionPlan {
  const parents=new Map(input.requirements.map(r=>[r.id,[] as string[]]));
  for(const e of input.dependencies){
    if(!parents.has(e.from)||!parents.has(e.to)) throw Error('Unknown dependency endpoint.');
    if(!parents.get(e.to)!.includes(e.from)) parents.get(e.to)!.push(e.from);
  }
  const items:PlanItem[]=[];
  for(const r of input.requirements){
    const ancestors=new Set<string>(), active=new Set<string>();
    let cyclic=false;
    function visit(id:string){
      if(active.has(id)){cyclic=true;return;}
      if(ancestors.has(id)) return;
      ancestors.add(id); active.add(id);
      for(const parent of parents.get(id)!) visit(parent);
      active.delete(id);
    }
    visit(r.id);
    const blockers=input.blockers.filter(b=>ancestors.has(b.requirementId)).map(b=>b.reason);
    for(const linked of input.requirements.filter(x=>ancestors.has(x.id))){
      if(!linked.evidence.length) blockers.push(linked.code+' needs verified source evidence');
      blockers.push(...linked.conflicts.filter(c=>c.status==='open').map(c=>linked.code+' · '+c.title));
    }
    if(cyclic) blockers.push('Dependency cycle requires manager review');
    const add=(kind:ItemKind,text:string,criterionId?:string)=>{
      const entity:PlanItem={kind,id:kind+'/'+r.id+(criterionId?'/'+criterionId:''),requirementId:r.id,text,
        review:'suggested',status:'To Do',priority:input.dependencies.some(e=>e.from===r.id)?'high':'normal',
        prerequisiteIds:[...parents.get(r.id)!].sort().map(id=>'task/'+id),blockers:[...new Set(blockers)],wave:null};
      if(criterionId) entity.criterionId=criterionId;
      items.push(entity);
    };
    add('epic',r.category+' · '+r.title);
    add('story','As a project user, I need '+r.description);
    add('task','Implement '+r.title+' according to the linked source evidence.');
    add('milestone','Demonstrate '+r.title+' against the reviewed acceptance criteria.');
    for(const c of r.criteria) add('test','Given '+c.given+', when '+c.when+', verify '+c.then,c.id);
  }
  const waves=new Map<string,number>();
  for(let n=0;n<input.requirements.length;n++){
    let progress=false;
    for(const item of items.filter(i=>i.kind==='task'&&!i.blockers.length&&!waves.has(i.id))){
      if(item.prerequisiteIds.every(id=>waves.has(id))){
        waves.set(item.id,1+Math.max(0,...item.prerequisiteIds.map(id=>waves.get(id)!))); progress=true;
      }
    }
    if(!progress) break;
  }
  for(const item of items){item.wave=waves.get('task/'+item.requirementId)??null;if(item.wave===null)item.status='Blocked';}
  return {version:1,input,provenance:'deterministic',items,definitionOfDone:'Implement the reviewed task, verify approved criteria, record actual test evidence and obtain manager review.'};
}

export function affectedRequirements(before:PlanInput,now:PlanInput){
  const ids=new Set<string>();
  for(const r of [...before.requirements,...now.requirements]){
    const signature=(p:PlanInput)=>JSON.stringify([p.baseline,p.requirements.find(x=>x.id===r.id),p.dependencies.filter(e=>e.to===r.id),p.blockers.filter(b=>b.requirementId===r.id)]);
    if(signature(before)!==signature(now)) ids.add(r.id);
  }
  for(const id of ids) for(const edge of [...before.dependencies,...now.dependencies]) if(edge.from===id) ids.add(edge.to);
  return [...ids];
}
export function traceRows(plan:ExecutionPlan){
  return plan.input.requirements.map(r=>{
    const linked=plan.items.filter(i=>i.requirementId===r.id && i.review!=='rejected');
    const stories=linked.filter(i=>i.kind==='story'), tasks=linked.filter(i=>i.kind==='task'), tests=linked.filter(i=>i.kind==='test');
    const warnings=[...(!r.evidence.length?['Missing evidence']:[]),...(!tasks.length?['No implementation task']:[]),
      ...(!r.criteria.some(c=>c.approved)?['No approved criterion']:[]),...(!tests.length?['No drafted test']:[]),
      ...r.criteria.filter(c=>!tests.some(t=>t.criterionId===c.id)).map(c=>'Untested criterion '+c.id)];
    return {requirementId:r.id,evidence:r.evidence,stories:stories.map(i=>i.id),tasks:tasks.map(i=>i.id),criteria:r.criteria,tests:tests.map(i=>i.id),warnings};
  });
}
export interface PlanRecord {sequence:number; approved:boolean; actor:string; at:string; plan:ExecutionPlan}
export function planExport(record:PlanRecord,format:'csv'|'json'){
  const traceability=traceRows(record.plan);
  if(format==='json') return JSON.stringify({...record,traceability,testExecution:'drafted only'},null,2);
  const cell=(value:unknown)=>{
    let text=String(value??'');
    if(/^[\s\u0000-\u001f]*[=+@-]/.test(text)||/^[\t\r\n]/.test(text)) text="'"+text;
    return '"'+text.replaceAll('"','""')+'"';
  };
  const rows:unknown[][]=[['workspace','project','source_revision','plan_version','plan_approved','provenance','requirement','item','kind','suggested_work','review','status','priority','wave','prerequisites','criterion','evidence_ids','test_execution']];
  for(const i of record.plan.items) rows.push([record.plan.input.workspaceId,record.plan.input.projectId,record.plan.input.sourceRevision,record.sequence,record.approved,record.plan.provenance,i.requirementId,i.id,i.kind,i.text,i.review,i.status,i.priority,i.wave,i.prerequisiteIds.join(' '),i.criterionId,traceability.find(r=>r.requirementId===i.requirementId)?.evidence.map(e=>e.id).join(' '),i.kind==='test'?'drafted only':'']);
  return rows.map(row=>row.map(cell).join(',')).join('\r\n');
}
