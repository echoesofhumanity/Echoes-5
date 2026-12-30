// Real Chromium DOM/mobile viewport; backend and accounts are isolated in-memory fixtures.
// Never calls production, staging or external CDN.
const {chromium}=require('playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),A='10000000-0000-0000-0000-000000000008',C='30000000-0000-0000-0000-000000000001',D='40000000-0000-0000-0000-000000000001';
const fixture=({initial='closed',signed=false}={})=>`(()=>{
const A='${A}',C='${C}',D='${D}',langs=['en','tr','ru','de','es','fr','pt','zh','ar'];
let mode='${initial}',session=${signed},app=null,handlers=[];
window.fixture={calls:[],switchMode:v=>mode=v,signout:()=>{session=false;handlers.forEach(f=>f('SIGNED_OUT',null))}};
const state=()=>({contract:1,workspace_available:mode!=='closed',intake_open:mode==='open',notice_revision:mode==='open'?'fixture-v1':null,notices:mode==='open'?Object.fromEntries(langs.map(x=>[x,'<script>fixture-only</script>'])):null});
const ok=data=>({data,error:null}),user={id:A};
window.db={supabaseUrl:'https://nlawhidxubnmoxtcxbiq.supabase.co',auth:{
 getSession:async()=>ok({session:session?{user}:null}),getUser:async()=>ok({user:session?user:null}),
 signInWithPassword:async x=>{window.fixture.calls.push(['signIn',x.email]);session=true;return ok({session:{user}})},
 signOut:async()=>{window.fixture.signout();return ok({})},
 onAuthStateChange:f=>{handlers.push(f)}},
 rpc:async(name,args)=>{window.fixture.calls.push([name,args]);
 if(name==='eoh_admin_v3_volunteers_intake_state')return ok(state());
 if(name==='eoh_admin_v3_volunteers_snapshot')return ok({actor:A,role:'applicant',leads:[],clusters:[{id:C,title:'Academy Workshop',area:'education',state:'active',version:1,created_at:'2026-12-30T00:00:00Z',managed:false,department:'academy'}],applications:app?[app]:[],members:[],tasks:[],notices:[],docs:[],events:[],intake:state()});
 if(name==='eoh_admin_v3_volunteers_change'){const p=args.p_data,op=args.p_op;let next=op.split('.')[1];if(op==='application.create'){app={id:D,actor:A,cluster:C,state:'draft',version:1,created_at:'2026-12-30T00:00:00Z',review_note:'',...p}}else{if(next==='submit')next='submitted';if(next==='withdraw')next='withdrawn';app={...app,state:next,version:app.version+1}}
 return ok({id:D,state:app.state,version:app.version,op})}
 throw Error('Unexpected '+name)
}};
})();`;
(async()=>{
 const server=http.createServer((req,res)=>{let p=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(root+path.sep)||!fs.existsSync(p))return res.writeHead(404).end();const ext=path.extname(p);res.setHeader('Content-Type',ext==='.html'?'text/html; charset=utf-8':ext==='.js'?'application/javascript':ext==='.css'?'text/css':'text/plain');res.end(fs.readFileSync(p))});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try{
 browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});
 const url='http://127.0.0.1:'+server.address().port+'/volunteer-application.html';
 const context=await browser.newContext({viewport:{width:360,height:800},isMobile:true,deviceScaleFactor:2,hasTouch:true});
 await context.route('https://**/*',r=>r.abort());
 await context.route('**/assets/js/supabase-config.js',r=>r.fulfill({contentType:'application/javascript',body:fixture()}));
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(()=>localStorage.setItem('echoes.language','tr'));
 await page.goto(url);await page.getByText('Gönüllü hizmeti henüz açılmadı.',{exact:false}).waitFor();assert.equal(await page.locator('#login').isVisible(),false);
 assert.equal(await page.evaluate(()=>fixture.calls.some(x=>x[0]==='signIn')),false);
 await page.evaluate(()=>fixture.switchMode('open'));await page.locator('#recheck').click();await page.locator('#login').waitFor();await page.locator('#email').fill('fixture@example.invalid');await page.locator('#password').fill('synthetic-only');await page.locator('#signIn').click();
 await page.getByText('Academy Workshop',{exact:true}).waitFor();assert.equal(await page.locator('#gate').isVisible(),false);assert.equal(await page.evaluate(()=>fixture.calls.some(x=>x[0].includes('access_state'))),false);
 assert.equal(await page.locator('.notice-text').textContent(),'<script>fixture-only</script>');
 const details=page.locator('main details').first();await details.locator('summary').click();await details.locator('input[type=text]').first().fill('Fixture');await details.locator('textarea').fill('Education');await details.locator('input[type=text]').last().fill('One hour');await details.locator('input[type=checkbox]').check();await details.locator('button').click();await page.locator('article').filter({has:page.locator('h3',{hasText:'Fixture'})}).waitFor();
 const app=page.locator('article').filter({has:page.locator('h3',{hasText:'Fixture'})});await app.locator('.actions button').first().click();await page.waitForFunction(()=>fixture.calls.some(x=>x[1]?.p_op==='application.submit'));
 assert.equal(await page.evaluate(()=>fixture.calls.filter(x=>x[1]?.p_op==='application.create')[0][1].p_data.notice_revision),'fixture-v1');
 assert.equal(await page.evaluate(()=>fixture.calls.filter(x=>x[1]?.p_op==='application.submit')[0][1].p_data.notice_revision),'fixture-v1');
 await page.evaluate(()=>fixture.switchMode('paused'));await page.locator('#refresh').click();await page.getByText('Yeni başvurular ve taslak değişiklikleri kapalı.',{exact:false}).waitFor();assert.equal(await page.locator('main details').count(),0);await app.locator('.actions button').click();await page.waitForFunction(()=>fixture.calls.some(x=>x[1]?.p_op==='application.withdraw'));
 await page.locator('#ui').selectOption('ar');assert.equal(await page.locator('html').getAttribute('dir'),'rtl');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.locator('#logout').click();await page.locator('#login').waitFor();assert.equal(await page.locator('#workspace').isVisible(),false);
 assert.deepEqual(errors,[]);
 console.log('PASS mobile Chromium: closed service, existing sign-in, no leader endpoint, notice plain text/revision, apply/submit/paused withdrawal, AR RTL, logout; mocked network only');
 }finally{await browser?.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
