-- Synthetic rehearsal: no actual account, token, role assignment or content.
-- Execute only in isolated staging. Every object and row is rolled back.
begin;
create schema eoh_mfa_enforcement_probe_20261230;
create table eoh_mfa_enforcement_probe_20261230.factors(id uuid primary key, user_id uuid not null, factor_type text not null, status text not null);
create table eoh_mfa_enforcement_probe_20261230.sessions(id uuid primary key,user_id uuid not null,factor_id uuid,aal text not null,not_after timestamptz);
create table eoh_mfa_enforcement_probe_20261230.roles(user_id uuid primary key,admin boolean not null,editor boolean not null);
create table eoh_mfa_enforcement_probe_20261230.items(id int primary key,owner uuid not null,published boolean not null,value text not null);
insert into eoh_mfa_enforcement_probe_20261230.roles values
 ('10000000-0000-0000-0000-000000000001',true,true),
 ('10000000-0000-0000-0000-000000000002',false,false),
 ('10000000-0000-0000-0000-000000000003',false,true);
insert into eoh_mfa_enforcement_probe_20261230.factors values
 ('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','totp','verified'),
 ('20000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000002','totp','verified'),
 ('20000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000001','totp','unverified'),
 ('20000000-0000-0000-0000-000000000004','10000000-0000-0000-0000-000000000003','totp','verified');
insert into eoh_mfa_enforcement_probe_20261230.sessions values
 ('30000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','aal2',now()+interval '30 minutes'),
 ('30000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000002','aal2',null),
 ('30000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','aal1',null),
 ('30000000-0000-0000-0000-000000000004','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','aal2',now()-interval '1 minute'),
 ('30000000-0000-0000-0000-000000000005','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000003','aal2',null),
 ('30000000-0000-0000-0000-000000000006','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000002','aal2',null),
 ('30000000-0000-0000-0000-000000000007','10000000-0000-0000-0000-000000000003','20000000-0000-0000-0000-000000000004','aal2',null);
insert into eoh_mfa_enforcement_probe_20261230.items values
 (1,'10000000-0000-0000-0000-000000000002',true,'public'),
 (2,'10000000-0000-0000-0000-000000000002',false,'private');
create table eoh_mfa_enforcement_probe_20261230.admin_roles(id int primary key,slug text);
create table eoh_mfa_enforcement_probe_20261230.admin_user_roles(user_id uuid,role_id int);
create table eoh_mfa_enforcement_probe_20261230.admin_permissions(id int primary key,slug text);
create table eoh_mfa_enforcement_probe_20261230.admin_role_permissions(role_id int,permission_id int);
create table eoh_mfa_enforcement_probe_20261230.creator_editor_members(user_id uuid,active boolean);
insert into eoh_mfa_enforcement_probe_20261230.admin_roles values(1,'super_admin'),(2,'content_admin');
insert into eoh_mfa_enforcement_probe_20261230.admin_user_roles values('10000000-0000-0000-0000-000000000001',1);
insert into eoh_mfa_enforcement_probe_20261230.admin_permissions values(1,'edit');
insert into eoh_mfa_enforcement_probe_20261230.admin_role_permissions values(1,1);
insert into eoh_mfa_enforcement_probe_20261230.creator_editor_members values('10000000-0000-0000-0000-000000000003',true);
revoke all on schema eoh_mfa_enforcement_probe_20261230 from public,anon,authenticated;
grant usage on schema eoh_mfa_enforcement_probe_20261230 to authenticated;
create function eoh_mfa_enforcement_probe_20261230.session_actor(require_mfa boolean) returns uuid
language sql stable security definer set search_path='' as $gate$
 select s.user_id
 from eoh_mfa_enforcement_probe_20261230.sessions s
 where (select auth.jwt()->>'role')='authenticated'
 and (select auth.jwt()->>'is_anonymous') is distinct from 'true'
 and s.user_id=(select auth.uid())
 and s.id=case when (select auth.jwt()->>'session_id') ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then (select auth.jwt()->>'session_id')::uuid end
 and (s.not_after is null or s.not_after>now())
 and (not require_mfa or ( (select auth.jwt()->>'aal')='aal2' and s.aal::text='aal2' and exists
 (select 1 from eoh_mfa_enforcement_probe_20261230.factors f where f.id=s.factor_id and f.user_id=s.user_id and f.factor_type::text='totp' and f.status::text='verified')))
