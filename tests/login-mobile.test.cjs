const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'../admin-v3'),html=fs.readFileSync(path.join(root,'login.html'),'utf8'),script=fs.readFileSync(path.join(root,'core/auth.js'),'utf8');
test('login remains single column and exit control is inside panel',()=>{assert(html.indexOf('id="adminGateExit"')>html.indexOf('</form>'));assert(html.indexOf('id="adminGateExit"')<html.indexOf('</section>',html.indexOf('</form>')));assert.match(html,/id="adminGateExit"[^>]*hidden/);assert.match(html,/\.login-page\s*\{ flex: 0 1 440px; min-width: 0; \}/)});
test('native submission blocked if JS fails',()=>{assert.match(html,/form-action 'none'/);assert.match(html,/<form id="loginForm" method="post">/);assert.match(html,/id="loginButton"[^>]*disabled/s)});
function harness(phases,loginError=false,pathname="/admin-v3/login.html",missingDb=false){
 const events={},el={loginStatus:{textContent:'',classList:{add(){},remove(){}}},adminGateExit:{hidden:true,addEventListener(k,fn){events.exit=fn}},loginForm:{addEventListener(k,fn){events.submit=fn}},email:{value:'synthetic@example.invalid'},password:{value:'synthetic'},loginButton:{disabled:true}};
 const nav=[];
 const document={getElementById:id=>el[id],documentElement:{removeAttribute(){},setAttribute(){}},addEventListener(k,fn){events[k]=fn}};
 const window={db:missingDb?null:{auth:{signInWithPassword:async()=>({error:loginError?{}:null}),signOut:async()=>({error:null})}},EchoesAdminMfaGate:{inspect:async()=>({phase:phases.shift()||'blocked'})}};
 vm.runInNewContext(script,{window,document,location:{pathname,replace:p=>nav.push(p)},setTimeout,clearTimeout});
 return {events,el,nav};
}
test('fresh login enables submit without showing logout',async()=>{const h=harness(['login']);await h.events.DOMContentLoaded();assert.equal(h.el.loginButton.disabled,false);assert.equal(h.el.adminGateExit.hidden,true);});
test('existing blocked session displays only recovery exit',async()=>{const h=harness(['blocked']);await h.events.DOMContentLoaded();assert.equal(h.el.loginButton.disabled,true);assert.equal(h.el.adminGateExit.hidden,false);});
test('password-only sign-in navigates to MFA',async()=>{const h=harness(['login','mfa']);await h.events.DOMContentLoaded();await h.events.submit({preventDefault(){}});assert.deepEqual(h.nav,['mfa.html']);assert.equal(h.el.password.value,'')});
test('incorrect password clears field and allows retry',async()=>{const h=harness(['login'],true);await h.events.DOMContentLoaded();await h.events.submit({preventDefault(){}});assert.equal(h.el.password.value,'');assert.equal(h.el.loginButton.disabled,false);assert.match(h.el.loginStatus.textContent,/Giriş başarısız/)});

test('extensionless hosted login is recognized by its form',async()=>{const h=harness(['login'],false,'/final-mfa/login');await h.events.DOMContentLoaded();assert.equal(h.el.loginButton.disabled,false);assert.equal(h.el.loginStatus.textContent,'');assert.deepEqual(h.nav,[]);});
test('extensionless login routes password-only session to MFA',async()=>{const h=harness(['login','mfa'],false,'/final-mfa/login');await h.events.DOMContentLoaded();await h.events.submit({preventDefault(){}});assert.deepEqual(h.nav,['mfa.html']);});
test('missing authentication dependency remains fail closed with actionable status',async()=>{const h=harness([],false,'/final-mfa/login',true);await h.events.DOMContentLoaded();assert.equal(h.el.loginButton.disabled,true);assert.match(h.el.loginStatus.textContent,/yenileyip/);});
