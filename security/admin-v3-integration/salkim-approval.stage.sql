-- STAGING DESIGN ONLY: run together with acceptance.ROLLBACK.sql in one transaction.
-- No existing role grants, accounts, legacy volunteer clusters, or policies are changed.
create schema eoh_stage_salkim_approval_private;
revoke all on schema eoh_stage_salkim_approval_private from public,anon,authenticated;
create table eoh_stage_salkim_approval_private.department_admins(
 department text not null check(department in ('radio','tv','academy','media','market','collection','citizenship','humanitarian','social','stories','literature','partners','nexus')),
 actor uuid not null references auth.users(id), active boolean not null default false,
 primary key(department,actor)
);
create table eoh_stage_salkim_approval_private.candidates(
 department text not null check(department in ('radio','tv','academy','media','market','collection','citizenship','humanitarian','social','stories','literature','partners','nexus')),
 actor uuid not null references auth.users(id), active boolean not null default false,
 primary key(department,actor)
);
create table eoh_stage_salkim_approval_private.proposals(
 id uuid primary key, department text not null, operation text not null check(operation in ('create','replace')),
 cluster_id uuid not null, title text not null check(length(btrim(title)) between 1 and 100),
 proposed_lead uuid not null references auth.users(id), proposer uuid not null references auth.users(id),
 expected_version integer not null check(expected_version>=0),
 state text not null default 'pending' check(state in ('pending','approved','rejected','withdrawn')),
 submitted_at timestamptz not null default clock_timestamp(),
 reviewer uuid references auth.users(id), reviewed_at timestamptz, reason text,
 check(proposed_lead<>proposer), check(reviewer is null or reviewer<>proposer),
 check((state='pending' and reviewer is null and reviewed_at is null) or (state<>'pending' and reviewed_at is not null)),
 check(state<>'rejected' or length(btrim(reason)) between 1 and 500)
);
create table eoh_stage_salkim_approval_private.clusters(
 id uuid primary key, department text not null, title text not null,
 leader uuid not null references auth.users(id), version integer not null check(version>0),
 approved_proposal uuid not null references eoh_stage_salkim_approval_private.proposals(id),
 active boolean not null default true
);
create unique index salkim_approval_unique_active_title on eoh_stage_salkim_approval_private.clusters(department,lower(btrim(title))) where active;
create unique index salkim_approval_one_pending on eoh_stage_salkim_approval_private.proposals(cluster_id) where state='pending';
alter table eoh_stage_salkim_approval_private.department_admins enable row level security;
alter table eoh_stage_salkim_approval_private.candidates enable row level security;
alter table eoh_stage_salkim_approval_private.proposals enable row level security;
alter table eoh_stage_salkim_approval_private.clusters enable row level security;
revoke all on all tables in schema eoh_stage_salkim_approval_private from public,anon,authenticated;

-- Only existing synthetic identities are eligible. A content publisher is NOT automatically a department administrator.
create function eoh_stage_salkim_approval_private.eligible_identity(p_actor uuid) returns boolean
language sql stable set search_path='' as $$
 select exists(select 1 from auth.users u where u.id=p_actor and u.deleted_at is null
  and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
  and (u.banned_until is null or u.banned_until<=now())
  and (exists(select 1 from eoh_stage_shared_private.roles r where r.actor=u.id and r.synthetic_only and r.active and r.role in ('publisher','editor'))
    or exists(select 1 from eoh_stage_delegation_private.admins a where a.actor=u.id and a.synthetic_only and a.active)))
$$;
create function eoh_stage_salkim_approval_private.super_admin(p_actor uuid) returns boolean
language sql stable set search_path='' as $$
 select eoh_stage_salkim_approval_private.eligible_identity(p_actor) and exists(
  select 1 from eoh_stage_delegation_private.admins where actor=p_actor and active and synthetic_only)
