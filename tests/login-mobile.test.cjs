const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'../admin-v3'),html=fs.readFileSync(path.join(root,'login.html'),'utf8'),script=fs.readFileSync(path.join(root,'core/auth.js'),'utf8');
test('login remains single column and exit control is inside panel',()=>{assert(html.indexOf('id="adminGateExit"')>html.indexOf('</form>'));assert(html.indexOf('id="adminGateExit"')<html.indexOf('</section>',html.indexOf('</form>')));assert.match(html,/id="adminGateExit"[^>]*hidden/);assert.match(html,/\.login-page\s*\{ flex: 0 1 440px; min-width: 0; \}/)});
test('native submission blocked if JS fails',()=>{assert.match(html,/form-action 'none'/);assert.match(html,/<form id="loginForm" method="post">/);assert.match(html,/id="loginButton"[^>]*disabled/s)});
function harness(phases,loginError=false,pathname="/admin-v3/login.html",missingDb=false,kind='login'){
 const events={},el={loginStatus:{textContent:'',classList:{add(){},remove(){}}},adminGateExit:{hidden:true,addEventListener(k,fn){events.exit=fn}},loginForm:{addEventListener(k,fn){events.submit=fn}},email:{value:'synthetic@example.invalid'},password:{value:'synthetic'},loginButton:{disabled:true}};
 const nav=[],attrs=new Map();
 if(kind!=='login')delete el.loginForm;
 if(kind==='scope')el.appointmentsWorkspace={};
 el.adminGateStatus={textContent:'',classList:{add(){}}};
 const document={getElementById:id=>el[id],documentElement:{removeAttribute(k){attrs.delete(k)},setAttribute(k,v){attrs.set(k,v)}},addEventListener(k,fn){events[k]=fn}};
 const window={db:missingDb?null:{auth:{signInWithPassword:async()=>({error:loginError?{}:null}),signOut:async()=>({error:null}),onAuthStateChange(fn){events.auth=fn}}},EchoesAdminMfaGate:{inspect:async()=>{const result=phases.shift()||'blocked';return typeof result==='string'?{phase:result}:result}}};
 window.addEventListener=(k,fn)=>{events[k]=fn};
 vm.runInNewContext(script,{window,document,location:{pathname,replace:p=>nav.push(p)},setTimeout,clearTimeout});
 return {events,el,nav,attrs,auth:window.EchoesAdminAuth};
}
test('fresh login enables submit without showing logout',async()=>{const h=harness(['login']);await h.events.DOMContentLoaded();assert.equal(h.el.loginButton.disabled,false);assert.equal(h.el.adminGateExit.hidden,true);});
test('existing blocked session displays only recovery exit',async()=>{const h=harness(['blocked']);await h.events.DOMContentLoaded();assert.equal(h.el.loginButton.disabled,true);assert.equal(h.el.adminGateExit.hidden,false);});
test('password-only sign-in navigates to MFA',async()=>{const h=harness(['login','mfa']);await h.events.DOMContentLoaded();await h.events.submit({preventDefault(){}});assert.deepEqual(h.nav,['mfa.html']);assert.equal(h.el.password.value,'')});
test('incorrect password clears field and allows retry',async()=>{const h=harness(['login'],true);await h.events.DOMContentLoaded();await h.events.submit({preventDefault(){}});assert.equal(h.el.password.value,'');assert.equal(h.el.loginButton.disabled,false);assert.match(h.el.loginStatus.textContent,/Giriş başarısız/)});

test('extensionless hosted login is recognized by its form',async()=>{const h=harness(['login'],false,'/final-mfa/login');await h.events.DOMContentLoaded();assert.equal(h.el.loginButton.disabled,false);assert.equal(h.el.loginStatus.textContent,'');assert.deepEqual(h.nav,[]);});
test('extensionless login routes password-only session to MFA',async()=>{const h=harness(['login','mfa'],false,'/final-mfa/login');await h.events.DOMContentLoaded();await h.events.submit({preventDefault(){}});assert.deepEqual(h.nav,['mfa.html']);});
test('missing authentication dependency remains fail closed with actionable status',async()=>{const h=harness([],false,'/final-mfa/login',true);await h.events.DOMContentLoaded();assert.equal(h.el.loginButton.disabled,true);assert.match(h.el.loginStatus.textContent,/yenileyip/);});

const scopeReady={phase:'ready',actor:'scope',workspace:'appointments'};
test('scoped password session enters only scoped MFA',async()=>{const h=harness(['login',{phase:'mfa',workspace:'appointments'}]);await h.events.DOMContentLoaded();await h.events.submit({preventDefault(){}});assert.deepEqual(h.nav,['mfa.html?entry=appointments']);});
test('scope-only verified login goes to dedicated work area',async()=>{const h=harness([scopeReady]);await h.events.DOMContentLoaded();assert.deepEqual(h.nav,['appointments.html']);});
test('scope-only user attempting full dashboard is redirected, never revealed',async()=>{const h=harness([scopeReady],false,'/admin-v3/index.html',false,'legacy');await h.events.DOMContentLoaded();assert.equal(await h.auth.protectAdminPage(),false);assert.deepEqual(h.nav,['appointments.html']);assert.equal(h.attrs.has('data-admin-authorized'),false);});
test('scoped page reveals only scoped work area; logout/update hides it',async()=>{const h=harness([scopeReady,scopeReady],false,'/admin-v3/appointments.html',false,'scope');await h.events.DOMContentLoaded();assert.equal(await h.auth.protectAdminPage(),true);assert.equal(await h.auth.reveal(),true);assert.equal(h.attrs.get('data-appointments-authorized'),'true');assert.equal(h.attrs.has('data-admin-authorized'),false);h.events.auth('SIGNED_OUT',null);assert.equal(h.attrs.has('data-appointments-authorized'),false);});
test('legacy user opening scoped page is sent to legacy Dashboard',async()=>{const h=harness([{phase:'ready',actor:'legacy',workspace:'legacy'}],false,'/admin-v3/appointments.html',false,'scope');await h.events.DOMContentLoaded();assert.equal(await h.auth.protectAdminPage(),false);assert.deepEqual(h.nav,['index.html']);});
test('scope-only page has no legacy modules or global UI; hidden until own gate',()=>{const page=fs.readFileSync(path.join(root,'appointments.html'),'utf8'),css=fs.readFileSync(path.join(root,'assignments/scope.css'),'utf8');assert.doesNotMatch(page,/core\/roles\.js|admin\.js|media\/media\.js|content\/content\.js|admins\/admins\.js|dashboard\/dashboard\.js/);assert.match(css,/html:not\(\[data-appointments-authorized="true"\]\) #appointmentsWorkspace/);});
