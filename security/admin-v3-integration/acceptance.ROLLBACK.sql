-- Append after salkim-approval.stage.sql inside BEGIN; always ROLLBACK.
-- Real database transaction, synthetic role fixtures only in the new schema.
do $$
declare a uuid; b uuid; c uuid; sup uuid; p1 uuid:=gen_random_uuid(); p2 uuid:=gen_random_uuid(); p3 uuid:=gen_random_uuid();
 p4 uuid:=gen_random_uuid(); p5 uuid:=gen_random_uuid(); k uuid:=gen_random_uuid(); k2 uuid:=gen_random_uuid(); k3 uuid:=gen_random_uuid(); j jsonb; actors uuid[];
begin
 select actor into sup from eoh_stage_delegation_private.admins where active and synthetic_only limit 1;
 select array_agg(actor order by actor) into actors from eoh_stage_shared_private.roles where active and synthetic_only and role in ('editor','publisher') and actor<>sup;
 a:=actors[1]; b:=actors[2]; c:=actors[3];
 if a is null or b is null or c is null or sup is null then raise exception 'synthetic fixtures unavailable';end if;
 insert into eoh_stage_salkim_approval_private.department_admins values('radio',a,true),('tv',c,true);
 insert into eoh_stage_salkim_approval_private.candidates values('radio',b,true),('radio',c,true),('radio',a,true),('tv',b,true);
 -- 01 Unassigned publisher does not become admin.
 begin perform eoh_stage_salkim_approval_private.submit_core(b,p1,'radio','create',k,'Test',c,0);raise exception '01 unexpected allow';exception when insufficient_privilege then null;end;
 -- 02 Cross-department proposal denied.
 begin perform eoh_stage_salkim_approval_private.submit_core(a,p1,'tv','create',k,'Test',b,0);raise exception '02 unexpected allow';exception when insufficient_privilege then null;end;
 -- 03 Self nomination denied.
 begin perform eoh_stage_salkim_approval_private.submit_core(a,p1,'radio','create',k,'Test',a,0);raise exception '03 unexpected allow';exception when insufficient_privilege then null;end;
 -- 04 Submission opens no access or cluster.
 j:=eoh_stage_salkim_approval_private.submit_core(a,p1,'radio','create',k,'Test',b,0);
 if j->>'state'<>'pending' or exists(select 1 from eoh_stage_salkim_approval_private.clusters) or eoh_stage_salkim_approval_private.access_core(b,'radio',k) then raise exception '04 pending opened access';end if;
 -- 05 Submission exact replay, no duplicate.
 if eoh_stage_salkim_approval_private.submit_core(a,p1,'radio','create',k,'Test',b,0) is distinct from j then raise exception '05 replay mismatch';end if;
 -- 06 altered replay denied.
 begin perform eoh_stage_salkim_approval_private.submit_core(a,p1,'radio','create',k,'Altered',b,0);raise exception '06 unexpected allow';exception when invalid_parameter_value then null;end;
 -- 07 proposer cannot self approve.
 begin perform eoh_stage_salkim_approval_private.decide_core(a,p1,'approved',null);raise exception '07 unexpected allow';exception when insufficient_privilege then null;end;
 -- 08 other department does not see proposals.
 if jsonb_array_length(eoh_stage_salkim_approval_private.snapshot_core(c)->'proposals')<>0 then raise exception '08 cross-dept read';end if;
 -- 09 rejection is final, no cluster or authority.
 j:=eoh_stage_salkim_approval_private.decide_core(sup,p1,'rejected','Synthetic reason');
 if j->>'state'<>'rejected' or eoh_stage_salkim_approval_private.access_core(b,'radio',k) or exists(select 1 from eoh_stage_salkim_approval_private.clusters) then raise exception '09 rejected opened access';end if;
 -- 10 rejected proposal cannot later be approved.
 begin perform eoh_stage_salkim_approval_private.decide_core(sup,p1,'approved',null);raise exception '10 unexpected allow';exception when serialization_failure then null;end;
 -- 11 new proposal and approval atomically create the scoped assignment.
 perform eoh_stage_salkim_approval_private.submit_core(a,p2,'radio','create',k,'Test',b,0);
 j:=eoh_stage_salkim_approval_private.decide_core(sup,p2,'approved',null);
 if j->>'state'<>'approved' or not eoh_stage_salkim_approval_private.access_core(b,'radio',k) or (select count(*) from eoh_stage_salkim_approval_private.clusters)<>1 then raise exception '11 approval failed';end if;
 -- 12 approval replay exact, version unchanged.
 if eoh_stage_salkim_approval_private.decide_core(sup,p2,'approved',null) is distinct from j or (select version from eoh_stage_salkim_approval_private.clusters where id=k)<>1 then raise exception '12 bad replay';end if;
 -- 13 approved lead cannot use different department/cluster.
 if eoh_stage_salkim_approval_private.access_core(b,'tv',k) or eoh_stage_salkim_approval_private.access_core(b,'radio',k2) then raise exception '13 boundary failed';end if;
 -- 14 cross-department replacement denied.
 begin perform eoh_stage_salkim_approval_private.submit_core(c,p3,'tv','replace',k,'Test',b,1);raise exception '14 unexpected allow';exception when serialization_failure then null;end;
 -- Remove the separate TV fixture role before nominating that account for Radio.
 update eoh_stage_salkim_approval_private.department_admins set active=false where department='tv' and actor=c;
 -- 15 replacement pending preserves old lead and blocks new.
 perform eoh_stage_salkim_approval_private.submit_core(a,p3,'radio','replace',k,'Test',c,1);
 if not eoh_stage_salkim_approval_private.access_core(b,'radio',k) or eoh_stage_salkim_approval_private.access_core(c,'radio',k) then raise exception '15 pending replacement grants';end if;
 -- 16 candidate eligibility rechecked at approval.
 update eoh_stage_salkim_approval_private.candidates set active=false where department='radio' and actor=c;
 begin perform eoh_stage_salkim_approval_private.decide_core(sup,p3,'approved',null);raise exception '16 unexpected allow';exception when insufficient_privilege then null;end;
 update eoh_stage_salkim_approval_private.candidates set active=true where department='radio' and actor=c;
 -- 17 approval swaps lead and version atomically.
 perform eoh_stage_salkim_approval_private.decide_core(sup,p3,'approved',null);
 if eoh_stage_salkim_approval_private.access_core(b,'radio',k) or not eoh_stage_salkim_approval_private.access_core(c,'radio',k) or (select version from eoh_stage_salkim_approval_private.clusters where id=k)<>2 then raise exception '17 reassignment failed';end if;
 -- 18 stale version denied.
 begin perform eoh_stage_salkim_approval_private.submit_core(a,p4,'radio','replace',k,'Test',b,1);raise exception '18 unexpected allow';exception when serialization_failure then null;end;
 -- 19 proposer can withdraw pending; does not create cluster.
 perform eoh_stage_salkim_approval_private.submit_core(a,p4,'radio','create',k2,'Test 2',b,0);
 j:=eoh_stage_salkim_approval_private.decide_core(a,p4,'withdrawn',null);
 if j->>'state'<>'withdrawn' or exists(select 1 from eoh_stage_salkim_approval_private.clusters where id=k2) then raise exception '19 withdrawal failed';end if;
 -- 20 withdrawn cannot be approved.
 begin perform eoh_stage_salkim_approval_private.decide_core(sup,p4,'approved',null);raise exception '20 unexpected allow';exception when serialization_failure then null;end;
 -- 21 approval rechecks proposer active role.
 perform eoh_stage_salkim_approval_private.submit_core(a,p5,'radio','create',k3,'Test 3',b,0);
 update eoh_stage_salkim_approval_private.department_admins set active=false where department='radio' and actor=a;
 begin perform eoh_stage_salkim_approval_private.decide_core(sup,p5,'approved',null);raise exception '21 unexpected allow';exception when insufficient_privilege then null;end;
 -- 22 candidate revoked => approved cluster access rejected.
 update eoh_stage_salkim_approval_private.candidates set active=false where department='radio' and actor=c;
 if eoh_stage_salkim_approval_private.access_core(c,'radio',k) then raise exception '22 revoked lead allowed';end if;
 -- 23 public direct writes and internal actor bypass denied for app roles.
 if has_table_privilege('authenticated','eoh_stage_salkim_approval_private.clusters','SELECT,INSERT,UPDATE,DELETE')
 or has_table_privilege('authenticated','eoh_stage_salkim_approval_private.proposals','SELECT,INSERT,UPDATE,DELETE')
 or has_table_privilege('authenticated','eoh_stage_salkim_approval_private.department_admins','INSERT,UPDATE,DELETE')
 or has_table_privilege('authenticated','eoh_stage_salkim_approval_private.candidates','INSERT,UPDATE,DELETE')
 or has_function_privilege('authenticated','eoh_stage_salkim_approval_private.submit_core(uuid,uuid,text,text,uuid,text,uuid,integer)','EXECUTE')
 or has_function_privilege('authenticated','eoh_stage_salkim_approval_private.decide_core(uuid,uuid,text,text)','EXECUTE')
 or has_function_privilege('anon','public.eoh_stage_salkim_submit(uuid,text,text,uuid,text,uuid,integer)','EXECUTE')
 or has_function_privilege('anon','public.eoh_stage_salkim_decide(uuid,text,text)','EXECUTE')
 or has_function_privilege('anon','public.eoh_stage_salkim_snapshot()','EXECUTE')
 or has_function_privilege('anon','public.eoh_stage_salkim_access(text,uuid)','EXECUTE')
 then raise exception '23 privileges bypass';end if;
end $$;
-- 24-25 Public app API denies AAL1 and fake AAL2 with no matching live session.
select set_config('request.jwt.claims',jsonb_build_object('sub',(select actor from eoh_stage_shared_private.roles where active and synthetic_only limit 1),'role','authenticated','aal','aal1')::text,true);
set local role authenticated;
do $$begin begin perform public.eoh_stage_salkim_snapshot();raise exception '24 unexpected allow';exception when insufficient_privilege then null;end;end$$;
reset role;
select set_config('request.jwt.claims',jsonb_build_object('sub',(select actor from eoh_stage_shared_private.roles where active and synthetic_only limit 1),'role','authenticated','aal','aal2','session_id',gen_random_uuid())::text,true);
set local role authenticated;
do $$begin begin perform public.eoh_stage_salkim_snapshot();raise exception '25 unexpected allow';exception when insufficient_privilege then null;end;end$$;
reset role;
select '25/25 rollback-only SQL checks passed' as result, count(*) filter(where state='approved') as approvals, count(*) filter(where state='rejected') as rejections, count(*) filter(where state='withdrawn') as withdrawals, count(*) filter(where state='pending') as pending from eoh_stage_salkim_approval_private.proposals;
rollback;
