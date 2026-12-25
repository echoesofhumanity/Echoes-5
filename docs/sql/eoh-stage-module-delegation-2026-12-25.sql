-- Staging only. Existing delegated administrator, existing synthetic candidates.
-- No commerce/wallet mutations, shared creator/editor membership changes, Auth changes, or automatic role assignments.
-- Consolidated final state; the isolated database received the initial migration and a shared-editor scope restriction.
begin;
create table eoh_stage_delegation_private.module_audit(
 request_id uuid primary key, actor uuid not null, target uuid not null,
 module text not null check(module in ('academy','citizenship','protection','projects','creator','civic.P32','civic.P33','civic.P34')),
 expected jsonb not null, requested jsonb not null, before_state jsonb not null, after_state jsonb not null,
 at timestamptz not null default clock_timestamp()
);
alter table eoh_stage_delegation_private.module_audit enable row level security;
revoke all on eoh_stage_delegation_private.module_audit from public,anon,authenticated;
create function eoh_stage_delegation_private.module_state(t uuid,m text) returns jsonb language plpgsql stable set search_path='' as $$
declare result jsonb; blocked boolean;
begin
 if eoh_stage_delegation_private.candidate_state(t) is null then return null;end if;
 case m
 when 'academy' then
   blocked:=exists(select 1 from eoh_stage_academy_private.programs p where p.instructor=t and p.state in ('draft','open')) or exists(select 1 from eoh_stage_academy_private.enrollments e where e.student=t and e.state in ('requested','active'));
   select jsonb_build_object('role',r.role,'active',r.active,'blocked',blocked) into result from eoh_stage_academy_private.roles r where r.actor=t and r.synthetic_only;
 when 'citizenship' then
   blocked:=exists(select 1 from eoh_stage_citizenship_private.applications a where a.actor=t and a.state in ('draft','submitted','returned'));
   select jsonb_build_object('role',r.role,'active',r.active,'blocked',blocked) into result from eoh_stage_citizenship_private.roles r where r.actor=t and r.synthetic_only;
 when 'protection' then
   blocked:=exists(select 1 from eoh_stage_protection_private.cases c where (c.owner=t or c.worker=t) and c.state not in ('closed','withdrawn'));
   select jsonb_build_object('role',r.role,'active',r.active,'scopes',to_jsonb(r.scopes),'blocked',blocked) into result from eoh_stage_protection_private.roles r where r.actor=t and r.synthetic_only;
   return coalesce(result,jsonb_build_object('role',null,'active',false,'scopes','[]'::jsonb,'blocked',blocked));
 when 'projects' then
   blocked:=exists(select 1 from public.eoh_stage_projects p where p.owner_id=t);
   select jsonb_build_object('role',r.role,'active',r.active,'blocked',blocked) into result from public.eoh_stage_projects_members r where r.user_id=t and r.synthetic_only;
 when 'creator' then
   select jsonb_build_object('editor',r.active,'submit',r.can_submit) into result from public.eoh_stage_creator_editors r where r.user_id=t and r.synthetic_only;
   return coalesce(result,'{"editor":false,"submit":false}'::jsonb);
 when 'commerce' then
   select jsonb_build_object('member',true,'active',r.active,'buy',r.can_buy,'review',r.can_review,'wallet',exists(select 1 from eoh_stage_commerce_private.wallets w where w.user_id=t)) into result from eoh_stage_commerce_private.members r where r.user_id=t and r.test_only;
   return coalesce(result,'{"member":false,"active":false,"buy":false,"review":false,"wallet":false}'::jsonb);
 when 'civic.P32','civic.P33','civic.P34' then
   return jsonb_build_object('grants',coalesce((select jsonb_agg(jsonb_build_object('scope',a.scope,'role',a.role,'active',a.active) order by a.scope) from eoh_stage_civic_private.assignments a where a.actor=t and a.channel=right(m,3) and a.synthetic_only),'[]'::jsonb));
 else return null;
 end case;
 return coalesce(result,jsonb_build_object('role',null,'active',false,'blocked',blocked));
