-- Append after both earlier acceptance files with their final ROLLBACK removed, then always ROLLBACK.
do $$
declare a uuid; b uuid; c uuid; sup uuid; actors uuid[]; req uuid:=gen_random_uuid(); k uuid:=gen_random_uuid(); p1 uuid:=gen_random_uuid(); p2 uuid:=gen_random_uuid();
 j jsonb; after_j jsonb; baseline jsonb;
begin
 select actor into sup from eoh_stage_delegation_private.admins where active and synthetic_only limit 1;
 select array_agg(actor order by actor) into actors from eoh_stage_shared_private.roles where active and synthetic_only and role in ('editor','publisher') and actor<>sup;
 a:=actors[1];b:=actors[2];c:=actors[3]; if a is null or b is null or c is null or sup is null then raise exception 'fixtures unavailable';end if;
 select jsonb_agg(to_jsonb(r) order by actor) into baseline from eoh_stage_shared_private.roles r;
 -- 32 all 38 known areas exactly once; central P36-P38 not department-assignable.
 if (select count(*) from eoh_stage_salkim_approval_private.department_catalog d cross join lateral unnest(d.areas) x)>38 or
 (select count(distinct x) from eoh_stage_salkim_approval_private.department_catalog d cross join lateral unnest(d.areas) x)<>38 or
 (select assignable from eoh_stage_salkim_approval_private.department_catalog where code='central_admin') then raise exception '32 invalid catalog';end if;
 -- 33 no self promotion / non-super grant.
 begin perform eoh_stage_salkim_approval_private.central_change_core(a,'department_admin','media',a,true,0,req,'test');raise exception '33 unexpected grant';exception when insufficient_privilege then null;end;
 -- 34 a super admin cannot appoint self or central-admin role.
 begin perform eoh_stage_salkim_approval_private.central_change_core(sup,'department_admin','media',sup,true,0,req,'test');raise exception '34 unexpected self';exception when insufficient_privilege then null;end;
 begin perform eoh_stage_salkim_approval_private.central_change_core(sup,'department_admin','central_admin',a,true,0,req,'test');raise exception '34 unexpected central';exception when insufficient_privilege then null;end;
 -- 35 no generic financial role or empty reason.
 begin perform eoh_stage_salkim_approval_private.central_change_core(sup,'financial_reviewer','market',a,true,0,req,'test');raise exception '35 unexpected broad role';exception when invalid_parameter_value then null;end;
 begin perform eoh_stage_salkim_approval_private.central_change_core(sup,'department_admin','media',a,true,0,req,' ');raise exception '35 empty note';exception when invalid_parameter_value then null;end;
 -- 36 actual explicit departmental role and version.
 j:=eoh_stage_salkim_approval_private.central_change_core(sup,'department_admin','media',a,true,0,req,'test assignment');
 if j->'after_state'<>'{"active":true,"version":1}'::jsonb or not eoh_stage_salkim_approval_private.department_admin(a,'media') or eoh_stage_salkim_approval_private.department_admin(a,'radio') then raise exception '36 authority wrong';end if;
 -- 37 replay exact only.
 if eoh_stage_salkim_approval_private.central_change_core(sup,'department_admin','media',a,true,0,req,'test assignment') is distinct from j then raise exception '37 replay changed';end if;
 begin perform eoh_stage_salkim_approval_private.central_change_core(sup,'department_admin','media',a,true,0,req,'changed reason');raise exception '37 replay altered';exception when invalid_parameter_value then null;end;
 -- 38 no second active department or stale version.
 begin perform eoh_stage_salkim_approval_private.central_change_core(sup,'department_admin','tv',a,true,0,gen_random_uuid(),'test');raise exception '38 second department';exception when insufficient_privilege or serialization_failure then null;end;
 begin perform eoh_stage_salkim_approval_private.central_change_core(sup,'department_admin','media',a,false,0,gen_random_uuid(),'test');raise exception '38 stale accepted';exception when serialization_failure then null;end;
 -- 39 candidate eligibility cannot grant Salkim access by itself.
 perform eoh_stage_salkim_approval_private.central_change_core(sup,'candidate','media',b,true,0,gen_random_uuid(),'candidate roster');
 if eoh_stage_salkim_approval_private.access_core(b,'media',k) or not eoh_stage_salkim_approval_private.candidate(b,'media') then raise exception '39 eligibility granted access';end if;
 -- 40 active department admin excluded from other department candidate pool.
 begin perform eoh_stage_salkim_approval_private.central_change_core(sup,'candidate','tv',a,true,0,gen_random_uuid(),'cross dept');raise exception '40 cross candidate';exception when insufficient_privilege then null;end;
 -- 41 roster and actual legacy content rights independent.
 if (select jsonb_agg(to_jsonb(r) order by actor) from eoh_stage_shared_private.roles r) is distinct from baseline then raise exception '41 content role mutated';end if;
 -- 42 real registered department admin proposes; approval required.
 perform eoh_stage_salkim_approval_private.submit_core(a,p1,'media','create',k,'Media team',b,0);
 if eoh_stage_salkim_approval_private.access_core(b,'media',k) then raise exception '42 pending access';end if;
 perform eoh_stage_salkim_approval_private.decide_core(sup,p1,'approved',null);
 if not eoh_stage_salkim_approval_private.access_core(b,'media',k) then raise exception '42 approved access absent';end if;
 -- 43 active leader cannot be revoked before handoff or suspension.
 begin perform eoh_stage_salkim_approval_private.central_change_core(sup,'candidate','media',b,false,1,gen_random_uuid(),'test revoke');raise exception '43 orphaned leader';exception when insufficient_privilege then null;end;
 -- 44 department-admin revocation takes effect immediately without removing approved leader.
 perform eoh_stage_salkim_approval_private.central_change_core(sup,'department_admin','media',a,false,1,gen_random_uuid(),'test revoke');
 if eoh_stage_salkim_approval_private.department_admin(a,'media') or not eoh_stage_salkim_approval_private.access_core(b,'media',k) then raise exception '44 revocation incorrect';end if;
 begin perform eoh_stage_salkim_approval_private.submit_core(a,p2,'media','create',gen_random_uuid(),'New team',b,0);raise exception '44 revoked still submits';exception when insufficient_privilege then null;end;
 -- 45 reappointment uses version and explicit new audited action.
 perform eoh_stage_salkim_approval_private.central_change_core(sup,'department_admin','media',a,true,2,gen_random_uuid(),'test restore');
 -- 46 emergency suspension exact scoped version; access stops; then safely revoke lead candidate.
 perform eoh_stage_salkim_approval_private.central_change_core(sup,'cluster_status','media',k,false,1,gen_random_uuid(),'test suspend');
 if eoh_stage_salkim_approval_private.access_core(b,'media',k) then raise exception '46 suspended access';end if;
 perform eoh_stage_salkim_approval_private.central_change_core(sup,'candidate','media',b,false,1,gen_random_uuid(),'test revoke suspended');
 -- 47 cannot resume with withdrawn candidate.
 begin perform eoh_stage_salkim_approval_private.central_change_core(sup,'cluster_status','media',k,true,2,gen_random_uuid(),'unsafe resume');raise exception '47 unsafe resume';exception when insufficient_privilege then null;end;
 -- 48 suspended cluster can receive an independently approved replacement but stays suspended.
 perform eoh_stage_salkim_approval_private.central_change_core(sup,'candidate','media',c,true,0,gen_random_uuid(),'replacement candidate');
 perform eoh_stage_salkim_approval_private.submit_core(a,p2,'media','replace',k,'Media team',c,2);
 perform eoh_stage_salkim_approval_private.decide_core(sup,p2,'approved',null);
 if eoh_stage_salkim_approval_private.access_core(c,'media',k) or (select version from eoh_stage_salkim_approval_private.clusters where id=k)<>3 then raise exception '48 approval resumed cluster';end if;
 -- 49 explicit resume after approved new leader, old access remains denied.
 perform eoh_stage_salkim_approval_private.central_change_core(sup,'cluster_status','media',k,true,3,gen_random_uuid(),'safe resume');
 if not eoh_stage_salkim_approval_private.access_core(c,'media',k) or eoh_stage_salkim_approval_private.access_core(b,'media',k) then raise exception '49 resume failed';end if;
 -- 50 admin can't be appointed elsewhere while leading active cluster.
 begin perform eoh_stage_salkim_approval_private.central_change_core(sup,'department_admin','projects',c,true,0,gen_random_uuid(),'cross lead');raise exception '50 cross department lead';exception when insufficient_privilege then null;end;
 -- 51 central snapshot super only; records do not expose private credentials.
 begin perform eoh_stage_salkim_approval_private.central_snapshot_core(a);raise exception '51 data leak';exception when insufficient_privilege then null;end;
 j:=eoh_stage_salkim_approval_private.central_snapshot_core(sup);
 if jsonb_array_length(j->'catalog')<>24 or jsonb_array_length(j->'events')<>8 or j::text ~ 'encrypted_password|secret|access_token|refresh_token' then raise exception '51 bad audit projection %',jsonb_array_length(j->'events');end if;
 -- 52 app roles cannot execute actor bypass or directly mutate authority/audit.
 if has_function_privilege('authenticated','eoh_stage_salkim_approval_private.central_change_core(uuid,text,text,uuid,boolean,integer,uuid,text)','EXECUTE') or
 has_function_privilege('anon','public.eoh_stage_central_appointment_change(text,text,uuid,boolean,integer,uuid,text)','EXECUTE') or
 has_table_privilege('authenticated','eoh_stage_salkim_approval_private.central_audit','SELECT,INSERT,UPDATE,DELETE') or
 has_table_privilege('authenticated','eoh_stage_salkim_approval_private.department_admins','SELECT,INSERT,UPDATE,DELETE') then raise exception '52 direct bypass';end if;