$$;
create function eoh_stage_salkim_approval_private.department_admin(p_actor uuid,p_department text) returns boolean
language sql stable set search_path='' as $$
 select eoh_stage_salkim_approval_private.eligible_identity(p_actor)
  and not eoh_stage_salkim_approval_private.super_admin(p_actor)
  and exists(select 1 from eoh_stage_salkim_approval_private.department_admins where actor=p_actor and department=p_department and active)
$$;
create function eoh_stage_salkim_approval_private.candidate(p_actor uuid,p_department text) returns boolean
language sql stable set search_path='' as $$
 select eoh_stage_salkim_approval_private.eligible_identity(p_actor)
  and not eoh_stage_salkim_approval_private.super_admin(p_actor)
  and exists(select 1 from eoh_stage_salkim_approval_private.candidates where actor=p_actor and department=p_department and active)
$$;
-- The caller identity is taken from the verified session, never from a public argument.
create function eoh_stage_salkim_approval_private.aal2_actor() returns uuid
language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if not eoh_stage_salkim_approval_private.eligible_identity(me)
  or auth.jwt()->>'aal' is distinct from 'aal2'
  or not exists(select 1 from auth.sessions s where s.user_id=me and s.id::text=auth.jwt()->>'session_id'
    and s.aal::text='aal2' and (s.not_after is null or s.not_after>now()))
  or not exists(select 1 from auth.mfa_factors f where f.user_id=me and f.status::text='verified' and f.factor_type::text='totp')
 then raise exception 'verified live MFA session required' using errcode='42501'; end if;
 return me;
end $$;
-- Internal functions take actor arguments only to enable rollback-only domain tests. No app role can execute them.
create function eoh_stage_salkim_approval_private.submit_core(me uuid,p_id uuid,p_department text,p_op text,p_cluster uuid,p_title text,p_lead uuid,p_version integer)
returns jsonb language plpgsql set search_path='' as $$
declare old eoh_stage_salkim_approval_private.proposals; c eoh_stage_salkim_approval_private.clusters; name_clean text:=btrim(p_title);
begin
 perform pg_advisory_xact_lock(2026122919);
 if not eoh_stage_salkim_approval_private.department_admin(me,p_department) or me=p_lead or not eoh_stage_salkim_approval_private.candidate(p_lead,p_department)
 then raise exception 'department or candidate denied' using errcode='42501';end if;
 if p_id is null or p_cluster is null or p_op is null or p_op not in ('create','replace') or p_version is null or p_version<0 or name_clean is null or length(name_clean) not between 1 and 100
 then raise exception 'invalid proposal' using errcode='22023';end if;
 select * into old from eoh_stage_salkim_approval_private.proposals where id=p_id;
 if found then
  if (old.proposer,old.department,old.operation,old.cluster_id,old.title,old.proposed_lead,old.expected_version) is distinct from (me,p_department,p_op,p_cluster,name_clean,p_lead,p_version)
  then raise exception 'proposal replay mismatch' using errcode='22023';end if;
  return to_jsonb(old);
 end if;
 select * into c from eoh_stage_salkim_approval_private.clusters where id=p_cluster for update;
 if p_op='create' then
  if found or p_version<>0 or exists(select 1 from eoh_stage_salkim_approval_private.clusters where department=p_department and lower(btrim(title))=lower(name_clean) and active)
  then raise exception 'cluster already exists' using errcode='40001';end if;
 else
  if not found or not c.active or c.department<>p_department or c.version<>p_version or c.title<>name_clean or c.leader=p_lead
  then raise exception 'stale or out-of-scope cluster' using errcode='40001';end if;
 end if;
 insert into eoh_stage_salkim_approval_private.proposals(id,department,operation,cluster_id,title,proposed_lead,proposer,expected_version)
 values(p_id,p_department,p_op,p_cluster,name_clean,p_lead,me,p_version) returning * into old;
 return to_jsonb(old);
