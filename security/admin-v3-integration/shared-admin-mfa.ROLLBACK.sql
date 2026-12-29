-- Append this after acceptance.ROLLBACK.sql with its final rollback removed; always rollback.
do $$begin
 if has_function_privilege('authenticated','eoh_stage_delegation_private.change(text,uuid,uuid,jsonb,jsonb)','EXECUTE') or
 has_function_privilege('anon','public.eoh_stage_admin_mfa_state()','EXECUTE') or
 not has_function_privilege('authenticated','public.eoh_stage_admin_mfa_state()','EXECUTE') then raise exception '26 old direct bypass or MFA privileges'; end if;
end$$;
-- AAL2 claim without a real matching session is not authorized.
set local role authenticated;
do $$declare j jsonb;begin
 j:=public.eoh_stage_admin_mfa_state();
 if j is distinct from '{"contract":1,"eligible":false,"authorized":false}'::jsonb then raise exception '27 forged session accepted';end if;
 begin perform public.eoh_stage_delegation_change('lead.set',gen_random_uuid(),gen_random_uuid(),'{}','{}');raise exception '28 direct grant allowed';exception when insufficient_privilege then null;end;
end$$;
reset role;
do $$declare sup uuid; j jsonb;begin
 select actor into sup from eoh_stage_delegation_private.admins where active and synthetic_only limit 1;
 j:=eoh_stage_salkim_approval_private.snapshot_core(sup);
 if j->>'role'<>'super_admin' or j->>'actor'<>sup::text or jsonb_array_length(j->'proposals')<>5 or jsonb_array_length(j->'candidates')<>0 then raise exception '29 projection invalid';end if;
end$$;
-- 30-31 Old volunteer create cannot bypass the proposal path, including direct private RPC.
do $$begin
 if has_function_privilege('authenticated','eoh_stage_volunteers_private.change(text,uuid,integer,uuid,jsonb)','EXECUTE') then raise exception '30 old volunteer bypass';end if;
end$$;
set local role authenticated;
do $$begin begin perform public.eoh_stage_volunteers_change('cluster.create',null,null,gen_random_uuid(),'{}');raise exception '31 direct cluster creation allowed';exception when insufficient_privilege then null;end;end$$;
reset role;
select '31/31 rollback-only SQL checks passed' as result;
rollback;
