// Synthetic DOM/media events. This does not claim browser decoding or device acceptance.
const {JSDOM}=require(process.env.JSDOM_PATH||'jsdom');
const vm=require('node:vm');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const html=fs.readFileSync(path.join(root,'tv.html'),'utf8');
const code=fs.readFileSync(path.join(root,'assets/js/tv-player.js'),'utf8');
function setup({hls=null,native=false,blocked=false,missing=false}={}){
const dom=new JSDOM(html.replace('"hls":null','"hls":'+JSON.stringify(hls)),{url:'https://synthetic.example/Echoes-5/tv.html',runScripts:'outside-only'}),w=dom.window;
const timers=new Map();let seq=0,posts=0;
w.setTimeout=(fn,ms)=>{timers.set(++seq,{fn,ms});return seq};w.clearTimeout=id=>timers.delete(id);w.setInterval=()=>0;
w.fetch=async()=>{posts++;return {ok:true,json:async()=>({})}};
const proto=w.HTMLMediaElement.prototype;
proto.canPlayType=()=>native?'maybe':'';
proto.load=function(){this._paused=true;};
proto.pause=function(){this._paused=true;this.dispatchEvent(new w.Event('pause'))};
proto.play=function(){if(blocked)return Promise.reject(Error('autoplay'));this._paused=false;this.dispatchEvent(new w.Event('playing'));return Promise.resolve()};
Object.defineProperty(proto,'paused',{get(){return this._paused??true}});
Object.defineProperty(proto,'readyState',{get(){return 4}});
if(missing)w.document.getElementById('tv-broadcast-config').textContent='{}';
for(const script of w.document.querySelectorAll('script')){
if(script.src.includes('tv-player.js'))vm.runInContext(code,dom.getInternalVMContext());
else if(!script.src&&script.type!=='application/json')vm.runInContext(script.textContent,dom.getInternalVMContext());
}
return {w,dom,timers,v:w.document.getElementById('player'),el:id=>w.document.getElementById(id),posts:()=>posts};
}
let a=setup();assert.equal(a.v.dataset.mode,'test');assert.equal(a.v.loop,true);assert.equal(a.v.muted,true);assert.equal(a.v.paused,false);assert.ok(a.v.src.endsWith('/Echoes-5/assets/media/tv/echoes-tv-test.mp4'));
for(const lang of ['en','tr','de','fr','es','pt','ru','zh','ar']){a.el('language').value=lang;a.el('language').dispatchEvent(new a.w.Event('change'));assert.equal(a.w.document.documentElement.dir,lang==='ar'?'rtl':'ltr');assert.ok(a.el('tvMode').textContent);assert.equal(a.el('tvMode').classList.contains('is-live'),false);assert.equal(a.w.localStorage.getItem('echoes.language'),lang)}
a.v.pause();assert.ok(a.el('status').textContent);assert.equal(a.posts(),0);a.dom.window.close();
// Reject insecure or credential-bearing live URLs, staying on the test loop.
for(const hls of ['http://insecure.example/a.m3u8','https://user:secret@example.test/a.m3u8']){a=setup({hls});assert.equal(a.v.dataset.mode,'test');a.dom.window.close()}
// Native HLS success, bounded retries, fallback and manual return to live.
a=setup({hls:'https://origin.example/live.m3u8',native:true});assert.equal(a.v.dataset.mode,'live');assert.equal(a.v.loop,false);assert.equal(a.el('tvMode').classList.contains('is-live'),true);
a.v.pause();assert.equal(a.el('tvMode').classList.contains('is-live'),false);
// Do not dispatch playing on reconnect, simulating an unavailable origin.
a.v.play=()=>Promise.resolve();
for(let i=0;i<3;i++){a.v.dispatchEvent(new a.w.Event('error'));if(i<2){const entry=[...a.timers].find(([,x])=>x.ms===1000*(i+1));assert.ok(entry);a.timers.delete(entry[0]);entry[1].fn()}}
assert.equal(a.v.dataset.mode,'test');assert.equal(a.el('tvRetry').hidden,false);assert.equal(a.el('tvMode').classList.contains('is-live'),false);
a.el('tvRetry').click();assert.equal(a.v.dataset.mode,'live');
a.w.dispatchEvent(new a.w.Event('pagehide'));assert.equal(a.v.getAttribute('src'),null);assert.equal(a.timers.size,0);
const pageshow=new a.w.Event('pageshow');Object.defineProperty(pageshow,'persisted',{value:true});a.w.dispatchEvent(pageshow);assert.equal(a.v.dataset.mode,'live');a.dom.window.close();
// Local HLS library failure must recover to the test loop.
a=setup({hls:'https://origin.example/live.m3u8'});let lib=a.w.document.querySelector('script[src*=vendor]');assert.ok(lib);lib.dispatchEvent(new a.w.Event('error'));assert.equal(a.v.dataset.mode,'test');a.dom.window.close();
a=setup({missing:true});assert.equal(a.el('slate').hidden,false);assert.equal(a.v.hidden,true);a.dom.window.close();
(async()=>{a=setup({blocked:true});await Promise.resolve();assert.equal(a.el('tvRetry').hidden,false);assert.match(a.el('status').textContent,/Play/);a.dom.window.close();console.log('PASS: 9 languages/RTL/persistence; test-loop settings; no test telemetry; URL validation; native HLS state; bounded failure retries; fallback; retry; page lifecycle; library failure; missing config; autoplay rejection. DOM/media events are synthetic.');})().catch(e=>{console.error(e);process.exit(1)});
