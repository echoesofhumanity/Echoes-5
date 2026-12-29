-- STAGING ONLY. Data-preserving guard: never reverse when an approved central Salkım or its work exists.
do $$begin
 if exists(select 1 from eoh_stage_salkim_approval_private.clusters) or exists(select 1 from eoh_stage_volunteers_private.clusters where central_id is not null)
 then raise exception 'central projection populated: plan a data-preserving reversal';end if;
end$$;
drop trigger salkim_volunteer_projection on eoh_stage_salkim_approval_private.clusters;
drop function public.eoh_stage_volunteers_scoped_snapshot() restrict;
drop function eoh_stage_volunteers_private.scoped_snapshot() restrict;
CREATE OR REPLACE FUNCTION eoh_stage_volunteers_private.actor_role()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select role from eoh_stage_volunteers_private.roles where user_id=(select auth.uid()) and active and synthetic_only
$function$
;
CREATE OR REPLACE FUNCTION eoh_stage_volunteers_private.can_upload(p_path text, p_owner text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if auth.uid() is null or p_owner is distinct from auth.uid()::text then return false;end if;
 perform pg_advisory_xact_lock(2026122005);
 return exists(select 1 from eoh_stage_volunteers_private.documents d join eoh_stage_volunteers_private.clusters c on c.id=d.cluster
 where d.path=p_path and d.uploader=auth.uid() and d.state='reserved' and d.expires_at>clock_timestamp() and c.state='active' and eoh_stage_volunteers_private.manages(c.id))
 and not exists(select 1 from storage.objects where bucket_id='eoh-stage-volunteers-synthetic' and name=p_path);
end$function$
;
CREATE OR REPLACE FUNCTION eoh_stage_volunteers_private.manages(c uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select coalesce(eoh_stage_volunteers_private.actor_role()='coordinator' or
 (eoh_stage_volunteers_private.actor_role()='lead' and exists(select 1 from eoh_stage_volunteers_private.clusters where id=c and lead=(select auth.uid()) and state='active')),false)
$function$
;
CREATE OR REPLACE FUNCTION eoh_stage_volunteers_private.snapshot()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me uuid:=auth.uid(); role_name text:=eoh_stage_volunteers_private.actor_role(); result jsonb;
begin
 if me is null or role_name is null then raise exception 'P05 denied' using errcode='42501';end if;
 select jsonb_build_object(
 'actor',me,'role',role_name,
 'leads',case when role_name='coordinator' then coalesce((select jsonb_agg(user_id order by user_id) from eoh_stage_volunteers_private.roles where role='lead' and active and synthetic_only),'[]'::jsonb) else '[]'::jsonb end,
 'clusters',coalesce((select jsonb_agg(case when eoh_stage_volunteers_private.manages(c.id) then to_jsonb(c) else to_jsonb(c)-'lead' end order by c.created_at,c.id) from eoh_stage_volunteers_private.clusters c where c.state='active' or role_name='coordinator'),'[]'::jsonb),
 'applications',coalesce((select jsonb_agg(to_jsonb(a) order by a.created_at,a.id) from eoh_stage_volunteers_private.applications a where a.actor=me or (a.state<>'draft' and eoh_stage_volunteers_private.manages(a.cluster))),'[]'::jsonb),
 'members',coalesce((select jsonb_agg(to_jsonb(m) order by m.id) from eoh_stage_volunteers_private.memberships m where m.actor=me or eoh_stage_volunteers_private.manages(m.cluster)),'[]'::jsonb),
 'tasks',coalesce((select jsonb_agg(to_jsonb(t) order by t.id) from eoh_stage_volunteers_private.tasks t where eoh_stage_volunteers_private.manages(t.cluster) or (t.assignee=me and eoh_stage_volunteers_private.member_active(t.cluster,me))),'[]'::jsonb),
 'notices',coalesce((select jsonb_agg(to_jsonb(n) order by n.id) from eoh_stage_volunteers_private.notices n where eoh_stage_volunteers_private.manages(n.cluster) or (n.state='published' and eoh_stage_volunteers_private.member_active(n.cluster,me))),'[]'::jsonb),
 'docs',coalesce((select jsonb_agg(case when eoh_stage_volunteers_private.manages(d.cluster) then to_jsonb(d) else to_jsonb(d)-'path'-'uploader'-'sha256'-'expires_at' end order by d.id) from eoh_stage_volunteers_private.documents d where eoh_stage_volunteers_private.manages(d.cluster) or (d.state='published' and eoh_stage_volunteers_private.member_active(d.cluster,me))),'[]'::jsonb),
 'events',coalesce((select jsonb_agg(to_jsonb(e) order by e.happened_at,e.id) from eoh_stage_volunteers_private.events e where e.actor=me or (eoh_stage_volunteers_private.manages(e.cluster) and not exists(select 1 from eoh_stage_volunteers_private.applications a where a.id=e.record_id and a.state='draft'))),'[]'::jsonb)
 ) into result;
 return result;
end$function$
;
CREATE OR REPLACE FUNCTION eoh_stage_salkim_approval_private.legacy_volunteer_change(p_op text, p_id uuid, p_expected integer, p_request uuid, p_data jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if p_op='cluster.create' then raise exception 'Salkim requires independent proposal approval' using errcode='42501';end if;
 return eoh_stage_volunteers_private.change(p_op,p_id,p_expected,p_request,p_data);
end $function$
;
drop function eoh_stage_volunteers_private.snapshot_for(boolean),eoh_stage_volunteers_private.scope_visible(uuid,boolean,text),eoh_stage_volunteers_private.central_manages(uuid),eoh_stage_salkim_approval_private.project_volunteer_cluster() restrict;
alter table eoh_stage_volunteers_private.clusters drop constraint clusters_lead_fkey,add constraint clusters_lead_fkey foreign key(lead) references eoh_stage_volunteers_private.roles(user_id),drop constraint clusters_central_identity,drop column central_id restrict;
alter table eoh_stage_volunteers_private.events drop constraint events_actor_fkey,add constraint events_actor_fkey foreign key(actor) references eoh_stage_volunteers_private.roles(user_id);
alter table eoh_stage_volunteers_private.requests drop constraint requests_actor_fkey,add constraint requests_actor_fkey foreign key(actor) references eoh_stage_volunteers_private.roles(user_id);
alter table eoh_stage_volunteers_private.documents drop constraint documents_uploader_fkey,add constraint documents_uploader_fkey foreign key(uploader) references eoh_stage_volunteers_private.roles(user_id);
create or replace function eoh_stage_salkim_approval_private.snapshot() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid:=eoh_stage_salkim_approval_private.aal2_actor();
begin
 return eoh_stage_salkim_approval_private.snapshot_core(me)||jsonb_build_object('central',case when eoh_stage_salkim_approval_private.super_admin(me) then eoh_stage_salkim_approval_private.central_snapshot_core(me) else null end);
end $$;
drop function eoh_stage_salkim_approval_private.volunteer_summary(uuid) restrict;
