-- REVIEW ONLY. Apply after scoped-appointments-entry.REVIEW.sql and the required MFA helper.
-- Production-shaped organizational contract. No accounts, appointments or grants are seeded.
-- The release switch must remain false until the separate volunteer projection and acceptance are complete.
begin;
create table eoh_admin_v3_appointments_private.candidates(
 department text not null references eoh_admin_v3_appointments_private.department_catalog(code),
 actor uuid not null references auth.users(id), active boolean not null default false, version integer not null default 1 check(version>0),
 primary key(department,actor)
);
create table eoh_admin_v3_appointments_private.proposals(
 id uuid primary key, department text not null references eoh_admin_v3_appointments_private.department_catalog(code), operation text not null check(operation in ('create','replace')),
 cluster_id uuid not null, title text not null check(length(btrim(title)) between 1 and 100),
 proposed_lead uuid not null references auth.users(id), proposer uuid not null references auth.users(id),
 expected_version integer not null check(expected_version>=0),
 state text not null default 'pending' check(state in ('pending','approved','rejected','withdrawn')),
 submitted_at timestamptz not null default clock_timestamp(),
 reviewer uuid references auth.users(id), reviewed_at timestamptz, reason text,
 check(proposed_lead<>proposer), check(reviewer is null or (reviewer<>proposer and reviewer<>proposed_lead)),
 check((state='pending' and reviewer is null and reviewed_at is null and reason is null) or (state='withdrawn' and reviewer is null and reviewed_at is not null) or (state in ('approved','rejected') and reviewer is not null and reviewed_at is not null)),
 check(reason is null or length(btrim(reason)) between 1 and 500), check(state<>'rejected' or reason is not null), check((operation='create' and expected_version=0) or (operation='replace' and expected_version>0))
);
create table eoh_admin_v3_appointments_private.clusters(
 id uuid primary key, department text not null references eoh_admin_v3_appointments_private.department_catalog(code), title text not null check(length(btrim(title)) between 1 and 100),
 leader uuid not null references auth.users(id), version integer not null check(version>0),
 approved_proposal uuid not null references eoh_admin_v3_appointments_private.proposals(id),
 active boolean not null default true
);
create unique index salkim_approval_unique_active_title on eoh_admin_v3_appointments_private.clusters(department,lower(btrim(title))) where active;
create unique index salkim_approval_one_pending on eoh_admin_v3_appointments_private.proposals(cluster_id) where state='pending';
alter table eoh_admin_v3_appointments_private.candidates enable row level security;
alter table eoh_admin_v3_appointments_private.proposals enable row level security;
alter table eoh_admin_v3_appointments_private.clusters enable row level security;
revoke all on all tables in schema eoh_admin_v3_appointments_private from public,anon,authenticated;

create table eoh_admin_v3_appointments_private.central_audit(
 request_id uuid primary key, actor uuid not null references auth.users(id), kind text not null check(kind in ('department_admin','candidate','cluster_status')),
 department text not null references eoh_admin_v3_appointments_private.department_catalog(code),
 target uuid not null, expected integer not null check(expected>=0), requested_active boolean not null,
 reason text not null check(length(btrim(reason)) between 1 and 500),
 before_state jsonb not null, after_state jsonb not null, at timestamptz not null default clock_timestamp()
);
alter table eoh_admin_v3_appointments_private.central_audit enable row level security;
revoke all on eoh_admin_v3_appointments_private.central_audit from public,anon,authenticated;

create function eoh_admin_v3_appointments_private.candidate(p_actor uuid,p_department text) returns boolean
language sql stable set search_path='' as $$
 select eoh_admin_v3_appointments_private.valid_identity(p_actor)
  and not eoh_admin_v3_appointments_private.super_admin(p_actor)
  and exists(select 1 from eoh_admin_v3_appointments_private.department_catalog where code=p_department and assignable)
  and not exists(select 1 from eoh_admin_v3_appointments_private.department_admins where actor=p_actor and active and department<>p_department)
  and exists(select 1 from eoh_admin_v3_appointments_private.candidates where actor=p_actor and department=p_department and active)
