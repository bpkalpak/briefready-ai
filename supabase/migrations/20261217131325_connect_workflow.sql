alter table br_connect.projects add column workspace jsonb;
alter table br_connect.packets add column requirement jsonb, add column approved_description text;
alter table br_connect.packets drop constraint packets_state_check;
alter table br_connect.packets add constraint packets_state_check check(state in ('open','answered','signed','approved','rejected'));
alter table br_connect.invites add column id uuid not null default gen_random_uuid() unique, add column revoked_at timestamptz;
create or replace function br_connect.document(p uuid, u uuid) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('id',x.id,'title',x.title,'revision',x.revision,'role',m.role,
 'workspace',case when m.role='manager' then x.workspace end,
 'invitations',case when m.role='manager' then coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'email',i.email,'expires',i.expires)) from br_connect.invites i where i.project_id=p and i.redeemed_by is null and i.revoked_at is null and i.expires>now()),'[]') else '[]'::jsonb end,
 'clients',case when m.role='manager' then coalesce((select jsonb_agg(jsonb_build_object('id',c.actor,'email',a.email) order by c.actor)
 from br_connect.members c join auth.users a on a.id=c.actor where c.project_id=p and c.role='client'),'[]') else '[]'::jsonb end,
 'packets',coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'question',q.question,'evidence',q.evidence,'approvedDescription',q.approved_description,'requirement',q.requirement,'recipient',q.recipient,'state',q.state,'reply',r.reply) order by q.id)
 from br_connect.packets q left join br_connect.responses r on r.packet_id=q.id where q.project_id=p and (m.role='manager' or q.recipient=u)),'[]'),
 'history',coalesce((select jsonb_agg(jsonb_build_object('revision',e.revision,'action',e.action,'actor',e.actor,'packet',e.packet_id,'at',e.occurred_at) order by e.revision)
 from br_connect.events e where e.project_id=p and (m.role='manager' or exists(select 1 from br_connect.packets q where q.id=e.packet_id and q.recipient=u))),'[]'))
 from br_connect.projects x join br_connect.members m on m.project_id=x.id and m.actor=u where x.id=p
$$;

create or replace function public.br_command(op text, p uuid, expected integer, request_id uuid, data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); role_name text; rev integer; target uuid; q br_connect.packets;
 invitation br_connect.invites; mail text; manager_id uuid; result jsonb; receipt br_connect.receipts;
 fingerprint bytea:=sha256(convert_to(jsonb_build_array(op,p,expected,data)::text,'UTF8'));
 val text; secret text:=data->>'token'; target_project uuid:=p;