end $$;
create function eoh_stage_delegation_private.module_snapshot() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not eoh_stage_delegation_private.is_admin() then raise exception 'module delegation denied' using errcode='42501';end if;
 select jsonb_build_object('actor',auth.uid(),'role','delegation_admin',
 'candidates',coalesce((select jsonb_agg(x.val order by x.val->>'label',x.val->>'id') from (
   select jsonb_build_object('id',r.actor,'label',coalesce(p.alias,'Test hesabı · '||right(r.actor::text,8)),
    'modules',(select jsonb_object_agg(m,eoh_stage_delegation_private.module_state(r.actor,m))
      from unnest(array['academy','citizenship','protection','projects','creator','commerce','civic.P32','civic.P33','civic.P34']) m)) val
   from eoh_stage_shared_private.roles r left join eoh_stage_shared_private.profiles p on p.actor=r.actor
   where eoh_stage_delegation_private.candidate_state(r.actor) is not null
 ) x),'[]'::jsonb),
 'civic_scopes',jsonb_build_object(
   'P32',to_jsonb(array(select distinct scope from (select 'board' as scope union all select a.scope from eoh_stage_civic_private.assignments a where a.channel='P32' and a.synthetic_only) z order by scope)),
   'P33',to_jsonb(array(select distinct scope from (select 'board' as scope union all select a.scope from eoh_stage_civic_private.assignments a where a.channel='P33' and a.synthetic_only) z order by scope)),
   'P34','["general","partnership","media","academy"]'::jsonb),
 'events',coalesce((select jsonb_agg(jsonb_build_object('module',e.module,'target',e.target,'before',e.before_state,'after',e.after_state,'at',e.at) order by e.at desc,e.request_id) from (select * from eoh_stage_delegation_private.module_audit order by at desc,request_id limit 80) e),'[]'::jsonb)
 ) into result;
 return result;