$$;
create function eoh_admin_v3_appointments_private.submit_core(me uuid,p_id uuid,p_department text,p_op text,p_cluster uuid,p_title text,p_lead uuid,p_version integer)
returns jsonb language plpgsql set search_path='' as $$
declare old eoh_admin_v3_appointments_private.proposals; c eoh_admin_v3_appointments_private.clusters; name_clean text:=btrim(p_title);
begin
 perform pg_advisory_xact_lock(2026122919);
 if not eoh_admin_v3_appointments_private.department_admin(me,p_department) or me=p_lead or not eoh_admin_v3_appointments_private.candidate(p_lead,p_department)
 then raise exception 'department or candidate denied' using errcode='42501';end if;
 if p_id is null or p_cluster is null or p_op is null or p_op not in ('create','replace') or p_version is null or p_version<0 or name_clean is null or length(name_clean) not between 1 and 100
 then raise exception 'invalid proposal' using errcode='22023';end if;
 select * into old from eoh_admin_v3_appointments_private.proposals where id=p_id;
 if found then
  if (old.proposer,old.department,old.operation,old.cluster_id,old.title,old.proposed_lead,old.expected_version) is distinct from (me,p_department,p_op,p_cluster,name_clean,p_lead,p_version)
  then raise exception 'proposal replay mismatch' using errcode='22023';end if;
  return to_jsonb(old);
 end if;
 select * into c from eoh_admin_v3_appointments_private.clusters where id=p_cluster for update;
 if p_op='create' then
  if found or p_version<>0 or exists(select 1 from eoh_admin_v3_appointments_private.clusters where department=p_department and lower(btrim(title))=lower(name_clean) and active)
  then raise exception 'cluster already exists' using errcode='40001';end if;
 else
  if not found or c.department<>p_department or c.version<>p_version or c.title<>name_clean or c.leader=p_lead
  then raise exception 'stale or out-of-scope cluster' using errcode='40001';end if;
 end if;
 insert into eoh_admin_v3_appointments_private.proposals(id,department,operation,cluster_id,title,proposed_lead,proposer,expected_version)
 values(p_id,p_department,p_op,p_cluster,name_clean,p_lead,me,p_version) returning * into old;
 return to_jsonb(old);
end $$;
create function eoh_admin_v3_appointments_private.decide_core(me uuid,p_id uuid,p_decision text,p_reason text)
returns jsonb language plpgsql set search_path='' as $$
declare p eoh_admin_v3_appointments_private.proposals; c eoh_admin_v3_appointments_private.clusters; rationale text:=nullif(btrim(p_reason),'');
begin
 perform pg_advisory_xact_lock(2026122919);
 if p_decision is null or p_decision not in ('approved','rejected','withdrawn') or length(coalesce(rationale,''))>500 or (p_decision='rejected' and rationale is null)
 then raise exception 'invalid decision' using errcode='22023';end if;
 select * into p from eoh_admin_v3_appointments_private.proposals where id=p_id for update;
 if not found then raise exception 'proposal denied' using errcode='42501';end if;
 if p_decision='withdrawn' then
  if me<>p.proposer or not eoh_admin_v3_appointments_private.department_admin(me,p.department) then raise exception 'withdrawal denied' using errcode='42501';end if;
 elsif not eoh_admin_v3_appointments_private.super_admin(me) or me=p.proposer or me=p.proposed_lead
 then raise exception 'independent super-admin required' using errcode='42501';end if;
 if p.state<>'pending' then
  if p.state=p_decision and p.reason is not distinct from rationale and (p.reviewer=me or (p.state='withdrawn' and p.proposer=me))
  then return to_jsonb(p);end if;
  raise exception 'decision already final' using errcode='40001';
 end if;
 if p_decision='approved' then
  if not eoh_admin_v3_appointments_private.department_admin(p.proposer,p.department) or not eoh_admin_v3_appointments_private.candidate(p.proposed_lead,p.department)
  then raise exception 'proposal eligibility changed' using errcode='42501';end if;
  select * into c from eoh_admin_v3_appointments_private.clusters where id=p.cluster_id for update;
  if p.operation='create' then
   if found or exists(select 1 from eoh_admin_v3_appointments_private.clusters where department=p.department and lower(btrim(title))=lower(p.title) and active)
   then raise exception 'cluster already exists' using errcode='40001';end if;
   insert into eoh_admin_v3_appointments_private.clusters(id,department,title,leader,version,approved_proposal)
   values(p.cluster_id,p.department,p.title,p.proposed_lead,1,p.id);
  else
   if not found or c.department<>p.department or c.version<>p.expected_version or c.title<>p.title or c.leader=p.proposed_lead
   then raise exception 'stale or out-of-scope cluster' using errcode='40001';end if;
   update eoh_admin_v3_appointments_private.clusters set leader=p.proposed_lead,version=version+1,approved_proposal=p.id where id=p.cluster_id;
  end if;
 end if;
 update eoh_admin_v3_appointments_private.proposals set state=p_decision,reviewer=case when p_decision='withdrawn' then null else me end,
 reviewed_at=clock_timestamp(),reason=rationale where id=p.id returning * into p;
 return to_jsonb(p);
