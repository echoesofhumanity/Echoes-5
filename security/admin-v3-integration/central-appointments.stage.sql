-- STAGING ONLY; append after salkim-approval.stage.sql and shared-admin-mfa.stage.sql.
-- Department assignment governs organization/proposals, NOT publication, finance, protected cases, citizenship or institutional voting.
create table eoh_stage_salkim_approval_private.department_catalog(
 code text primary key, label text not null, areas text[] not null, assignable boolean not null default true,
 check(code~'^[a-z_]+$'),check(cardinality(areas)>0),check(length(label) between 1 and 100)
);
insert into eoh_stage_salkim_approval_private.department_catalog(code,label,areas,assignable) values
 ('institutional','Institutional content',array['P01','P02','P03'],true),
 ('projects','Echoes Projects',array['P04'],true),
 ('volunteers','Volunteers',array['P05'],true),
 ('citizenship','Digital Citizenship',array['P06'],true),
 ('humanitarian','Humanitarian Action / Response / Alert / Missing',array['P07','P08','P09'],true),
 ('academy','Echoes Academy',array['P10','P11','P12','P13','P14','P15'],true),
 ('media','Echoes Media',array['P16'],true),
 ('tv','Echoes TV',array['P17','P18'],true),
 ('radio','Echoes Radio',array['P19','P20'],true),
 ('social','Social Media',array['P21','P22'],true),
 ('stories','Stories',array['P23'],true),
 ('literature','Echoes Literature',array['P24'],true),
 ('recognition','Echo of the Month / Year',array['P25'],true),
 ('market','Echoes Market',array['P26'],true),
 ('collection','Echoes Collection',array['P27'],true),
 ('creator','Creator Portal',array['P28'],true),
 ('digital_economy','EC Digital Economy',array['P29'],true),
 ('library','Digital Library',array['P30'],true),
 ('partners','Partners and Sponsors',array['P31'],true),
 ('governance','Governance',array['P32'],true),
 ('meetings','Meeting Room',array['P33'],true),
 ('contact','Contact',array['P34'],true),
 ('nexus','Nexus / Echoes Hub',array['P35'],true),
 ('central_admin','Admin V3 / Identity',array['P36','P37','P38'],false);
alter table eoh_stage_salkim_approval_private.department_catalog enable row level security;
alter table eoh_stage_salkim_approval_private.department_admins drop constraint department_admins_department_check;
alter table eoh_stage_salkim_approval_private.candidates drop constraint candidates_department_check;
alter table eoh_stage_salkim_approval_private.department_admins add foreign key(department) references eoh_stage_salkim_approval_private.department_catalog(code);
alter table eoh_stage_salkim_approval_private.candidates add foreign key(department) references eoh_stage_salkim_approval_private.department_catalog(code);
alter table eoh_stage_salkim_approval_private.department_admins add column version integer not null default 1 check(version>0);
alter table eoh_stage_salkim_approval_private.candidates add column version integer not null default 1 check(version>0);
-- One active department for an admin. Several admins may serve the same department; a candidate may be eligible in several.
create unique index central_one_active_department on eoh_stage_salkim_approval_private.department_admins(actor) where active;
create table eoh_stage_salkim_approval_private.central_audit(
 request_id uuid primary key, actor uuid not null references auth.users(id), kind text not null check(kind in ('department_admin','candidate','cluster_status')),
 department text not null references eoh_stage_salkim_approval_private.department_catalog(code),
 target uuid not null, expected integer not null check(expected>=0), requested_active boolean not null,
 reason text not null check(length(btrim(reason)) between 1 and 500),
 before_state jsonb not null, after_state jsonb not null, at timestamptz not null default clock_timestamp()
);
alter table eoh_stage_salkim_approval_private.central_audit enable row level security;
revoke all on eoh_stage_salkim_approval_private.department_catalog,eoh_stage_salkim_approval_private.central_audit from public,anon,authenticated;

-- A department admin cannot also acquire cluster authority in a different department.
create or replace function eoh_stage_salkim_approval_private.candidate(p_actor uuid,p_department text) returns boolean
language sql stable set search_path='' as $$
 select eoh_stage_salkim_approval_private.eligible_identity(p_actor)
  and not eoh_stage_salkim_approval_private.super_admin(p_actor)
  and exists(select 1 from eoh_stage_salkim_approval_private.department_catalog where code=p_department and assignable)
  and not exists(select 1 from eoh_stage_salkim_approval_private.department_admins where actor=p_actor and active and department<>p_department)
  and exists(select 1 from eoh_stage_salkim_approval_private.candidates where actor=p_actor and department=p_department and active)
