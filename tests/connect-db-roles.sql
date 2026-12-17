-- Disposable database-role fixtures only. This does not verify GoTrue login.
begin;
insert into auth.users(id,email,email_confirmed_at) values
 ('10000000-0000-4000-8000-000000000001','phase13-manager@example.invalid',now()),
 ('10000000-0000-4000-8000-000000000002','phase13-client@example.invalid',now()),
 ('10000000-0000-4000-8000-000000000003','phase13-outsider@example.invalid',now());
set local role authenticated;
do $$
declare
 manager constant uuid:='10000000-0000-4000-8000-000000000001';
 client constant uuid:='10000000-0000-4000-8000-000000000002';
 outsider constant uuid:='10000000-0000-4000-8000-000000000003';
 p uuid; packet uuid; k uuid:=gen_random_uuid(); code text:=encode(sha256(convert_to(gen_random_uuid()::text,'UTF8')),'hex');
 answer jsonb; doc jsonb;
begin
 perform set_config('request.jwt.claim.sub',manager::text,true);
 p:=(public.br_command('create',null,null,k,'{"title":"Synthetic canteen"}')->>'project')::uuid;
 assert (public.br_command('create',null,null,k,'{"title":"Synthetic canteen"}')->>'project')::uuid=p;
 assert public.br_space(p)->>'role'='manager';
 perform public.br_command('invite',p,1,gen_random_uuid(),jsonb_build_object('email','phase13-client@example.invalid','token',code));
 perform set_config('request.jwt.claim.sub',outsider::text,true);
 begin perform public.br_space(p); raise exception 'unexpected outsider read'; exception when insufficient_privilege then null; end;
 begin perform public.br_command('redeem',null,null,gen_random_uuid(),jsonb_build_object('token',code)); raise exception 'unexpected outsider redemption'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',client::text,true);
 perform public.br_command('redeem',null,null,gen_random_uuid(),jsonb_build_object('token',code));
 begin perform public.br_command('redeem',null,null,gen_random_uuid(),jsonb_build_object('token',code)); raise exception 'repeat redemption'; exception when insufficient_privilege then null; end;
 begin update br_connect.members set role='manager' where actor=client; raise exception 'role write'; exception when insufficient_privilege then null; end;
 begin update br_connect.revisions set snapshot='{}'; raise exception 'snapshot write'; exception when insufficient_privilege then null; end;
 begin delete from br_connect.events; raise exception 'audit write'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',manager::text,true);
 packet:=(public.br_command('publish',p,3,gen_random_uuid(),jsonb_build_object('recipient',client,'question','Pickup cutoff?','evidence','The cutoff is undecided.'))->>'packet')::uuid;
 perform set_config('request.jwt.claim.sub',client::text,true);
 answer:=jsonb_build_object('packet',packet,'reply','11 AM');
 k:=gen_random_uuid();
 perform public.br_command('respond',p,4,k,answer);
 perform public.br_command('respond',p,4,k,answer);
 begin perform public.br_command('approve',p,5,gen_random_uuid(),jsonb_build_object('packet',packet)); raise exception 'client approval'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',manager::text,true);
 begin perform public.br_command('approve',p,4,gen_random_uuid(),jsonb_build_object('packet',packet)); raise exception 'stale approval'; exception when sqlstate 'PT409' then null; end;
 begin perform public.br_command('approve',p,5,gen_random_uuid(),jsonb_build_object('packet',packet)); raise exception 'approval before signoff'; exception when sqlstate 'PT409' then null; end;
 begin perform public.br_command('signoff',p,5,gen_random_uuid(),jsonb_build_object('packet',packet)); raise exception 'manager signed as client'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',client::text,true);
 perform public.br_command('signoff',p,5,gen_random_uuid(),jsonb_build_object('packet',packet));
 perform set_config('request.jwt.claim.sub',manager::text,true);
 perform public.br_command('approve',p,6,gen_random_uuid(),jsonb_build_object('packet',packet));
 doc:=public.br_space(p);
 assert doc->>'revision'='7' and doc#>>'{packets,0,state}'='approved' and doc#>>'{packets,0,reply}'='11 AM';
 assert jsonb_array_length(doc->'history')=7;
 perform set_config('request.jwt.claim.sub',client::text,true);
 doc:=public.br_space(p);
 assert jsonb_array_length(doc->'history')=4 and doc#>>'{packets,0,state}'='approved';
end $$;
rollback;