end $$;
create function eoh_stage_salkim_approval_private.decide_core(me uuid,p_id uuid,p_decision text,p_reason text)
returns jsonb language plpgsql set search_path='' as $$
declare p eoh_stage_salkim_approval_private.proposals; c eoh_stage_salkim_approval_private.clusters; rationale text:=nullif(btrim(p_reason),'');
begin
 perform pg_advisory_xact_lock(2026122919);
 if p_decision is null or p_decision not in ('approved','rejected','withdrawn') or length(coalesce(rationale,''))>500 or (p_decision='rejected' and rationale is null)
 then raise exception 'invalid decision' using errcode='22023';end if;
 select * into p from eoh_stage_salkim_approval_private.proposals where id=p_id for update;
 if not found then raise exception 'proposal denied' using errcode='42501';end if;
 if p_decision='withdrawn' then
  if me<>p.proposer or not eoh_stage_salkim_approval_private.department_admin(me,p.department) then raise exception 'withdrawal denied' using errcode='42501';end if;
 elsif not eoh_stage_salkim_approval_private.super_admin(me) or me=p.proposer or me=p.proposed_lead
 then raise exception 'independent super-admin required' using errcode='42501';end if;
 if p.state<>'pending' then
  if p.state=p_decision and p.reason is not distinct from rationale and (p.reviewer=me or (p.state='withdrawn' and p.proposer=me))
  then return to_jsonb(p);end if;
  raise exception 'decision already final' using errcode='40001';
 end if;
 if p_decision='approved' then
  if not eoh_stage_salkim_approval_private.department_admin(p.proposer,p.department) or not eoh_stage_salkim_approval_private.candidate(p.proposed_lead,p.department)
  then raise exception 'proposal eligibility changed' using errcode='42501';end if;
  select * into c from eoh_stage_salkim_approval_private.clusters where id=p.cluster_id for update;
  if p.operation='create' then
   if found or exists(select 1 from eoh_stage_salkim_approval_private.clusters where department=p.department and lower(btrim(title))=lower(p.title) and active)
   then raise exception 'cluster already exists' using errcode='40001';end if;
   insert into eoh_stage_salkim_approval_private.clusters(id,department,title,leader,version,approved_proposal)
   values(p.cluster_id,p.department,p.title,p.proposed_lead,1,p.id);
  else
   if not found or not c.active or c.department<>p.department or c.version<>p.expected_version or c.title<>p.title or c.leader=p.proposed_lead
   then raise exception 'stale or out-of-scope cluster' using errcode='40001';end if;
   update eoh_stage_salkim_approval_private.clusters set leader=p.proposed_lead,version=version+1,approved_proposal=p.id where id=p.cluster_id;
  end if;
 end if;
 update eoh_stage_salkim_approval_private.proposals set state=p_decision,reviewer=case when p_decision='withdrawn' then null else me end,
 reviewed_at=clock_timestamp(),reason=rationale where id=p.id returning * into p;
 return to_jsonb(p);
end $$;
create function eoh_stage_salkim_approval_private.access_core(me uuid,p_department text,p_cluster uuid) returns boolean
language sql stable set search_path='' as $$
 select eoh_stage_salkim_approval_private.candidate(me,p_department) and exists(
  select 1 from eoh_stage_salkim_approval_private.clusters c join eoh_stage_salkim_approval_private.proposals p on p.id=c.approved_proposal
  where c.id=p_cluster and c.department=p_department and c.active and c.leader=me and p.state='approved' and p.proposed_lead=me and p.department=p_department and p.cluster_id=c.id)
