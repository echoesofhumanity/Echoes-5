insert into eoh_scope_priv_20261230.department_admins(department,actor,active) values
('academy','10000000-0000-0000-0000-000000000002',true),
('academy','10000000-0000-0000-0000-000000000004',false),
('radio','10000000-0000-0000-0000-000000000005',true),
('academy','10000000-0000-0000-0000-000000000006',true),
('academy','10000000-0000-0000-0000-000000000007',true),
('central_admin','10000000-0000-0000-0000-000000000008',true);
do $test$ begin
 if (select count(*) from eoh_scope_priv_20261230.department_catalog)<>24 then raise exception 'catalog grouping'; end if;
 if (select count(distinct area) from eoh_scope_priv_20261230.department_catalog cross join unnest(areas) area)<>38 then raise exception 'catalog incomplete'; end if;
 if has_table_privilege('authenticated','eoh_scope_priv_20261230.department_admins','SELECT,INSERT,UPDATE,DELETE,TRUNCATE') then raise exception 'direct grant'; end if;
 if has_function_privilege('anon','eoh_scope_probe_20261230.eoh_admin_v3_appointments_access_state()','EXECUTE') or has_function_privilege('anon','eoh_scope_probe_20261230.eoh_admin_v3_appointments_capability()','EXECUTE') then raise exception 'anonymous access'; end if;
end $test$;
select set_config('eoh_test.actor','10000000-0000-0000-0000-000000000002',true),
 set_config('eoh_test.live','yes',true),set_config('eoh_test.aal','aal2',true),set_config('eoh_test.factor','verified',true);
set local role authenticated;
do $test$ begin
 if (eoh_scope_probe_20261230.eoh_admin_v3_appointments_access_state()->>'eligible')::boolean is distinct from false then raise exception 'default enabled'; end if;
 if (eoh_scope_probe_20261230.eoh_admin_v3_appointments_capability()->>'enabled')::boolean is distinct from false then raise exception 'default capability enabled'; end if;
end $test$;
reset role;
update eoh_scope_priv_20261230.release_control set enabled=true;
set local role authenticated;
do $test$ begin
 if (eoh_scope_probe_20261230.eoh_admin_v3_appointments_access_state()->>'eligible')::boolean is distinct from false then raise exception 'missing contracts'; end if;
end $test$;
reset role;
-- Signature placeholders ONLY: deliberately do not implement or test operations here.
create function eoh_scope_probe_20261230.eoh_admin_v3_appointments_snapshot() returns jsonb language sql as $$select 'null'::jsonb$$;
create function eoh_scope_probe_20261230.eoh_admin_v3_appointments_change(text,text,uuid,boolean,integer,uuid,text,uuid) returns jsonb language sql as $$select 'null'::jsonb$$;
create function eoh_scope_probe_20261230.eoh_admin_v3_salkim_submit(uuid,text,text,uuid,text,uuid,integer,uuid) returns jsonb language sql as $$select 'null'::jsonb$$;
create function eoh_scope_probe_20261230.eoh_admin_v3_salkim_decide(uuid,text,text,uuid) returns jsonb language sql as $$select 'null'::jsonb$$;
set local role authenticated;
do $test$ declare a jsonb; c jsonb; n int; begin
 perform set_config('eoh_test.aal','aal1',true);
 a:=eoh_scope_probe_20261230.eoh_admin_v3_appointments_access_state();
 c:=eoh_scope_probe_20261230.eoh_admin_v3_appointments_capability();
 if a->>'workspace' is distinct from 'appointments' or a->>'actor' is distinct from '10000000-0000-0000-0000-000000000002' then raise exception 'scope contract'; end if;
 if (a->>'eligible')::boolean is distinct from true or (a->>'authorized')::boolean is distinct from false then raise exception 'AAL1 scope enrollment'; end if;
 if (c->>'enabled')::boolean is distinct from false then raise exception 'AAL1 capability'; end if;
 perform set_config('eoh_test.aal','aal2',true);
 a:=eoh_scope_probe_20261230.eoh_admin_v3_appointments_access_state(); c:=eoh_scope_probe_20261230.eoh_admin_v3_appointments_capability();
 if (a->>'eligible')::boolean is distinct from true or (a->>'authorized')::boolean is distinct from true then raise exception 'AAL2 admission'; end if;
 if c->>'role' is distinct from 'department_admin' or (c->>'enabled')::boolean is distinct from true then raise exception 'AAL2 capability'; end if;
 perform set_config('eoh_test.factor','unverified',true);
 if (eoh_scope_probe_20261230.eoh_admin_v3_appointments_access_state()->>'authorized')::boolean is distinct from false then raise exception 'unverified factor'; end if;
 perform set_config('eoh_test.factor','verified',true);
 perform set_config('eoh_test.live','no',true);
 if (eoh_scope_probe_20261230.eoh_admin_v3_appointments_access_state()->>'eligible')::boolean is distinct from false or (eoh_scope_probe_20261230.eoh_admin_v3_appointments_capability()->>'enabled')::boolean is distinct from false then raise exception 'dead session'; end if;
 perform set_config('eoh_test.live','yes',true);
 foreach n in array array[3,4,6,7,8] loop
  perform set_config('eoh_test.actor','10000000-0000-0000-0000-'||lpad(n::text,12,'0'),true);
  if (eoh_scope_probe_20261230.eoh_admin_v3_appointments_access_state()->>'eligible')::boolean is distinct from false or (eoh_scope_probe_20261230.eoh_admin_v3_appointments_capability()->>'enabled')::boolean is distinct from false then raise exception 'ineligible identity %',n; end if;
 end loop;
 perform set_config('eoh_test.actor','10000000-0000-0000-0000-000000000005',true);
 if (eoh_scope_probe_20261230.eoh_admin_v3_appointments_access_state()->>'authorized')::boolean is distinct from true then raise exception 'second department'; end if;
 perform set_config('eoh_test.actor','10000000-0000-0000-0000-000000000001',true);
 if (eoh_scope_probe_20261230.eoh_admin_v3_appointments_access_state()->>'eligible')::boolean is distinct from false or eoh_scope_probe_20261230.eoh_admin_v3_appointments_capability()->>'role' is distinct from 'super_admin' then raise exception 'legacy path/capability'; end if;
end $test$;
reset role;
update eoh_scope_priv_20261230.department_admins set active=false where actor='10000000-0000-0000-0000-000000000002';
select set_config('eoh_test.actor','10000000-0000-0000-0000-000000000002',true);
set local role authenticated;
do $test$ begin
 if (eoh_scope_probe_20261230.eoh_admin_v3_appointments_access_state()->>'eligible')::boolean is distinct from false or (eoh_scope_probe_20261230.eoh_admin_v3_appointments_capability()->>'enabled')::boolean is distinct from false then raise exception 'revoked department'; end if;
end $test$;
reset role;
