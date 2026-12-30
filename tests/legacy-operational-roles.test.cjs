const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const dir=path.join(__dirname,'..');
const source=fs.readFileSync(path.join(dir,'admin-v3/admins/admins.js'),'utf8');
const html=fs.readFileSync(path.join(dir,'admin-v3/index.html'),'utf8');
const sql=fs.readFileSync(path.join(dir,'security/admin-v3-integration/legacy-operational-roles.REVIEW.sql'),'utf8');
const restore=fs.readFileSync(path.join(dir,'security/admin-v3-integration/legacy-operational-roles.RESTORE-REVIEW.sql'),'utf8');
function boot({superAdmin=true,response={data:{contract:1,changed:true,roles:[]}},rows=[]}={}) {
  const calls=[],tables=[];
  const db={rpc:async(name,args)=>{calls.push({name,args});return response},from(name){
    tables.push(name);const q={select(){return q},eq(){return q},order:async()=>({data:rows,error:null})};return q;
  }};
  const window={db,EchoesAdminRoles:{isSuperAdmin:()=>superAdmin},confirm:()=>true};
  const document={getElementById:()=>null,addEventListener(){}};
  vm.runInNewContext(source,{window,document,console});
  return {api:window.EchoesAdminAdmins,calls,tables};
}
test('no direct insert or delete remains; reason field is present and super-admin choices are locked',()=>{
  assert.doesNotMatch(source,/\.(?:insert|delete|update)\(/);assert.match(html,/id="adminRoleReason"/);
  assert.match(source,/checkbox.disabled = protectedAccount \|\| role.slug === "super_admin"/);
});
test('role removal is atomic through one RPC, including complete revocation',async()=>{
  const h=boot();await h.api.setRoles('target',[],'Remove old assignment',['old']);
  assert.equal(h.calls.length,1);assert.equal(h.calls[0].name,'eoh_admin_v3_set_operational_roles');
  assert.equal(JSON.stringify(h.calls[0].args),JSON.stringify({p_target:'target',p_expected:['old'],p_roles:[],p_reason:'Remove old assignment'}));
});
test('role replacement uses the exact shown previous state and one request',async()=>{
  const h=boot({response:{data:{contract:1,changed:true,roles:['new']}}});
  await h.api.setRoles('target',['new'],'New operational role',['old']);assert.equal(h.calls.length,1);
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls[0].args.p_expected)),['old']);
});
test('missing reason, missing previous state and non-super admin do not call RPC',async()=>{
  const h=boot();await assert.rejects(h.api.setRoles('target',[],'x',['old']),/reason/);
  await assert.rejects(h.api.setRoles('target',[],'Remove role'),/Reload/);
  const n=boot({superAdmin:false});await assert.rejects(n.api.setRoles('target',[],'Remove role',['old']),/Super Admin/);
  assert.equal(h.calls.length+n.calls.length,0);
});
test('malformed receipt and denied mutation fail without falling back to table writes',async()=>{
  const h=boot({response:{data:{contract:1,changed:true,roles:['unexpected']}}});
  await assert.rejects(h.api.setRoles('target',[],'Remove role',['old']),/receipt/);assert.equal(h.tables.length,0);
  const d=boot({response:{error:new Error('denied')}});await assert.rejects(d.api.setRoles('target',[],'Remove role',['old']),/denied/);assert.equal(d.tables.length,0);
});
test('SQL uses live MFA, independent actor, expected state and private protected audit; no broad direct ACL',()=>{
  assert.match(sql,/session_actor\(true\)/);assert.match(sql,/actor=p_target/);assert.match(sql,/Super Admin recovery accounts/);
  assert.match(sql,/current_roles is distinct from expected/);assert.match(sql,/role_events/);
  assert.match(sql,/revoke insert,update,delete,truncate/);assert.doesNotMatch(sql,/grant delete/i);
  assert.match(restore,/grant insert/);assert.doesNotMatch(restore,/grant delete|drop table|truncate table/i);
});
