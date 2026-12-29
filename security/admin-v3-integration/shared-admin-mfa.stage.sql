-- STAGING ONLY. Apply after salkim-approval.stage.sql in the same rollback transaction.
-- No new grants, no credentials, no production policy changes.
create function eoh_stage_salkim_approval_private.mfa_state() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('contract',1,'eligible',coalesce(x.eligible,false),'authorized',coalesce(x.eligible and auth.jwt()->>'aal'='aal2' and x.aal2 and exists(select 1 from auth.mfa_factors f where f.user_id=auth.uid() and f.factor_type::text='totp' and f.status::text='verified'),false))
 from (select eoh_stage_salkim_approval_private.eligible_identity(auth.uid()) and exists(select 1 from auth.sessions s where s.user_id=auth.uid() and s.id::text=auth.jwt()->>'session_id' and (s.not_after is null or s.not_after>now())) as eligible,
 exists(select 1 from auth.sessions s where s.user_id=auth.uid() and s.id::text=auth.jwt()->>'session_id' and s.aal::text='aal2' and (s.not_after is null or s.not_after>now())) as aal2) x
$$;
revoke all on function eoh_stage_salkim_approval_private.mfa_state() from public,anon,authenticated;
grant execute on function eoh_stage_salkim_approval_private.mfa_state() to authenticated;
create function public.eoh_stage_admin_mfa_state() returns jsonb language sql stable security invoker set search_path='' as $$select eoh_stage_salkim_approval_private.mfa_state()$$;
revoke all on function public.eoh_stage_admin_mfa_state() from public,anon,authenticated;
grant execute on function public.eoh_stage_admin_mfa_state() to authenticated;

-- UI projection from the same authority source; explicit department level, no implicit publisher grants.
create or replace function eoh_stage_salkim_approval_private.snapshot_core(me uuid) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('actor',me,
 'role',case when eoh_stage_salkim_approval_private.super_admin(me) then 'super_admin' when exists(select 1 from eoh_stage_salkim_approval_private.department_admins d where eoh_stage_salkim_approval_private.department_admin(me,d.department)) then 'department_admin' else 'none' end,
 'departments',coalesce((select jsonb_agg(distinct d.department) from eoh_stage_salkim_approval_private.department_admins d where eoh_stage_salkim_approval_private.department_admin(me,d.department)),'[]'::jsonb),
 'candidates',coalesce((select jsonb_agg(jsonb_build_object('actor',c.actor,'department',c.department,'label',coalesce(p.alias,'Test account · '||right(c.actor::text,8))) order by c.department,c.actor)
 from eoh_stage_salkim_approval_private.candidates c left join eoh_stage_shared_private.profiles p on p.actor=c.actor
 where c.actor<>me and eoh_stage_salkim_approval_private.candidate(c.actor,c.department) and eoh_stage_salkim_approval_private.department_admin(me,c.department)),'[]'::jsonb),
 'people',coalesce((select jsonb_agg(jsonb_build_object('actor',v.actor,'label',coalesce(pr.alias,'Test account · '||right(v.actor::text,8))) order by v.actor)
 from (select distinct unnest(array[p.proposer,p.proposed_lead,p.reviewer]) as actor from eoh_stage_salkim_approval_private.proposals p
 where eoh_stage_salkim_approval_private.super_admin(me) or eoh_stage_salkim_approval_private.department_admin(me,p.department)) v
 left join eoh_stage_shared_private.profiles pr on pr.actor=v.actor where v.actor is not null),'[]'::jsonb),
 'proposals',coalesce((select jsonb_agg(to_jsonb(p) order by submitted_at desc,id)
 from eoh_stage_salkim_approval_private.proposals p where eoh_stage_salkim_approval_private.super_admin(me) or eoh_stage_salkim_approval_private.department_admin(me,p.department)), '[]'::jsonb),
 'clusters',coalesce((select jsonb_agg(to_jsonb(c) order by title,id)
 from eoh_stage_salkim_approval_private.clusters c where eoh_stage_salkim_approval_private.super_admin(me) or eoh_stage_salkim_approval_private.department_admin(me,c.department)), '[]'::jsonb))
$$;

-- Prevent the OLD delegation API from directly granting/assigning a Salkım lead in this isolated package.
-- scope.set is retained, but now requires server-checked MFA. Keep separate general volunteer flows unchanged.
-- The old private function was executable by authenticated. Revoke that direct path as well.
create function eoh_stage_salkim_approval_private.legacy_scope_change(p_op text,p_target uuid,p_request uuid,p_expected jsonb,p_value jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform eoh_stage_salkim_approval_private.aal2_actor();
 if p_op is distinct from 'scope.set' then raise exception 'Salkim requires independent proposal approval' using errcode='42501';end if;
 return eoh_stage_delegation_private.change(p_op,p_target,p_request,p_expected,p_value);
end $$;
revoke all on function eoh_stage_salkim_approval_private.legacy_scope_change(text,uuid,uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function eoh_stage_salkim_approval_private.legacy_scope_change(text,uuid,uuid,jsonb,jsonb) to authenticated;
revoke execute on function eoh_stage_delegation_private.change(text,uuid,uuid,jsonb,jsonb) from public,anon,authenticated;
create or replace function public.eoh_stage_delegation_change(p_op text,p_target uuid,p_request uuid,p_expected jsonb,p_value jsonb) returns jsonb
language sql security invoker set search_path='' as $$select eoh_stage_salkim_approval_private.legacy_scope_change(p_op,p_target,p_request,p_expected,p_value)$$;
revoke all on function public.eoh_stage_delegation_change(text,uuid,uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.eoh_stage_delegation_change(text,uuid,uuid,jsonb,jsonb) to authenticated;

-- The older volunteer coordinator path must not create a cluster without approval either.
-- Existing membership/task/notice/document operations keep their existing authorization.
create function eoh_stage_salkim_approval_private.legacy_volunteer_change(p_op text,p_id uuid,p_expected integer,p_request uuid,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if p_op='cluster.create' then raise exception 'Salkim requires independent proposal approval' using errcode='42501';end if;
 return eoh_stage_volunteers_private.change(p_op,p_id,p_expected,p_request,p_data);
end $$;
revoke all on function eoh_stage_salkim_approval_private.legacy_volunteer_change(text,uuid,integer,uuid,jsonb) from public,anon,authenticated;
grant execute on function eoh_stage_salkim_approval_private.legacy_volunteer_change(text,uuid,integer,uuid,jsonb) to authenticated;
revoke execute on function eoh_stage_volunteers_private.change(text,uuid,integer,uuid,jsonb) from public,anon,authenticated;
create or replace function public.eoh_stage_volunteers_change(p_op text,p_id uuid,p_expected integer,p_request uuid,p_data jsonb) returns jsonb
language sql security invoker set search_path='' as $$select eoh_stage_salkim_approval_private.legacy_volunteer_change(p_op,p_id,p_expected,p_request,p_data)$$;
revoke all on function public.eoh_stage_volunteers_change(text,uuid,integer,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.eoh_stage_volunteers_change(text,uuid,integer,uuid,jsonb) to authenticated;
