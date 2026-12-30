-- Disable central operations and admission before restoring earlier frontend. Retain history.
begin;
select pg_advisory_xact_lock(2026122919);
update eoh_admin_v3_appointments_private.release_control set enabled=false where singleton;
revoke execute on function public.eoh_admin_v3_appointments_snapshot(),public.eoh_admin_v3_appointments_change(text,text,uuid,boolean,integer,uuid,text,uuid),public.eoh_admin_v3_salkim_submit(uuid,text,text,uuid,text,uuid,integer,uuid),public.eoh_admin_v3_salkim_decide(uuid,text,text,uuid) from public,anon,authenticated;
revoke execute on function eoh_admin_v3_appointments_private.snapshot(),eoh_admin_v3_appointments_private.central_change(text,text,uuid,boolean,integer,uuid,text,uuid),eoh_admin_v3_appointments_private.submit(uuid,text,text,uuid,text,uuid,integer,uuid),eoh_admin_v3_appointments_private.decide(uuid,text,text,uuid) from public,anon,authenticated;
commit;