end $$;
create function eoh_admin_v3_appointments_private.access_core(me uuid,p_department text,p_cluster uuid) returns boolean
language sql stable set search_path='' as $$
 select eoh_admin_v3_appointments_private.candidate(me,p_department) and exists(
  select 1 from eoh_admin_v3_appointments_private.clusters c join eoh_admin_v3_appointments_private.proposals p on p.id=c.approved_proposal
  where c.id=p_cluster and c.department=p_department and c.active and c.leader=me and p.state='approved' and p.proposed_lead=me and p.department=p_department and p.cluster_id=c.id)
$$;
create function eoh_admin_v3_appointments_private.central_state(p_kind text,p_department text,p_target uuid) returns jsonb
language plpgsql stable set search_path='' as $$
declare active_v boolean; version_v integer;
begin
 if p_kind='department_admin' then
  select active,version into active_v,version_v from eoh_admin_v3_appointments_private.department_admins where actor=p_target and department=p_department;
 elsif p_kind='candidate' then
  select active,version into active_v,version_v from eoh_admin_v3_appointments_private.candidates where actor=p_target and department=p_department;
 elsif p_kind='cluster_status' then
  select active,version into active_v,version_v from eoh_admin_v3_appointments_private.clusters where id=p_target and department=p_department;
  if not found then return null;end if;
 else raise exception 'invalid appointment kind' using errcode='22023'; end if;
 return jsonb_build_object('active',coalesce(active_v,false),'version',coalesce(version_v,0));
end $$;

