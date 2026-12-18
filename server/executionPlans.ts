import express from 'express';
import {z} from 'zod';
import {planInput,generatePlan,affectedRequirements} from '../src/utils/executionPlan.ts';
import type {GeminiProvider} from './geminiClient.ts';

export async function suggestPlanTasks(provider:GeminiProvider,input:ReturnType<typeof planInput>,signal:AbortSignal){
      const raw=await provider.generateStructuredJson({systemInstruction:'Suggest one actionable implementation task per supplied requirement. Preserve IDs. No commitments or new scope.',userPrompt:JSON.stringify(input.requirements.map(({id,title,description})=>({id,title,description}))),responseSchema:{type:'ARRAY',items:{type:'OBJECT',properties:{id:{type:'STRING'},text:{type:'STRING'}},required:['id','text']}},abortSignal:signal});
      const rows=z.array(z.object({id:z.string(),text:z.string().trim().min(1).max(1500)}).strict()).length(input.requirements.length).parse(raw);
      if(!input.requirements.every(r=>rows.some(x=>x.id===r.id)))throw Error();
      return Object.fromEntries(rows.map(x=>['task/'+x.id,{text:x.text}]));
}

const cmd=z.object({p:z.uuid(),op:z.enum(['read','generate','edit','approve']),rev:z.number().int().positive().optional(),expected:z.number().int().nonnegative().optional(),rid:z.uuid().optional(),mode:z.enum(['deterministic','assisted']).optional(),id:z.string().max(400).optional(),patch:z.object({text:z.string().trim().min(1).max(1500).optional(),review:z.enum(['approved','rejected','suggested']).optional(),status:z.enum(['To Do','In Progress','Blocked','Done']).optional()}).strict().optional()}).strict();
export function planRouter(provider:GeminiProvider,reserve:()=>boolean){
 const router=express.Router();
 router.post('/',async(req,res)=>{
  const parsed=cmd.safeParse(req.body), bearer=req.get('authorization');
  if(!bearer?.startsWith('Bearer ')){res.status(401).json({error:'Sign in to open this plan.'});return;}
  if(!parsed.success){res.status(400).json({error:'Invalid planning command.'});return;}
  const c=parsed.data,base=process.env.SUPABASE_URL,key=process.env.SUPABASE_PUBLISHABLE_KEY;
  if(!base||!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(base)||!key){res.status(503).json({error:'Connect unavailable.'});return;}
  const rpc=(name:string,body:unknown)=>fetch(base+'/rest/v1/rpc/'+name,{method:'POST',redirect:'error',signal:AbortSignal.timeout(12000),headers:{apikey:key,Authorization:bearer,'Content-Type':'application/json'},body:JSON.stringify(body)});
  try{
   const access=await rpc('br_space',{p:c.p});
   if(!access.ok){res.status(access.status).json({error:'Workspace access unavailable.'});return;}
   const space=await access.json();
   if(space.role!=='manager'){res.status(403).json({error:'Manager access required.'});return;}
   let data:unknown={};
   if(c.op!=='read' && c.rev!==space.revision){res.status(409).json({error:'Refresh the project revision.'});return;}
   if(c.op==='generate'){
    const input=planInput(space.workspace,c.p,space.revision,new Date().toISOString());
    if(!input.requirements.length){res.status(400).json({error:'Confirm and baseline a requirement first.'});return;}
    let provenance='deterministic';let edits:Record<string,{text:string}>={};
    if(c.mode==='assisted'){
     provenance='deterministic_recovery';
     if(provider.isAvailable()&&reserve())try{
      edits=await suggestPlanTasks(provider,input,res.locals.signal);provenance='gemini_assisted';
     }catch{ /* Fully deterministic recovery retains source identifiers. */ }
    }
    data={provenance,edits};
   }else if(c.op==='edit')data={id:c.id,patch:c.patch};
   else if(c.op==='approve')data={reviewRemaining:true};
   const result=await rpc('br_plan',{p:c.p,op:c.op,rev:c.rev,expected:c.expected,rid:c.rid,data});
   if(!result.ok){res.status(result.status).json({error:result.status===409?'Revision changed or this revision already has a plan. Refresh.':'Planning command unavailable. Check the database migration and review fields.'});return;}
   const row=await result.json();
   let record=null,affected:string[]=[];
   if(row.sequence){
    const input=planInput(row.workspace,c.p,row.revision,row.generatedAt);
    const plan=generatePlan(input);plan.provenance=row.provenance;
    for(const item of plan.items){Object.assign(item,row.edits[item.id]);if(item.blockers.length)item.status='Blocked';}
    record={sequence:row.sequence,actor:row.actor,at:row.at,approved:row.approved,plan};
    if(row.revision!==space.revision){try{affected=affectedRequirements(input,planInput(space.workspace,c.p,space.revision,row.generatedAt));}catch{affected=input.requirements.map(r=>r.id);}}
   }
   res.json({record,latest:row.latest??0,history:row.history,affected});
  }catch{res.status(422).json({error:'Unable to build the plan. Check the saved scope baseline and connection.'});}
 });
 return router;
}
