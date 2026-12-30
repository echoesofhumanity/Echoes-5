-- Disable scope admission and capability without losing department history.
-- Leave the legacy MFA entry unchanged. No direct app-role access is restored.
begin;
update eoh_admin_v3_appointments_private.release_control set enabled=false where singleton;
revoke execute on function public.eoh_admin_v3_appointments_access_state(),public.eoh_admin_v3_appointments_capability() from public,anon,authenticated;
revoke execute on function eoh_admin_v3_appointments_private.access_state(),eoh_admin_v3_appointments_private.capability() from public,anon,authenticated;
revoke usage on schema eoh_admin_v3_appointments_private from public,anon,authenticated;
commit;