create function eoh_admin_v3_appointments_private.central_change_core(me uuid,p_kind text,p_department text,p_target uuid,p_active boolean,p_expected integer,p_request uuid,p_reason text)
returns jsonb language plpgsql set search_path='' as $$
declare old eoh_admin_v3_appointments_private.central_audit; current_v jsonb; next_v jsonb; reason_v text:=btrim(p_reason); c eoh_admin_v3_appointments_private.clusters;
begin
 perform pg_advisory_xact_lock(2026122919);
 if not eoh_admin_v3_appointments_private.super_admin(me) then raise exception 'independent super administrator required' using errcode='42501';end if;
 if p_kind is null or p_kind not in ('department_admin','candidate','cluster_status') or p_target is null or p_active is null or p_expected is null or p_expected<0 or p_request is null or reason_v is null or length(reason_v) not between 1 and 500 then raise exception 'invalid central appointment' using errcode='22023';end if;
 if not exists(select 1 from eoh_admin_v3_appointments_private.department_catalog where code=p_department and assignable) or (p_kind<>'cluster_status' and p_target=me) then raise exception 'scope or self assignment denied' using errcode='42501';end if;
 select * into old from eoh_admin_v3_appointments_private.central_audit where request_id=p_request;
 if found then
  if (old.actor,old.kind,old.department,old.target,old.expected,old.requested_active,old.reason) is distinct from (me,p_kind,p_department,p_target,p_expected,p_active,reason_v) then raise exception 'request replay mismatch' using errcode='22023';end if;
  return to_jsonb(old);
 end if;
 current_v:=eoh_admin_v3_appointments_private.central_state(p_kind,p_department,p_target);
 if current_v is null or (current_v->>'version')::integer<>p_expected then raise exception 'stale or out-of-scope assignment' using errcode='40001';end if;
 if (current_v->>'active')::boolean=p_active then raise exception 'no change' using errcode='22023';end if;
 if p_kind in ('department_admin','candidate') and p_active and (not eoh_admin_v3_appointments_private.valid_identity(p_target) or eoh_admin_v3_appointments_private.super_admin(p_target)) then raise exception 'eligible independent account required' using errcode='42501';end if;
 if p_kind='department_admin' then
  if p_active and (exists(select 1 from eoh_admin_v3_appointments_private.department_admins where actor=p_target and department<>p_department and active) or exists(select 1 from eoh_admin_v3_appointments_private.clusters where leader=p_target and department<>p_department and active)) then raise exception 'other department remains assigned' using errcode='42501';end if;
  insert into eoh_admin_v3_appointments_private.department_admins(department,actor,active,version) values(p_department,p_target,p_active,p_expected+1)
  on conflict(department,actor) do update set active=excluded.active,version=excluded.version;
 elsif p_kind='candidate' then
  if p_active and exists(select 1 from eoh_admin_v3_appointments_private.department_admins where actor=p_target and department<>p_department and active) then raise exception 'candidate is administrator of another department' using errcode='42501';end if;
  if not p_active and exists(select 1 from eoh_admin_v3_appointments_private.clusters where leader=p_target and department=p_department and active) then raise exception 'reassign or suspend active Salkim first' using errcode='42501';end if;
  insert into eoh_admin_v3_appointments_private.candidates(department,actor,active,version) values(p_department,p_target,p_active,p_expected+1)
  on conflict(department,actor) do update set active=excluded.active,version=excluded.version;
 else
  select * into c from eoh_admin_v3_appointments_private.clusters where id=p_target and department=p_department for update;
  if not found then raise exception 'cluster denied' using errcode='42501';end if;
  if p_active and not exists(select 1 from eoh_admin_v3_appointments_private.proposals p where p.id=c.approved_proposal and p.cluster_id=c.id and p.department=c.department and p.proposed_lead=c.leader and p.state='approved' and eoh_admin_v3_appointments_private.candidate(c.leader,c.department)) then raise exception 'approved eligible leader required' using errcode='42501';end if;
  update eoh_admin_v3_appointments_private.clusters set active=p_active,version=p_expected+1 where id=c.id;
 end if;
 next_v:=eoh_admin_v3_appointments_private.central_state(p_kind,p_department,p_target);
 insert into eoh_admin_v3_appointments_private.central_audit(request_id,actor,kind,department,target,expected,requested_active,reason,before_state,after_state)
 values(p_request,me,p_kind,p_department,p_target,p_expected,p_active,reason_v,current_v,next_v) returning * into old;
 return to_jsonb(old);
end $$;

-- Restricted labels: identity directory visible to Super Admin only; an eligible scoped candidate is
-- identifiable inside that specific department. Historical decision labels do not reveal email.
create function eoh_admin_v3_appointments_private.account_label(p_actor uuid) returns text
language sql stable set search_path='' as $$
 select coalesce((select nullif(left(btrim(u.email),80),'')||' · '||right(p_actor::text,8) from auth.users u where u.id=p_actor),'Account · '||right(p_actor::text,8))
$$;
create function eoh_admin_v3_appointments_private.central_snapshot_core(me uuid) returns jsonb
language plpgsql stable set search_path='' as $$
declare j jsonb;
begin
 if not eoh_admin_v3_appointments_private.super_admin(me) then raise exception 'central appointments denied' using errcode='42501';end if;
 select jsonb_build_object(
 'catalog',coalesce((select jsonb_agg(to_jsonb(d) order by d.code) from eoh_admin_v3_appointments_private.department_catalog d),'[]'::jsonb),
 'accounts',coalesce((select jsonb_agg(jsonb_build_object('actor',v.actor,'label',eoh_admin_v3_appointments_private.account_label(v.actor),'eligible',eoh_admin_v3_appointments_private.valid_identity(v.actor) and not eoh_admin_v3_appointments_private.super_admin(v.actor)) order by v.actor)
  from (select id actor from auth.users where eoh_admin_v3_appointments_private.valid_identity(id) and not eoh_admin_v3_appointments_private.super_admin(id)
   union select actor from eoh_admin_v3_appointments_private.department_admins union select actor from eoh_admin_v3_appointments_private.candidates) v
  where v.actor<>me),'[]'::jsonb),
 'assignments',coalesce((select jsonb_agg(to_jsonb(v) order by v.department,v.kind,v.actor) from (
  select 'department_admin'::text kind,department,actor,active,version from eoh_admin_v3_appointments_private.department_admins
  union all select 'candidate',department,actor,active,version from eoh_admin_v3_appointments_private.candidates) v),'[]'::jsonb),
 'events',coalesce((select jsonb_agg(to_jsonb(v) order by v.at desc,v.request_id) from (select * from eoh_admin_v3_appointments_private.central_audit order by at desc,request_id limit 80) v),'[]'::jsonb)
 ) into j;
 -- The current mobile client contract is intentionally bounded. Never truncate assignments, history-dependent
 -- state or account references silently. Add paginated search/reading before this ceiling can be reached.
 if jsonb_array_length(j->'accounts')>500 or jsonb_array_length(j->'assignments')>500 then raise exception 'central directory paging required' using errcode='54000';end if;
 return j;
