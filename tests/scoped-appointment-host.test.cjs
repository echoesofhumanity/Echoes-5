const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
process.chdir(root);
const fromCandidate=name=>require(path.join(root,'admin-v3/assignments',name));
const C=fromCandidate('client'),S=fromCandidate('session'),L=fromCandidate('locale'),U=fromCandidate('central-ui');
const actor='11111111-1111-4111-8111-111111111111',lead='22222222-2222-4222-8222-222222222222',sup='33333333-3333-4333-8333-333333333333',id='44444444-4444-4444-8444-444444444444',cluster='55555555-5555-4555-8555-555555555555';
const p={id,department:'radio',operation:'create',cluster_id:cluster,title:'Radio team',proposed_lead:lead,proposer:actor,expected_version:0,state:'pending',submitted_at:'2026-12-29T12:00:00Z',reviewer:null,reviewed_at:null,reason:null};
const cat=fs.readFileSync(path.join(root,'security/admin-v3-integration/scoped-appointments-entry.REVIEW.sql'),'utf8');
const catalog=[...cat.matchAll(/\('([a-z_]+)','([^']+)',array\[([^\]]+)\],(true|false)\)/g)].map(x=>({code:x[1],label:x[2],areas:[...x[3].matchAll(/'P[0-9]{2}'/g)].map(y=>y[0].slice(1,-1)),assignable:x[4]==='true'}));
const dept={actor,role:'department_admin',departments:['radio'],candidates:[{actor:lead,department:'radio',label:'Candidate'}],people:[],proposals:[],clusters:[],central:null};
const central={catalog,accounts:[{actor,label:'Proposer',eligible:true},{actor:lead,label:'Candidate',eligible:true}],assignments:[],events:[]};
const review={actor:sup,role:'super_admin',departments:[],candidates:[],people:[{actor,label:'Proposer'},{actor:lead,label:'Candidate'}],proposals:[p],clusters:[],central};
const input={id,department:'radio',operation:'create',cluster,title:'Radio team',lead,version:0};
const approve={id,decision:'approved',reason:null},rejected={id,decision:'rejected',reason:'Test'};
const accepted={...p,state:'approved',reviewer:sup,reviewed_at:'2026-12-29T12:01:00Z'};
const names={cap:'eoh_admin_v3_appointments_capability',snap:'eoh_admin_v3_appointments_snapshot',submit:'eoh_admin_v3_salkim_submit',decide:'eoh_admin_v3_salkim_decide',central:'eoh_admin_v3_appointments_change'};
function fixture(o={}){
 const x={actor,aal:'aal2',role:'department_admin',enabled:true,contract:1,capError:false,view:dept,receipt:p,calls:[],...o};
 const ok=data=>({data:structuredClone(data),error:null});
 x.db={supabaseUrl:'https://nlawhidxubnmoxtcxbiq.supabase.co',auth:{getUser:async()=>ok({user:x.actor?{id:x.actor}:null}),mfa:{getAuthenticatorAssuranceLevel:async()=>ok({currentLevel:x.aal})}},rpc:async(name,args)=>{x.calls.push({name,args});if(x.delay&&name===names.cap)await x.delay;if(name===names.cap)return x.capError?{error:Error('not found')}:ok({contract:x.contract,enabled:x.enabled,actor:x.capActor||x.actor,role:x.role});if(name===names.snap)return ok(x.view);return ok(x.receipt)}};
 return x;
}
test('no staging endpoint or second login; no RPC for AAL1',async()=>{const x=fixture({aal:'aal1'});await a.rejects(S.open(x.db,C));a.deepEqual(x.calls,[]);x.db.supabaseUrl='https://wrong.invalid';await a.rejects(S.open(x.db,C));});
test('absent production RPC, disabled capability, bad version, wrong actor or unexpected role fail closed',async()=>{for(const opts of [{capError:true},{enabled:false},{enabled:'true'},{contract:2},{capActor:lead},{role:'none'},{role:'salkim_leader'},{actor:null}]){const x=fixture(opts);await a.rejects(S.open(x.db,C));a.ok(x.calls.every(c=>c.name===names.cap));}});
test('authorized department reads exact scoped snapshot; no credentials returned',async()=>{const x=fixture(),s=await S.open(x.db,C);a.deepEqual(s.who(),{actor,role:'department_admin'});a.equal((await s.snapshot()).actor,actor);a.deepEqual(Object.keys(s.who()),['actor','role']);a.ok(!('getSession'in s));});
test('valid department proposal uses exact allowlisted operation and expected authenticated actor',async()=>{const x=fixture(),s=await S.open(x.db,C);a.equal((await s.change('submit',input)).state,'pending');a.deepEqual(x.calls.at(-1),{name:names.submit,args:{...C.request(dept,'submit',input),p_expected_actor:actor}});});
test('cross-department injection, self approval, unknown action and candidate mutation blocked',async()=>{for(const [op,value] of [['submit',{...input,department:'tv'}],['decide',approve],['central',{}],['rpc',{}]]){const x=fixture(),s=await S.open(x.db,C);await a.rejects(s.change(op,value));a.ok(!x.calls.some(c=>[names.submit,names.decide,names.central].includes(c.name)));}});
test('independent super-admin approval and rejection receipts validated',async()=>{for(const [op,receipt] of [[approve,accepted],[rejected,{...accepted,state:'rejected',reason:'Test'}]]){const x=fixture({actor:sup,role:'super_admin',view:review,receipt}),s=await S.open(x.db,C);a.equal((await s.change('decide',op)).state,op.decision);a.equal(x.calls.at(-1).args.p_expected_actor,sup);}});
test('invalid review by candidate denied by snapshot validator',()=>{a.throws(()=>C.safeSnapshot({...review,proposals:[{...accepted,reviewer:lead}]},sup));});
test('capability rechecked on read and mutation; role change, disabled backend, expired MFA or changed actor deny access',async()=>{for(const key of ['enabled','aal','role','actor']){const x=fixture(),s=await S.open(x.db,C);x[key]={enabled:false,aal:'aal1',role:'super_admin',actor:lead}[key];await a.rejects(s.change('submit',input));a.equal(s.who(),null);a.ok(!x.calls.some(c=>c.name===names.submit));}});
test('malformed response, cross scope and wrong receipts fail closed',async()=>{for(const view of [{...dept,actor:lead},{...dept,proposals:[{...p,department:'tv'}]},{...dept,arbitrary:'bad'}]){const x=fixture({view}),s=await S.open(x.db,C);await a.rejects(s.snapshot());a.equal(s.who(),null);}const x=fixture({receipt:{...p,state:'approved'}}),s=await S.open(x.db,C);await a.rejects(s.change('submit',input));a.equal(s.who(),null);a.equal(x.calls.filter(c=>c.name===names.submit).length,1);await a.rejects(s.change('submit',input));a.equal(x.calls.filter(c=>c.name===names.submit).length,1);});
test('close during async gate cancels stale result and no mutation follows',async()=>{const x=fixture(),s=await S.open(x.db,C);let finish;x.delay=new Promise(r=>finish=r);const pending=s.change('submit',input);s.close();finish();await a.rejects(pending);a.ok(!x.calls.some(c=>c.name===names.submit));a.equal(s.who(),null);});
test('parallel mutations do not double submit',async()=>{const x=fixture(),s=await S.open(x.db,C);let finish;x.delay=new Promise(r=>finish=r);const pending=s.change('submit',input);await a.rejects(s.change('submit',input));finish();await pending;a.equal(x.calls.filter(c=>c.name===names.submit).length,1);});
test('all 9 locales retained and Arabic direction remains RTL',()=>{a.equal(Object.keys(L).length,9);a.equal(Object.keys(U.dictionaries).length,9);for(const d of Object.values(L))a.deepEqual(Object.keys(d),Object.keys(L.tr));for(const d of Object.values(U.dictionaries))a.deepEqual(Object.keys(d),Object.keys(U.dictionaries.tr));a.match(fs.readFileSync('admin-v3/assignments/ui.js','utf8'),/lang==='ar'\?'rtl':'ltr'/);});
test('direct panel navigation has no session; wrong parent denied; no public token or unrestricted transport',()=>{const src=fs.readFileSync('admin-v3/assignments/frame-client.js','utf8');const self={};self.parent=self;vm.runInNewContext(src,{window:self,location:{}});a.equal(self.EchoesEmbeddedSession,undefined);const other={parent:{EchoesProductionAppointments:{connect:()=>null}}};vm.runInNewContext(src,{window:other,location:{pathname:'/bad',origin:'bad'}});a.equal(other.EchoesEmbeddedSession,undefined);});
test('panel no direct network, launcher hidden, no staging assets or duplicate auth SDK',()=>{const panel=fs.readFileSync('admin-v3/assignments/panel.html','utf8'),idx=fs.readFileSync('admin-v3/index.html','utf8');a.match(panel,/connect-src 'none'/);a.match(panel,/frame-client\.js/);a.doesNotMatch(panel,/supabase|staging|shared-session/i);a.match(idx,/id="centralAppointmentButton"[^>]* hidden/);a.equal((idx.match(/supabase-js@/g)||[]).length,1);for(const f of fs.readdirSync('admin-v3/assignments'))a.doesNotMatch(fs.readFileSync('admin-v3/assignments/'+f,'utf8'),/ymxpbkviadypsvahrqwt|eoh_stage_|\.chatgpt\.site|sb_publishable_/);});
function hostHarness(allow,initialAuthorized=true,scope=false){
 const source=fs.readFileSync('admin-v3/assignments/host.js','utf8'),map={},win={},timers=[],callbacks={};let active=true,opens=0,closed=0,authorized=initialAuthorized;
 function elem(key){const e={hidden:key==='centralAppointmentButton',disabled:false,open:false,events:{},children:[],setAttribute(n,v){this[n]=v},addEventListener(n,fn){this.events[n]=fn},replaceChildren(...items){for(const v of this.children)v.isConnected=false;this.children=items;for(const v of items)v.isConnected=true},showModal(){this.open=true},close(){this.open=false;this.events.close?.()}};return e;}
 for(const key of ['centralAppointmentButton','centralAppointmentDialog','centralAppointmentFrame','centralAppointmentClose'])map[key]=elem(key);
 const location={href:'https://portal.invalid/admin-v3/index.html',origin:'https://portal.invalid'};
 if(scope)map.appointmentsWorkspace=elem('appointmentsWorkspace');
 const doc={documentElement:{lang:'en',getAttribute:n=>authorized&&n===(scope?'data-appointments-authorized':'data-admin-authorized')?'true':null},getElementById:id=>map[id],createElement(tag){const e=elem(tag);e.contentWindow={location:{origin:location.origin,pathname:'/admin-v3/assignments/panel.html'}};return e}};
 win.EchoesProductionAppointmentSession={async open(){opens++;if(!allow||!active)throw Error('unavailable');let shut=false;return Object.freeze({who:()=>shut?null:{actor,role:'department_admin'},close(){if(!shut)closed++;shut=true},writable:true,snapshot:()=>dept,change:()=>p})}};
 win.EchoesSalkimAppointments=C;win.EchoesAssignmentsLocale=L;win.db={auth:{onAuthStateChange:fn=>callbacks.auth=fn}};
 win.addEventListener=()=>{};vm.runInNewContext(source,{window:win,document:doc,location,navigator:{language:'tr-TR'},URL,MutationObserver:class{constructor(fn){callbacks.mutation=fn}observe(){}},setTimeout:fn=>timers.push(fn)});
 return {map,win,callbacks,location,timers,get opens(){return opens},get closed(){return closed},setActive(v){active=v},setAuthorized(v){authorized=v;callbacks.mutation()}};
}
const flush=()=>new Promise(r=>setImmediate(r));
test('existing dashboard stays untouched when capability unavailable and no frame exposed',async()=>{const x=hostHarness(false);await flush();a.equal(x.map.centralAppointmentButton.hidden,true);a.equal(x.map.centralAppointmentFrame.children.length,0);a.equal(x.win.EchoesProductionAppointments.connect({},'/admin-v3/assignments/panel.html',x.location.origin),null);});
test('launcher connects only bound same-origin frame, revokes on close and auth logout',async()=>{const x=hostHarness(true);await flush();a.equal(x.map.centralAppointmentButton.hidden,false);await x.map.centralAppointmentButton.events.click();const f=x.map.centralAppointmentFrame.children[0];a.equal(x.map.centralAppointmentDialog.open,true);a.equal(x.win.EchoesProductionAppointments.connect({},'/admin-v3/assignments/panel.html',x.location.origin),null);a.equal(x.win.EchoesProductionAppointments.connect(f.contentWindow,'/bad',x.location.origin),null);const bridge=x.win.EchoesProductionAppointments.connect(f.contentWindow,'/admin-v3/assignments/panel.html',x.location.origin);a.equal(bridge.who().actor,actor);f.contentWindow.location.pathname='/wrong';a.equal(bridge.who(),null);f.contentWindow.location.pathname='/admin-v3/assignments/panel.html';x.map.centralAppointmentClose.events.click();a.equal(bridge.who(),null);a.equal(x.map.centralAppointmentFrame.children.length,0);await x.map.centralAppointmentButton.events.click();x.setActive(false);x.callbacks.auth('SIGNED_OUT',null);a.equal(x.map.centralAppointmentButton.hidden,true);a.equal(x.map.centralAppointmentDialog.open,false);a.equal(x.map.centralAppointmentFrame.children.length,0);});

test('scope launcher makes no calls before the page gate; revocation closes frame and capability',async()=>{
 const x=hostHarness(true,false,true);await flush();a.equal(x.opens,0);a.equal(x.map.centralAppointmentButton.hidden,true);
 x.setAuthorized(true);await flush();a.equal(x.map.centralAppointmentButton.hidden,false);
 await x.map.centralAppointmentButton.events.click();const f=x.map.centralAppointmentFrame.children[0];
 f.contentWindow.location.pathname='/admin-v3/assignments/panel';const b=x.win.EchoesProductionAppointments.connect(f.contentWindow,'/admin-v3/assignments/panel',x.location.origin);a.equal(b.who().actor,actor);
 x.setAuthorized(false);a.equal(b.who(),null);a.equal(x.map.centralAppointmentFrame.children.length,0);
});

test('mobile sandbox permits native submit events but panel disallows form navigation and network',()=>{
 const host=fs.readFileSync(path.join(root,'admin-v3/assignments/host.js'),'utf8');
 const panel=fs.readFileSync(path.join(root,'admin-v3/assignments/panel.html'),'utf8');
 a.match(host,/setAttribute\('sandbox','allow-scripts allow-same-origin allow-forms'\)/);
 a.match(panel,/connect-src 'none'; form-action 'none';/);
 a.doesNotMatch(host,/allow-top-navigation|allow-popups|allow-downloads/);
});
