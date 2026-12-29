-- STAGING ONLY. Apply only after central appointments; no real grants or records seeded.
-- Install on an empty central-cluster registry. Existing legacy rows and legacy volunteer roles are preserved.
do $$begin
 if exists(select 1 from eoh_stage_salkim_approval_private.clusters) then raise exception 'existing central clusters require a reviewed backfill';end if;
end$$;
alter table eoh_stage_volunteers_private.clusters
 add column central_id uuid unique references eoh_stage_salkim_approval_private.clusters(id) on delete restrict,
 add constraint clusters_central_identity check(central_id is null or central_id=id);
-- Operational actor identity and legacy/global role are different things. An approved scoped leader must
-- not acquire a global volunteer role just to satisfy a foreign key. Original actor checks still apply.
alter table eoh_stage_volunteers_private.clusters drop constraint clusters_lead_fkey, add constraint clusters_lead_fkey foreign key(lead) references auth.users(id);
alter table eoh_stage_volunteers_private.events drop constraint events_actor_fkey, add constraint events_actor_fkey foreign key(actor) references auth.users(id);
alter table eoh_stage_volunteers_private.requests drop constraint requests_actor_fkey, add constraint requests_actor_fkey foreign key(actor) references auth.users(id);
alter table eoh_stage_volunteers_private.documents drop constraint documents_uploader_fkey, add constraint documents_uploader_fkey foreign key(uploader) references auth.users(id);

-- Projection uses the canonical UUID. No copy of memberships, tasks or notices is created on handoff.
-- The legacy broad functional area is only a display/validation mapping, never an authority scope.
create function eoh_stage_salkim_approval_private.project_volunteer_cluster() returns trigger
language plpgsql security definer set search_path='' as $$
declare area_code text;
begin
 perform pg_advisory_xact_lock(2026122005);
 area_code:=case new.department when 'academy' then 'education'
 when 'media' then 'media' when 'radio' then 'media' when 'tv' then 'media' when 'social' then 'media'
 when 'digital_economy' then 'technology' when 'nexus' then 'technology'
 when 'library' then 'research' when 'literature' then 'research' else 'community' end;
 if tg_op='INSERT' then
  if (select count(*) from eoh_stage_volunteers_private.clusters where central_id is not null)>=120 then raise exception 'staging central cluster limit';end if;
  insert into eoh_stage_volunteers_private.clusters(id,central_id,title,area,lead,state,version)
  values(new.id,new.id,new.title,area_code,new.leader,case when new.active then 'active' else 'archived' end,new.version);
 else
  if (old.id,old.department,old.title) is distinct from (new.id,new.department,new.title) then raise exception 'central cluster identity immutable';end if;
  update eoh_stage_volunteers_private.clusters set lead=new.leader,state=case when new.active then 'active' else 'archived' end,version=new.version
  where id=new.id and central_id=new.id and lead=old.leader and version=old.version;
  if not found then raise exception 'central projection mismatch; no partial change';end if;
 end if;
 return new;
end$$;
revoke all on function eoh_stage_salkim_approval_private.project_volunteer_cluster() from public,anon,authenticated;
create trigger salkim_volunteer_projection after insert or update on eoh_stage_salkim_approval_private.clusters
 for each row execute function eoh_stage_salkim_approval_private.project_volunteer_cluster();

