-- Append to the namespaced TEST version of the review migration.
set local role authenticated;
do $test$
declare a uuid:='10000000-0000-0000-0000-000000000001'; b uuid:='10000000-0000-0000-0000-000000000002'; c uuid:='10000000-0000-0000-0000-000000000003'; d uuid:='10000000-0000-0000-0000-000000000004'; e uuid:='10000000-0000-0000-0000-000000000005';
s uuid:='20000000-0000-0000-0000-000000000001'; r uuid:='20000000-0000-0000-0000-000000000002'; m uuid:='20000000-0000-0000-0000-000000000003'; receipt jsonb;
begin
 perform set_config('eoh_test.actor',a::text,true);
 perform set_config('eoh_test.aal','aal1',true);
 begin perform eoh_rr_probe_20261230.eoh_admin_v3_set_operational_roles(c,array[r],array[m],'Test change');raise exception 'AAL1 allowed';exception when insufficient_privilege then null;end;
 perform set_config('eoh_test.aal','aal2',true);
 perform set_config('eoh_test.actor',c::text,true);
 begin perform eoh_rr_probe_20261230.eoh_admin_v3_set_operational_roles(d,array[r],array[m],'Test change');raise exception 'non-super allowed';exception when insufficient_privilege then null;end;
 perform set_config('eoh_test.actor',a::text,true);
 begin perform eoh_rr_probe_20261230.eoh_admin_v3_set_operational_roles(a,array[s],'{}','Test self');raise exception 'self allowed';exception when insufficient_privilege then null;end;
 begin perform eoh_rr_probe_20261230.eoh_admin_v3_set_operational_roles(b,array[s],'{}','Test recovery');raise exception 'recovery removal allowed';exception when insufficient_privilege then null;end;
 begin perform eoh_rr_probe_20261230.eoh_admin_v3_set_operational_roles(c,array[r],array[s],'Test promotion');raise exception 'promotion allowed';exception when insufficient_privilege then null;end;
 begin perform eoh_rr_probe_20261230.eoh_admin_v3_set_operational_roles(d,array[r],array[m],'Test missing factor');raise exception 'unverified target granted';exception when insufficient_privilege then null;end;
 begin perform eoh_rr_probe_20261230.eoh_admin_v3_set_operational_roles(c,array[r],array[m],'x');raise exception 'missing reason allowed';exception when invalid_parameter_value then null;end;
 begin perform eoh_rr_probe_20261230.eoh_admin_v3_set_operational_roles(c,array[r],array[m,m],'Test duplicate');raise exception 'duplicate allowed';exception when invalid_parameter_value then null;end;
 begin perform eoh_rr_probe_20261230.eoh_admin_v3_set_operational_roles(c,array[m],array[r],'Test stale');raise exception 'stale accepted';exception when serialization_failure then null;end;
 receipt:=eoh_rr_probe_20261230.eoh_admin_v3_set_operational_roles(c,array[r],array[m],'Test replacement');
 if receipt is distinct from jsonb_build_object('contract',1,'changed',true,'roles',to_jsonb(array[m])) then raise exception 'bad replacement receipt';end if;
 receipt:=eoh_rr_probe_20261230.eoh_admin_v3_set_operational_roles(c,array[m],array[m],'Test no change');
 if receipt->>'changed'<>'false' then raise exception 'no-op mutated';end if;
 receipt:=eoh_rr_probe_20261230.eoh_admin_v3_set_operational_roles(c,array[m],'{}','Test complete revocation');
 if receipt->>'changed'<>'true' or receipt->'roles'<>'[]'::jsonb then raise exception 'bad revocation receipt';end if;
 receipt:=eoh_rr_probe_20261230.eoh_admin_v3_set_operational_roles(d,array[r],'{}','Test revoke without factor');
 if receipt->>'changed'<>'true' then raise exception 'revocation improperly requires target factor';end if;
 if exists(select 1 from eoh_rr_probe_20261230.admin_user_roles where user_id in (c,d)) then raise exception 'role survived revocation';end if;
 if (select count(*) from eoh_rr_probe_20261230.admin_user_roles where role_id=s)<>2 then raise exception 'recovery role affected';end if;
 if has_table_privilege('authenticated','eoh_rr_probe_20261230.admin_user_roles','INSERT') or has_table_privilege('authenticated','eoh_rr_probe_20261230.admin_user_roles','DELETE') or has_table_privilege('authenticated','eoh_rr_probe_20261230.admin_user_roles','TRUNCATE') then raise exception 'direct mutation granted';end if;
 if has_function_privilege('anon','eoh_rr_probe_20261230.eoh_admin_v3_set_operational_roles(uuid,uuid[],uuid[],text)','EXECUTE') then raise exception 'anonymous execute granted';end if;
end $test$;
reset role;
do $test$
begin
 if (select count(*) from eoh_rr_priv_20261230.role_events)<>3 then raise exception 'audit count incorrect';end if;
 if has_table_privilege('authenticated','eoh_rr_priv_20261230.role_events','SELECT') or has_table_privilege('authenticated','eoh_rr_priv_20261230.role_events','INSERT') then raise exception 'audit unexpectedly accessible';end if;
end $test$;
