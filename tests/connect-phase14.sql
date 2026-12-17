-- All actors and records below are rolled back, including on assertion failure.
begin;
insert into auth.users(id,email,email_confirmed_at) values
 ('20000000-0000-4000-8000-000000000001','manager14@example.invalid',now()),
 ('20000000-0000-4000-8000-000000000002','client14@example.invalid',now());
set local role authenticated;
do $$
declare m uuid:='20000000-0000-4000-8000-000000000001'; c uuid:='20000000-0000-4000-8000-000000000002';
 p uuid; other uuid; packet uuid; invite uuid; key uuid:=gen_random_uuid(); token text:=repeat('a',64);
 req jsonb:='{"projectId":"source","id":"r","title":"Pickup","description":"Undecided","questionId":"q"}';
 workspace jsonb:='{"id":"source","requirements":[{"id":"r","description":"Undecided"}]}';
 args jsonb; doc jsonb;
begin
 perform set_config('request.jwt.claim.sub',m::text,true);
 p:=(public.br_command('create',null,null,gen_random_uuid(),'{"title":"Phase14"}')->>'project')::uuid;
 other:=(public.br_command('create',null,null,gen_random_uuid(),'{"title":"Separate"}')->>'project')::uuid;
 perform public.br_command('invite',p,1,gen_random_uuid(),jsonb_build_object('email','client14@example.invalid','token',token));
 invite:=(public.br_space(p)#>>'{invitations,0,id}')::uuid;
 begin perform public.br_command('revoke',other,1,gen_random_uuid(),jsonb_build_object('invitation',invite)); raise exception 'cross project revocation'; exception when sqlstate 'PT409' then null; end;
 perform public.br_command('revoke',p,2,gen_random_uuid(),jsonb_build_object('invitation',invite));
 perform set_config('request.jwt.claim.sub',c::text,true);
 begin perform public.br_command('redeem',null,null,gen_random_uuid(),jsonb_build_object('token',token)); raise exception 'revoked redeemed'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',m::text,true);
 token:=repeat('b',64);
 perform public.br_command('invite',p,3,gen_random_uuid(),jsonb_build_object('email','client14@example.invalid','token',token));
 perform set_config('request.jwt.claim.sub',c::text,true);
 perform public.br_command('redeem',null,null,gen_random_uuid(),jsonb_build_object('token',token));
 perform set_config('request.jwt.claim.sub',m::text,true);
 args:=jsonb_build_object('recipient',c,'evidence','Undecided','question','When?','workspace',workspace,'requirement',req);
 packet:=(public.br_command('publish',p,5,key,args)->>'packet')::uuid;
 assert public.br_command('publish',p,5,key,args)->>'packet'=packet::text;
 perform set_config('request.jwt.claim.sub',c::text,true);
 assert public.br_space(p)->'workspace'='null'::jsonb;
 perform public.br_command('respond',p,6,gen_random_uuid(),jsonb_build_object('packet',packet,'reply','11 AM'));
 perform public.br_command('signoff',p,7,gen_random_uuid(),jsonb_build_object('packet',packet));
 perform set_config('request.jwt.claim.sub',m::text,true);
 workspace:=jsonb_set(workspace,'{requirements,0,description}','"11 AM"');
 args:=jsonb_build_object('packet',packet,'workspace',workspace);
 begin perform public.br_command('approve',other,1,gen_random_uuid(),args); raise exception 'cross project approval'; exception when insufficient_privilege then null; end;
 perform public.br_command('approve',p,8,gen_random_uuid(),args);
 doc:=public.br_space(p);
 assert doc->>'revision'='9' and doc#>>'{packets,0,approvedDescription}'='11 AM' and doc#>>'{workspace,requirements,0,description}'='11 AM';
end $$;
reset role;
update br_connect.invites set expires=now()-interval '1 second', redeemed_by=null where email='client14@example.invalid' and digest=sha256(convert_to(repeat('b',64),'UTF8'));
set local role authenticated;
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000002',true);
do $$ begin
 begin perform public.br_command('redeem',null,null,gen_random_uuid(),jsonb_build_object('token',repeat('b',64))); raise exception 'expired redeemed'; exception when insufficient_privilege then null; end;
end $$;
rollback;
