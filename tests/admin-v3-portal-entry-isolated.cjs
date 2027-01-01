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
 let {ctx,page}=await fresh({'mock.session':{workspace:'legacy',aal:'aal2'},'echoes.language':'tr'});
 await page.reload();const foot=page.locator('[data-i18n="footer.adminLogin"]');await foot.waitFor();await page.waitForFunction(()=>document.querySelector('[data-i18n="footer.adminLogin"]')?.textContent==='Yönetici girişi');
 await foot.click();await page.waitForURL('**/admin-v3/login.html?entry=portal');await page.locator('#loginButton').waitFor();await assertNoDashboard(page);
 assert.match(await page.locator('.login-description').innerText(),/authenticator verification/);assert.deepEqual(await audit(page),[]);pass('Main footer (TR) -> fresh login even with old AAL2; no signout');
 await login(page);await page.waitForURL('**/admin-v3/mfa.html');await page.getByRole('heading',{name:'Mevcut doğrulayıcı ile giriş'}).waitFor();await assertNoDashboard(page);pass('Password -> mandatory actual MFA UI');
 await page.locator('#totp-code').fill('123456');await page.getByRole('button',{name:'Kodu doğrula'}).click();await page.getByText('Kod doğrulanamadı veya oturum değişti.',{exact:false}).waitFor();assert.equal(await page.locator('#adminMfaBack').isVisible(),false);pass('Wrong TOTP cannot reach Dashboard');
 await page.locator('#totp-code').fill('987654');await page.getByRole('button',{name:'Kodu doğrula'}).click();await page.locator('#adminMfaBack').waitFor({state:'visible'});await page.locator('#adminMfaBack').click();await page.waitForURL('**/admin-v3/index.html');await page.waitForFunction(()=>document.documentElement.dataset.adminAuthorized==='true');await page.locator('.admin-app').waitFor({state:'visible'});assert.ok((await audit(page)).includes('read:admin_user_roles'));pass('Correct TOTP -> actual server-gated bootstrap + roles and permissions');
 await page.reload();await page.waitForFunction(()=>document.documentElement.dataset.adminAuthorized==='true');pass('Dashboard reload preserves verified session');
 await page.getByRole('link',{name:'Main portal',exact:true}).click();await page.waitForURL('**/Echoes-5/index.html');await page.waitForFunction(()=>document.documentElement.lang==='tr');await page.locator('[data-i18n="footer.adminLogin"]').click();await page.waitForURL('**/admin-v3/login.html?entry=portal');await page.locator('#loginButton').waitFor();pass('Dashboard -> Main; locale persists; reentry asks both factors');
 await page.getByRole('link',{name:'Return to Main portal'}).click();await page.waitForURL('**/Echoes-5/index.html');pass('Login return link');
 for(const alias of ['admin/index.html','admin-v2/index.html','admin-v2/login.html']){await page.goto(origin+alias);await page.waitForURL('**/admin-v3/login.html?entry=portal');await page.locator('#loginButton').waitFor();pass('Legacy alias '+alias+' opens fresh login')}
 await ctx.close();
 ({ctx,page}=await fresh({'mock.aalOverride':'aal2','mock.session':{workspace:'legacy',aal:'aal2'}}));await page.goto(origin+'admin-v3/login.html?entry=portal');await login(page);await page.getByText('Yeni yönetici oturumu doğrulanamadı.',{exact:false}).waitFor();await assertNoDashboard(page);pass('Unexpected ready AAL2 after password is blocked');
 await page.evaluate(()=>localStorage.removeItem('mock.aalOverride'));await login(page,'legacy','bad');await page.getByText('Giriş başarısız.',{exact:false}).waitFor();pass('Invalid password is blocked');await ctx.close();
 ({ctx,page}=await fresh());await page.goto(origin+'admin-v3/index.html');await page.waitForURL('**/admin-v3/login.html');await assertNoDashboard(page);pass('Direct Dashboard without session routes to login');await ctx.close();
 ({ctx,page}=await fresh({'mock.session':{workspace:'legacy',aal:'aal1'}}));await page.goto(origin+'admin-v3/index.html');await page.waitForURL('**/admin-v3/mfa.html');await page.getByRole('heading',{name:'Mevcut doğrulayıcı ile giriş'}).waitFor();pass('Direct Dashboard with AAL1 routes to MFA');await page.getByRole('link',{name:'Ana portala dön'}).click();await page.waitForURL('**/Echoes-5/index.html');pass('MFA cancel return to Main');await ctx.close();
 ({ctx,page}=await fresh({'mock.session':{workspace:'legacy',aal:'aal2',denied:true}}));await page.goto(origin+'admin-v3/index.html');await page.getByText('Bu oturumun yönetici erişimi doğrulanamadı.',{exact:false}).waitFor();await assertNoDashboard(page);pass('Server denial with AAL2 remains blocked');await ctx.close();
 for(const ws of ['appointments','volunteers']){({ctx,page}=await fresh());await page.goto(origin+'admin-v3/login.html?entry=portal');await login(page,ws);await page.waitForURL('**/admin-v3/mfa.html?entry='+ws);await page.getByRole('heading',{name:'Mevcut doğrulayıcı ile giriş'}).waitFor();await page.locator('#totp-code').fill('987654');await page.getByRole('button',{name:'Kodu doğrula'}).click();await page.locator('#adminMfaBack').waitFor({state:'visible'});assert.equal(await page.locator('#adminMfaBack').getAttribute('href'),ws+'.html');await page.locator('#adminMfaBack').click();await page.waitForURL('**/admin-v3/'+ws+'.html');assert.equal(await page.locator('.admin-app:visible').count(),0);await page.getByRole('link',{name:'Ana portala dön'}).filter({visible:true}).click();await page.waitForURL('**/Echoes-5/index.html');pass(ws+' scoped MFA and Main return; global Dashboard not rendered');await ctx.close()}
 ({ctx,page}=await fresh());for(const [lang,label]of Object.entries({en:'Administrator login',tr:'Yönetici girişi',ar:'تسجيل دخول المسؤول',es:'Acceso de administradores',fr:'Connexion administrateur',de:'Administrator-Anmeldung',pt:'Acesso de administradores',ru:'Вход для администраторов',zh:'管理员登录'})){await page.evaluate(l=>localStorage.setItem('echoes.language',l),lang);await page.reload();await page.waitForFunction(v=>document.querySelector('[data-i18n="footer.adminLogin"]')?.textContent===v,label);assert.equal(await page.locator('[data-i18n="footer.adminLogin"]').innerText(),label);assert.equal(await page.locator('html').getAttribute('dir'),lang==='ar'?'rtl':'ltr');pass('Footer translation '+lang)}await ctx.close();
 console.log('TOTAL='+total);
}finally{await browser.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
