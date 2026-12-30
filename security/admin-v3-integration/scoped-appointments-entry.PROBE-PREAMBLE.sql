-- Synthetic fixture namespace; no real users or live schemas.
begin;
create schema eoh_scope_probe_20261230;
revoke all on schema eoh_scope_probe_20261230 from public;
grant usage on schema eoh_scope_probe_20261230 to authenticated,anon;
create table eoh_scope_probe_20261230.users(id uuid primary key, deleted_at timestamptz, email_confirmed_at timestamptz, is_anonymous boolean, banned_until timestamptz);
create table eoh_scope_probe_20261230.admin_roles(id uuid primary key,slug text not null);
create table eoh_scope_probe_20261230.admin_user_roles(user_id uuid,role_id uuid);
create function eoh_scope_probe_20261230.uid() returns uuid language sql stable set search_path='' as $f$
 select nullif(current_setting('eoh_test.actor',true),'')::uuid
$f$;
create function eoh_scope_probe_20261230.session_actor(require_mfa boolean) returns uuid language sql stable set search_path='' as $f$
 select case when current_setting('eoh_test.live',true)='yes' and (not require_mfa or
 (current_setting('eoh_test.aal',true)='aal2' and current_setting('eoh_test.factor',true)='verified')) then eoh_scope_probe_20261230.uid() else null end
$f$;
insert into eoh_scope_probe_20261230.users 
select ('10000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid,null,case when n=7 then null else now() end,false,case when n=6 then now()+interval '1 day' else null end from generate_series(1,8) n;
insert into eoh_scope_probe_20261230.admin_roles values('20000000-0000-0000-0000-000000000001','super_admin');
insert into eoh_scope_probe_20261230.admin_user_roles values('10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001');
