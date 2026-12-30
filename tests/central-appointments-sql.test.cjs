const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const dir=path.join(__dirname,'../security/admin-v3-integration');
const read=n=>fs.readFileSync(path.join(dir,n+'.sql'),'utf8');
const sql=read('central-appointments.REVIEW'),scope=read('scoped-appointments-entry.REVIEW'),reverse=read('central-appointments.RESTORE-REVIEW');
test('production central SQL uses the exact enabled-by-capability RPC signatures',()=>{
 const signatures=[
 'eoh_admin_v3_appointments_snapshot()',
 'eoh_admin_v3_appointments_change(text,text,uuid,boolean,integer,uuid,text,uuid)',
 'eoh_admin_v3_salkim_submit(uuid,text,text,uuid,text,uuid,integer,uuid)',
 'eoh_admin_v3_salkim_decide(uuid,text,text,uuid)'];
 for(const name of signatures){
  assert.ok(scope.includes("to_regprocedure('public."+name+"')"));
  assert.ok(sql.includes('public.'+name));
  assert.ok(reverse.includes('public.'+name));
 }
 assert.match(sql,/me uuid:=eoh_admin_v3_auth_private\.session_actor\(true\)/);
 assert.match(sql,/me is distinct from p_expected_actor/);
 assert.match(sql,/not eoh_admin_v3_appointments_private\.feature_ready\(\)/);
 assert.ok(!/set enabled\s*=\s*true/i.test(sql));
});
test('central operations preserve independent scope, audited versions, and deny direct table access',()=>{
 assert.match(sql,/not eoh_admin_v3_appointments_private\.department_admin\(me,p_department\)/);
 assert.match(sql,/not eoh_admin_v3_appointments_private\.super_admin\(me\) or me=p\.proposer or me=p\.proposed_lead/);
 assert.match(sql,/proposal eligibility changed/);
 assert.match(sql,/request replay mismatch/);
 assert.match(sql,/stale or out-of-scope assignment/);
 assert.match(sql,/insert into eoh_admin_v3_appointments_private\.central_audit/);
 assert.match(sql,/revoke all on all tables in schema eoh_admin_v3_appointments_private from public,anon,authenticated/);
 assert.ok(!/insert into public\.admin_user_roles|update public\.admin_user_roles|delete from public\.admin_user_roles/i.test(sql));
 assert.ok(!/eoh_stage_|synthetic_only|@example\./i.test(sql));
});
test('combined SQL probe only targets temporary synthetic fixture namespaces and rollback',()=>{
 const probe=cp.execFileSync(process.execPath,[path.join(__dirname,'build-central-appointments-probe.cjs')],{encoding:'utf8'});
 assert.match(probe,/^begin;/m); assert.match(probe,/^rollback;/m);assert.match(probe,/rollback_clean/);
 assert.ok(!/^commit;/mi.test(probe));
 assert.ok(!/\bauth\.users\b|\bpublic\.eoh_admin_v3_|\beoh_admin_v3_appointments_private\b/.test(probe));
});
