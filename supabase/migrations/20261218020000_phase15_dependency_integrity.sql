-- Phase 15: Enforce dependency graph validation and approval invariants inside br_command
-- even when an authenticated manager calls Supabase RPC directly.

create or replace function br_connect.valid_dependencies(p uuid, workspace jsonb)
returns boolean
language plpgsql
stable
set search_path = ''
as $$
declare
  deps jsonb;
  reqs jsonb;
  msgs jsonb;
  replies jsonb;
  scopes jsonb;
  item jsonb;
  from_req jsonb;
  to_req jsonb;
  from_refs jsonb;
  to_refs jsonb;
  seen text[] := '{}';
  edge_key text;
  ev_quote text;
begin
  if workspace is null or workspace = 'null'::jsonb then
    return true;
  end if;

  if jsonb_typeof(workspace) is distinct from 'object' then
    return false;
  end if;

  if not (workspace ? 'dependencies') or workspace->'dependencies' = 'null'::jsonb then
    return true;
  end if;

  deps := workspace->'dependencies';
  if jsonb_typeof(deps) is distinct from 'array' or jsonb_array_length(deps) > 200 then
    return false;
  end if;

  reqs := case when workspace ? 'requirements' and workspace->'requirements' <> 'null'::jsonb then workspace->'requirements' else '[]'::jsonb end;
  msgs := case when workspace ? 'sourceMessages' and workspace->'sourceMessages' <> 'null'::jsonb then workspace->'sourceMessages' else '[]'::jsonb end;
  replies := case when workspace ? 'clarificationReplies' and workspace->'clarificationReplies' <> 'null'::jsonb then workspace->'clarificationReplies' else '[]'::jsonb end;
  scopes := case when workspace ? 'scopeChanges' and workspace->'scopeChanges' <> 'null'::jsonb then workspace->'scopeChanges' else '[]'::jsonb end;

  if jsonb_typeof(reqs) is distinct from 'array'
    or jsonb_typeof(msgs) is distinct from 'array'
    or jsonb_typeof(replies) is distinct from 'array'
    or jsonb_typeof(scopes) is distinct from 'array' then
    return false;
  end if;

  for item in select value from jsonb_array_elements(deps) loop
    if jsonb_typeof(item) is distinct from 'object' then
      return false;
    end if;

    if jsonb_typeof(item->'spaceId') is distinct from 'string'
      or jsonb_typeof(item->'from') is distinct from 'string'
      or jsonb_typeof(item->'to') is distinct from 'string'
      or jsonb_typeof(item->'kind') is distinct from 'string'
      or jsonb_typeof(item->'origin') is distinct from 'string'
      or jsonb_typeof(item->'status') is distinct from 'string'
      or jsonb_typeof(item->'explanation') is distinct from 'string'
      or jsonb_typeof(item->'uncertainty') is distinct from 'string'
      or jsonb_typeof(item->'evidence') is distinct from 'string' then
      return false;
    end if;

    if item->>'spaceId' is distinct from p::text then
      return false;
    end if;

    if coalesce(btrim(item->>'from'), '') = ''
      or coalesce(btrim(item->>'to'), '') = ''
      or item->>'from' = item->>'to' then
      return false;
    end if;

    if item->>'kind' not in ('prerequisite', 'data', 'constraint')
      or item->>'origin' not in ('manual', 'deterministic', 'gemini')
      or item->>'status' not in ('proposed', 'approved', 'rejected') then
      return false;
    end if;

    if coalesce(length(btrim(item->>'explanation')), 0) not between 1 and 1500
      or coalesce(length(btrim(item->>'uncertainty')), 0) not between 1 and 1000
      or coalesce(length(btrim(item->>'evidence')), 0) not between 1 and 4000 then
      return false;
    end if;

    edge_key := (item->>'from') || E'\x1f' || (item->>'to');
    if edge_key = any(seen) then
      return false;
    end if;
    seen := array_append(seen, edge_key);

    select r into from_req
    from jsonb_array_elements(reqs) r
    where jsonb_typeof(r) = 'object' and r->>'id' = item->>'from'
    limit 1;

    select r into to_req
    from jsonb_array_elements(reqs) r
    where jsonb_typeof(r) = 'object' and r->>'id' = item->>'to'
    limit 1;

    if from_req is null or to_req is null then
      return false;
    end if;

    if item->>'status' = 'approved'
      and (from_req->>'status' is distinct from 'confirmed' or to_req->>'status' is distinct from 'confirmed') then
      return false;
    end if;

    from_refs := case when from_req ? 'evidenceRefs' and from_req->'evidenceRefs' <> 'null'::jsonb then from_req->'evidenceRefs' else '[]'::jsonb end;
    to_refs := case when to_req ? 'evidenceRefs' and to_req->'evidenceRefs' <> 'null'::jsonb then to_req->'evidenceRefs' else '[]'::jsonb end;
    if jsonb_typeof(from_refs) is distinct from 'array' or jsonb_typeof(to_refs) is distinct from 'array' then
      return false;
    end if;

    ev_quote := item->>'evidence';
    if not exists (
      select 1
      from jsonb_array_elements(from_refs || to_refs) ev
      where jsonb_typeof(ev) = 'object'
        and ev->>'quote' = ev_quote
        and (
          exists (
            select 1 from jsonb_array_elements(msgs) m
            where jsonb_typeof(m) = 'object'
              and m->>'id' = ev->>'sourceMessageId'
              and position(ev_quote in coalesce(m->>'originalText', '')) > 0
          )
          or exists (
            select 1 from jsonb_array_elements(replies) cr
            where jsonb_typeof(cr) = 'object'
              and ('clarification_reply_' || (cr->>'id')) = ev->>'sourceMessageId'
              and position(ev_quote in coalesce(cr->>'replyText', '')) > 0
          )
          or exists (
            select 1 from jsonb_array_elements(scopes) sc
            where jsonb_typeof(sc) = 'object'
              and ('scope_change_' || (sc->>'id')) = ev->>'sourceMessageId'
              and position(ev_quote in coalesce(sc->>'sourceQuote', '')) > 0
          )
        )
    ) then
      return false;
    end if;
  end loop;

  return true;
