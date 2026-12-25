-- Isolated synthetic stage only; no administrator or candidate grants are seeded.
begin;
create schema eoh_stage_delegation_private;
revoke all on schema eoh_stage_delegation_private from public,anon,authenticated;
create table eoh_stage_delegation_private.admins(
 actor uuid primary key references auth.users(id), active boolean not null default false,
 synthetic_only boolean not null default true check(synthetic_only)
);
create table eoh_stage_delegation_private.audit(
 request_id uuid primary key, actor uuid not null, op text not null check(op in ('scope.set','lead.set','cluster.assign')),
 target uuid not null, expected jsonb not null, requested jsonb not null, before_state jsonb not null, after_state jsonb not null,
 at timestamptz not null default clock_timestamp()
);
alter table eoh_stage_delegation_private.admins enable row level security;
alter table eoh_stage_delegation_private.audit enable row level security;
revoke all on all tables in schema eoh_stage_delegation_private from public,anon,authenticated;
create function eoh_stage_delegation_private.is_admin() returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce(exists(
 select 1 from eoh_stage_delegation_private.admins a join auth.users u on u.id=a.actor
 join auth.sessions s on s.user_id=a.actor and s.id::text=auth.jwt()->>'session_id'
 where a.actor=auth.uid() and a.active and a.synthetic_only
 and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())
 and not coalesce(u.is_anonymous,false) and (s.not_after is null or s.not_after>now())
 ),false)
$$;
create function eoh_stage_delegation_private.candidate_state(t uuid) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('role',r.role,'scopes',to_jsonb(r.scopes),
 'lead',case when v.role='lead' then case when v.active then 'lead' else 'lead_off' end
             when v.role is null then 'none' else v.role end,
 'active_clusters',(select count(*) from eoh_stage_volunteers_private.clusters c where c.lead=r.actor and c.state='active'))
 from eoh_stage_shared_private.roles r join auth.users u on u.id=r.actor
 left join eoh_stage_volunteers_private.roles v on v.user_id=r.actor
 where r.actor=t and r.actor<>auth.uid() and r.active and r.synthetic_only and r.role in ('editor','publisher')
 and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now()) and not coalesce(u.is_anonymous,false)
 and (v.user_id is null or v.synthetic_only)
 and not exists(select 1 from eoh_stage_delegation_private.admins a where a.actor=r.actor)
$$;
create function eoh_stage_delegation_private.snapshot() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not eoh_stage_delegation_private.is_admin() then raise exception 'delegation denied' using errcode='42501';end if;
 select jsonb_build_object('actor',auth.uid(),'role','delegation_admin',
 'candidates',coalesce((select jsonb_agg(x.val order by x.val->>'label',x.val->>'id') from (
   select jsonb_build_object('id',r.actor,'label',coalesce(p.alias,'Test hesabı · '||right(r.actor::text,8)),'state',eoh_stage_delegation_private.candidate_state(r.actor)) val
   from eoh_stage_shared_private.roles r left join eoh_stage_shared_private.profiles p on p.actor=r.actor
   where eoh_stage_delegation_private.candidate_state(r.actor) is not null
 ) x),'[]'::jsonb),
 'clusters',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'title',c.title,'lead',c.lead,'version',c.version) order by c.title,c.id) from eoh_stage_volunteers_private.clusters c where c.state='active'),'[]'::jsonb),
 'events',coalesce((select jsonb_agg(jsonb_build_object('op',e.op,'target',e.target,'before',e.before_state,'after',e.after_state,'at',e.at) order by e.at desc,e.request_id) from (select * from eoh_stage_delegation_private.audit order by at desc,request_id limit 80) e),'[]'::jsonb)
 ) into result;
 return result;
