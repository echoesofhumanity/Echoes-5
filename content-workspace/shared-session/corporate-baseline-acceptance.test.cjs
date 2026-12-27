const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=(area,file)=>fs.readFileSync(path.join(__dirname,'..',area,file),'utf8');
function element(tag='div'){
 const n={tagName:tag.toUpperCase(),dataset:{},children:[],disabled:false,value:'',textContent:'',isConnected:true,append(...nodes){this.children.push(...nodes)},replaceChildren(...nodes){this.children=nodes},addEventListener(){},querySelector(tag){return this.children.find(x=>x.tagName===tag.toUpperCase())||null},querySelectorAll(tag){return this.children.flatMap(x=>[...(x.tagName===tag.toUpperCase()?[x]:[]),...(x.querySelectorAll?.(tag)||[])])}};
 return n;
}
async function openEditor(area,{denied=false}={}){
 const nodes=Object.fromEntries(['#page','#content-language','#ui-language','#fields','#draft','#status','#export','#about-fields','#download'].map(k=>[k,element()]));
 nodes['#page'].value='vision';nodes['#content-language'].value='tr';nodes['#fields'].disabled=true;nodes['#fields'].append(element('legend'));nodes['#download'].disabled=true;nodes['#export'].disabled=true;
 const baseline=JSON.parse(source(area,'baseline.json')),calls=[],events=[];
 const ctx=vm.createContext({document:{readyState:'complete',documentElement:element('html'),querySelector:k=>nodes[k],querySelectorAll:()=>[],createElement:element,createDocumentFragment:()=>element('fragment'),createTextNode:text=>({textContent:text})},Event:class{constructor(type){this.type=type}},fetch:async(url,opts)=>{calls.push({url,opts});if(denied||opts.credentials!=='same-origin')return {ok:false,status:401};return {ok:true,json:async()=>baseline}}});
 ctx.window=ctx;ctx.dispatchEvent=e=>events.push(e.type);for(const file of ['contract.js','i18n.js','editor.js'])vm.runInContext(source(area,file),ctx);
 await new Promise(resolve=>setImmediate(resolve));
 return {nodes,calls,events,ctx,baseline};
}
for(const [area,count,ready] of [['institutional',57,'echoes:institutional-ready'],['about',42,'echoes:about-ready']]){
 test(area+' loads original text from authenticated same-origin static asset without forwarding external credentials',async()=>{
  const {nodes,calls,events,ctx,baseline}=await openEditor(area);
  assert.equal(calls.length,1);assert.equal(calls[0].url,'baseline.json');assert.equal(calls[0].opts.credentials,'same-origin');assert.equal(calls[0].opts.redirect,'error');assert.equal(calls[0].opts.cache,'no-store');
  assert.equal(nodes['#fields'].disabled,false);assert.equal(nodes['#fields'].querySelectorAll('textarea').length,count);assert.ok(events.includes(ready));
  const expected=area==='institutional'?baseline.pages.vision.tr:baseline.languages.tr;
  for(const input of nodes['#fields'].querySelectorAll('textarea'))assert.equal(input.value,expected[input.name]);
  if(area==='institutional')assert.equal(ctx.EchoesInstitutionalDraft.ready(),true);
 });
 test(area+' remains fail-closed when original content cannot be loaded',async()=>{
  const {nodes,events}=await openEditor(area,{denied:true});assert.equal(nodes['#fields'].disabled,true);assert.equal(nodes['#fields'].querySelectorAll('textarea').length,0);assert.ok(!events.includes(ready));
 });
}
test('institutional publication and withdrawal confirmation is allowed only in the existing named modal-enabled panels',()=>{
 const code=source('shared-session','ui.js');assert.match(code,/\['projects','citizenship','identity','institutional'\]\.includes\(c\.section\)\?' allow-modals':''/);
 assert.match(source('institutional','writer.js'),/window\.confirm\(t\('publishConfirm'\)\)/);assert.match(source('institutional','writer.js'),/window\.confirm\(t\('withdrawConfirm'\)\)/);
});
