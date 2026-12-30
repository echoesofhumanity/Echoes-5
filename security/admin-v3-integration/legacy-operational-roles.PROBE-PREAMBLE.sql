-- Test fixture only. No real auth users, credentials, or roles.
begin;
create schema eoh_rr_probe_20261230;
revoke all on schema eoh_rr_probe_20261230 from public;
grant usage on schema eoh_rr_probe_20261230 to authenticated,anon;
create table eoh_rr_probe_20261230.users(id uuid primary key);
create table eoh_rr_probe_20261230.admin_roles(id uuid primary key,slug text not null unique);
create table eoh_rr_probe_20261230.admin_user_roles(user_id uuid references eoh_rr_probe_20261230.users,role_id uuid references eoh_rr_probe_20261230.admin_roles,primary key(user_id,role_id));
create table eoh_rr_probe_20261230.mfa_factors(user_id uuid references eoh_rr_probe_20261230.users,factor_type text,status text);
create function eoh_rr_probe_20261230.session_actor(require_mfa boolean) returns uuid language sql stable set search_path='' as $f$
 select case when not require_mfa or current_setting('eoh_test.aal',true)='aal2' then nullif(current_setting('eoh_test.actor',true),'')::uuid else null end
$f$;
insert into eoh_rr_probe_20261230.users select ('10000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid from generate_series(1,5) n;
insert into eoh_rr_probe_20261230.admin_roles values
('20000000-0000-0000-0000-000000000001','super_admin'),
('20000000-0000-0000-0000-000000000002','content_admin'),
('20000000-0000-0000-0000-000000000003','media_admin');
insert into eoh_rr_probe_20261230.admin_user_roles values
('10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001'),
('10000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000001'),
('10000000-0000-0000-0000-000000000003','20000000-0000-0000-0000-000000000002'),
('10000000-0000-0000-0000-000000000004','20000000-0000-0000-0000-000000000002');
insert into eoh_rr_probe_20261230.mfa_factors values ('10000000-0000-0000-0000-000000000003','totp','verified');
grant select,insert,truncate on eoh_rr_probe_20261230.admin_user_roles to authenticated;
alter table eoh_rr_probe_20261230.admin_user_roles enable row level security;
create policy probe_read on eoh_rr_probe_20261230.admin_user_roles for select to authenticated using(true);