end $$;
create function eoh_stage_delegation_private.change(p_op text,p_target uuid,p_request uuid,p_expected jsonb,p_value jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); before_j jsonb; after_j jsonb; chosen text; new_role text; new_scopes text[]; want_lead boolean; prior eoh_stage_delegation_private.audit; c eoh_stage_volunteers_private.clusters; next_lead uuid;
begin
 if not eoh_stage_delegation_private.is_admin() then raise exception 'delegation denied' using errcode='42501';end if;
 if p_op is null or p_op not in ('scope.set','lead.set','cluster.assign') or p_target is null or p_request is null or p_target=me
 or jsonb_typeof(p_expected) is distinct from 'object' or jsonb_typeof(p_value) is distinct from 'object'
 or octet_length(p_expected::text)>3000 or octet_length(p_value::text)>3000 then raise exception 'invalid delegation request' using errcode='22023';end if;
 -- Same locks as volunteer and shared/broadcast writers; no race with role changes.
 perform pg_advisory_xact_lock(2026122005);perform pg_advisory_xact_lock(2026122036);perform pg_advisory_xact_lock(2026122116);
 if not eoh_stage_delegation_private.is_admin() then raise exception 'delegation denied' using errcode='42501';end if;
 select * into prior from eoh_stage_delegation_private.audit where request_id=p_request;
 if found then
   if prior.actor is distinct from me or prior.op is distinct from p_op or prior.target is distinct from p_target or prior.expected is distinct from p_expected or prior.requested is distinct from p_value then raise exception 'request replay mismatch' using errcode='22023';end if;
   return jsonb_build_object('op',prior.op,'target',prior.target,'request',prior.request_id,'before',prior.before_state,'after',prior.after_state);
 end if;
 if (select count(*) from eoh_stage_delegation_private.audit)>=500 then raise exception 'delegation audit quota' using errcode='22023';end if;
 if p_op='cluster.assign' then
   if p_value<>jsonb_build_object('lead',p_value->'lead') or jsonb_typeof(p_value->'lead') is distinct from 'string' then raise exception 'invalid leader' using errcode='22023';end if;
   next_lead:=(p_value->>'lead')::uuid;
   if eoh_stage_delegation_private.candidate_state(next_lead)->>'lead' is distinct from 'lead' then raise exception 'eligible leader required' using errcode='42501';end if;
   select * into c from eoh_stage_volunteers_private.clusters where id=p_target and state='active' for update;
   if not found then raise exception 'cluster denied' using errcode='42501';end if;
   before_j:=jsonb_build_object('lead',c.lead,'version',c.version);
   if before_j is distinct from p_expected then raise exception 'stale cluster' using errcode='40001';end if;
   if next_lead=c.lead then raise exception 'no change' using errcode='22023';end if;
   update eoh_stage_volunteers_private.clusters set lead=next_lead,version=version+1 where id=c.id;
   after_j:=jsonb_build_object('lead',next_lead,'version',c.version+1);
 else
   before_j:=eoh_stage_delegation_private.candidate_state(p_target);
   if before_j is null then raise exception 'candidate denied' using errcode='42501';end if;
   if before_j is distinct from p_expected then raise exception 'stale assignment' using errcode='40001';end if;
   if p_op='scope.set' then
     if p_value<>jsonb_build_object('role',p_value->'role','section',p_value->'section') or jsonb_typeof(p_value->'role') is distinct from 'string' or jsonb_typeof(p_value->'section') is distinct from 'string' then raise exception 'invalid scope payload' using errcode='22023';end if;
     chosen:=p_value->>'section';new_role:=p_value->>'role';
     if new_role not in ('editor','publisher') then raise exception 'role denied' using errcode='42501';end if;
     new_scopes:=case chosen when 'academy' then array['P10','P11','P12'] when 'none' then array[]::text[] else array[chosen] end;
     if chosen not in ('academy','none','P16','P17','P19','P21','P23','P24','P25','P31','P35') then raise exception 'section denied' using errcode='42501';end if;
     if chosen='none' and new_role<>before_j->>'role' then raise exception 'revoke cannot change role' using errcode='22023';end if;
     update eoh_stage_shared_private.roles set role=new_role,scopes=new_scopes where actor=p_target and synthetic_only and active;
   else
     if p_value<>jsonb_build_object('active',p_value->'active') or jsonb_typeof(p_value->'active') is distinct from 'boolean' then raise exception 'invalid leader payload' using errcode='22023';end if;
     want_lead:=(p_value->>'active')::boolean;
     if before_j->>'lead' not in ('none','lead','lead_off') then raise exception 'existing volunteer role protected' using errcode='42501';end if;
     if not want_lead and (before_j->>'lead'<>'lead' or (before_j->>'active_clusters')::integer>0) then raise exception 'reassign active clusters first' using errcode='42501';end if;
     if want_lead then
       insert into eoh_stage_volunteers_private.roles(user_id,role,active,synthetic_only) values(p_target,'lead',true,true)
       on conflict(user_id) do update set active=true where eoh_stage_volunteers_private.roles.role='lead' and eoh_stage_volunteers_private.roles.synthetic_only;
     else update eoh_stage_volunteers_private.roles set active=false where user_id=p_target and role='lead' and synthetic_only;
     end if;
   end if;
   after_j:=eoh_stage_delegation_private.candidate_state(p_target);
   if after_j is null or after_j=before_j then raise exception 'no change' using errcode='22023';end if;
 end if;
 insert into eoh_stage_delegation_private.audit(request_id,actor,op,target,expected,requested,before_state,after_state) values(p_request,me,p_op,p_target,p_expected,p_value,before_j,after_j);
 return jsonb_build_object('op',p_op,'target',p_target,'request',p_request,'before',before_j,'after',after_j);
end $$;
-- Private definer entry points exposed only through tightly granted invoker wrappers.
revoke all on all functions in schema eoh_stage_delegation_private from public,anon,authenticated;
grant usage on schema eoh_stage_delegation_private to authenticated;
grant execute on function eoh_stage_delegation_private.snapshot(),eoh_stage_delegation_private.change(text,uuid,uuid,jsonb,jsonb) to authenticated;
create function public.eoh_stage_delegation_snapshot() returns jsonb language sql stable security invoker set search_path='' as $$select eoh_stage_delegation_private.snapshot()$$;
create function public.eoh_stage_delegation_change(p_op text,p_target uuid,p_request uuid,p_expected jsonb,p_value jsonb) returns jsonb language sql security invoker set search_path='' as $$select eoh_stage_delegation_private.change(p_op,p_target,p_request,p_expected,p_value)$$;
revoke all on function public.eoh_stage_delegation_snapshot(),public.eoh_stage_delegation_change(text,uuid,uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.eoh_stage_delegation_snapshot(),public.eoh_stage_delegation_change(text,uuid,uuid,jsonb,jsonb) to authenticated;
commit;
