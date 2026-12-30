// Generates a transaction-only fixture probe. Run ONLY on the verified isolated staging project.
const fs=require('node:fs'),path=require('node:path');
const dir=path.join(__dirname,'../security/admin-v3-integration');
const read=s=>fs.readFileSync(path.join(dir,'scoped-appointments-entry.'+s+'.sql'),'utf8');
function translate(s) {
 return read(s)
 .replaceAll('eoh_admin_v3_appointments_private','eoh_scope_priv_20261230')
 .replaceAll('eoh_admin_v3_auth_private.session_actor','eoh_scope_probe_20261230.session_actor')
 .replaceAll('auth.uid()','eoh_scope_probe_20261230.uid()')
 .replaceAll('auth.users','eoh_scope_probe_20261230.users')
 .replaceAll('public.admin_user_roles','eoh_scope_probe_20261230.admin_user_roles')
 .replaceAll('public.admin_roles','eoh_scope_probe_20261230.admin_roles')
 .replaceAll('public.eoh_admin_v3_appointments_','eoh_scope_probe_20261230.eoh_admin_v3_appointments_')
 .replaceAll('public.eoh_admin_v3_salkim_','eoh_scope_probe_20261230.eoh_admin_v3_salkim_')
 .replace(/^begin;\s*$/gm,'').replace(/^commit;\s*$/gm,'');
}
const q=read('PROBE-PREAMBLE')+translate('REVIEW')+read('PROBE-CHECKS')+translate('RESTORE-REVIEW')+`
do $test$ begin
 if (select enabled from eoh_scope_priv_20261230.release_control) is distinct from false then raise exception 'reverse switch'; end if;
 if has_function_privilege('authenticated','eoh_scope_probe_20261230.eoh_admin_v3_appointments_access_state()','EXECUTE') or has_function_privilege('authenticated','eoh_scope_probe_20261230.eoh_admin_v3_appointments_capability()','EXECUTE') then raise exception 'reverse ACL'; end if;
 if (select count(*) from eoh_scope_priv_20261230.department_admins)<>6 or (select count(*) from eoh_scope_probe_20261230.admin_user_roles)<>1 then raise exception 'reverse lost history or added legacy grant'; end if;
end $test$;
rollback;
select to_regnamespace('eoh_scope_probe_20261230') is null and to_regnamespace('eoh_scope_priv_20261230') is null as rollback_clean;
`;
if (/\b(?:public\.admin_user_roles|public\.admin_roles|auth\.users|auth\.uid\(|eoh_admin_v3_auth_private\.session_actor|eoh_admin_v3_appointments_private|public\.eoh_admin_v3_)|^commit;/im.test(q)) throw Error('Unexpected live target in probe');
process.stdout.write(q);