$gate$;
revoke all on function eoh_mfa_enforcement_probe_20261230.session_actor(boolean) from public,anon,authenticated;
create function eoh_mfa_enforcement_probe_20261230.live_totp() returns boolean
language sql stable security definer set search_path='' as $gate$
 select eoh_mfa_enforcement_probe_20261230.session_actor(true) is not null
$gate$;
revoke all on function eoh_mfa_enforcement_probe_20261230.live_totp() from public,anon,authenticated;
grant execute on function eoh_mfa_enforcement_probe_20261230.live_totp() to authenticated;
create function eoh_mfa_enforcement_probe_20261230.access_state() returns jsonb
language sql stable security definer set search_path='' as $gate$
 select jsonb_build_object('contract',1,'actor',auth.uid(),'eligible',x.eligible,'authorized',x.eligible and eoh_mfa_enforcement_probe_20261230.live_totp())
 from (select exists(select 1 from eoh_mfa_enforcement_probe_20261230.admin_user_roles ur join eoh_mfa_enforcement_probe_20261230.admin_roles r on r.id=ur.role_id where ur.user_id=eoh_mfa_enforcement_probe_20261230.session_actor(false)) as eligible) x
$gate$;
revoke all on function eoh_mfa_enforcement_probe_20261230.access_state() from public,anon,authenticated;
grant execute on function eoh_mfa_enforcement_probe_20261230.access_state() to authenticated;
create function eoh_mfa_enforcement_probe_20261230.eoh_admin_v3_access_state() returns jsonb
language sql stable security invoker set search_path='' as $gate$select eoh_mfa_enforcement_probe_20261230.access_state()$gate$;
revoke all on function eoh_mfa_enforcement_probe_20261230.eoh_admin_v3_access_state() from public,anon,authenticated;
grant execute on function eoh_mfa_enforcement_probe_20261230.eoh_admin_v3_access_state() to authenticated;
CREATE OR REPLACE FUNCTION eoh_mfa_enforcement_probe_20261230.has_admin_permission(permission_slug text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
    select eoh_mfa_enforcement_probe_20261230.live_totp() and exists (
        select 1
        from eoh_mfa_enforcement_probe_20261230.admin_user_roles aur
        join eoh_mfa_enforcement_probe_20261230.admin_roles ar
            on ar.id = aur.role_id
        join eoh_mfa_enforcement_probe_20261230.admin_role_permissions arp
            on arp.role_id = ar.id
        join eoh_mfa_enforcement_probe_20261230.admin_permissions ap
            on ap.id = arp.permission_id
        where aur.user_id = auth.uid()
          and ap.slug = permission_slug
    );
$function$;
CREATE OR REPLACE FUNCTION eoh_mfa_enforcement_probe_20261230.is_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
    select eoh_mfa_enforcement_probe_20261230.live_totp() and exists (
        select 1
        from eoh_mfa_enforcement_probe_20261230.admin_user_roles aur
        join eoh_mfa_enforcement_probe_20261230.admin_roles ar
          on ar.id = aur.role_id
        where aur.user_id = auth.uid()
    );
$function$;
CREATE OR REPLACE FUNCTION eoh_mfa_enforcement_probe_20261230.is_super_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
    select eoh_mfa_enforcement_probe_20261230.live_totp() and exists (
        select 1
        from eoh_mfa_enforcement_probe_20261230.admin_user_roles ur
        join eoh_mfa_enforcement_probe_20261230.admin_roles r on r.id = ur.role_id
        where ur.user_id = auth.uid()
          and r.slug = 'super_admin'
    );
$function$;
create function eoh_mfa_enforcement_probe_20261230.editor_state() returns jsonb
language sql stable security definer set search_path='' as $gate$
 select jsonb_build_object('contract',1,'actor',auth.uid(),'eligible',x.eligible,'authorized',x.eligible and eoh_mfa_enforcement_probe_20261230.live_totp())
 from (select exists(select 1 from eoh_mfa_enforcement_probe_20261230.creator_editor_members e where e.user_id=eoh_mfa_enforcement_probe_20261230.session_actor(false) and e.active) as eligible) x
$gate$;
revoke all on function eoh_mfa_enforcement_probe_20261230.editor_state() from public,anon,authenticated;
grant execute on function eoh_mfa_enforcement_probe_20261230.editor_state() to authenticated;
create function eoh_mfa_enforcement_probe_20261230.eoh_creator_editor_mfa_state() returns jsonb language sql stable security invoker set search_path='' as $gate$select eoh_mfa_enforcement_probe_20261230.editor_state()$gate$;
revoke all on function eoh_mfa_enforcement_probe_20261230.eoh_creator_editor_mfa_state() from public,anon,authenticated;
grant execute on function eoh_mfa_enforcement_probe_20261230.eoh_creator_editor_mfa_state() to authenticated;

set local role authenticated;
do $test$ declare r record;a jsonb;e jsonb;begin
for r in select * from (values
('admin AAL1','10000000-0000-0000-0000-000000000001','aal1','30000000-0000-0000-0000-000000000001',true,false,false,false),
('admin AAL2','10000000-0000-0000-0000-000000000001','aal2','30000000-0000-0000-0000-000000000001',true,true,false,false),
('expired admin','10000000-0000-0000-0000-000000000001','aal2','30000000-0000-0000-0000-000000000004',false,false,false,false),
('foreign factor','10000000-0000-0000-0000-000000000001','aal2','30000000-0000-0000-0000-000000000006',true,false,false,false),
('unverified factor','10000000-0000-0000-0000-000000000001','aal2','30000000-0000-0000-0000-000000000005',true,false,false,false),
('missing session','10000000-0000-0000-0000-000000000001','aal2','30000000-0000-0000-0000-000000000099',false,false,false,false),
('ordinary user','10000000-0000-0000-0000-000000000002','aal2','30000000-0000-0000-0000-000000000002',false,false,false,false),
('editor-only AAL2','10000000-0000-0000-0000-000000000003','aal2','30000000-0000-0000-0000-000000000007',false,false,true,true),
('editor-only AAL1','10000000-0000-0000-0000-000000000003','aal1','30000000-0000-0000-0000-000000000007',false,false,true,false),
('malformed session','10000000-0000-0000-0000-000000000001','aal2','invalid',false,false,false,false)
) as t(label,actor,aal,sid,eligible,authorized,ed_eligible,ed_authorized)
loop
perform set_config('request.jwt.claims',jsonb_build_object('sub',r.actor,'role','authenticated','aal',r.aal,'session_id',r.sid,'is_anonymous',false)::text,true);
a:=eoh_mfa_enforcement_probe_20261230.eoh_admin_v3_access_state();e:=eoh_mfa_enforcement_probe_20261230.eoh_creator_editor_mfa_state();
if (a->>'eligible')::boolean is distinct from r.eligible or (a->>'authorized')::boolean is distinct from r.authorized or (e->>'eligible')::boolean is distinct from r.ed_eligible or (e->>'authorized')::boolean is distinct from r.ed_authorized or eoh_mfa_enforcement_probe_20261230.is_admin() is distinct from r.authorized or eoh_mfa_enforcement_probe_20261230.is_super_admin() is distinct from r.authorized or eoh_mfa_enforcement_probe_20261230.has_admin_permission('edit') is distinct from r.authorized then raise exception 'failed %',r.label;end if;
end loop;
end $test$;
reset role;
select 'CANDIDATE_CORE_PASS' as result,10 as scenarios;
rollback;