end $$;
create function eoh_stage_delegation_private.module_change(p_module text,p_target uuid,p_request uuid,p_expected jsonb,p_value jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); before_j jsonb; after_j jsonb; new_role text; new_scope text; ch text; prev eoh_stage_delegation_private.module_audit;
begin
 if not eoh_stage_delegation_private.is_admin() then raise exception 'module delegation denied' using errcode='42501';end if;
 if p_module is null or p_module not in ('academy','citizenship','protection','projects','civic.P32','civic.P33','civic.P34')
 or p_target is null or p_target=me or p_request is null or jsonb_typeof(p_expected) is distinct from 'object' or jsonb_typeof(p_value) is distinct from 'object'
 or octet_length(p_expected::text)>6000 or octet_length(p_value::text)>1000 then raise exception 'invalid module request' using errcode='22023';end if;
 -- Match the original per-domain locks; serialize with existing scope delegation.
 perform pg_advisory_xact_lock(2026122036);
 case p_module
 when 'academy' then perform pg_advisory_xact_lock(1092847,15);
 when 'citizenship' then perform pg_advisory_xact_lock(2026122006);
 when 'protection' then perform pg_advisory_xact_lock(2026122007);
 when 'civic.P32','civic.P33','civic.P34' then perform pg_advisory_xact_lock(2026122131);
 else null;
 end case;
 if not eoh_stage_delegation_private.is_admin() then raise exception 'module delegation denied' using errcode='42501';end if;
 select * into prev from eoh_stage_delegation_private.module_audit where request_id=p_request;
 if found then
   if prev.actor is distinct from me or prev.module is distinct from p_module or prev.target is distinct from p_target or prev.expected is distinct from p_expected or prev.requested is distinct from p_value then raise exception 'request replay mismatch' using errcode='22023';end if;
   return jsonb_build_object('module',prev.module,'target',prev.target,'request',prev.request_id,'before',prev.before_state,'after',prev.after_state);
 end if;
 if (select count(*) from eoh_stage_delegation_private.module_audit)>=500 then raise exception 'module audit quota' using errcode='22023';end if;
 before_j:=eoh_stage_delegation_private.module_state(p_target,p_module);
 if before_j is null then raise exception 'candidate denied' using errcode='42501';end if;
 if before_j is distinct from p_expected then raise exception 'stale module assignment' using errcode='40001';end if;
 if jsonb_typeof(p_value->'role') is distinct from 'string' then raise exception 'role required' using errcode='22023';end if;
 new_role:=p_value->>'role';
 if p_module in ('protection','civic.P32','civic.P33','civic.P34') then
   if p_value<>jsonb_build_object('role',p_value->'role','scope',p_value->'scope') or jsonb_typeof(p_value->'scope') is distinct from 'string' then raise exception 'scope required' using errcode='22023';end if;
   new_scope:=p_value->>'scope';if new_role='none' and new_scope<>'' then raise exception 'revocation scope invalid' using errcode='22023';end if;
 else
   if p_value<>jsonb_build_object('role',p_value->'role') then raise exception 'invalid role payload' using errcode='22023';end if;
 end if;
 if coalesce((before_j->>'blocked')::boolean,false) then raise exception 'reassign dependent records before changing role' using errcode='42501';end if;
 case p_module
 when 'academy' then
   if new_role not in ('admin','instructor','student','registrar','none') then raise exception 'academy role denied' using errcode='42501';end if;
   if new_role='none' then update eoh_stage_academy_private.roles set active=false where actor=p_target and synthetic_only;
   else insert into eoh_stage_academy_private.roles(actor,role,active,synthetic_only) values(p_target,new_role,true,true)
     on conflict(actor) do update set role=excluded.role,active=true where eoh_stage_academy_private.roles.synthetic_only;end if;
 when 'citizenship' then
   if new_role not in ('applicant','reviewer','none') then raise exception 'citizenship role denied' using errcode='42501';end if;
   if new_role='none' then update eoh_stage_citizenship_private.roles set active=false where actor=p_target and synthetic_only;
   else insert into eoh_stage_citizenship_private.roles(actor,role,active,synthetic_only) values(p_target,new_role,true,true)
     on conflict(actor) do update set role=excluded.role,active=true where eoh_stage_citizenship_private.roles.synthetic_only;end if;
 when 'protection' then
   if new_role not in ('reporter','worker','publisher','coordinator','none') or (new_role<>'none' and new_scope not in ('P07','P08','P09')) then raise exception 'protected role denied' using errcode='42501';end if;
   if new_role='none' then update eoh_stage_protection_private.roles set active=false where actor=p_target and synthetic_only;
   else insert into eoh_stage_protection_private.roles(actor,role,scopes,active,synthetic_only) values(p_target,new_role,array[new_scope],true,true)
     on conflict(actor) do update set role=excluded.role,scopes=excluded.scopes,active=true where eoh_stage_protection_private.roles.synthetic_only;end if;
 when 'projects' then
   if new_role not in ('owner','reviewer','none') then raise exception 'project role denied' using errcode='42501';end if;
   if new_role='none' then update public.eoh_stage_projects_members set active=false where user_id=p_target and synthetic_only;
   else insert into public.eoh_stage_projects_members(user_id,role,active,synthetic_only) values(p_target,new_role,true,true)
     on conflict(user_id) do update set role=excluded.role,active=true where public.eoh_stage_projects_members.synthetic_only;end if;
 when 'civic.P32','civic.P33','civic.P34' then
   ch:=right(p_module,3);
   if new_role<>'none' and ((ch='P34' and new_role not in ('agent','sender')) or (ch<>'P34' and new_role not in ('member','reviewer'))
     or not eoh_stage_civic_private.valid_scope(ch,new_scope)
     or (ch<>'P34' and new_scope<>'board' and not exists(select 1 from eoh_stage_civic_private.assignments a where a.channel=ch and a.scope=new_scope and a.synthetic_only))) then raise exception 'civic scope denied' using errcode='42501';end if;
   update eoh_stage_civic_private.assignments set active=false where actor=p_target and channel=ch and active and synthetic_only;
   if new_role<>'none' then insert into eoh_stage_civic_private.assignments(actor,channel,scope,role,active,synthetic_only) values(p_target,ch,new_scope,new_role,true,true)
     on conflict(actor,channel,scope) do update set role=excluded.role,active=true where eoh_stage_civic_private.assignments.synthetic_only;end if;
 end case;
 after_j:=eoh_stage_delegation_private.module_state(p_target,p_module);
 if after_j is null or after_j=before_j then raise exception 'no module change' using errcode='22023';end if;
 insert into eoh_stage_delegation_private.module_audit(request_id,actor,target,module,expected,requested,before_state,after_state) values(p_request,me,p_target,p_module,p_expected,p_value,before_j,after_j);
 return jsonb_build_object('module',p_module,'target',p_target,'request',p_request,'before',before_j,'after',after_j);
end $$;
revoke all on function eoh_stage_delegation_private.module_state(uuid,text),eoh_stage_delegation_private.module_snapshot(),eoh_stage_delegation_private.module_change(text,uuid,uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function eoh_stage_delegation_private.module_snapshot(),eoh_stage_delegation_private.module_change(text,uuid,uuid,jsonb,jsonb) to authenticated;
create function public.eoh_stage_module_delegation_snapshot() returns jsonb language sql stable security invoker set search_path='' as $$select eoh_stage_delegation_private.module_snapshot()$$;
create function public.eoh_stage_module_delegation_change(p_module text,p_target uuid,p_request uuid,p_expected jsonb,p_value jsonb) returns jsonb language sql security invoker set search_path='' as $$select eoh_stage_delegation_private.module_change(p_module,p_target,p_request,p_expected,p_value)$$;
revoke all on function public.eoh_stage_module_delegation_snapshot(),public.eoh_stage_module_delegation_change(text,uuid,uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.eoh_stage_module_delegation_snapshot(),public.eoh_stage_module_delegation_change(text,uuid,uuid,jsonb,jsonb) to authenticated;
commit;
