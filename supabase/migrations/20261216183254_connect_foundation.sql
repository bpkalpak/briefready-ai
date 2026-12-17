-- Persistent Connect documents. Only the constrained public RPCs expose this schema.
create schema br_connect;
revoke all on schema br_connect from public, anon, authenticated;
create table br_connect.projects (
 id uuid primary key default gen_random_uuid(), title text not null, revision integer not null default 1
);
create table br_connect.members (
 project_id uuid references br_connect.projects, actor uuid references auth.users, role text not null check(role in ('manager','client')),
 primary key(project_id,actor)
);
create table br_connect.invites (
 digest bytea primary key, project_id uuid not null references br_connect.projects, email text not null,
 expires timestamptz not null, redeemed_by uuid references auth.users
);
create table br_connect.packets (
 id uuid primary key default gen_random_uuid(), project_id uuid not null references br_connect.projects,
 recipient uuid not null, question text not null, evidence text not null,
 state text not null check(state in ('open','answered','approved','rejected')),
 foreign key(project_id,recipient) references br_connect.members
);
create table br_connect.responses (
 packet_id uuid primary key references br_connect.packets, actor uuid not null references auth.users, reply text not null
);
create table br_connect.revisions (
 project_id uuid references br_connect.projects, revision integer, snapshot jsonb not null,
 primary key(project_id,revision)
);
create table br_connect.events (
 project_id uuid references br_connect.projects, revision integer, actor uuid not null references auth.users,
 action text not null, packet_id uuid references br_connect.packets, occurred_at timestamptz not null default now(),
 primary key(project_id,revision)
);
create table br_connect.receipts (
 actor uuid references auth.users, key uuid, fingerprint bytea not null, result jsonb not null, primary key(actor,key)
);
-- Defense in depth: application roles have no table grants. Policies restrict future reads.
do $$
declare t text;
begin
 foreach t in array array['projects','members','invites','packets','responses','revisions','events','receipts'] loop
   execute format('alter table br_connect.%I enable row level security',t);
 end loop;
end $$;
revoke all on all tables in schema br_connect from public,anon,authenticated;
create policy member_self on br_connect.members for select to authenticated using(actor=(select auth.uid()));
create policy member_project on br_connect.projects for select to authenticated using(exists
 (select 1 from br_connect.members m where m.project_id=id and m.actor=(select auth.uid())));
create policy recipient_packet on br_connect.packets for select to authenticated using(exists
 (select 1 from br_connect.members m where m.project_id=packets.project_id and m.actor=(select auth.uid()) and (m.role='manager' or recipient=m.actor)));
-- Internal security-invoker projection. Only called inside the guarded RPCs.
create function br_connect.document(p uuid, u uuid) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('id',x.id,'title',x.title,'revision',x.revision,'role',m.role,
 'clients',case when m.role='manager' then coalesce((select jsonb_agg(jsonb_build_object('id',c.actor,'email',a.email) order by c.actor)
 from br_connect.members c join auth.users a on a.id=c.actor where c.project_id=p and c.role='client'),'[]') else '[]'::jsonb end,
 'packets',coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'question',q.question,'evidence',q.evidence,'recipient',q.recipient,'state',q.state,'reply',r.reply) order by q.id)
 from br_connect.packets q left join br_connect.responses r on r.packet_id=q.id where q.project_id=p and (m.role='manager' or q.recipient=u)),'[]'),
 'history',coalesce((select jsonb_agg(jsonb_build_object('revision',e.revision,'action',e.action,'actor',e.actor,'packet',e.packet_id,'at',e.occurred_at) order by e.revision)
 from br_connect.events e where e.project_id=p and (m.role='manager' or exists(select 1 from br_connect.packets q where q.id=e.packet_id and q.recipient=u))),'[]'))
 from br_connect.projects x join br_connect.members m on m.project_id=x.id and m.actor=u where x.id=p
$$;

