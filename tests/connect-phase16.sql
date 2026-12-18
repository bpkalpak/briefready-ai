begin;
do $$
declare p uuid; m uuid; c uuid; o uuid; rev int; row jsonb; rid uuid:=gen_random_uuid(); edits jsonb:='{"provenance":"deterministic","edits":{}}';
begin
 select id,revision into strict p,rev from br_connect.projects where title='Phase 14 bakery acceptance';
 select actor into strict m from br_connect.members where project_id=p and role='manager';
 select actor into c from br_connect.members where project_id=p and role='client' limit 1;
 select id into o from auth.users where not exists(select 1 from br_connect.members where project_id=p and actor=id) limit 1;
 assert c is not null and o is not null;
 set local role authenticated;
 foreach c in array array[c,o] loop
  perform set_config('request.jwt.claim.sub',c::text,true);
  begin perform public.br_plan(p,'read');raise exception 'unexpected read';exception when insufficient_privilege then null;end;
  begin perform public.br_plan(p,'generate',rev,0,rid,edits);raise exception 'unexpected write';exception when insufficient_privilege then null;end;
 end loop;
 perform set_config('request.jwt.claim.sub',m::text,true);
 row:=public.br_plan(p,'generate',rev,0,rid,edits);assert row->>'sequence'='1';
 assert public.br_plan(p,'generate',rev,0,rid,edits)->>'sequence'='1';
 begin perform public.br_plan(p,'generate',rev,1,gen_random_uuid(),edits);raise exception 'duplicate';exception when sqlstate 'PT409' then null;end;
 begin perform public.br_plan(p,'approve',rev-1,1,gen_random_uuid(),'{}');raise exception 'stale';exception when sqlstate 'PT409' then null;end;
 row:=public.br_plan(p,'approve',rev,1,gen_random_uuid(),'{"reviewRemaining":true}');assert row->>'approved'='true';
 assert public.br_plan(p,'read',null,1)->>'approved'='false';
 assert public.br_plan(p,'read')->>'sequence'='2';
end $$;
rollback;
