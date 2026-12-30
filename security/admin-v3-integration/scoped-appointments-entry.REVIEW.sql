-- REVIEW ONLY; install only after the required-MFA session helper is verified.
-- Shared authoritative catalog/department registry for the subsequent central Salkim contract.
-- No identities are seeded. Feature disabled until the full operational contract is installed and accepted.
begin;
create schema eoh_admin_v3_appointments_private;
revoke all on schema eoh_admin_v3_appointments_private from public,anon,authenticated;
grant usage on schema eoh_admin_v3_appointments_private to authenticated;
create table eoh_admin_v3_appointments_private.department_catalog(
 code text primary key, label text not null, areas text[] not null, assignable boolean not null default true,
 check(code~'^[a-z_]+$'),check(cardinality(areas)>0),check(length(label) between 1 and 100)
);
insert into eoh_admin_v3_appointments_private.department_catalog(code,label,areas,assignable) values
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
alter table eoh_admin_v3_appointments_private.department_catalog enable row level security;

create table eoh_admin_v3_appointments_private.department_admins(
 department text not null references eoh_admin_v3_appointments_private.department_catalog(code),
 actor uuid not null references auth.users(id), active boolean not null default false,
 version integer not null default 1 check(version>0), primary key(department,actor)
);
create unique index eoh_admin_v3_one_active_department on eoh_admin_v3_appointments_private.department_admins(actor) where active;
create table eoh_admin_v3_appointments_private.release_control(
 singleton boolean primary key default true check(singleton), enabled boolean not null default false
);
insert into eoh_admin_v3_appointments_private.release_control(singleton,enabled) values(true,false);
alter table eoh_admin_v3_appointments_private.department_admins enable row level security;
alter table eoh_admin_v3_appointments_private.release_control enable row level security;
revoke all on all tables in schema eoh_admin_v3_appointments_private from public,anon,authenticated;

create function eoh_admin_v3_appointments_private.feature_ready() returns boolean
language sql stable set search_path='' as $scope$
 select coalesce((select enabled from eoh_admin_v3_appointments_private.release_control where singleton),false)
  and to_regprocedure('public.eoh_admin_v3_appointments_snapshot()') is not null
  and to_regprocedure('public.eoh_admin_v3_appointments_change(text,text,uuid,boolean,integer,uuid,text,uuid)') is not null
  and to_regprocedure('public.eoh_admin_v3_salkim_submit(uuid,text,text,uuid,text,uuid,integer,uuid)') is not null
  and to_regprocedure('public.eoh_admin_v3_salkim_decide(uuid,text,text,uuid)') is not null
$scope$;
create function eoh_admin_v3_appointments_private.valid_identity(p_actor uuid) returns boolean
language sql stable set search_path='' as $scope$
 select exists(select 1 from auth.users u where u.id=p_actor and u.deleted_at is null
  and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
  and (u.banned_until is null or u.banned_until<=now()))
$scope$;
create function eoh_admin_v3_appointments_private.super_admin(p_actor uuid) returns boolean
language sql stable set search_path='' as $scope$
 select eoh_admin_v3_appointments_private.valid_identity(p_actor) and exists(
  select 1 from public.admin_user_roles a join public.admin_roles r on r.id=a.role_id
  where a.user_id=p_actor and r.slug='super_admin')
$scope$;
create function eoh_admin_v3_appointments_private.department_admin(p_actor uuid,p_department text) returns boolean
language sql stable set search_path='' as $scope$
 select eoh_admin_v3_appointments_private.valid_identity(p_actor)
  and not eoh_admin_v3_appointments_private.super_admin(p_actor)
  and exists(select 1 from eoh_admin_v3_appointments_private.department_admins a
   join eoh_admin_v3_appointments_private.department_catalog d on d.code=a.department
   where a.actor=p_actor and a.department=p_department and a.active and d.assignable)
$scope$;
create function eoh_admin_v3_appointments_private.has_department(p_actor uuid) returns boolean
language sql stable set search_path='' as $scope$
 select exists(select 1 from eoh_admin_v3_appointments_private.department_admins a
 where a.actor=p_actor and eoh_admin_v3_appointments_private.department_admin(p_actor,a.department))
$scope$;
create function eoh_admin_v3_appointments_private.access_state() returns jsonb
language sql stable security definer set search_path='' as $scope$
 select jsonb_build_object('contract',1,'actor',auth.uid(),'workspace','appointments',
  'eligible',q.eligible,'authorized',q.eligible and eoh_admin_v3_auth_private.session_actor(true) is not null)
 from (select eoh_admin_v3_appointments_private.feature_ready() and
  eoh_admin_v3_appointments_private.has_department(eoh_admin_v3_auth_private.session_actor(false)) as eligible) q
$scope$;
create function eoh_admin_v3_appointments_private.capability() returns jsonb
language sql stable security definer set search_path='' as $scope$
 select jsonb_build_object('contract',1,'actor',auth.uid(),'enabled',q.role is not null,'role',q.role)
 from (select case when not eoh_admin_v3_appointments_private.feature_ready() then null
  when eoh_admin_v3_appointments_private.super_admin(eoh_admin_v3_auth_private.session_actor(true)) then 'super_admin'
  when eoh_admin_v3_appointments_private.has_department(eoh_admin_v3_auth_private.session_actor(true)) then 'department_admin'
  else null end as role) q
$scope$;
revoke all on all functions in schema eoh_admin_v3_appointments_private from public,anon,authenticated;
grant execute on function eoh_admin_v3_appointments_private.access_state(),eoh_admin_v3_appointments_private.capability() to authenticated;
create function public.eoh_admin_v3_appointments_access_state() returns jsonb language sql stable security invoker set search_path='' as $scope$
 select eoh_admin_v3_appointments_private.access_state()
$scope$;
create function public.eoh_admin_v3_appointments_capability() returns jsonb language sql stable security invoker set search_path='' as $scope$
 select eoh_admin_v3_appointments_private.capability()
$scope$;
revoke all on function public.eoh_admin_v3_appointments_access_state(),public.eoh_admin_v3_appointments_capability() from public,anon,authenticated;
grant execute on function public.eoh_admin_v3_appointments_access_state(),public.eoh_admin_v3_appointments_capability() to authenticated;
commit;