end $$;

create function eoh_admin_v3_appointments_private.snapshot_core(me uuid) returns jsonb
language plpgsql stable set search_path='' as $$
declare r text; j jsonb;
begin
 r:=case when eoh_admin_v3_appointments_private.super_admin(me) then 'super_admin'
 when eoh_admin_v3_appointments_private.has_department(me) then 'department_admin' else null end;
 if r is null then raise exception 'central appointments denied' using errcode='42501';end if;
 select jsonb_build_object('actor',me,'role',r,
 'departments',case when r='department_admin' then coalesce((select jsonb_agg(a.department order by a.department) from eoh_admin_v3_appointments_private.department_admins a where a.actor=me and eoh_admin_v3_appointments_private.department_admin(me,a.department)),'[]'::jsonb) else '[]'::jsonb end,
 'candidates',case when r='department_admin' then coalesce((select jsonb_agg(jsonb_build_object('actor',c.actor,'department',c.department,'label',eoh_admin_v3_appointments_private.account_label(c.actor)) order by c.department,c.actor)
 from eoh_admin_v3_appointments_private.candidates c where c.actor<>me and eoh_admin_v3_appointments_private.department_admin(me,c.department) and eoh_admin_v3_appointments_private.candidate(c.actor,c.department)),'[]'::jsonb) else '[]'::jsonb end,
 'proposals',coalesce((select jsonb_agg(to_jsonb(p) order by submitted_at desc,id)
 from eoh_admin_v3_appointments_private.proposals p where r='super_admin' or eoh_admin_v3_appointments_private.department_admin(me,p.department)),'[]'::jsonb),
 'clusters',coalesce((select jsonb_agg(to_jsonb(c) order by title,id)
 from eoh_admin_v3_appointments_private.clusters c where r='super_admin' or eoh_admin_v3_appointments_private.department_admin(me,c.department)),'[]'::jsonb),
 'people',coalesce((select jsonb_agg(jsonb_build_object('actor',v.actor,'label','Account · '||right(v.actor::text,8)) order by v.actor)
 from (select distinct a.actor from eoh_admin_v3_appointments_private.proposals p cross join lateral unnest(array[p.proposer,p.proposed_lead,p.reviewer]) a(actor)
 where a.actor is not null and (r='super_admin' or eoh_admin_v3_appointments_private.department_admin(me,p.department))) v),'[]'::jsonb),
 'central',case when r='super_admin' then eoh_admin_v3_appointments_private.central_snapshot_core(me) else null end) into j;
 if jsonb_array_length(j->'candidates')>500 or jsonb_array_length(j->'proposals')>500 or jsonb_array_length(j->'clusters')>500 or jsonb_array_length(j->'people')>500 then raise exception 'central snapshot paging required' using errcode='54000';end if;
 return j;
end $$;

-- Identity always comes from the live session, the expected actor only detects an account switch.
-- All operations check the shared switch. No exposed entry accepts a caller-controlled identity.
create function eoh_admin_v3_appointments_private.authorized_actor(p_expected_actor uuid) returns uuid
language plpgsql stable set search_path='' as $$
declare me uuid:=eoh_admin_v3_auth_private.session_actor(true);
begin
 if me is null or me is distinct from p_expected_actor or not eoh_admin_v3_appointments_private.feature_ready()
  or not (eoh_admin_v3_appointments_private.super_admin(me) or eoh_admin_v3_appointments_private.has_department(me))
 then raise exception 'verified central appointment session required' using errcode='42501';end if;
 return me;
