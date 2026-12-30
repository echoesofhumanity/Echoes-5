-- RELEASE REVIEW ONLY. Run after verified required-MFA migration, not independently.
-- Existing operational roles are not department appointments or Salkim access.
begin;
create schema eoh_admin_v3_roles_private;
revoke all on schema eoh_admin_v3_roles_private from public,anon,authenticated;
grant usage on schema eoh_admin_v3_roles_private to authenticated;
create table eoh_admin_v3_roles_private.role_events(
  id bigint generated always as identity primary key, occurred_at timestamptz not null default clock_timestamp(),
  actor uuid not null, target uuid not null, before_roles uuid[] not null, after_roles uuid[] not null,
  reason text not null check(char_length(reason) between 5 and 500)
);
alter table eoh_admin_v3_roles_private.role_events enable row level security;
revoke all on table eoh_admin_v3_roles_private.role_events from public,anon,authenticated;
create function eoh_admin_v3_roles_private.set_operational_roles(p_target uuid,p_expected uuid[],p_roles uuid[],p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $role$
declare actor uuid; current_roles uuid[]; desired uuid[]; expected uuid[]; reason_text text;
begin
  actor:=eoh_admin_v3_auth_private.session_actor(true);
  if actor is null or p_target is null or actor=p_target then
    raise exception 'Independent verified Super Admin required' using errcode='42501';
  end if;
  -- Serialize all changes against other writers, including maintenance operations.
  lock table public.admin_user_roles in share row exclusive mode;
  if eoh_admin_v3_auth_private.session_actor(true) is distinct from actor or not exists(
       select 1 from public.admin_user_roles a join public.admin_roles r on r.id=a.role_id
       where a.user_id=actor and r.slug='super_admin') then
    raise exception 'Verified Super Admin required' using errcode='42501';
  end if;
  if not exists(select 1 from auth.users u where u.id=p_target) then
    raise exception 'Account not found' using errcode='22023';
  end if;
  if exists(select 1 from public.admin_user_roles a join public.admin_roles r on r.id=a.role_id where a.user_id=p_target and r.slug='super_admin') then
    raise exception 'Super Admin recovery accounts require separate maintenance' using errcode='42501';
  end if;
  reason_text:=btrim(coalesce(p_reason,''));
  if char_length(reason_text) not between 5 and 500 or p_expected is null or p_roles is null
      or cardinality(p_expected)>7 or cardinality(p_roles)>7
      or array_position(p_expected,null::uuid) is not null or array_position(p_roles,null::uuid) is not null then
    raise exception 'Valid role list and reason required' using errcode='22023';
  end if;
  select coalesce(array_agg(distinct x order by x),'{}'::uuid[]) into desired from unnest(p_roles) x;
  select coalesce(array_agg(distinct x order by x),'{}'::uuid[]) into expected from unnest(p_expected) x;
  if cardinality(desired)<>cardinality(p_roles) or cardinality(expected)<>cardinality(p_expected) then
    raise exception 'Duplicate role IDs' using errcode='22023';
  end if;
  if exists(select 1 from unnest(desired||expected) x left join public.admin_roles r on r.id=x
    where r.id is null or r.slug not in ('academy_admin','content_admin','marketplace_admin','media_admin','merchandise_admin','operations_admin','volunteers_admin')) then
    raise exception 'Only existing operational roles allowed' using errcode='42501';
  end if;
  select coalesce(array_agg(a.role_id order by a.role_id),'{}'::uuid[]) into current_roles
    from public.admin_user_roles a where a.user_id=p_target;
  if current_roles is distinct from expected then
    raise exception 'Role state changed; reload before retry' using errcode='40001';
  end if;
  if exists(select 1 from unnest(desired) x where not (x=any(current_roles))) and not exists(
    select 1 from auth.mfa_factors f where f.user_id=p_target and f.factor_type::text='totp' and f.status::text='verified') then
    raise exception 'Target must enroll MFA before receiving an operational role' using errcode='42501';
  end if;
  if desired=current_roles then
    return jsonb_build_object('contract',1,'changed',false,'roles',to_jsonb(desired));
  end if;
  delete from public.admin_user_roles a where a.user_id=p_target and not (a.role_id=any(desired));
  insert into public.admin_user_roles(user_id,role_id)
    select p_target,x from unnest(desired) x where not (x=any(current_roles));
  insert into eoh_admin_v3_roles_private.role_events(actor,target,before_roles,after_roles,reason)
    values(actor,p_target,current_roles,desired,reason_text);
  return jsonb_build_object('contract',1,'changed',true,'roles',to_jsonb(desired));
end
$role$;
revoke all on function eoh_admin_v3_roles_private.set_operational_roles(uuid,uuid[],uuid[],text) from public,anon,authenticated;
grant execute on function eoh_admin_v3_roles_private.set_operational_roles(uuid,uuid[],uuid[],text) to authenticated;
create function public.eoh_admin_v3_set_operational_roles(p_target uuid,p_expected uuid[],p_roles uuid[],p_reason text)
returns jsonb language sql security invoker set search_path='' as $role$
 select eoh_admin_v3_roles_private.set_operational_roles(p_target,p_expected,p_roles,p_reason)
$role$;
revoke all on function public.eoh_admin_v3_set_operational_roles(uuid,uuid[],uuid[],text) from public,anon,authenticated;
grant execute on function public.eoh_admin_v3_set_operational_roles(uuid,uuid[],uuid[],text) to authenticated;
-- Close old mutation and TRUNCATE path; existing read policies stay unchanged.
revoke insert,update,delete,truncate on public.admin_user_roles from public,anon,authenticated;
commit;
