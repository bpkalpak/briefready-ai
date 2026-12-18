-- Private planning snapshots. Existing Connect tables and RPCs remain compatible.
create table br_connect.plan_sources (
  project_id uuid not null references br_connect.projects(id) on delete cascade,
  revision integer not null, workspace jsonb not null, primary key(project_id,revision)
);
create table br_connect.plan_versions (
  project_id uuid not null, sequence integer not null, revision integer not null,
  actor uuid not null, created_at timestamptz not null default now(), request_id uuid not null,
  command jsonb not null, generated_at timestamptz not null, provenance text not null,
  edits jsonb not null, approved boolean not null,
  primary key(project_id,sequence), unique(project_id,request_id),
  foreign key(project_id,revision) references br_connect.plan_sources(project_id,revision) on delete cascade
);
alter table br_connect.plan_sources enable row level security;
alter table br_connect.plan_versions enable row level security;
revoke all on br_connect.plan_sources,br_connect.plan_versions from public,anon,authenticated;

create function public.br_plan(p uuid, op text, rev integer default null, expected integer default null,
  rid uuid default null, data jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  u uuid := auth.uid(); ws jsonb; current_rev integer; v br_connect.plan_versions;
  prior br_connect.plan_versions; seq integer; edits jsonb; generated timestamptz; origin text;
  k text; patch jsonb; cmd jsonb; item_keys text[]; history jsonb;
begin
  select x.workspace,x.revision into ws,current_rev from br_connect.projects x
    join br_connect.members m on m.project_id=x.id and m.actor=u and m.role='manager'
    where x.id=p for update of x;
  if not found then raise insufficient_privilege; end if;
  select * into prior from br_connect.plan_versions where project_id=p order by sequence desc limit 1;
  seq:=coalesce(prior.sequence,0);
  if op='read' then
    select * into v from br_connect.plan_versions where project_id=p and sequence=coalesce(expected,seq);
  else
    if op is null or op not in ('generate','edit','approve') or rid is null or rev is null or expected is null
      or jsonb_typeof(data) is distinct from 'object' or octet_length(data::text)>150000 then raise sqlstate '22023'; end if;
    cmd:=jsonb_build_array(op,rev,expected,data);
    select * into v from br_connect.plan_versions where project_id=p and request_id=rid;
    if found then
      if v.command<>cmd then raise sqlstate 'PT409'; end if;
    else
      if expected<>seq or rev<>current_rev then raise sqlstate 'PT409'; end if;
      if ws->'approvedBaseline'->>'projectId' is distinct from ws->>'id' or ws->'approvedBaseline'->>'lockedAt' is null then raise sqlstate '22023'; end if;
      with req as (
        select r from jsonb_array_elements(ws->'requirements') r where r->>'status'='confirmed'
        and r->>'projectId'=ws->>'id' and (ws#>'{approvedBaseline,approvedRequirementIds}') ? (r->>'id')
      ), keys as (
        select kind||'/'||(r->>'id') as key from req cross join unnest(array['epic','story','task','milestone']) kind
        union all select 'test/'||(r->>'id')||'/'||(c->>'id') from req cross join jsonb_array_elements(ws->'acceptanceCriteria') c
        where c->>'projectId'=ws->>'id' and (c->>'requirementId'=r->>'id' or (c->>'requirementId' is null and c->>'requirementCode'=r->>'code'))
      ) select array_agg(key) into item_keys from keys;
      if item_keys is null then raise sqlstate '22023'; end if;
      if op='generate' then
        if prior.revision=rev then raise sqlstate 'PT409'; end if;
        origin:=data->>'provenance'; edits:=data->'edits'; generated:=now();
        if origin is null or origin not in ('deterministic','gemini_assisted','deterministic_recovery') or jsonb_typeof(edits) is distinct from 'object' then raise sqlstate '22023'; end if;
        for k,patch in select * from jsonb_each(edits) loop
          if not(k=any(item_keys)) or left(k,5)<>'task/' or jsonb_typeof(patch) is distinct from 'object' or patch-'text'<>'{}'::jsonb or jsonb_typeof(patch->'text') is distinct from 'string' or length(trim(patch->>'text')) not between 1 and 1500 then raise sqlstate '22023'; end if;
        end loop;
        insert into br_connect.plan_sources values(p,rev,ws) on conflict do nothing;
      else
        if seq=0 or prior.revision<>rev then raise sqlstate 'PT409'; end if;
        generated:=prior.generated_at;origin:=prior.provenance;edits:=prior.edits;
        if op='edit' then
          k:=data->>'id';patch:=data->'patch';
          if k is null or not(k=any(item_keys)) or jsonb_typeof(patch) is distinct from 'object'
            or patch='{}'::jsonb or patch-array['text','review','status']<>'{}'::jsonb
            or (patch?'text' and (jsonb_typeof(patch->'text')<>'string' or length(trim(patch->>'text')) not between 1 and 1500))
            or (patch?'review' and coalesce(patch->>'review','') not in ('approved','rejected','suggested'))
            or (patch?'status' and coalesce(patch->>'status','') not in ('To Do','In Progress','Blocked','Done')) then raise sqlstate '22023'; end if;
          edits:=edits||jsonb_build_object(k,coalesce(edits->k,'{}'::jsonb)||patch);
        elsif prior.approved then raise sqlstate 'PT409';
        elsif exists(select 1 from unnest(item_keys) id where (edits->id->>'review')='suggested' or not coalesce(edits->id ? 'review',false)) then
          if data is distinct from '{"reviewRemaining":true}'::jsonb then raise sqlstate '22023'; end if;
          foreach k in array item_keys loop
            if coalesce(edits->k->>'review','suggested')='suggested' then edits:=edits||jsonb_build_object(k,coalesce(edits->k,'{}'::jsonb)||'{"review":"approved"}'::jsonb); end if;
          end loop;
        end if;
      end if;
      insert into br_connect.plan_versions(project_id,sequence,revision,actor,request_id,command,generated_at,provenance,edits,approved)
        values(p,seq+1,rev,u,rid,cmd,generated,origin,edits,op='approve') returning * into v;
    end if;
  end if;
  select coalesce(jsonb_agg(sequence order by sequence desc),'[]') into history from br_connect.plan_versions where project_id=p and approved;
  return jsonb_build_object('sequence',v.sequence,'latest', (select max(sequence) from br_connect.plan_versions where project_id=p),
    'workspace',(select workspace from br_connect.plan_sources where project_id=p and revision=v.revision),
    'revision',v.revision,'currentRevision',current_rev,'actor',v.actor,'at',v.created_at,'generatedAt',v.generated_at,
    'approved',v.approved,'provenance',v.provenance,'edits',v.edits,'history',history);
end $$;
revoke all on function public.br_plan(uuid,text,integer,integer,uuid,jsonb) from public,anon;
grant execute on function public.br_plan(uuid,text,integer,integer,uuid,jsonb) to authenticated;
