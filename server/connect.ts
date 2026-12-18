import express from 'express';
import { z } from 'zod';
import { SuggestDependenciesProjectSchema } from './schemas.ts';
import { SlidingWindowRateLimiter } from './security.ts';
import type { Project } from '../src/types/briefready.ts';
import { validateProjectDependencies } from '../src/utils/dependencyGraph.ts';

const uuid = z.string().uuid();
const text = (max: number) => z.string().trim().min(1).max(max);
const token = z.string().regex(/^[0-9a-f]{64}$/);
const common = { request_id: uuid };
const existing = { ...common, p: uuid, expected: z.number().int().positive() };
const workspace = z.record(z.string(), z.unknown());
// Saving also supports empty workspaces and a single requirement.
const graphInputs = SuggestDependenciesProjectSchema.pick({
  requirements: true, sourceMessages: true, clarificationReplies: true, scopeChanges: true, dependencies: true,
}).extend({ requirements: z.array(SuggestDependenciesProjectSchema.shape.requirements.element).max(80) });
const requirement = z.object({id:text(160),projectId:text(160),title:text(240),description:text(4000),questionId:text(160)}).strict();
const packet = z.object({ packet: uuid }).strict();
const command = z.discriminatedUnion('op', [
  z.object({ ...common, op: z.literal('create'), data: z.object({ title: text(120) }).strict() }).strict(),
  z.object({ ...common, op: z.literal('redeem'), data: z.object({ token }).strict() }).strict(),
  z.object({ ...existing, op: z.literal('invite'), data: z.object({ email: z.email().max(254), token }).strict() }).strict(),
  z.object({ ...existing, op: z.literal('publish'), data: z.object({ recipient: uuid, question: text(1000), evidence: text(4000), requirement: requirement.optional(), workspace: workspace.optional() }).strict() }).strict(),
  z.object({ ...existing, op: z.literal('respond'), data: z.object({ packet: uuid, reply: text(4000) }).strict() }).strict(),
  z.object({ ...existing, op:z.literal('save'), data:z.object({workspace}).strict() }).strict(),
  z.object({ ...existing, op: z.literal('revoke'), data: z.object({invitation:uuid}).strict() }).strict(),
  z.object({ ...existing, op: z.literal('signoff'), data: packet }).strict(),
  z.object({ ...existing, op: z.literal('approve'), data: packet.extend({workspace:workspace.optional()}) }).strict(),
  z.object({ ...existing, op: z.literal('reject'), data: packet }).strict()
]);
const credentials = z.object({ email: z.email().max(254), password: z.string().min(1).max(256) }).strict();
export function connectRouter() {
  const router = express.Router();
  const limit = new SlidingWindowRateLimiter(60_000, 12);
  router.use(async (req, res, next) => {
    res.set('Cache-Control','no-store');
    const base = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_PUBLISHABLE_KEY;
    if (!base || !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(base) || !key?.startsWith('sb_publishable_')) {
      res.status(503).json({error:'Connect is unavailable. You can still use the anonymous workspace.'}); return;
    }
    const bearer = req.get('authorization');
    const call = (path:string, body?:unknown, auth?:string) => fetch(base + path, {
      method:body === undefined ? 'GET':'POST', redirect:'error',
      signal:AbortSignal.any([AbortSignal.timeout(10000),res.locals.signal]),
      headers:{apikey:key,'Content-Type':'application/json', ...(auth ? {Authorization:auth}:{})},
      body:body === undefined ? undefined : JSON.stringify(body)
    });
    try {
      if (req.method==='POST' && ['/signin','/signup'].includes(req.path)) {
        if (!limit.check(req.ip || 'unknown').allowed) {res.status(429).json({error:'Too many attempts. Wait one minute.'});return;}
        const input = credentials.safeParse(req.body);
        if (!input.success) {res.status(400).json({error:'Enter a valid email and password.'});return;}
        const signup=req.path==='/signup';
        const response=await call(signup?'/auth/v1/signup':'/auth/v1/token?grant_type=password',input.data);
        if (!response.ok) {res.status(response.status===429?429:400).json({error:signup?'Registration unavailable. Check your email or ask your project manager for access.':'Sign-in failed. Check your credentials and confirmed email.'});return;}
        const data=await response.json();
        res.json(data.access_token?{access_token:data.access_token,email:data.user.email}:{confirmation:true});return;
      }
      if(!bearer?.startsWith('Bearer ')) { res.status(401).json({error:'Sign in again to continue.'});return; }
      const identity=await call('/auth/v1/user',undefined,bearer);
      if(identity.status>=500) {res.status(503).json({error:'Identity service temporarily unavailable.'});return;}
      if(!identity.ok) {
        res.status(401).json({error:'Sign in again to continue.'});return;
      }
      let rpc:string;
      let args:unknown;
      if(req.method==='GET' && req.path==='/spaces'){rpc='br_spaces';args={};}
      else if(req.method==='GET' && uuid.safeParse(req.path.slice(1)).success){rpc='br_space';args={p:req.path.slice(1)};}
      else if(req.method==='POST' && req.path==='/commands'){
        const parsed=command.safeParse(req.body);
        if(!parsed.success){res.status(400).json({error:'Invalid command fields. Check your entries.'});return;}
        if ('p' in parsed.data) {
          // Database checks the same membership again while holding the project lock.
          const access=await call('/rest/v1/rpc/br_space',{p:parsed.data.p},bearer);
          if(!access.ok){res.status(access.status===403?403:503).json({error:'Workspace access unavailable.'});return;}
          const member=await access.json();
          const required=['respond','signoff'].includes(parsed.data.op)?'client':'manager';
          if(member.role!==required){res.status(403).json({error:'This action requires the '+required+' role.'});return;}
          if (
            (parsed.data.op === 'save' ||
              ((parsed.data.op === 'approve' || parsed.data.op === 'publish') && parsed.data.data.workspace)) &&
            parsed.data.data.workspace
          ) {
            const ws = parsed.data.data.workspace as Record<string, unknown>;
            if (ws.dependencies !== undefined) {
              if (!graphInputs.safeParse(ws).success) {
                res.status(400).json({ error: 'Invalid dependency graph or supporting workspace records.' });
                return;
              }
              const depCheck = validateProjectDependencies(ws as unknown as Project, parsed.data.p);
              if (!depCheck.ok) {
                res.status(400).json({ error: depCheck.error ?? 'Invalid dependency graph in workspace.' });
                return;
              }
            }
          }
        }
        rpc='br_command'; args={p:null,expected:null,...parsed.data};
      }else {res.status(404).json({error:'Unknown Connect operation.'});return;}
      const response=await call('/rest/v1/rpc/'+rpc,args,bearer);
      if (!response.ok) {
        const status=response.status;
        res.status(status).json({error:status===409?'Project changed or action already completed. Refresh before continuing.':status===403?'Access denied or invitation unavailable.':'Request could not be completed.'});return;
      }
      const result=await response.json();
      if (!res.headersSent) res.json(result);
    } catch {
      if(!res.headersSent) res.status(503).json({error:'Connect could not reach the database. Refresh to check whether your action was saved.'});
    }
  });
  return router;
}
