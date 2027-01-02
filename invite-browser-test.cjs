const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const root=path.resolve('.');
const ID='11111111-1111-4111-8111-111111111111', FACTOR='22222222-2222-4222-8222-222222222222';
const mock=`(function(){
const id='${ID}',factor='${FACTOR}',k='mock.session',logKey='mock.audit';
const read=()=>JSON.parse(localStorage.getItem(k)||'null');
const audit=x=>localStorage.setItem(logKey,JSON.stringify([...JSON.parse(localStorage.getItem(logKey)||'[]'),x]));
const write=x=>localStorage.setItem(k,JSON.stringify(x));
const result=data=>({data,error:null});const fail=()=>({data:null,error:{message:'synthetic rejection'}});
const current=()=>read()?{user:{id},access_token:'synthetic-only'}:null;
const state=(w)=>{const s=read();const eligible=Boolean(s&&s.workspace===w);return {contract:1,actor:s?id:null,eligible,authorized:eligible&&s.aal==='aal2'&&!s.denied,...(w!=='legacy'?{workspace:w}:{})}};
const permissions=['content.view','content.manage','media.view','media.manage'];
window.db={
supabaseUrl:'https://nlawhidxubnmoxtcxbiq.supabase.co',
functions:{async invoke(name,{body}){audit('inviteInvoke');const expires_at=new Date(Date.now()+86400000).toISOString();localStorage.setItem('mock.invite',JSON.stringify({id,email:body.email,state:'pending',revoke_allowed:true,expires_at}));return result({contract:2,id,email:body.email,expires_at,link:location.origin+'/Echoes-5/admin-v3/invite.html#invite='+id+'&code='+'a'.repeat(64)})}},
auth:{
 getSession:async()=>result({session:current()}),
 getUser:async()=>result({user:current()?.user||null}),
 signInWithPassword:async({email,password})=>{audit('password');if(password!=='synthetic-password')return fail();const ws=email.split('@')[0];write({workspace:ws,aal:localStorage.getItem('mock.aalOverride')||'aal1'});return result({session:current(),user:{id}})},
 signOut:async()=>{audit('signOut');localStorage.removeItem(k);return result({})},
 onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),
 mfa:{
  getAuthenticatorAssuranceLevel:async()=>result({currentLevel:read()?.aal||null,nextLevel:'aal2'}),
  listFactors:async()=>result({all:[{id:factor,status:'verified',factor_type:'totp',friendly_name:'Synthetic TOTP'}]}),
  challengeAndVerify:async({factorId,code})=>{audit('mfa');if(factorId!==factor||code!=='987654')return fail();write({...read(),aal:'aal2'});return result({})}
 }
},
rpc:async (name,body)=>{
 audit('rpc:'+name);
 if(name==='eoh_admin_v3_invite_admin_state'){
  const s=read();if(s?.workspace!=='legacy'||s.aal!=='aal2'||s.inviteDenied)return fail();
  const invite=JSON.parse(localStorage.getItem('mock.invite')||'null');return result({contract:2,actor:id,enabled:true,invitations:invite?[invite]:[]});
 }
 if(name==='eoh_admin_v3_invite_revoke'){const s=read(),i=JSON.parse(localStorage.getItem('mock.invite')||'null');if(s?.aal!=='aal2'||!i||body?.p_id!==id||i.state!=='pending')return fail();localStorage.setItem('mock.invite',JSON.stringify({...i,state:'revoked',revoke_allowed:false}));return result({contract:2,id,revoked:true});}
 if(name==='eoh_admin_v3_appointments_capability'){
  const s=read(),role=s?.workspace==='legacy'?'super_admin':s?.workspace==='appointments'?'department_admin':null;
  return result({contract:1,actor:s?id:null,enabled:Boolean(role&&s.aal==='aal2'&&!s.denied&&!s.appointmentsDenied),role:role&&s.aal==='aal2'&&!s.denied&&!s.appointmentsDenied?role:null});
 }
 if(name==='eoh_admin_v3_appointments_snapshot'){
  const role=read()?.workspace==='legacy'?'super_admin':'department_admin';
  const departments=['institutional','projects','volunteers','citizenship','humanitarian','academy','media','tv','radio','social','stories','literature','recognition','market','collection','creator','digital_economy','library','partners','governance','meetings','contact','nexus','central_admin'];
  let seq=0;const catalog=departments.map((code,i)=>({code,label:code,areas:Array.from({length:i<14?2:1},()=> 'P'+String(++seq).padStart(2,'0')),assignable:code!=='central_admin'}));
  return result({actor:id,role,departments:role==='super_admin'?[]:['academy'],candidates:role==='super_admin'?[]:[{actor:'33333333-3333-4333-8333-333333333333',department:'academy',label:'Synthetic candidate'}],people:[],proposals:[],clusters:[],central:role==='super_admin'?{catalog,accounts:[{actor:'33333333-3333-4333-8333-333333333333',label:'Synthetic account',eligible:true}],assignments:[],events:[]}:null});
 }
 if(/eoh_admin_v3_appointments_change|eoh_admin_v3_salkim_submit|eoh_admin_v3_salkim_decide/.test(name))return fail();

 if(name==='eoh_admin_v3_access_state')return result(state('legacy'));
 if(name==='eoh_admin_v3_appointments_access_state')return result(state('appointments'));
 if(name==='eoh_admin_v3_volunteers_access_state')return result(state('volunteers'));
 if(name==='eoh_creator_editor_mfa_state')return result({contract:1,actor:id,eligible:true,authorized:read()?.aal==='aal2'});
 return fail();
},
from(table){let head=false,select='';const q={select(s,o){select=s;head=!!o?.head;return q},eq(){return q},in(){return q},order(){return q},limit(){return q},then(resolve){audit('read:'+table);let data=[];if(table==='admin_user_roles')data=[{role_id:'role',user_id:id}];if(table==='admin_roles')data=[{id:'role',name:'Super administrator',slug:'super_admin'}];if(table==='admin_role_permissions')data=permissions.map((slug,i)=>({admin_permissions:{id:String(i),name:slug,slug}}));return Promise.resolve({data:head?null:data,count:0,error:null}).then(resolve)}};return q}
}
window.ECHOES_SUPABASE_URL='https://nlawhidxubnmoxtcxbiq.supabase.co';
window.ECHOES_SUPABASE_PUBLISHABLE_KEY='synthetic-only';
window.supabase={createClient(url,key,options){
 if(location.pathname.endsWith('/invite.html')){
  if(options.auth.persistSession!==false||options.auth.autoRefreshToken!==false)throw Error('persistent client');
  const email='invite@example.invalid';const user={id,email};
  return {functions:{async invoke(name,{body}){audit('redeem');if(name!=='admin-v3-invitation-redeem'||body.id!==id||body.code!=='a'.repeat(64)||localStorage.getItem('mock.redeemDenied'))return fail();return result({contract:2,id,actor:id,token_hash:'synthetic_token_for_ui_test_only_123456789'})}},auth:{async verifyOtp({token_hash,type}){audit('verifyOtp');if(type!=='invite'||token_hash!=='synthetic_token_for_ui_test_only_123456789')return fail();return result({session:{},user})},async updateUser(){audit('updateUser');return result({user})},async signInWithPassword(){audit('freshPasswordLogin');return result({session:{},user})},async signOut(){audit('recipientSignOut');return result({})}},
    async rpc(name,{p_id}){audit(name);if(p_id!==id)return fail();if(name.endsWith('recipient_state'))return result({contract:2,actor:id,id,ready:true,complete:false});if(name.endsWith('complete'))return result({contract:2,actor:id,id,complete:true});return fail()}};
 }
 return window.db;
}};
})();`;
const mimes={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json'};
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost');if(!u.pathname.startsWith('/Echoes-5/')){res.writeHead(404);res.end();return}
let rel=decodeURIComponent(u.pathname.slice('/Echoes-5/'.length))||'index.html';
if(rel==='assets/js/supabase-config.js'){res.setHeader('content-type','text/javascript');res.end(mock);return}
const p=path.resolve(root,rel);if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);res.end();return}
res.setHeader('content-type',mimes[path.extname(p)]||'application/octet-stream');
let bytes=fs.readFileSync(p);if(path.extname(p)==='.html'){
 // Synthetic transport replaces remote SDK with the mock above. Runtime HTML/scripts otherwise unchanged.
 bytes=bytes.toString().replace(/<script[^>]+src="https:\/\/cdn\.jsdelivr\.net[^"]*"[^>]*><\/script>/g,'');
}
res.end(bytes)});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port+'/Echoes-5/';
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const fresh=async(init={})=>{const ctx=await browser.newContext({viewport:{width:360,height:740},isMobile:true,hasTouch:true});await ctx.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());const page=await ctx.newPage();await page.goto(origin+'index.html');await page.evaluate(v=>{localStorage.clear();for(const [k,x]of Object.entries(v))localStorage.setItem(k,typeof x==='string'?x:JSON.stringify(x))},init);return{ctx,page}};
const audit=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('mock.audit')||'[]'));
try{
 let {ctx,page}=await fresh({'mock.session':{workspace:'legacy',aal:'aal2'},'echoes.language':'tr'});
 await page.goto(origin+'admin-v3/index.html');await page.locator('[data-module="admins"]').first().waitFor();await page.locator('[data-module="admins"]').first().click();
 await page.locator('#invitePanel').waitFor();assert.equal(await page.locator('#invitePanel h2').innerText(),'Hesap davetleri');console.log('PASS authorized admin panel and TR');
 for(const width of [320,360,390,768]){await page.setViewportSize({width,height:740});for(const l of ['en','tr','ru','de','es','fr','pt','zh','ar']){await page.locator('#adminLanguage').selectOption(l);assert.equal(await page.locator('html').getAttribute('dir'),l==='ar'?'rtl':'ltr');assert(await page.locator('#invitePanel h2').innerText());assert(await page.evaluate(()=>document.querySelector('#invitePanel').getBoundingClientRect().right<=innerWidth+1))}}
 console.log('PASS invite panel fits four widths and 9 locales');
 await page.locator('#adminLanguage').selectOption('tr');await page.locator('#inviteEmail').fill('invite@example.invalid');page.once('dialog',d=>d.dismiss());await page.locator('#inviteCreate').click();assert(!(await audit(page)).includes('inviteInvoke'));
 page.once('dialog',d=>d.accept());await page.locator('#inviteCreate').click();await page.locator('#inviteOutput').waitFor();const link=await page.locator('#inviteLink').inputValue();assert(link.includes('#invite='));assert.equal((await audit(page)).filter(x=>x==='inviteInvoke').length,1);assert(!(await page.evaluate(()=>JSON.stringify(localStorage))).includes('a'.repeat(64)));assert(link.includes('&code='));await page.getByRole('button',{name:'Daveti iptal et'}).waitFor();page.once('dialog',d=>d.dismiss());await page.getByRole('button',{name:'Daveti iptal et'}).click();assert(!(await audit(page)).includes('rpc:eoh_admin_v3_invite_revoke'));page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Daveti iptal et'}).click();await page.waitForFunction(()=>document.querySelector('#inviteList').textContent.includes('İptal edildi'));assert.equal(await page.locator('#inviteLink').inputValue(),'');console.log('PASS explicit revocation confirmation, record revoked and link wiped');await page.locator('[data-module="dashboard"]').first().click();assert.equal(await page.locator('#inviteLink').inputValue(),'');console.log('PASS explicit creation, memory-only URL, leaves panel wiped');
 await ctx.close();
 ({ctx,page}=await fresh({'mock.session':{workspace:'legacy',aal:'aal2',inviteDenied:true},'echoes.language':'tr'}));await page.goto(origin+'admin-v3/index.html');await page.locator('[data-module="admins"]').first().click();await page.waitForTimeout(300);assert(!(await page.locator('#invitePanel').isVisible()));console.log('PASS denied backend hides invitation panel');await ctx.close();
 ({ctx,page}=await fresh({'echoes.language':'tr'}));await page.goto(origin+'admin-v3/invite.html#invite='+ID+'&code='+'a'.repeat(64));await page.locator('#recipientForm').waitFor();assert(!page.url().includes('#'));assert.equal(await page.locator('#recipientLanguage').inputValue(),'tr');assert(!(await audit(page)).includes('verifyOtp'));assert(!(await audit(page)).includes('redeem'));
 await page.locator('#recipientPassword').fill('short');await page.locator('#recipientRepeat').fill('short');await page.locator('#recipientSubmit').click();assert(!(await audit(page)).includes('verifyOtp'));assert(!(await audit(page)).includes('redeem'));
 await page.locator('#recipientPassword').fill('synthetic-long-password');await page.locator('#recipientRepeat').fill('synthetic-long-password');await page.locator('#recipientSubmit').click();await page.waitForFunction(()=>document.querySelector('#recipientStatus').textContent.startsWith('Hesap hazır'));
 const a=await audit(page);for(const [x,y] of [['redeem','verifyOtp'],['verifyOtp','eoh_admin_v3_invite_recipient_state'],['eoh_admin_v3_invite_recipient_state','updateUser'],['updateUser','freshPasswordLogin'],['freshPasswordLogin','eoh_admin_v3_invite_complete']])assert(a.indexOf(x)>=0&&a.indexOf(x)<a.indexOf(y));assert(!await page.locator('#recipientForm').isVisible());assert(!(await page.evaluate(()=>JSON.stringify(localStorage))).includes('synthetic-long-password'));console.log('PASS explicit acceptance, stripped URL, proof sequence, no persistent secret');await ctx.close();
 ({ctx,page}=await fresh({'echoes.language':'tr','mock.redeemDenied':'yes'}));await page.goto(origin+'admin-v3/invite.html#invite='+ID+'&code='+'a'.repeat(64));await page.locator('#recipientForm').waitFor();await page.locator('#recipientPassword').fill('synthetic-long-password');await page.locator('#recipientRepeat').fill('synthetic-long-password');await page.locator('#recipientSubmit').click();await page.waitForFunction(()=>document.querySelector('#recipientStatus').textContent.startsWith('Bağlantı geçersiz'));assert(!(await audit(page)).includes('verifyOtp'));console.log('PASS revoked or expired link cannot reach Auth verification');await ctx.close();
 ({ctx,page}=await fresh({'echoes.language':'ar'}));await page.goto(origin+'admin-v3/invite.html');assert(!(await page.locator('#recipientForm').isVisible()));assert.equal(await page.locator('html').getAttribute('dir'),'rtl');console.log('PASS absent token and RTL');await ctx.close();
}finally{await browser.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1})