end
$$;

revoke all on function br_connect.valid_dependencies(uuid, jsonb) from public, anon, authenticated;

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
     if jsonb_typeof(data->'workspace') is distinct from 'object' then raise sqlstate '22023'; end if;
     if not br_connect.valid_dependencies(p, data->'workspace') then raise sqlstate '22023' using message='Invalid dependency graph'; end if;
     update br_connect.projects set workspace=data->'workspace' where id=p and workspace->>'id'=data->'workspace'->>'id';
     if not found then raise sqlstate 'PT409'; end if;
   elsif op='revoke' then
     update br_connect.invites set revoked_at=now() where id=(data->>'invitation')::uuid and project_id=p and revoked_at is null and redeemed_by is null;
     if not found then raise sqlstate 'PT409'; end if;
   elsif op='publish' then
     target:=(data->>'recipient')::uuid;
     if not exists(select 1 from br_connect.members where project_id=p and actor=target and role='client') then raise insufficient_privilege; end if;
     if coalesce(length(btrim(data->>'question')),0) not between 1 and 1000 or coalesce(length(btrim(data->>'evidence')),0) not between 1 and 4000 then raise sqlstate '22023'; end if;
     if data ? 'workspace' and not br_connect.valid_dependencies(p, data->'workspace') then raise sqlstate '22023' using message='Invalid dependency graph'; end if;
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
         if not br_connect.valid_dependencies(p, data->'workspace') then raise sqlstate '22023' using message='Invalid dependency graph'; end if;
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

revoke all on function public.br_command(text,uuid,integer,uuid,jsonb) from public,anon;
grant execute on function public.br_command(text,uuid,integer,uuid,jsonb) to authenticated;
