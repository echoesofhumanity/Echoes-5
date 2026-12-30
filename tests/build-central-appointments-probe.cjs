// Only execute generated fixture on verified isolated staging, never production.
const fs=require('node:fs'),path=require('node:path');
const dir=path.join(__dirname,'../security/admin-v3-integration');
const read=s=>fs.readFileSync(path.join(dir,s+'.sql'),'utf8');
const pre=read('scoped-appointments-entry.PROBE-PREAMBLE').replaceAll('eoh_scope_probe_20261230','eoh_central_probe_20261230')+
"\nalter table eoh_central_probe_20261230.users add column email text;\nupdate eoh_central_probe_20261230.users set email='fixture-'||right(id::text,2)||'@example.invalid';\n";
function translate(s){
 return read(s).replaceAll('eoh_admin_v3_appointments_private','eoh_central_priv_20261230')
 .replaceAll('eoh_admin_v3_auth_private.session_actor','eoh_central_probe_20261230.session_actor')
 .replaceAll('auth.uid()','eoh_central_probe_20261230.uid()')
 .replaceAll('auth.users','eoh_central_probe_20261230.users')
 .replaceAll('public.admin_user_roles','eoh_central_probe_20261230.admin_user_roles')
 .replaceAll('public.admin_roles','eoh_central_probe_20261230.admin_roles')
 .replaceAll('public.eoh_admin_v3_appointments_','eoh_central_probe_20261230.eoh_admin_v3_appointments_')
 .replaceAll('public.eoh_admin_v3_salkim_','eoh_central_probe_20261230.eoh_admin_v3_salkim_')
 .replace(/^begin;\s*$/gm,'').replace(/^commit;\s*$/gm,'');
}
const q=pre+translate('scoped-appointments-entry.REVIEW')+translate('central-appointments.REVIEW')+
read('central-appointments.PROBE-CHECKS')+translate('central-appointments.RESTORE-REVIEW')+translate('scoped-appointments-entry.RESTORE-REVIEW')+`
do $test$ begin
 if (select enabled from eoh_central_priv_20261230.release_control) is distinct from false then raise exception 'restore switch';end if;
 if has_function_privilege('authenticated','eoh_central_probe_20261230.eoh_admin_v3_appointments_snapshot()','EXECUTE') then raise exception 'restore RPC ACL';end if;
 if (select count(*) from eoh_central_priv_20261230.central_audit)<>7 or (select count(*) from eoh_central_priv_20261230.proposals)<>4 then raise exception 'restore history';end if;
end $test$;
rollback;
select to_regnamespace('eoh_central_probe_20261230') is null and to_regnamespace('eoh_central_priv_20261230') is null as rollback_clean;
`;
if (/\b(?:public\.admin_user_roles|public\.admin_roles|auth\.users|auth\.uid\(|eoh_admin_v3_auth_private\.session_actor|eoh_admin_v3_appointments_private|public\.eoh_admin_v3_)|^commit;/im.test(q)) throw Error('Unexpected live target in probe');
process.stdout.write(q);