$$;
create function eoh_stage_salkim_approval_private.snapshot_core(me uuid) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('proposals',coalesce((select jsonb_agg(to_jsonb(p) order by submitted_at desc,id)
 from eoh_stage_salkim_approval_private.proposals p where eoh_stage_salkim_approval_private.super_admin(me) or eoh_stage_salkim_approval_private.department_admin(me,p.department)), '[]'::jsonb),
 'clusters',coalesce((select jsonb_agg(to_jsonb(c) order by title,id)
 from eoh_stage_salkim_approval_private.clusters c where eoh_stage_salkim_approval_private.super_admin(me) or eoh_stage_salkim_approval_private.department_admin(me,c.department)), '[]'::jsonb))
$$;
-- No one receives real authority by installing this contract. Only wrappers derive the authenticated actor.
create function eoh_stage_salkim_approval_private.submit(p_id uuid,p_department text,p_op text,p_cluster uuid,p_title text,p_lead uuid,p_version integer)
returns jsonb language sql security definer set search_path='' as $$
 select eoh_stage_salkim_approval_private.submit_core(eoh_stage_salkim_approval_private.aal2_actor(),p_id,p_department,p_op,p_cluster,p_title,p_lead,p_version)
$$;
create function eoh_stage_salkim_approval_private.decide(p_id uuid,p_decision text,p_reason text) returns jsonb language sql security definer set search_path='' as $$
 select eoh_stage_salkim_approval_private.decide_core(eoh_stage_salkim_approval_private.aal2_actor(),p_id,p_decision,p_reason)
$$;
create function eoh_stage_salkim_approval_private.snapshot() returns jsonb language sql stable security definer set search_path='' as $$
 select eoh_stage_salkim_approval_private.snapshot_core(eoh_stage_salkim_approval_private.aal2_actor())
$$;
create function eoh_stage_salkim_approval_private.access(p_department text,p_cluster uuid) returns boolean language sql stable security definer set search_path='' as $$
 select eoh_stage_salkim_approval_private.access_core(eoh_stage_salkim_approval_private.aal2_actor(),p_department,p_cluster)
$$;
revoke all on all functions in schema eoh_stage_salkim_approval_private from public,anon,authenticated;
grant usage on schema eoh_stage_salkim_approval_private to authenticated;
grant execute on function eoh_stage_salkim_approval_private.submit(uuid,text,text,uuid,text,uuid,integer),eoh_stage_salkim_approval_private.decide(uuid,text,text),eoh_stage_salkim_approval_private.snapshot(),eoh_stage_salkim_approval_private.access(text,uuid) to authenticated;
create function public.eoh_stage_salkim_submit(p_id uuid,p_department text,p_op text,p_cluster uuid,p_title text,p_lead uuid,p_version integer) returns jsonb
 language sql security invoker set search_path='' as $$select eoh_stage_salkim_approval_private.submit(p_id,p_department,p_op,p_cluster,p_title,p_lead,p_version)$$;
create function public.eoh_stage_salkim_decide(p_id uuid,p_decision text,p_reason text) returns jsonb
 language sql security invoker set search_path='' as $$select eoh_stage_salkim_approval_private.decide(p_id,p_decision,p_reason)$$;
create function public.eoh_stage_salkim_snapshot() returns jsonb
 language sql stable security invoker set search_path='' as $$select eoh_stage_salkim_approval_private.snapshot()$$;
create function public.eoh_stage_salkim_access(p_department text,p_cluster uuid) returns boolean
 language sql stable security invoker set search_path='' as $$select eoh_stage_salkim_approval_private.access(p_department,p_cluster)$$;
revoke all on function public.eoh_stage_salkim_submit(uuid,text,text,uuid,text,uuid,integer),public.eoh_stage_salkim_decide(uuid,text,text),public.eoh_stage_salkim_snapshot(),public.eoh_stage_salkim_access(text,uuid) from public,anon,authenticated;
grant execute on function public.eoh_stage_salkim_submit(uuid,text,text,uuid,text,uuid,integer),public.eoh_stage_salkim_decide(uuid,text,text),public.eoh_stage_salkim_snapshot(),public.eoh_stage_salkim_access(text,uuid) to authenticated;