-- Every new-cluster management decision derives from the current approved proposal, active candidate,
-- active canonical/projection status, exact leader and live AAL2/TOTP session. No claim-only or global lead bypass.
create function eoh_stage_volunteers_private.central_manages(c uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce((eoh_stage_salkim_approval_private.mfa_state()->>'authorized')::boolean,false)
 and exists(select 1 from eoh_stage_volunteers_private.clusters v
 join eoh_stage_salkim_approval_private.clusters x on x.id=v.central_id
 where v.id=c and v.central_id=c and v.state='active' and v.lead=auth.uid() and v.version=x.version and x.active
 and eoh_stage_salkim_approval_private.access_core(auth.uid(),x.department,x.id))
$$;
revoke all on function eoh_stage_volunteers_private.central_manages(uuid) from public,anon,authenticated;
create or replace function eoh_stage_volunteers_private.actor_role() returns text
language sql stable security definer set search_path='' as $$
 select coalesce((select role from eoh_stage_volunteers_private.roles where user_id=auth.uid() and active and synthetic_only),
 case when exists(select 1 from eoh_stage_volunteers_private.clusters v where v.central_id is not null and v.lead=auth.uid() and eoh_stage_volunteers_private.central_manages(v.id)) then 'lead' end)
$$;
create or replace function eoh_stage_volunteers_private.manages(c uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce((select case when v.central_id is not null then eoh_stage_volunteers_private.central_manages(v.id)
 else exists(select 1 from eoh_stage_volunteers_private.roles r where r.user_id=auth.uid() and r.active and r.synthetic_only
 and (r.role='coordinator' or (r.role='lead' and v.lead=auth.uid() and v.state='active'))) end
 from eoh_stage_volunteers_private.clusters v where v.id=c),false)
$$;
-- Preserve the old applicant route, with no MFA requirement for its own ordinary membership/work.
-- Only a true scoped manager gets central operational records. Legacy coordinators never inherit that access.
create function eoh_stage_volunteers_private.scope_visible(c uuid,p_scoped boolean,p_role text) returns boolean
language SQL stable set search_path='' as $$
 select exists(select 1 from eoh_stage_volunteers_private.clusters v where v.id=c and
 (v.central_id is null or p_scoped or p_role is distinct from 'coordinator'))
$$;
revoke all on function eoh_stage_volunteers_private.scope_visible(uuid,boolean,text) from public,anon,authenticated;

create function eoh_stage_volunteers_private.snapshot_for(p_scoped boolean) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid(); r text:=eoh_stage_volunteers_private.actor_role(); result jsonb;
begin
 if me is null or r is null then raise exception 'P05 denied' using errcode='42501';end if;
 select jsonb_build_object(
 'actor',me,'role',r,
 'leads',case when r='coordinator' then coalesce((select jsonb_agg(user_id order by user_id) from eoh_stage_volunteers_private.roles where role='lead' and active and synthetic_only),'[]'::jsonb) else '[]'::jsonb end,
 'clusters',coalesce((select jsonb_agg((case when eoh_stage_volunteers_private.manages(c.id) then to_jsonb(c)-'central_id' else to_jsonb(c)-'central_id'-'lead' end)
 ||case when p_scoped then jsonb_build_object('managed',eoh_stage_volunteers_private.manages(c.id),'department',x.department) else '{}'::jsonb end order by c.created_at,c.id)
 from eoh_stage_volunteers_private.clusters c left join eoh_stage_salkim_approval_private.clusters x on x.id=c.central_id
 where eoh_stage_volunteers_private.scope_visible(c.id,p_scoped,r) and ((c.central_id is null and (c.state='active' or r='coordinator'))
 or (c.central_id is not null and c.state='active' and (r='applicant' or eoh_stage_volunteers_private.manages(c.id))))),'[]'::jsonb),
 'applications',coalesce((select jsonb_agg(to_jsonb(a) order by a.created_at,a.id) from eoh_stage_volunteers_private.applications a where eoh_stage_volunteers_private.scope_visible(a.cluster,p_scoped,r) and (a.actor=me or (a.state<>'draft' and eoh_stage_volunteers_private.manages(a.cluster)))),'[]'::jsonb),
 'members',coalesce((select jsonb_agg(to_jsonb(m) order by m.id) from eoh_stage_volunteers_private.memberships m where eoh_stage_volunteers_private.scope_visible(m.cluster,p_scoped,r) and (m.actor=me or eoh_stage_volunteers_private.manages(m.cluster))),'[]'::jsonb),
 'tasks',coalesce((select jsonb_agg(to_jsonb(t) order by t.id) from eoh_stage_volunteers_private.tasks t where eoh_stage_volunteers_private.scope_visible(t.cluster,p_scoped,r) and (eoh_stage_volunteers_private.manages(t.cluster) or (t.assignee=me and eoh_stage_volunteers_private.member_active(t.cluster,me)))),'[]'::jsonb),
 'notices',coalesce((select jsonb_agg(to_jsonb(n) order by n.id) from eoh_stage_volunteers_private.notices n where eoh_stage_volunteers_private.scope_visible(n.cluster,p_scoped,r) and (eoh_stage_volunteers_private.manages(n.cluster) or (n.state='published' and eoh_stage_volunteers_private.member_active(n.cluster,me)))),'[]'::jsonb),
 'docs',coalesce((select jsonb_agg(case when eoh_stage_volunteers_private.manages(d.cluster) then to_jsonb(d) else to_jsonb(d)-'path'-'uploader'-'sha256'-'expires_at' end order by d.id) from eoh_stage_volunteers_private.documents d where eoh_stage_volunteers_private.scope_visible(d.cluster,p_scoped,r) and (eoh_stage_volunteers_private.manages(d.cluster) or (d.state='published' and eoh_stage_volunteers_private.member_active(d.cluster,me)))),'[]'::jsonb),
 'events',coalesce((select jsonb_agg(to_jsonb(e) order by e.happened_at,e.id) from eoh_stage_volunteers_private.events e where eoh_stage_volunteers_private.scope_visible(e.cluster,p_scoped,r) and (e.actor=me or (eoh_stage_volunteers_private.manages(e.cluster) and not exists(select 1 from eoh_stage_volunteers_private.applications a where a.id=e.record_id and a.state='draft')))),'[]'::jsonb)
 ) into result;
 return result;
end$$;
revoke all on function eoh_stage_volunteers_private.snapshot_for(boolean) from public,anon,authenticated;
create or replace function eoh_stage_volunteers_private.snapshot() returns jsonb
language sql stable security definer set search_path='' as $$select eoh_stage_volunteers_private.snapshot_for(false)$$;
create function eoh_stage_volunteers_private.scoped_snapshot() returns jsonb
language sql stable security definer set search_path='' as $$select eoh_stage_volunteers_private.snapshot_for(true)$$;
revoke all on function eoh_stage_volunteers_private.scoped_snapshot() from public,anon,authenticated;
grant execute on function eoh_stage_volunteers_private.scoped_snapshot() to authenticated;
create function public.eoh_stage_volunteers_scoped_snapshot() returns jsonb
language sql stable security invoker set search_path='' as $$select eoh_stage_volunteers_private.scoped_snapshot()$$;
revoke all on function public.eoh_stage_volunteers_scoped_snapshot() from public,anon,authenticated;
grant execute on function public.eoh_stage_volunteers_scoped_snapshot() to authenticated;

-- Serialize central approval/suspension/handoff and existing work mutation in a single lock order.
-- Pre-check scope even on retries, before the old idempotency receipt can be returned.
create or replace function eoh_stage_salkim_approval_private.legacy_volunteer_change(p_op text,p_id uuid,p_expected integer,p_request uuid,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare cid uuid; cl eoh_stage_volunteers_private.clusters; own_action boolean;
begin
 if p_op='cluster.create' then raise exception 'Salkim requires independent proposal approval' using errcode='42501';end if;
 perform pg_advisory_xact_lock(2026122919);
 perform pg_advisory_xact_lock(2026122005);
 cid:=case
 when p_op in ('cluster.archive','application.create','task.create','notice.create','doc.reserve') then p_id
 when p_op like 'application.%' then (select cluster from eoh_stage_volunteers_private.applications where id=p_id)
 when p_op like 'member.%' then (select cluster from eoh_stage_volunteers_private.memberships where id=p_id)
 when p_op like 'task.%' then (select cluster from eoh_stage_volunteers_private.tasks where id=p_id)
 when p_op like 'notice.%' then (select cluster from eoh_stage_volunteers_private.notices where id=p_id)
 when p_op like 'doc.%' then (select cluster from eoh_stage_volunteers_private.documents where id=p_id)
 else null end;
 select * into cl from eoh_stage_volunteers_private.clusters where id=cid;
 if found and cl.central_id is not null then
  if cl.state<>'active' or p_op='cluster.archive' or not exists(select 1 from eoh_stage_salkim_approval_private.clusters x where x.id=cl.central_id and x.active and x.version=cl.version and x.leader=cl.lead) then
   raise exception 'central Salkim inactive or centrally managed' using errcode='42501';end if;
  own_action:=p_op='application.create' or p_op in ('application.save','application.submit','application.withdraw') and exists(select 1 from eoh_stage_volunteers_private.applications a where a.id=p_id and a.actor=auth.uid())
  or p_op in ('task.start','task.finish') and exists(select 1 from eoh_stage_volunteers_private.tasks t where t.id=p_id and t.assignee=auth.uid() and eoh_stage_volunteers_private.member_active(t.cluster,auth.uid()));
  if not coalesce(own_action,false) and not eoh_stage_volunteers_private.central_manages(cid) then raise exception 'central Salkim manager denied' using errcode='42501';end if;
  if own_action and not exists(select 1 from eoh_stage_volunteers_private.roles r where r.user_id=auth.uid() and r.active and r.synthetic_only and r.role='applicant') then raise exception 'applicant denied' using errcode='42501';end if;
  -- No projected leader gains access to PDF bytes through the shared broker; keep separate legacy storage boundary.
  if p_op='task.create' and p_data->>'assignee'=auth.uid()::text then raise exception 'independent task assignment required' using errcode='42501';end if;
  if p_op like 'doc.%' then raise exception 'central Salkim document transfer deferred' using errcode='42501';end if;
 end if;
 return eoh_stage_volunteers_private.change(p_op,p_id,p_expected,p_request,p_data);
end$$;

-- Preserve legacy storage policy while making centralized document transfer deny-by-default until separate acceptance.
create or replace function eoh_stage_volunteers_private.can_upload(p_path text,p_owner text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or p_owner is distinct from auth.uid()::text then return false;end if;
 perform pg_advisory_xact_lock(2026122919);
 perform pg_advisory_xact_lock(2026122005);
 return exists(select 1 from eoh_stage_volunteers_private.documents d join eoh_stage_volunteers_private.clusters c on c.id=d.cluster
 where d.path=p_path and d.uploader=auth.uid() and d.state='reserved' and d.expires_at>clock_timestamp() and c.state='active' and c.central_id is null and eoh_stage_volunteers_private.manages(c.id))
 and not exists(select 1 from storage.objects where bucket_id='eoh-stage-volunteers-synthetic' and name=p_path);
end$$;

-- Central oversight contains only scoped counts, not applicants' details or operational rights.
create function eoh_stage_salkim_approval_private.volunteer_summary(p_cluster uuid) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('linked',exists(select 1 from eoh_stage_volunteers_private.clusters c where c.central_id=p_cluster),
 'pending_applications',(select count(*) from eoh_stage_volunteers_private.applications a where a.cluster=p_cluster and a.state='submitted'),
 'active_members',(select count(*) from eoh_stage_volunteers_private.memberships m where m.cluster=p_cluster and m.state='active'),
 'open_tasks',(select count(*) from eoh_stage_volunteers_private.tasks t where t.cluster=p_cluster and t.state not in ('done','cancelled')),
 'completed_tasks',(select count(*) from eoh_stage_volunteers_private.tasks t where t.cluster=p_cluster and t.state='done'))
$$;
revoke all on function eoh_stage_salkim_approval_private.volunteer_summary(uuid) from public,anon,authenticated;
create or replace function eoh_stage_salkim_approval_private.snapshot() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare me uuid:=eoh_stage_salkim_approval_private.aal2_actor(); j jsonb; augmented jsonb;
begin
 j:=eoh_stage_salkim_approval_private.snapshot_core(me)||jsonb_build_object('central',case when eoh_stage_salkim_approval_private.super_admin(me) then eoh_stage_salkim_approval_private.central_snapshot_core(me) else null end);
 select coalesce(jsonb_agg(v||jsonb_build_object('work',eoh_stage_salkim_approval_private.volunteer_summary((v->>'id')::uuid)) order by v->>'title',v->>'id'),'[]'::jsonb) into augmented from jsonb_array_elements(j->'clusters') v;
 return jsonb_set(j,'{clusters}',augmented);
end$$;
