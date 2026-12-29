-- STAGING ONLY. Restore previous entry points; refuses to delete any appointment/test record.
-- Run in one transaction after checking target and confirming no later dependent integrations.
do $$begin
 if exists(select 1 from eoh_stage_salkim_approval_private.department_admins)
 or exists(select 1 from eoh_stage_salkim_approval_private.candidates)
 or exists(select 1 from eoh_stage_salkim_approval_private.proposals)
 or exists(select 1 from eoh_stage_salkim_approval_private.clusters)
 or exists(select 1 from eoh_stage_salkim_approval_private.central_audit)
 then raise exception 'central appointment data exists: preserve it and plan rollback separately';end if;
end$$;
CREATE OR REPLACE FUNCTION public.eoh_stage_delegation_change(p_op text, p_target uuid, p_request uuid, p_expected jsonb, p_value jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$select eoh_stage_delegation_private.change(p_op,p_target,p_request,p_expected,p_value)$function$;

CREATE OR REPLACE FUNCTION public.eoh_stage_module_delegation_change(p_module text, p_target uuid, p_request uuid, p_expected jsonb, p_value jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$select eoh_stage_delegation_private.module_change(p_module,p_target,p_request,p_expected,p_value)$function$;

CREATE OR REPLACE FUNCTION public.eoh_stage_section_admin_change(p_family text, p_target uuid, p_request uuid, p_expected jsonb, p_value jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$select eoh_stage_section_private.admin_change(p_family,p_target,p_request,p_expected,p_value)$function$;

CREATE OR REPLACE FUNCTION public.eoh_stage_volunteers_change(p_op text, p_id uuid, p_expected integer, p_request uuid, p_data jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$
 select eoh_stage_volunteers_private.change(p_op,p_id,p_expected,p_request,p_data)
$function$;
grant execute on function eoh_stage_delegation_private.change(text,uuid,uuid,jsonb,jsonb) to authenticated;
grant execute on function eoh_stage_delegation_private.module_change(text,uuid,uuid,jsonb,jsonb) to authenticated;
grant execute on function eoh_stage_section_private.admin_change(text,uuid,uuid,jsonb,jsonb) to authenticated;
grant execute on function eoh_stage_volunteers_private.change(text,uuid,integer,uuid,jsonb) to authenticated;
drop function public.eoh_stage_salkim_submit(uuid,text,text,uuid,text,uuid,integer),
 public.eoh_stage_salkim_decide(uuid,text,text),public.eoh_stage_salkim_snapshot(),public.eoh_stage_salkim_access(text,uuid),
 public.eoh_stage_admin_mfa_state(),public.eoh_stage_central_appointment_change(text,text,uuid,boolean,integer,uuid,text) restrict;
drop function eoh_stage_salkim_approval_private.eligible_identity(uuid),eoh_stage_salkim_approval_private.super_admin(uuid),
 eoh_stage_salkim_approval_private.department_admin(uuid,text),eoh_stage_salkim_approval_private.candidate(uuid,text),
 eoh_stage_salkim_approval_private.aal2_actor(),eoh_stage_salkim_approval_private.submit_core(uuid,uuid,text,text,uuid,text,uuid,integer),
 eoh_stage_salkim_approval_private.decide_core(uuid,uuid,text,text),eoh_stage_salkim_approval_private.access_core(uuid,text,uuid),
 eoh_stage_salkim_approval_private.snapshot_core(uuid),eoh_stage_salkim_approval_private.submit(uuid,text,text,uuid,text,uuid,integer),
 eoh_stage_salkim_approval_private.decide(uuid,text,text),eoh_stage_salkim_approval_private.snapshot(),
 eoh_stage_salkim_approval_private.access(text,uuid),eoh_stage_salkim_approval_private.mfa_state(),
 eoh_stage_salkim_approval_private.legacy_scope_change(text,uuid,uuid,jsonb,jsonb),eoh_stage_salkim_approval_private.legacy_volunteer_change(text,uuid,integer,uuid,jsonb),
 eoh_stage_salkim_approval_private.central_state(text,text,uuid),eoh_stage_salkim_approval_private.central_change_core(uuid,text,text,uuid,boolean,integer,uuid,text),
 eoh_stage_salkim_approval_private.central_snapshot_core(uuid),eoh_stage_salkim_approval_private.central_change(text,text,uuid,boolean,integer,uuid,text),
 eoh_stage_salkim_approval_private.legacy_module_change(text,uuid,uuid,jsonb,jsonb),eoh_stage_salkim_approval_private.legacy_section_change(text,uuid,uuid,jsonb,jsonb) restrict;
drop table eoh_stage_salkim_approval_private.clusters,eoh_stage_salkim_approval_private.proposals,
 eoh_stage_salkim_approval_private.department_admins,eoh_stage_salkim_approval_private.candidates,
 eoh_stage_salkim_approval_private.central_audit,eoh_stage_salkim_approval_private.department_catalog restrict;
drop schema eoh_stage_salkim_approval_private restrict;