$$;
create or replace function eoh_stage_salkim_approval_private.department_admin(p_actor uuid,p_department text) returns boolean
language sql stable set search_path='' as $$
 select eoh_stage_salkim_approval_private.eligible_identity(p_actor)
  and not eoh_stage_salkim_approval_private.super_admin(p_actor)
  and exists(select 1 from eoh_stage_salkim_approval_private.department_catalog where code=p_department and assignable)
  and exists(select 1 from eoh_stage_salkim_approval_private.department_admins where actor=p_actor and department=p_department and active)
$$;

create function eoh_stage_salkim_approval_private.central_state(p_kind text,p_department text,p_target uuid) returns jsonb
language plpgsql stable set search_path='' as $$
declare active_v boolean; version_v integer;
begin
 if p_kind='department_admin' then
  select active,version into active_v,version_v from eoh_stage_salkim_approval_private.department_admins where actor=p_target and department=p_department;
 elsif p_kind='candidate' then
  select active,version into active_v,version_v from eoh_stage_salkim_approval_private.candidates where actor=p_target and department=p_department;
 elsif p_kind='cluster_status' then
  select active,version into active_v,version_v from eoh_stage_salkim_approval_private.clusters where id=p_target and department=p_department;
  if not found then return null;end if;
 else raise exception 'invalid appointment kind' using errcode='22023'; end if;
 return jsonb_build_object('active',coalesce(active_v,false),'version',coalesce(version_v,0));
end $$;

create function eoh_stage_salkim_approval_private.central_change_core(me uuid,p_kind text,p_department text,p_target uuid,p_active boolean,p_expected integer,p_request uuid,p_reason text)
returns jsonb language plpgsql set search_path='' as $$
declare old eoh_stage_salkim_approval_private.central_audit; current_v jsonb; next_v jsonb; reason_v text:=btrim(p_reason); c eoh_stage_salkim_approval_private.clusters;
begin
 perform pg_advisory_xact_lock(2026122919);
 if not eoh_stage_salkim_approval_private.super_admin(me) then raise exception 'independent super administrator required' using errcode='42501';end if;
 if p_kind is null or p_kind not in ('department_admin','candidate','cluster_status') or p_target is null or p_active is null or p_expected is null or p_expected<0 or p_request is null or reason_v is null or length(reason_v) not between 1 and 500 then raise exception 'invalid central appointment' using errcode='22023';end if;
 if not exists(select 1 from eoh_stage_salkim_approval_private.department_catalog where code=p_department and assignable) or (p_kind<>'cluster_status' and p_target=me) then raise exception 'scope or self assignment denied' using errcode='42501';end if;
 select * into old from eoh_stage_salkim_approval_private.central_audit where request_id=p_request;
 if found then
  if (old.actor,old.kind,old.department,old.target,old.expected,old.requested_active,old.reason) is distinct from (me,p_kind,p_department,p_target,p_expected,p_active,reason_v) then raise exception 'request replay mismatch' using errcode='22023';end if;
  return to_jsonb(old);
 end if;
 current_v:=eoh_stage_salkim_approval_private.central_state(p_kind,p_department,p_target);
 if current_v is null or (current_v->>'version')::integer<>p_expected then raise exception 'stale or out-of-scope assignment' using errcode='40001';end if;
 if (current_v->>'active')::boolean=p_active then raise exception 'no change' using errcode='22023';end if;
 if p_kind in ('department_admin','candidate') and p_active and (not eoh_stage_salkim_approval_private.eligible_identity(p_target) or eoh_stage_salkim_approval_private.super_admin(p_target)) then raise exception 'eligible independent synthetic account required' using errcode='42501';end if;
 if p_kind='department_admin' then
  if p_active and (exists(select 1 from eoh_stage_salkim_approval_private.department_admins where actor=p_target and department<>p_department and active) or exists(select 1 from eoh_stage_salkim_approval_private.clusters where leader=p_target and department<>p_department and active)) then raise exception 'other department remains assigned' using errcode='42501';end if;
  insert into eoh_stage_salkim_approval_private.department_admins(department,actor,active,version) values(p_department,p_target,p_active,p_expected+1)
  on conflict(department,actor) do update set active=excluded.active,version=excluded.version;
 elsif p_kind='candidate' then
  if p_active and exists(select 1 from eoh_stage_salkim_approval_private.department_admins where actor=p_target and department<>p_department and active) then raise exception 'candidate is administrator of another department' using errcode='42501';end if;
  if not p_active and exists(select 1 from eoh_stage_salkim_approval_private.clusters where leader=p_target and department=p_department and active) then raise exception 'reassign or suspend active Salkim first' using errcode='42501';end if;
  insert into eoh_stage_salkim_approval_private.candidates(department,actor,active,version) values(p_department,p_target,p_active,p_expected+1)
  on conflict(department,actor) do update set active=excluded.active,version=excluded.version;
 else
  select * into c from eoh_stage_salkim_approval_private.clusters where id=p_target and department=p_department for update;
  if not found then raise exception 'cluster denied' using errcode='42501';end if;
  if p_active and not exists(select 1 from eoh_stage_salkim_approval_private.proposals p where p.id=c.approved_proposal and p.cluster_id=c.id and p.department=c.department and p.proposed_lead=c.leader and p.state='approved' and eoh_stage_salkim_approval_private.candidate(c.leader,c.department)) then raise exception 'approved eligible leader required' using errcode='42501';end if;
  update eoh_stage_salkim_approval_private.clusters set active=p_active,version=p_expected+1 where id=c.id;
 end if;
 next_v:=eoh_stage_salkim_approval_private.central_state(p_kind,p_department,p_target);
 insert into eoh_stage_salkim_approval_private.central_audit(request_id,actor,kind,department,target,expected,requested_active,reason,before_state,after_state)
 values(p_request,me,p_kind,p_department,p_target,p_expected,p_active,reason_v,current_v,next_v) returning * into old;
 return to_jsonb(old);
