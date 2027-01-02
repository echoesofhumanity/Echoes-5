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
rpc:async name=>{
 audit('rpc:'+name);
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
let total=0;
const pass=(s)=>{total++;console.log('PASS '+s)};
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port+'/Echoes-5/';
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const fresh=async(init={})=>{const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await ctx.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());const page=await ctx.newPage();await page.goto(origin+'index.html');await page.evaluate(v=>{localStorage.clear();for(const [k,x]of Object.entries(v))localStorage.setItem(k,typeof x==='string'?x:JSON.stringify(x))},init);return{ctx,page}};
const login=async(page,ws='legacy',password='synthetic-password')=>{await page.locator('#loginButton').waitFor({state:'visible'});await page.locator('#email').fill(ws+'@example.invalid');await page.locator('#password').fill(password);await page.locator('#loginButton').click()};
const audit=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('mock.audit')||'[]'));
const assertNoDashboard=async p=>assert.equal(await p.locator('.admin-app:visible').count(),0);
try{
 const {ctx,page}=await fresh({'mock.session':{workspace:'legacy',aal:'aal2'},'echoes.language':'tr'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+'admin-v3/index.html');await page.locator('#centralAppointmentButton').waitFor();await page.locator('.dashboard-content').waitFor();
 assert.equal(await page.locator('#adminLanguage').inputValue(),'tr');
 assert.equal(await page.locator('#module-dashboard .module-title').innerText(),'Kontrol paneli');
 assert.equal(await page.locator('.dashboard-content h2').first().innerText(),'İçerik özeti');
 assert.equal(await page.locator('#volunteerWorkButton').isVisible(),false);pass('TR inherited, dashboard localized, unauthorized lead access hidden');
 const langs={tr:'Kontrol paneli',en:'Dashboard',ru:'Панель управления',de:'Übersicht',es:'Panel',fr:'Tableau de bord',pt:'Painel',zh:'管理面板',ar:'لوحة التحكم'};
 const appointmentTitles={tr:'Salkım atamaları',en:'Cluster appointments',ru:'Назначения в группах',de:'Cluster-Zuweisungen',es:'Nombramientos de grupos',fr:'Nominations des groupes',pt:'Nomeações de grupos',zh:'小组任命',ar:'تعيينات المجموعات'};
 async function fit(){
  const out=await page.evaluate(()=>{
   const box=e=>e.getBoundingClientRect(),header=box(document.querySelector('.admin-header')),brand=box(document.querySelector('.brand')),lang=box(document.querySelector('#adminLanguage')),els=[...document.querySelectorAll('.admin-header-actions>.action-button')].filter(e=>!e.hidden).map(box);
   const inside=b=>b.left>=header.left-1&&b.right<=header.right+1&&b.top>=header.top-1&&b.bottom<=header.bottom+1;
   const intersects=(a,b)=>a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1;
   return {overflow:document.documentElement.scrollWidth>innerWidth+1,inside:[brand,lang,...els].every(inside),overlap:els.some(x=>intersects(x,brand)||intersects(x,lang))||intersects(brand,lang)};
  });assert.deepEqual(out,{overflow:false,inside:true,overlap:false});
 }
 for(const width of [320,360,390,768,1024,1280]){
  await page.setViewportSize({width,height:844});
  for(const [lang,title]of Object.entries(langs)){
   await page.locator('#adminLanguage').selectOption(lang);
   assert.equal(await page.locator('html').getAttribute('dir'),lang==='ar'?'rtl':'ltr');
   assert.equal(await page.locator('#module-dashboard .module-title').innerText(),title);
   assert.equal(await page.locator('#centralAppointmentButton').innerText(),appointmentTitles[lang]);
   await fit();
  }pass('All 9 languages, no header overlap or horizontal overflow at '+width+'px');
 }
 await page.setViewportSize({width:360,height:740});
 await page.locator('#adminLanguage').selectOption('tr');await page.screenshot({path:'admin-ui-mobile-test.png',fullPage:false});
 await page.locator('#centralAppointmentButton').click();
 const f=page.frameLocator('#centralAppointmentFrame iframe');
 await f.locator('#central-admin h2').first().waitFor();
 assert.equal(await f.locator('#assignmentLanguage').inputValue(),'tr');
 assert.equal(await f.locator('h1').innerText(),'Salkım atamaları');
 const reason=f.locator('#central-admin form textarea').first();await reason.fill('Synthetic draft only');
 const pre=await audit(page);
 for(const [lang,title]of Object.entries(appointmentTitles)){
  await f.locator('#assignmentLanguage').selectOption(lang);
  assert.equal(await f.locator('h1').innerText(),title);
  assert.equal(await f.locator('html').getAttribute('dir'),lang==='ar'?'rtl':'ltr');
  assert.equal(await reason.inputValue(),'Synthetic draft only');
  await page.waitForFunction(lang=>document.documentElement.lang===lang,lang);
 }
 assert.deepEqual(await audit(page),pre);pass('All 9 iframe locales, unsaved reason preserved, parent synchronized and zero RPCs during language changes');
 await f.locator('#assignmentLanguage').selectOption('tr');await page.screenshot({path:'admin-ui-panel-test.png',fullPage:false});
 await page.locator('#centralAppointmentClose').click();await page.locator('#centralAppointmentButton').click();
 await f.locator('#central-admin form textarea').first().waitFor();assert.equal(await f.locator('#central-admin form textarea').first().inputValue(),'Synthetic draft only');pass('Reopening panel preserves draft and preference');
 await f.locator('#assignmentLanguage').selectOption('ar');await page.locator('#centralAppointmentClose').click();await page.reload();await page.locator('#centralAppointmentButton').waitFor();assert.equal(await page.locator('#adminLanguage').inputValue(),'ar');assert.equal(await page.locator('html').getAttribute('dir'),'rtl');pass('Reload preserves chosen language and AAL2-gated dashboard');
 await page.locator('#adminLanguage').selectOption('tr');await page.locator('.admin-header-actions a[href="../index.html"]').click();await page.waitForFunction(()=>document.documentElement.lang==='tr');pass('Main portal retains selected language');
 assert.equal(errors.length,0,errors.join('\n'));await ctx.close();
 let c=await fresh({'mock.session':{workspace:'legacy',aal:'aal1'},'echoes.language':'ar'});await c.page.goto(origin+'admin-v3/index.html');await c.page.waitForURL('**/admin-v3/mfa.html');assert.equal(await c.page.locator('.admin-app:visible').count(),0);pass('AAL1 still blocked before dashboard');await c.ctx.close();
 c=await fresh({'mock.session':{workspace:'legacy',aal:'aal2',appointmentsDenied:true},'echoes.language':'tr'});await c.page.goto(origin+'admin-v3/index.html');await c.page.locator('.dashboard-content').waitFor();assert.equal(await c.page.locator('#centralAppointmentButton').isVisible(),false);await c.page.locator('#adminLanguage').selectOption('ar');assert.equal(await c.page.locator('#centralAppointmentButton').isVisible(),false);pass('Language change cannot make denied appointment button visible');await c.ctx.close();
 c=await fresh({'mock.session':{workspace:'appointments',aal:'aal2'},'echoes.language':'tr'});await c.page.goto(origin+'admin-v3/appointments.html');await c.page.locator('#centralAppointmentButton').waitFor();await c.page.locator('#adminLanguage').selectOption('fr');assert.equal(await c.page.locator('#appointmentsWorkspace h1').innerText(),'Gestion du département');await c.page.locator('#centralAppointmentButton').click();let sf=c.page.frameLocator('#centralAppointmentFrame iframe');await sf.locator('#submit-panel').waitFor();assert.equal(await sf.locator('#assignmentLanguage').inputValue(),'fr');await sf.locator('#name').fill('Synthetic department draft');await sf.locator('#assignmentLanguage').selectOption('tr');assert.equal(await sf.locator('#name').inputValue(),'Synthetic department draft');assert.equal(await sf.locator('#central-admin').isVisible(),false);pass('Scoped department panel language and draft preserved, no super-admin controls');await c.ctx.close();
 console.log('TOTAL='+total);
}finally{await browser.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
