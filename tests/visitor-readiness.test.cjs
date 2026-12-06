const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
function harness(stored, blocked=false, lang='tr'){
  const nodes=[];const events={};const data=new Map([['cart','keep'],['wallet','keep'],['echoes.privacy.v1',stored]]);
  class Node{
    constructor(tag){this.tag=tag;this.children=[];this.handlers={};nodes.push(this);}
    append(...n){this.children.push(...n);} replaceChildren(){this.children=[];}
    setAttribute(k,v){this[k]=v;} addEventListener(k,fn){this.handlers[k]=fn;}
    showModal(){this.open=true;} close(){this.open=false;}
  }
  const document={readyState:'loading',documentElement:{lang},head:new Node('head'),body:new Node('body'),createElement:t=>new Node(t),createTextNode:text=>({textContent:text}),getElementById:id=>{
    const walk=n=>{if(n.id===id)return n;for(const c of n.children||[]){const r=walk(c);if(r)return r;}};return walk(document.body);
  },addEventListener:(k,fn)=>events[k]=fn,dispatchEvent:()=>{},querySelector:()=>null};
  const window={addEventListener:(k,fn)=>events[k]=fn};
  vm.runInNewContext(fs.readFileSync(path.join(root,'assets/js/privacy-preferences.js'),'utf8'),{window,document,Date,Number,JSON,Promise,CustomEvent:class{},MutationObserver:class{observe(){}},localStorage:{getItem:k=>{if(blocked)throw Error();return data.get(k)||null;},setItem:(k,v)=>{if(blocked)throw Error();data.set(k,v);}},location:{reload:()=>{throw Error('unexpected reload');}}});
  events.DOMContentLoaded();
  const click=text=>{const candidates=nodes.filter(n=>n.tag==='button'&&n.textContent===text);assert.ok(candidates.length);candidates.at(-1).handlers.click();};
  return {window,document,data,events,click};
}
test('optional external resources wait for an explicit grant; necessary-only preserves cart and wallet',async()=>{
 const h=harness(null);assert.equal(h.window.EchoesPrivacy.allowsExternalVisuals(),false);
 let loaded=false;h.window.EchoesPrivacy.whenExternalVisualsAllowed().then(()=>loaded=true);
 h.click('Yalnızca gerekli');await Promise.resolve();assert.equal(loaded,false);
 assert.equal(h.data.get('cart'),'keep');assert.equal(h.data.get('wallet'),'keep');
 h.window.EchoesPrivacy.open();assert.equal(h.document.getElementById('echoes-privacy-dialog').open,true);
 h.click('Dış görsellere izin ver');await Promise.resolve();assert.equal(loaded,true);
 assert.equal(h.document.getElementById('echoes-privacy-dialog').open,undefined);
 assert.equal(h.window.EchoesPrivacy.allowsExternalVisuals(),true);
});
test('invalid, expired and future records default to no optional access',()=>{
 for(const v of ['{',JSON.stringify({version:1,externalVisuals:'true',at:Date.now()}),JSON.stringify({version:1,externalVisuals:true,at:Date.now()-181*86400000}),JSON.stringify({version:1,externalVisuals:true,at:Date.now()+86400000})]) assert.equal(harness(v).window.EchoesPrivacy.allowsExternalVisuals(),false);
});
test('blocked browser storage still permits a session choice',()=>{const h=harness(null,true);h.click('Dış görsellere izin ver');assert.equal(h.window.EchoesPrivacy.allowsExternalVisuals(),true);});
test('cross-tab withdrawal updates choice and UI',()=>{const h=harness(JSON.stringify({version:1,externalVisuals:true,at:Date.now()}));assert.equal(h.window.EchoesPrivacy.allowsExternalVisuals(),true);h.events.storage({key:'echoes.privacy.v1',newValue:JSON.stringify({version:1,externalVisuals:false,at:Date.now()})});assert.equal(h.window.EchoesPrivacy.allowsExternalVisuals(),false);});
test('Arabic preferences use RTL',()=>{const h=harness(null,false,'ar');assert.equal(h.document.getElementById('echoes-privacy').dir,'rtl');});
test('radio and Media translation keys are present in every required locale',()=>{
 for(const lang of ['en','tr','de','fr','es','pt','ru','zh','ar']){
 const radio=JSON.parse(fs.readFileSync(path.join(root,`locales/${lang}/pages/radio.json`)));
 for(const k of Object.keys(JSON.parse(fs.readFileSync(path.join(root,'locales/en/pages/radio.json'))))) assert.ok(radio[k]?.trim(),`${lang}:${k}`);
 const media=JSON.parse(fs.readFileSync(path.join(root,`locales/${lang}/pages/media.json`)));for(let i=130;i<=142;i++)assert.ok(media[`section04.text${i}`]?.trim());
 }
});