end $$;

create function eoh_stage_salkim_approval_private.central_snapshot_core(me uuid) returns jsonb
language plpgsql stable set search_path='' as $$
declare j jsonb;
begin
 if not eoh_stage_salkim_approval_private.super_admin(me) then raise exception 'central appointments denied' using errcode='42501';end if;
 select jsonb_build_object(
 'catalog',coalesce((select jsonb_agg(to_jsonb(d) order by d.code) from eoh_stage_salkim_approval_private.department_catalog d),'[]'::jsonb),
 'accounts',coalesce((select jsonb_agg(jsonb_build_object('actor',v.actor,'label',coalesce(p.alias,'Test account · '||right(v.actor::text,8)),'eligible',eoh_stage_salkim_approval_private.eligible_identity(v.actor) and not eoh_stage_salkim_approval_private.super_admin(v.actor)) order by v.actor)
  from (select actor from eoh_stage_shared_private.roles where synthetic_only and active and role in ('editor','publisher') and actor<>me and not eoh_stage_salkim_approval_private.super_admin(actor)
   union select actor from eoh_stage_salkim_approval_private.department_admins union select actor from eoh_stage_salkim_approval_private.candidates) v
  left join eoh_stage_shared_private.profiles p on v.actor=p.actor where v.actor<>me),'[]'::jsonb),
 'assignments',coalesce((select jsonb_agg(to_jsonb(v) order by v.department,v.kind,v.actor) from (
  select 'department_admin'::text kind,department,actor,active,version from eoh_stage_salkim_approval_private.department_admins
  union all select 'candidate',department,actor,active,version from eoh_stage_salkim_approval_private.candidates) v),'[]'::jsonb),
 'events',coalesce((select jsonb_agg(to_jsonb(v) order by v.at desc,v.request_id) from (select * from eoh_stage_salkim_approval_private.central_audit order by at desc,request_id limit 80) v),'[]'::jsonb)
 ) into j;
 return j;
end $$;
create or replace function eoh_stage_salkim_approval_private.snapshot() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid:=eoh_stage_salkim_approval_private.aal2_actor();
begin
 return eoh_stage_salkim_approval_private.snapshot_core(me)||jsonb_build_object('central',case when eoh_stage_salkim_approval_private.super_admin(me) then eoh_stage_salkim_approval_private.central_snapshot_core(me) else null end);
