// Generates one rollback-only transaction. Run ONLY on the verified synthetic staging project.
const fs=require('node:fs'),path=require('node:path');
const dir=path.join(__dirname,'../security/admin-v3-integration');
const read=n=>fs.readFileSync(path.join(dir,n+'.sql'),'utf8');
const pre=read('scoped-appointments-entry.PROBE-PREAMBLE').replaceAll('eoh_scope_probe_20261230','eoh_work_probe_20261230')+
"\nalter table eoh_work_probe_20261230.users add column email text;\ninsert into eoh_work_probe_20261230.users(id,email_confirmed_at,is_anonymous) select ('10000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid,now(),false from generate_series(9,11) n;\nupdate eoh_work_probe_20261230.users set email='fixture-'||right(id::text,2)||'@example.invalid';\n";
function translate(s){
 return read(s).replaceAll('eoh_admin_v3_appointments_private','eoh_work_central_20261230')
 .replaceAll('eoh_admin_v3_volunteers_private','eoh_work_vol_20261230')
 .replaceAll('eoh_admin_v3_auth_private.session_actor','eoh_work_probe_20261230.session_actor')
 .replaceAll('auth.uid()','eoh_work_probe_20261230.uid()')
 .replaceAll('auth.users','eoh_work_probe_20261230.users')
 .replaceAll('public.admin_user_roles','eoh_work_probe_20261230.admin_user_roles')
 .replaceAll('public.admin_roles','eoh_work_probe_20261230.admin_roles')
 .replaceAll('public.eoh_admin_v3_appointments_','eoh_work_probe_20261230.eoh_admin_v3_appointments_')
 .replaceAll('public.eoh_admin_v3_salkim_','eoh_work_probe_20261230.eoh_admin_v3_salkim_')
 .replaceAll('public.eoh_admin_v3_volunteers_','eoh_work_probe_20261230.eoh_admin_v3_volunteers_')
 .replace(/^begin;\s*$/gm,'').replace(/^commit;\s*$/gm,'');
}
const q=pre+translate('scoped-appointments-entry.REVIEW')+translate('central-appointments.REVIEW')+
translate('salkim-volunteer-work.REVIEW')+read('salkim-volunteer-work.PROBE-CHECKS')+
translate('salkim-volunteer-work.RESTORE-REVIEW')+`
do $test$ begin
 if (select enabled from eoh_work_vol_20261230.release_control) is distinct from false then raise exception 'restore switch';end if;
 if has_function_privilege('authenticated','eoh_work_probe_20261230.eoh_admin_v3_volunteers_snapshot(text,uuid)','EXECUTE') then raise exception 'restore ACL';end if;
 if (select count(*) from eoh_work_vol_20261230.memberships)<>1 or (select count(*) from eoh_work_vol_20261230.tasks)<>2 or (select count(*) from eoh_work_central_20261230.clusters)<>2 then raise exception 'restore history';end if;
end $test$;
rollback;
select to_regnamespace('eoh_work_probe_20261230') is null and to_regnamespace('eoh_work_central_20261230') is null and to_regnamespace('eoh_work_vol_20261230') is null as rollback_clean;
`;
if (/\b(?:public\.admin_user_roles|public\.admin_roles|auth\.users|auth\.uid\(|eoh_admin_v3_auth_private\.session_actor|eoh_admin_v3_appointments_private|eoh_admin_v3_volunteers_private|public\.eoh_admin_v3_|storage\.)|^commit;/im.test(q)) throw Error('Unexpected live target in probe');
process.stdout.write(q);
