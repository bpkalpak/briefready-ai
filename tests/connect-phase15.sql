-- Phase 15 transactional SQL assertions for direct RPC dependency graph integrity.
-- Rollback-only: all actors and records are rolled back at the end (or on error).
begin;
insert into auth.users(id,email,email_confirmed_at) values
 ('30000000-0000-4000-8000-000000000001','manager15@example.invalid',now()),
 ('30000000-0000-4000-8000-000000000002','client15@example.invalid',now()),
 ('30000000-0000-4000-8000-000000000003','outsider15@example.invalid',now());
set local role authenticated;
do $$
declare
 m uuid := '30000000-0000-4000-8000-000000000001';
 c uuid := '30000000-0000-4000-8000-000000000002';
 o uuid := '30000000-0000-4000-8000-000000000003';
 p uuid; other uuid; packet uuid; token text := repeat('c',64);
 ws jsonb;
 bad_ws jsonb;
 doc jsonb;
begin
 perform set_config('request.jwt.claim.sub', m::text, true);
 p := (public.br_command('create', null, null, gen_random_uuid(), '{"title":"Phase15 Graph"}')->>'project')::uuid;
 other := (public.br_command('create', null, null, gen_random_uuid(), '{"title":"Other Graph"}')->>'project')::uuid;
 perform public.br_command('invite', p, 1, gen_random_uuid(), jsonb_build_object('email','client15@example.invalid','token',token));
 perform set_config('request.jwt.claim.sub', c::text, true);
 perform public.br_command('redeem', null, null, gen_random_uuid(), jsonb_build_object('token',token));

 perform set_config('request.jwt.claim.sub', m::text, true);
 ws := jsonb_build_object(
   'id', 'source15',
   'sourceMessages', jsonb_build_array(jsonb_build_object('id','m1','originalText','Menu catalog lists items. Checkout uses menu items. Extra feature unclear.')),
   'requirements', jsonb_build_array(
     jsonb_build_object('id','r1','code','REQ-01','status','confirmed','description','Menu catalog','evidenceRefs',jsonb_build_array(jsonb_build_object('id','e1','sourceMessageId','m1','quote','Menu catalog lists items.'))),
     jsonb_build_object('id','r2','code','REQ-02','status','confirmed','description','Checkout','evidenceRefs',jsonb_build_array(jsonb_build_object('id','e2','sourceMessageId','m1','quote','Checkout uses menu items.'))),
     jsonb_build_object('id','r3','code','REQ-03','status','unclear','description','Unclear','evidenceRefs',jsonb_build_array(jsonb_build_object('id','e3','sourceMessageId','m1','quote','Extra feature unclear.')))
   )
 );
 packet := (public.br_command('publish', p, 3, gen_random_uuid(), jsonb_build_object(
   'recipient', c,
   'evidence', 'Extra feature unclear.',
   'question', 'Clarify extra feature?',
   'workspace', ws,
   'requirement', jsonb_build_object('projectId','source15','id','r3','title','Extra','description','Unclear','questionId','q1')
 ))->>'packet')::uuid;

 -- Malformed non-array dependencies must be rejected
 bad_ws := jsonb_set(ws, '{dependencies}', '"malformed"'::jsonb);
 begin perform public.br_command('save', p, 4, gen_random_uuid(), jsonb_build_object('workspace', bad_ws)); raise exception 'malformed dependencies accepted'; exception when sqlstate '22023' then null; end;

 -- Cross-project spaceId must be rejected
 bad_ws := jsonb_set(ws, '{dependencies}', jsonb_build_array(jsonb_build_object(
   'spaceId', other::text, 'from','r1','to','r2','kind','data','explanation','Menu feeds checkout','uncertainty','Low','evidence','Menu catalog lists items.','origin','manual','status','approved'
 )));
 begin perform public.br_command('save', p, 4, gen_random_uuid(), jsonb_build_object('workspace', bad_ws)); raise exception 'cross spaceId accepted'; exception when sqlstate '22023' then null; end;

 -- Self-loop must be rejected
 bad_ws := jsonb_set(ws, '{dependencies}', jsonb_build_array(jsonb_build_object(
   'spaceId', p::text, 'from','r1','to','r1','kind','data','explanation','Loop','uncertainty','Low','evidence','Menu catalog lists items.','origin','manual','status','proposed'
 )));
 begin perform public.br_command('save', p, 4, gen_random_uuid(), jsonb_build_object('workspace', bad_ws)); raise exception 'self loop accepted'; exception when sqlstate '22023' then null; end;

 -- Duplicate edges (r1 -> r2 twice) must be rejected
 bad_ws := jsonb_set(ws, '{dependencies}', jsonb_build_array(
   jsonb_build_object('spaceId', p::text, 'from','r1','to','r2','kind','data','explanation','First','uncertainty','Low','evidence','Menu catalog lists items.','origin','manual','status','approved'),
   jsonb_build_object('spaceId', p::text, 'from','r1','to','r2','kind','prerequisite','explanation','Duplicate','uncertainty','Low','evidence','Menu catalog lists items.','origin','manual','status','proposed')
 ));
 begin perform public.br_command('save', p, 4, gen_random_uuid(), jsonb_build_object('workspace', bad_ws)); raise exception 'duplicate edge accepted'; exception when sqlstate '22023' then null; end;

 -- Fabricated evidence must be rejected
 bad_ws := jsonb_set(ws, '{dependencies}', jsonb_build_array(jsonb_build_object(
   'spaceId', p::text, 'from','r1','to','r2','kind','data','explanation','Menu feeds checkout','uncertainty','Low','evidence','Not in source text','origin','manual','status','approved'
 )));
 begin perform public.br_command('save', p, 4, gen_random_uuid(), jsonb_build_object('workspace', bad_ws)); raise exception 'fabricated evidence accepted'; exception when sqlstate '22023' then null; end;

 -- Unconfirmed endpoint cannot be saved as approved
 bad_ws := jsonb_set(ws, '{dependencies}', jsonb_build_array(jsonb_build_object(
   'spaceId', p::text, 'from','r1','to','r3','kind','prerequisite','explanation','Needs r3','uncertainty','High','evidence','Extra feature unclear.','origin','manual','status','approved'
 )));
 begin perform public.br_command('save', p, 4, gen_random_uuid(), jsonb_build_object('workspace', bad_ws)); raise exception 'unconfirmed approved edge accepted'; exception when sqlstate '22023' then null; end;

 -- Valid approved edge saves cleanly and increments revision; stale revision fails with PT409
 ws := jsonb_set(ws, '{dependencies}', jsonb_build_array(jsonb_build_object(
   'spaceId', p::text, 'from','r1','to','r2','kind','data','explanation','Menu supplies checkout items.','uncertainty','Verify price sync.','evidence','Checkout uses menu items.','origin','manual','status','approved'
 )));
 begin perform public.br_command('save', p, 3, gen_random_uuid(), jsonb_build_object('workspace', ws)); raise exception 'stale save accepted'; exception when sqlstate 'PT409' then null; end;
 perform public.br_command('save', p, 4, gen_random_uuid(), jsonb_build_object('workspace', ws));
 doc := public.br_space(p);
 assert doc->>'revision' = '5';
 assert jsonb_array_length(doc->'workspace'->'dependencies') = 1;

 -- Client responds and signs off; approve must still validate dependency graph before committing
 perform set_config('request.jwt.claim.sub', c::text, true);
 assert public.br_space(p)->'workspace' = 'null'::jsonb;
 begin perform public.br_command('save', p, 5, gen_random_uuid(), jsonb_build_object('workspace', ws)); raise exception 'client saved workspace'; exception when insufficient_privilege then null; end;
 perform public.br_command('respond', p, 5, gen_random_uuid(), jsonb_build_object('packet', packet, 'reply', 'Extra feature confirmed for phase 1.'));
 perform public.br_command('signoff', p, 6, gen_random_uuid(), jsonb_build_object('packet', packet));

 perform set_config('request.jwt.claim.sub', m::text, true);
 bad_ws := jsonb_set(ws, '{dependencies}', jsonb_build_array(jsonb_build_object(
   'spaceId', other::text, 'from','r1','to','r2','kind','data','explanation','Cross-project via approve','uncertainty','Low','evidence','Checkout uses menu items.','origin','manual','status','approved'
 )));
 begin perform public.br_command('approve', p, 7, gen_random_uuid(), jsonb_build_object('packet', packet, 'workspace', bad_ws)); raise exception 'approve bypassed dependency validation'; exception when sqlstate '22023' then null; end;

 -- Valid approve with clarificationReplies-backed dependency succeeds
 ws := jsonb_set(ws, '{clarificationReplies}', jsonb_build_array(jsonb_build_object('id','rep15','replyText','Extra feature confirmed for phase 1.')));
 ws := jsonb_set(ws, '{requirements,2}', jsonb_build_object(
   'id','r3','code','REQ-03','status','confirmed','description','Extra feature confirmed for phase 1.',
   'evidenceRefs', jsonb_build_array(jsonb_build_object('id','e4','sourceMessageId','clarification_reply_rep15','quote','Extra feature confirmed for phase 1.'))
 ));
 ws := jsonb_set(ws, '{dependencies,1}', jsonb_build_object(
   'spaceId', p::text, 'from','r2','to','r3','kind','prerequisite','explanation','Checkout unlocks confirmed extra feature.','uncertainty','Verify rollout.',
   'evidence','Extra feature confirmed for phase 1.','origin','manual','status','approved'
 ));
 perform public.br_command('approve', p, 7, gen_random_uuid(), jsonb_build_object('packet', packet, 'workspace', ws));
 doc := public.br_space(p);
 assert doc->>'revision' = '8';
 assert doc#>>'{packets,0,approvedDescription}' = 'Extra feature confirmed for phase 1.';
 assert jsonb_array_length(doc->'workspace'->'dependencies') = 2;

 -- Outsider denied all access
 perform set_config('request.jwt.claim.sub', o::text, true);
 begin perform public.br_space(p); raise exception 'outsider read space'; exception when insufficient_privilege then null; end;
 begin perform public.br_command('save', p, 8, gen_random_uuid(), jsonb_build_object('workspace', ws)); raise exception 'outsider saved workspace'; exception when insufficient_privilege then null; end;
end $$;
rollback;
