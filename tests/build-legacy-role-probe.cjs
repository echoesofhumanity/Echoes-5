// Prints a transaction-only, namespaced SQL probe. Run ONLY on verified isolated staging.
const fs=require('node:fs'),path=require('node:path');
const dir=path.join(__dirname,'../security/admin-v3-integration');
const read=name=>fs.readFileSync(path.join(dir,name),'utf8');
function translate(name) {
  const map={
    'eoh_admin_v3_auth_private.session_actor':'eoh_rr_probe_20261230.session_actor',
    'eoh_admin_v3_roles_private':'eoh_rr_priv_20261230',
    'public.admin_user_roles':'eoh_rr_probe_20261230.admin_user_roles',
    'public.admin_roles':'eoh_rr_probe_20261230.admin_roles',
    'auth.users':'eoh_rr_probe_20261230.users',
    'auth.mfa_factors':'eoh_rr_probe_20261230.mfa_factors',
    'public.eoh_admin_v3_set_operational_roles':'eoh_rr_probe_20261230.eoh_admin_v3_set_operational_roles'
  };
  let x=read(name);
  for (const [a,b] of Object.entries(map)) x=x.replaceAll(a,b);
  return x.replace(/^begin;\s*$/gm,'').replace(/^commit;\s*$/gm,'');
}
const q=read('legacy-operational-roles.PROBE-PREAMBLE.sql')+translate('legacy-operational-roles.REVIEW.sql')+
read('legacy-operational-roles.PROBE-CHECKS.sql')+translate('legacy-operational-roles.RESTORE-REVIEW.sql')+`
do $test$
begin
 if not has_table_privilege('authenticated','eoh_rr_probe_20261230.admin_user_roles','INSERT') or has_table_privilege('authenticated','eoh_rr_probe_20261230.admin_user_roles','DELETE') or has_table_privilege('authenticated','eoh_rr_probe_20261230.admin_user_roles','TRUNCATE') then raise exception 'restore ACL invalid';end if;
 if has_function_privilege('authenticated','eoh_rr_probe_20261230.eoh_admin_v3_set_operational_roles(uuid,uuid[],uuid[],text)','EXECUTE') then raise exception 'restore RPC still enabled';end if;
 if (select count(*) from eoh_rr_priv_20261230.role_events)<>3 then raise exception 'restore lost audit';end if;
end $test$;
rollback;
select to_regnamespace('eoh_rr_probe_20261230') is null and to_regnamespace('eoh_rr_priv_20261230') is null as rollback_clean;
`;
if (/\b(?:public\.admin_user_roles|public\.admin_roles|auth\.users|auth\.mfa_factors|eoh_admin_v3_auth_private\.session_actor|eoh_admin_v3_roles_private)\b|^commit;/im.test(q)) throw Error('Unexpected live target in probe');
process.stdout.write(q);