end $$;
create function eoh_admin_v3_appointments_private.snapshot() returns jsonb
language sql stable security definer set search_path='' as $$select eoh_admin_v3_appointments_private.snapshot_core(eoh_admin_v3_appointments_private.authorized_actor(auth.uid()))$$;
create function eoh_admin_v3_appointments_private.central_change(p_kind text,p_department text,p_target uuid,p_active boolean,p_expected integer,p_request uuid,p_reason text,p_expected_actor uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(2026122919);
 return eoh_admin_v3_appointments_private.central_change_core(eoh_admin_v3_appointments_private.authorized_actor(p_expected_actor),p_kind,p_department,p_target,p_active,p_expected,p_request,p_reason);
end $$;
create function eoh_admin_v3_appointments_private.submit(p_id uuid,p_department text,p_op text,p_cluster uuid,p_title text,p_lead uuid,p_version integer,p_expected_actor uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(2026122919);
 return eoh_admin_v3_appointments_private.submit_core(eoh_admin_v3_appointments_private.authorized_actor(p_expected_actor),p_id,p_department,p_op,p_cluster,p_title,p_lead,p_version);
end $$;
create function eoh_admin_v3_appointments_private.decide(p_id uuid,p_decision text,p_reason text,p_expected_actor uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(2026122919);
 return eoh_admin_v3_appointments_private.decide_core(eoh_admin_v3_appointments_private.authorized_actor(p_expected_actor),p_id,p_decision,p_reason);
end $$;
-- Only these entry points are granted. The internal actor-argument cores remain unavailable.
revoke all on all functions in schema eoh_admin_v3_appointments_private from public,anon,authenticated;
grant execute on function eoh_admin_v3_appointments_private.access_state(),eoh_admin_v3_appointments_private.capability(),eoh_admin_v3_appointments_private.snapshot(),eoh_admin_v3_appointments_private.central_change(text,text,uuid,boolean,integer,uuid,text,uuid),eoh_admin_v3_appointments_private.submit(uuid,text,text,uuid,text,uuid,integer,uuid),eoh_admin_v3_appointments_private.decide(uuid,text,text,uuid) to authenticated;
create function public.eoh_admin_v3_appointments_snapshot() returns jsonb language sql stable security invoker set search_path='' as $$select eoh_admin_v3_appointments_private.snapshot()$$;
create function public.eoh_admin_v3_appointments_change(p_kind text,p_department text,p_target uuid,p_active boolean,p_expected integer,p_request uuid,p_reason text,p_expected_actor uuid) returns jsonb language sql security invoker set search_path='' as $$select eoh_admin_v3_appointments_private.central_change(p_kind,p_department,p_target,p_active,p_expected,p_request,p_reason,p_expected_actor)$$;
create function public.eoh_admin_v3_salkim_submit(p_id uuid,p_department text,p_op text,p_cluster uuid,p_title text,p_lead uuid,p_version integer,p_expected_actor uuid) returns jsonb language sql security invoker set search_path='' as $$select eoh_admin_v3_appointments_private.submit(p_id,p_department,p_op,p_cluster,p_title,p_lead,p_version,p_expected_actor)$$;
create function public.eoh_admin_v3_salkim_decide(p_id uuid,p_decision text,p_reason text,p_expected_actor uuid) returns jsonb language sql security invoker set search_path='' as $$select eoh_admin_v3_appointments_private.decide(p_id,p_decision,p_reason,p_expected_actor)$$;
revoke all on function public.eoh_admin_v3_appointments_snapshot(),public.eoh_admin_v3_appointments_change(text,text,uuid,boolean,integer,uuid,text,uuid),public.eoh_admin_v3_salkim_submit(uuid,text,text,uuid,text,uuid,integer,uuid),public.eoh_admin_v3_salkim_decide(uuid,text,text,uuid) from public,anon,authenticated;
grant execute on function public.eoh_admin_v3_appointments_snapshot(),public.eoh_admin_v3_appointments_change(text,text,uuid,boolean,integer,uuid,text,uuid),public.eoh_admin_v3_salkim_submit(uuid,text,text,uuid,text,uuid,integer,uuid),public.eoh_admin_v3_salkim_decide(uuid,text,text,uuid) to authenticated;
commit;