end $$;
create function eoh_stage_salkim_approval_private.central_change(p_kind text,p_department text,p_target uuid,p_active boolean,p_expected integer,p_request uuid,p_reason text) returns jsonb
language sql security definer set search_path='' as $$select eoh_stage_salkim_approval_private.central_change_core(eoh_stage_salkim_approval_private.aal2_actor(),p_kind,p_department,p_target,p_active,p_expected,p_request,p_reason)$$;
revoke all on function eoh_stage_salkim_approval_private.central_state(text,text,uuid),eoh_stage_salkim_approval_private.central_change_core(uuid,text,text,uuid,boolean,integer,uuid,text),eoh_stage_salkim_approval_private.central_snapshot_core(uuid),eoh_stage_salkim_approval_private.central_change(text,text,uuid,boolean,integer,uuid,text) from public,anon,authenticated;
grant execute on function eoh_stage_salkim_approval_private.central_change(text,text,uuid,boolean,integer,uuid,text) to authenticated;
create function public.eoh_stage_central_appointment_change(p_kind text,p_department text,p_target uuid,p_active boolean,p_expected integer,p_request uuid,p_reason text) returns jsonb
language sql security invoker set search_path='' as $$select eoh_stage_salkim_approval_private.central_change(p_kind,p_department,p_target,p_active,p_expected,p_request,p_reason)$$;
revoke all on function public.eoh_stage_central_appointment_change(text,text,uuid,boolean,integer,uuid,text) from public,anon,authenticated;
grant execute on function public.eoh_stage_central_appointment_change(text,text,uuid,boolean,integer,uuid,text) to authenticated;

-- Retain original domain rules; protect all three existing Super Admin scope mutation routes with MFA.
-- Private originals are no longer directly executable by app roles.
create function eoh_stage_salkim_approval_private.legacy_module_change(p_module text,p_target uuid,p_request uuid,p_expected jsonb,p_value jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform eoh_stage_salkim_approval_private.aal2_actor();
 return eoh_stage_delegation_private.module_change(p_module,p_target,p_request,p_expected,p_value);
end $$;
create function eoh_stage_salkim_approval_private.legacy_section_change(p_family text,p_target uuid,p_request uuid,p_expected jsonb,p_value jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform eoh_stage_salkim_approval_private.aal2_actor();
 return eoh_stage_section_private.admin_change(p_family,p_target,p_request,p_expected,p_value);
end $$;
revoke all on function eoh_stage_salkim_approval_private.legacy_module_change(text,uuid,uuid,jsonb,jsonb),eoh_stage_salkim_approval_private.legacy_section_change(text,uuid,uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function eoh_stage_salkim_approval_private.legacy_module_change(text,uuid,uuid,jsonb,jsonb),eoh_stage_salkim_approval_private.legacy_section_change(text,uuid,uuid,jsonb,jsonb) to authenticated;
revoke execute on function eoh_stage_delegation_private.module_change(text,uuid,uuid,jsonb,jsonb),eoh_stage_section_private.admin_change(text,uuid,uuid,jsonb,jsonb) from public,anon,authenticated;
create or replace function public.eoh_stage_module_delegation_change(p_module text,p_target uuid,p_request uuid,p_expected jsonb,p_value jsonb) returns jsonb
language sql security invoker set search_path='' as $$select eoh_stage_salkim_approval_private.legacy_module_change(p_module,p_target,p_request,p_expected,p_value)$$;
create or replace function public.eoh_stage_section_admin_change(p_family text,p_target uuid,p_request uuid,p_expected jsonb,p_value jsonb) returns jsonb
language sql security invoker set search_path='' as $$select eoh_stage_salkim_approval_private.legacy_section_change(p_family,p_target,p_request,p_expected,p_value)$$;
revoke all on function public.eoh_stage_module_delegation_change(text,uuid,uuid,jsonb,jsonb),public.eoh_stage_section_admin_change(text,uuid,uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.eoh_stage_module_delegation_change(text,uuid,uuid,jsonb,jsonb),public.eoh_stage_section_admin_change(text,uuid,uuid,jsonb,jsonb) to authenticated;
