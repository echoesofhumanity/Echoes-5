-- Disable operational workflows; retain all history and canonical Salkım records.
begin;
select pg_advisory_xact_lock(2026122919);
update eoh_admin_v3_volunteers_private.release_control set enabled=false,intake_open=false where singleton;
revoke execute on function public.eoh_admin_v3_volunteers_access_state(),public.eoh_admin_v3_volunteers_snapshot(text,uuid),public.eoh_admin_v3_volunteers_change(text,text,uuid,integer,uuid,jsonb,uuid) from public,anon,authenticated;
revoke execute on function eoh_admin_v3_volunteers_private.access_state(),eoh_admin_v3_volunteers_private.snapshot(text,uuid),eoh_admin_v3_volunteers_private.change(text,text,uuid,integer,uuid,jsonb,uuid) from public,anon,authenticated;
create or replace function eoh_admin_v3_appointments_private.snapshot() returns jsonb
language sql stable security definer set search_path='' as $$select eoh_admin_v3_appointments_private.snapshot_core(eoh_admin_v3_appointments_private.authorized_actor(auth.uid()))$$;
commit;
