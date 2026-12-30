-- REVIEW ONLY: reverse API availability after reverting frontend; retain audit.
-- Verified baseline had authenticated SELECT/INSERT, no UPDATE or DELETE.
-- Do not restore TRUNCATE or create a new broad DELETE grant.
begin;
revoke execute on function public.eoh_admin_v3_set_operational_roles(uuid,uuid[],uuid[],text) from public,anon,authenticated;
revoke execute on function eoh_admin_v3_roles_private.set_operational_roles(uuid,uuid[],uuid[],text) from public,anon,authenticated;
revoke usage on schema eoh_admin_v3_roles_private from public,anon,authenticated;
grant insert on public.admin_user_roles to authenticated;
commit;