begin
 if u is null then raise insufficient_privilege; end if;
 if request_id is null or jsonb_typeof(data) is distinct from 'object' or octet_length(data::text)>(case when op in ('publish','approve','save') then 524288 else 16000 end) then raise sqlstate '22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text||request_id::text,0));
 select * into receipt from br_connect.receipts where actor=u and key=request_id;
 if found then
   if receipt.fingerprint<>fingerprint then raise sqlstate 'PT409' using message='Request ID reused'; end if;
   return receipt.result;
 end if;
 if op='create' then
   val:=btrim(data->>'title');
   if coalesce(length(val),0) not between 1 and 120 or p is not null then raise sqlstate '22023'; end if;
   insert into br_connect.projects(title) values(val) returning id,revision into target_project,rev;
   insert into br_connect.members values(target_project,u,'manager');
 elsif op='redeem' then
   if p is not null or secret is null or secret !~ '^[a-f0-9]{64}$' then raise sqlstate '22023'; end if;
   select lower(email) into mail from auth.users where id=u and email_confirmed_at is not null;
   select * into invitation from br_connect.invites where digest=sha256(convert_to(secret,'UTF8')) for update;
   if not found or mail is distinct from invitation.email or invitation.revoked_at is not null or invitation.expires<=now() or invitation.redeemed_by is not null then raise insufficient_privilege; end if;
   target_project:=invitation.project_id;
   perform 1 from br_connect.projects where id=target_project for update;
   insert into br_connect.members values(target_project,u,'client');
   update br_connect.invites set redeemed_by=u where digest=invitation.digest;
   update br_connect.projects set revision=revision+1 where id=target_project returning revision into rev;
 else
   select x.revision,m.role into rev,role_name from br_connect.projects x join br_connect.members m on m.project_id=x.id and m.actor=u where x.id=p for update of x;
   if not found or (op in ('respond','signoff') and role_name<>'client') or (op not in ('respond','signoff') and role_name<>'manager') then raise insufficient_privilege; end if;
   if expected is distinct from rev then raise sqlstate 'PT409' using message='Refresh current revision'; end if;
   if op='invite' then
     mail:=lower(btrim(data->>'email'));
     if secret is null or secret !~ '^[a-f0-9]{64}$' or mail is null or mail !~ '^[^ @]+@[^ @]+\.[^ @]+$' or length(mail)>254 then raise sqlstate '22023'; end if;
     insert into br_connect.invites(digest,project_id,email,expires,redeemed_by) values(sha256(convert_to(secret,'UTF8')),p,mail,now()+interval '24 hours',null);
   elsif op='save' then
     update br_connect.projects set workspace=data->'workspace' where id=p and workspace->>'id'=data->'workspace'->>'id';
     if not found then raise sqlstate 'PT409'; end if;
   elsif op='revoke' then
     update br_connect.invites set revoked_at=now() where id=(data->>'invitation')::uuid and project_id=p and revoked_at is null and redeemed_by is null;
     if not found then raise sqlstate 'PT409'; end if;
   elsif op='publish' then
     target:=(data->>'recipient')::uuid;
     if not exists(select 1 from br_connect.members where project_id=p and actor=target and role='client') then raise insufficient_privilege; end if;
     if coalesce(length(btrim(data->>'question')),0) not between 1 and 1000 or coalesce(length(btrim(data->>'evidence')),0) not between 1 and 4000 then raise sqlstate '22023'; end if;
     if data ? 'requirement' then
       if jsonb_typeof(data->'requirement') is distinct from 'object' then raise sqlstate '22023'; end if;
       update br_connect.projects set workspace=coalesce(workspace,data->'workspace') where id=p;
       if not exists(select 1 from br_connect.projects x cross join lateral jsonb_array_elements(x.workspace->'requirements') r
         where x.id=p and x.workspace->>'id'=data->'requirement'->>'projectId' and r->>'id'=data->'requirement'->>'id' and r->>'description'=data->'requirement'->>'description') then raise sqlstate 'PT409' using message='Workspace requirement changed'; end if;
     end if;
     insert into br_connect.packets(project_id,recipient,question,evidence,state) values(p,target,data->>'question',data->>'evidence','open') returning id into q.id;
     update br_connect.packets set requirement=data->'requirement' where id=q.id;
   elsif op in ('respond','signoff','approve','reject') then
     select * into q from br_connect.packets where id=(data->>'packet')::uuid and project_id=p;
     if not found or (op in ('respond','signoff') and q.recipient<>u) then raise insufficient_privilege; end if;
     if op='respond' then
       if q.state<>'open' then raise sqlstate 'PT409' using message='Already answered'; end if;
       if coalesce(length(btrim(data->>'reply')),0) not between 1 and 4000 then raise sqlstate '22023'; end if;
       insert into br_connect.responses values(q.id,u,data->>'reply');
       update br_connect.packets set state='answered' where id=q.id;
     elsif op='signoff' then
       if q.state<>'answered' then raise sqlstate 'PT409'; end if;
       update br_connect.packets set state='signed' where id=q.id;
     else
       if q.state<>'signed' then raise sqlstate 'PT409' using message='Reply already decided or missing'; end if;
       if op='approve' and q.requirement is not null then
         if jsonb_typeof(data->'workspace') is distinct from 'object' or data->'workspace'->>'id' is distinct from q.requirement->>'projectId' then raise sqlstate '22023'; end if;
         if not exists(select 1 from br_connect.projects x cross join lateral jsonb_array_elements(x.workspace->'requirements') r where x.id=p and r->>'id'=q.requirement->>'id' and r->>'description'=q.requirement->>'description') then raise sqlstate 'PT409'; end if;
         select r->>'description' into strict val from jsonb_array_elements(data->'workspace'->'requirements') r where r->>'id'=q.requirement->>'id';
         update br_connect.packets set approved_description=val where id=q.id;
         update br_connect.projects set workspace=data->'workspace' where id=p;
       end if;
       update br_connect.packets set state=case op when 'approve' then 'approved' else 'rejected' end where id=q.id;
     end if;
   else raise sqlstate '22023'; end if;
   update br_connect.projects set revision=revision+1 where id=p returning revision into rev;
 end if;
 insert into br_connect.events(project_id,revision,actor,action,packet_id) values(target_project,rev,u,op,q.id);
 select actor into strict manager_id from br_connect.members where project_id=target_project and role='manager';
 insert into br_connect.revisions values(target_project,rev,br_connect.document(target_project,manager_id));
 result:=jsonb_build_object('project',target_project,'revision',rev,'packet',q.id);
 insert into br_connect.receipts values(u,request_id,fingerprint,result);
 return result;
end $$;
