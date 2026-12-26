const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const {randomUUID}=require('node:crypto'),scopes=require('../section_admin/client');
const source=fs.readFileSync(path.join(__dirname,'../section_catalog/ui.js'),'utf8');
const actor='11111111-1111-4111-8111-111111111111',id='22222222-2222-4222-8222-222222222222',other='33333333-3333-4333-8333-333333333333';
function element(tag){
 return {tag,textContent:'',children:[],hidden:false,disabled:false,append(...xs){this.children.push(...xs)},replaceChildren(...xs){this.children=xs},setAttribute(){}};
}
async function setup(){
 const nodes=Object.fromEntries(['heading','products','lines','workspace','refresh','status'].map(k=>[k,element(k)]));
 let products=[{id,title:'Test Tişörtü',channel:'collection',published:false,version:0},{id:other,title:'Başka ürün',channel:'collection',published:true,version:0}];
 let mode='normal';const calls=[],receipts=new Map();
 const api={who:()=>({actor}),snapshot:async()=>({actor,role:'manager',section:'collection',products:products.map(p=>({...p})),lines:[]}),
  change:async(...args)=>{calls.push(args);const [pid,request,version,published]=args;if(receipts.has(request))return receipts.get(request);
   const p=products.find(p=>p.id===pid);assert.equal(p.version,version);
   if(mode==='definite')throw Object.assign(Error('rejected'),{definite:true});
   p.published=published;p.version++;const result={id:pid,version:p.version,published};receipts.set(request,result);
   if(mode==='uncertain')throw Error('network');return result;}};
 const tick=()=>new Promise(resolve=>setImmediate(resolve));
 vm.runInNewContext(source,{document:{getElementById:k=>nodes[k],createElement:element},window:{EchoesEmbeddedSession:api},EchoesSectionScopes:scopes,crypto:{randomUUID},confirm:()=>{throw Error('sandboxed browser dialog must not be used')}});
 await tick();
 const all=(n)=>[n,...n.children.flatMap(all)];
 const choose=(label,product=0)=>{const b=all(nodes.products.children[product]).find(n=>n.tag==='button'&&n.textContent===label);assert.ok(b,'missing '+label);assert.equal(b.disabled,false);b.onclick();return tick()};
 return {nodes,calls,choose,products,mode:v=>mode=v};
}
test('Collection mobile confirms inline, cancellation is read-only, publish and withdraw are versioned',async()=>{
 const h=await setup();
 await h.choose('Yayınla');assert.equal(h.calls.length,0);
 await h.choose('Vazgeç');assert.equal(h.calls.length,0);
 await h.choose('Yayınla');await h.choose('Yayınlamayı onayla');
 assert.equal(h.products[0].published,true);assert.equal(h.calls.length,1);assert.equal(h.calls[0][2],0);assert.equal(h.nodes.status.textContent,'İşlem doğrulandı.');
 await h.choose('Yayından kaldır');assert.equal(h.calls.length,1);await h.choose('Yayından kaldırmayı onayla');
 assert.equal(h.products[0].published,false);assert.equal(h.calls.length,2);assert.equal(h.calls[1][2],1);assert.equal(h.products[1].published,true);
});
test('uncertain result may only be replayed with the same request and does not affect other products',async()=>{
 const h=await setup();h.mode('uncertain');await h.choose('Yayınla');await h.choose('Yayınlamayı onayla');
 assert.equal(h.calls.length,1);assert.match(h.nodes.status.textContent,/belirsiz/);
 assert.equal(h.nodes.products.children[1].children[1].disabled,true);
 await h.choose('Aynı isteği doğrula');assert.equal(h.calls.length,2);assert.deepEqual(h.calls[1],h.calls[0]);assert.equal(h.products[0].version,1);
});
test('definitive rejection retains old status and requires a fresh confirmation',async()=>{
 const h=await setup();h.mode('definite');await h.choose('Yayınla');await h.choose('Yayınlamayı onayla');
 assert.equal(h.products[0].published,false);assert.equal(h.nodes.status.textContent,'İşlem reddedildi.');
 await h.choose('Yayınla');assert.equal(h.calls.length,1);
});
