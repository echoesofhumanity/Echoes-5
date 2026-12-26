const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const {randomUUID}=require('node:crypto'),scopes=require('../section_admin/client');
const source=fs.readFileSync(path.join(__dirname,'../section_admin/ui.js'),'utf8');
const html=fs.readFileSync(path.join(__dirname,'../section_admin/shared.html'),'utf8');
const actor='11111111-1111-4111-8111-111111111111',id='22222222-2222-4222-8222-222222222222',other='33333333-3333-4333-8333-333333333333';
const copy=x=>JSON.parse(JSON.stringify(x));
function element(tag){
 return {tag,textContent:'',value:'',children:[],hidden:false,disabled:false,checked:false,replaceChildren(...xs){this.children=xs;this.value=xs[0]?.value??''}};
}
async function setup(){
 const nodes=Object.fromEntries(['person','family','assignment','current','current-commerce','current-editor','confirm','confirm-label','save','refresh','assign','workspace','status'].map(k=>[k,element(k)]));
 const legacy={section:'legacy',role:'legacy',revision:0};
 let candidates=[{id,label:'Test hesabı A',commerce:{section:'collection',role:'manager',revision:1},editor:{...legacy}},{id:other,label:'Test hesabı B',commerce:{...legacy},editor:{...legacy}}];
 let mode='normal';const calls=[],receipts=new Map();
 const api={who:()=>({actor}),snapshot:async()=>({actor,role:'delegation_admin',candidates:copy(candidates)}),
  change:async(...args)=>{
   calls.push(copy(args));const [family,target,request,expected,value]=args;
   if(receipts.has(request))return copy(receipts.get(request));
   const c=candidates.find(c=>c.id===target);assert.deepEqual(copy(c[family]),copy(expected));
   if(mode==='definite')throw Object.assign(Error('rejected'),{definite:true});
   c[family]={...copy(value),revision:expected.revision+1};
   receipts.set(request,c[family]);
   if(mode==='uncertain')throw Error('network');
   return copy(c[family]);
  }};
 const tick=()=>new Promise(resolve=>setImmediate(resolve));
 vm.runInNewContext(source,{document:{getElementById:k=>nodes[k],createElement:element},window:{EchoesEmbeddedSession:api},EchoesSectionScopes:scopes,crypto:{randomUUID},confirm:()=>{throw Error('sandbox modal must not be used')}});
 await tick();
 const select=(k,v)=>{const n=nodes[k];assert.equal(n.disabled,false,k+' disabled');n.value=v;n.onchange()};
 const check=()=>{assert.equal(nodes.confirm.disabled,false);nodes.confirm.checked=true;nodes.confirm.onchange()};
 const submit=()=>nodes.assign.onsubmit({preventDefault(){}});
 return {nodes,calls,candidates,select,check,submit,mode:v=>mode=v,tick};
}
test('initial selection is blank, and missing account/group/role cannot submit even with a forged checked box',async()=>{
 const h=await setup(),n=h.nodes;
 assert.match(html,/<select id="family" required disabled>/);assert.match(html,/<select id="assignment" required disabled>/);assert.match(html,/<button type="submit" id="save" disabled>/);
 assert.equal(n.person.value,'');assert.equal(n.family.disabled,true);assert.equal(n.assignment.disabled,true);assert.equal(n.confirm.disabled,true);assert.equal(n.save.disabled,true);
 n.confirm.checked=true;await h.submit();assert.equal(h.calls.length,0);
 h.select('person',id);assert.equal(n.family.value,'');assert.equal(n.save.disabled,true);
 h.select('family','commerce');assert.equal(n.assignment.value,'');assert.equal(n.assignment.children[0].disabled,true);
 assert.equal(n.confirm.disabled,true);assert.equal(n.save.disabled,true);n.confirm.checked=true;await h.submit();assert.equal(h.calls.length,0);
 h.select('assignment','creator:reviewer');n.confirm.checked=true;await h.submit();assert.equal(h.calls.length,0);
});
test('an explicit assignment displays account, group, old and new scope and preserves the other group',async()=>{
 const h=await setup(),n=h.nodes;h.select('person',id);h.select('family','commerce');h.select('assignment','market:manager');
 assert.match(n['confirm-label'].textContent,/Test hesabı A.*Ticaret yönetimi.*Echoes Collection.*Echoes Market/);
 assert.equal(n.save.disabled,true);await h.submit();assert.equal(h.calls.length,0);
 h.check();assert.equal(n.save.disabled,false);await h.submit();
 assert.equal(h.calls.length,1);assert.equal(h.candidates[0].commerce.section,'market');assert.equal(h.candidates[0].editor.section,'legacy');
 assert.match(n.status.textContent,/kaydedildi ve doğrulandı/);assert.equal(n.assignment.value,'');assert.equal(n.confirm.checked,false);assert.equal(n.save.disabled,true);
 assert.match(n['current-commerce'].textContent,/Echoes Market/);
});
test('removal is explicit, never default, and changes of account, group or role reset consent',async()=>{
 const h=await setup(),n=h.nodes;h.select('person',id);h.select('family','commerce');h.select('assignment','none:none');
 assert.match(n['confirm-label'].textContent,/Test hesabı A.*Ticaret yönetimi.*kaldırmayı onaylıyorum.*geri açılmaz/);
 assert.equal(n.save.textContent,'Yetkiyi kaldırmayı onayla');assert.equal(n.save.disabled,true);await h.submit();assert.equal(h.calls.length,0);
 h.check();h.select('assignment','market:manager');assert.equal(n.confirm.checked,false);assert.equal(n.save.disabled,true);
 h.check();h.select('family','editor');assert.equal(n.assignment.value,'');assert.equal(n.confirm.checked,false);
 h.select('assignment','none:none');h.check();h.select('person',other);assert.equal(n.family.value,'');assert.equal(n.assignment.value,'');assert.equal(n.confirm.checked,false);
 await h.submit();assert.equal(h.calls.length,0);
 h.select('person',id);h.select('family','commerce');h.select('assignment','none:none');h.check();await h.submit();
 assert.equal(h.calls.length,1);assert.equal(h.candidates[0].commerce.section,'none');assert.equal(h.candidates[0].editor.section,'legacy');assert.equal(h.candidates[1].commerce.section,'legacy');
});
test('uncertain result locks target/group/role, same request can be replayed once',async()=>{
 const h=await setup(),n=h.nodes;h.select('person',id);h.select('family','commerce');h.select('assignment','market:manager');h.check();h.mode('uncertain');await h.submit();
 assert.equal(h.calls.length,1);assert.match(n.status.textContent,/belirsiz/);
 for(const k of ['person','family','assignment','confirm','refresh'])assert.equal(n[k].disabled,true,k);
 assert.equal(n.save.disabled,false);assert.equal(n.save.textContent,'Aynı isteği doğrula');
 await h.submit();assert.deepEqual(h.calls[0],h.calls[1]);assert.equal(h.candidates[0].commerce.revision,2);assert.equal(n.save.disabled,true);
});
test('definitive rejection refreshes state without silently resubmitting',async()=>{
 const h=await setup(),n=h.nodes;h.select('person',id);h.select('family','commerce');h.select('assignment','market:manager');h.check();h.mode('definite');await h.submit();
 assert.equal(h.candidates[0].commerce.section,'collection');assert.match(n.status.textContent,/reddedildi/);
 assert.equal(n.assignment.value,'');assert.equal(n.confirm.checked,false);assert.equal(n.save.disabled,true);await h.submit();assert.equal(h.calls.length,1);
});
