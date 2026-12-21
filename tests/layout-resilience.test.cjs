const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function fixture(fetcher){
 const hosts=new Map(),events=new Map(),calls=[],timers=new Map();let language='en',timerId=0,readyCount=0,readyDetail,done;
 const ready=new Promise(r=>done=r);
 class Node{constructor(){this.dataset={};this.attrs={};this.children=[];this.innerHTML='';}setAttribute(k,v){this.attrs[k]=v;}replaceChildren(...children){this.children=children;}}
 for(const name of ['header','footer'])hosts.set('[data-component="'+name+'"]',new Node());
 for(const name of ['hero','section-01','section-02','section-03','section-04','cta'])hosts.set('[data-section="'+name+'"]',new Node());
 const document={body:{dataset:{page:'media'}},readyState:'complete',head:{appendChild(){}},createElement:()=>new Node(),querySelector:s=>hosts.get(s)||((s.startsWith('link[')||s.startsWith('script['))?{}:null),
 addEventListener:(type,fn)=>{(events.get(type)||events.set(type,[]).get(type)).push(fn);},dispatchEvent:e=>{if(e.type==='echoes:layout-ready'){readyCount++;readyDetail=e.detail;done();}for(const fn of events.get(e.type)||[])fn(e);}};
 const window={EchoesI18n:{getLanguage:()=>language,init:async()=>{}}};
 vm.runInNewContext(fs.readFileSync('assets/js/layout.js','utf8'),{document,window,AbortController,CustomEvent:class{constructor(type,options={}){this.type=type;this.detail=options.detail;}},fetch:async(url,options)=>{calls.push(url);return fetcher(url,options);},setTimeout:fn=>{const id=++timerId;timers.set(id,fn);return id;},clearTimeout:id=>timers.delete(id),console:{error(){}}});
 return {hosts,calls,ready,timers,changeLanguage(code){language=code;document.dispatchEvent({type:'echoes:language-change'});},get readyCount(){return readyCount;},get readyDetail(){return readyDetail;}};
}
const success=url=>({ok:true,text:async()=>'<p>'+url+'</p>'});
test('a permanent fragment failure preserves the header, footer and later sections',async()=>{
 const f=fixture(async url=>url.endsWith('/section-01.html')?{ok:false}:success(url));await f.ready;
 assert.equal(f.hosts.get('[data-component="footer"]').dataset.layoutState,'loaded');
 assert.equal(f.hosts.get('[data-component="header"]').dataset.layoutState,'loaded');
 assert.equal(f.hosts.get('[data-section="section-04"]').dataset.layoutState,'loaded');
 assert.equal(f.hosts.get('[data-section="section-01"]').dataset.layoutState,'error');
 assert.equal(f.calls.filter(x=>x.endsWith('/section-01.html')).length,2);
 assert.equal(f.readyCount,1);assert.equal(f.readyDetail.partial,true);assert.equal(f.timers.size,0);
});
test('one transient GET failure retries without duplicating layout initialization',async()=>{
 let attempts=0;const f=fixture(async url=>{if(url.endsWith('/hero.html')&&++attempts===1)throw Error('synthetic network outage');return success(url);});await f.ready;
 assert.equal(attempts,2);assert.equal(f.hosts.get('[data-section="hero"]').dataset.layoutState,'loaded');assert.equal(f.readyDetail.partial,false);assert.equal(f.readyCount,1);
 assert.equal(f.calls.filter(x=>x.includes('/footer/')).length,1);
});
test('fragment errors follow all nine selected languages rather than remaining Turkish',async()=>{
 const f=fixture(async url=>url.endsWith('/hero.html')?{ok:false}:success(url));await f.ready;const messages=[];
 for(const language of ['en','tr','ar','es','fr','de','pt','ru','zh']){f.changeLanguage(language);const p=f.hosts.get('[data-section="hero"]').children[0];assert.equal(p.attrs.role,'status');assert.ok(p.textContent.length>10);messages.push(p.textContent);}
 assert.equal(new Set(messages).size,9);assert.match(messages[2],/[\u0600-\u06ff]/);assert.match(messages[8],/[\u4e00-\u9fff]/);
});
test('a stalled fragment has bounded waits and cannot block the shell indefinitely',async()=>{
 const f=fixture((url,{signal})=>url.endsWith('/hero.html')?new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(Error('synthetic timeout')))):Promise.resolve(success(url)));
 // Let successful response bodies settle before expiring the remaining network wait.
 await new Promise(resolve=>setImmediate(resolve));assert.equal(f.timers.size,1);[...f.timers.values()][0]();
 await new Promise(resolve=>setImmediate(resolve));assert.equal(f.timers.size,1);[...f.timers.values()][0]();await f.ready;
 assert.equal(f.readyCount,1);assert.equal(f.hosts.get('[data-component="footer"]').dataset.layoutState,'loaded');assert.equal(f.hosts.get('[data-section="hero"]').dataset.layoutState,'error');
});