end$$;
-- 53 AAL1 or a forged AAL2 without matching live session cannot use central endpoint.
set local role authenticated;
do $$begin begin perform public.eoh_stage_central_appointment_change('department_admin','radio',gen_random_uuid(),true,0,gen_random_uuid(),'fake');raise exception '53 fake auth grant';exception when insufficient_privilege then null;end;end$$;
reset role;
-- 54 original private scope mutators are no longer app-executable.
do $$begin if has_function_privilege('authenticated','eoh_stage_delegation_private.module_change(text,uuid,uuid,jsonb,jsonb)','EXECUTE') or has_function_privilege('authenticated','eoh_stage_section_private.admin_change(text,uuid,uuid,jsonb,jsonb)','EXECUTE') then raise exception '54 legacy direct bypass';end if;end$$;
-- 55 both existing public scope mutation routes fail closed without a live MFA session.
set local role authenticated;
do $$begin
 begin perform public.eoh_stage_module_delegation_change('academy',gen_random_uuid(),gen_random_uuid(),'{}','{}');raise exception '55 old module bypass';exception when insufficient_privilege then null;end;
 begin perform public.eoh_stage_section_admin_change('commerce',gen_random_uuid(),gen_random_uuid(),'{}','{}');raise exception '55 old section bypass';exception when insufficient_privilege then null;end;
end$$;
reset role;
select '55/55 rollback-only SQL checks passed' as result;
rollback;