create function public.br_spaces() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'title',p.title,'role',m.role) order by p.title,p.id),'[]')
 from br_connect.members m join br_connect.projects p on p.id=m.project_id where m.actor=auth.uid()
$$;
create function public.br_space(p uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare doc jsonb;
begin
 select br_connect.document(p,auth.uid()) into doc;
 if doc is null then raise insufficient_privilege; end if;
 return doc;
end $$;

create function public.br_command(op text, p uuid, expected integer, request_id uuid, data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); role_name text; rev integer; target uuid; q br_connect.packets;
 invitation br_connect.invites; mail text; manager_id uuid; result jsonb; receipt br_connect.receipts;
 fingerprint bytea:=sha256(convert_to(jsonb_build_array(op,p,expected,data)::text,'UTF8'));
 val text; secret text:=data->>'token'; target_project uuid:=p;
begin
 if u is null then raise insufficient_privilege; end if;
 if request_id is null or jsonb_typeof(data) is distinct from 'object' or octet_length(data::text)>16000 then raise sqlstate '22023'; end if;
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
   if not found or mail is distinct from invitation.email or invitation.expires<=now() or invitation.redeemed_by is not null then raise insufficient_privilege; end if;
   target_project:=invitation.project_id;
   perform 1 from br_connect.projects where id=target_project for update;
   insert into br_connect.members values(target_project,u,'client');
   update br_connect.invites set redeemed_by=u where digest=invitation.digest;
   update br_connect.projects set revision=revision+1 where id=target_project returning revision into rev;
 else
   select x.revision,m.role into rev,role_name from br_connect.projects x join br_connect.members m on m.project_id=x.id and m.actor=u where x.id=p for update of x;
   if not found or (op='respond' and role_name<>'client') or (op<>'respond' and role_name<>'manager') then raise insufficient_privilege; end if;
   if expected is distinct from rev then raise sqlstate 'PT409' using message='Refresh current revision'; end if;
   if op='invite' then
     mail:=lower(btrim(data->>'email'));
     if secret is null or secret !~ '^[a-f0-9]{64}$' or mail is null or mail !~ '^[^ @]+@[^ @]+\.[^ @]+$' or length(mail)>254 then raise sqlstate '22023'; end if;
     insert into br_connect.invites values(sha256(convert_to(secret,'UTF8')),p,mail,now()+interval '24 hours',null);
   elsif op='publish' then
     target:=(data->>'recipient')::uuid;
     if not exists(select 1 from br_connect.members where project_id=p and actor=target and role='client') then raise insufficient_privilege; end if;
     if coalesce(length(btrim(data->>'question')),0) not between 1 and 1000 or coalesce(length(btrim(data->>'evidence')),0) not between 1 and 4000 then raise sqlstate '22023'; end if;
     insert into br_connect.packets(project_id,recipient,question,evidence,state) values(p,target,data->>'question',data->>'evidence','open') returning id into q.id;
   elsif op in ('respond','approve','reject') then
     select * into q from br_connect.packets where id=(data->>'packet')::uuid and project_id=p;
     if not found or (op='respond' and q.recipient<>u) then raise insufficient_privilege; end if;
     if op='respond' then
       if q.state<>'open' then raise sqlstate 'PT409' using message='Already answered'; end if;
       if coalesce(length(btrim(data->>'reply')),0) not between 1 and 4000 then raise sqlstate '22023'; end if;
       insert into br_connect.responses values(q.id,u,data->>'reply');
       update br_connect.packets set state='answered' where id=q.id;
     else
       if q.state<>'answered' then raise sqlstate 'PT409' using message='Reply already decided or missing'; end if;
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
revoke all on function br_connect.document(uuid,uuid) from public,anon,authenticated;
revoke all on function public.br_spaces(),public.br_space(uuid),public.br_command(text,uuid,integer,uuid,jsonb) from public,anon;
grant execute on function public.br_spaces(),public.br_space(uuid),public.br_command(text,uuid,integer,uuid,jsonb) to authenticated;
