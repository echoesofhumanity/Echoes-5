const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=process.env.ECHOES_TEST_ROOT||path.resolve(__dirname,'..');
const player=fs.readFileSync(path.join(root,'assets/js/radio-player.js'),'utf8'),radio=fs.readFileSync(path.join(root,'assets/js/radio.js'),'utf8');
const html=fs.readFileSync(path.join(root,'radio.html'),'utf8');
assert(!html.includes('ON AIR · READY'));
assert(html.includes('role="status" aria-live="polite"'));
const languageWords=JSON.parse(radio.match(/const words = (.*);\n/)[1]);let checks=0;
function make(lang,configured=true,metadataOK=false){
const map=new Map(),timers=[];
const select=id=>{if(!map.has(id))map.set(id,{textContent:'',disabled:false,attributes:{},handlers:{},setAttribute(k,v){this.attributes[k]=v},getAttribute(k){return this.attributes[k]},addEventListener(k,v){this.handlers[k]=v}});return map.get(id)};
let audio,fail=true,loads=0;
class Audio{constructor(){audio=this;this.handlers={};this.src='';}addEventListener(k,v){this.handlers[k]=v}async play(){if(fail)throw Error('synthetic network failure');this.handlers.playing?.();}pause(){this.handlers.pause?.()}load(){loads++}}
const context={Audio,URL,AbortSignal,console:{warn(){}},document:{querySelector:select,documentElement:{lang}},window:{location:{href:'https://example.org/radio.html'},setInterval(fn,ms){timers.push([fn,ms])},addEventListener(){},EchoesRadioStream:{loadEndpoint:async()=>configured?{configured:true,publicStreamUrl:'https://example.org/synthetic.mp3',streamType:'audio/mpeg'}:null}},fetch:async url=>{if(url==='data/radio/schedule.json')return {ok:true,json:async()=>({})};if(metadataOK&&url.endsWith('radio-now'))return {ok:true,json:async()=>({title:'synthetic title'})};throw Error('synthetic network failure')}};
vm.runInNewContext(player,context);vm.runInNewContext(radio,context);return {context,select,timers,fail(v){fail=v},audio:()=>audio,loads:()=>loads};
}
(async()=>{
for(const [lang,t] of Object.entries(languageWords)){
const a=make(lang);await new Promise(setImmediate);
const ctl=a.select('#radio-play-toggle'),indicator=a.select('#on-air .radio-indicator'),tick=()=>a.timers.find(x=>x[1]===500)[0]();
assert.equal(indicator.textContent,t[6]);assert.equal(ctl.getAttribute('aria-pressed'),'false');assert.equal(a.select('#radio-live-now-title').textContent,t[11]);assert.equal(a.select('#radio-live-listeners').textContent,'—');checks++;
await ctl.handlers.click();assert.equal(indicator.textContent,t[10]);assert.equal(ctl.getAttribute('aria-label'),t[4]);assert.equal(ctl.getAttribute('aria-pressed'),'false');checks++;
a.fail(false);await ctl.handlers.click();assert.equal(indicator.textContent,t[7]);assert.equal(a.loads(),1);assert.equal(ctl.getAttribute('aria-pressed'),'true');checks++;
await ctl.handlers.click();assert.equal(indicator.textContent,t[9]);assert.equal(ctl.getAttribute('aria-pressed'),'false');checks++;
a.audio().handlers.waiting();tick();assert.equal(indicator.textContent,t[8]);assert.equal(ctl.getAttribute('aria-busy'),'true');checks++;
const b=make(lang,false);await new Promise(setImmediate);assert.equal(b.select('#radio-play-toggle').disabled,true);assert.equal(b.select('#on-air .radio-indicator').textContent,t[5]);checks++;
const c=make(lang,true,true);await new Promise(setImmediate);assert.equal(c.select('#radio-live-now-title').textContent,'synthetic title');checks++;
}
console.log(checks+' focused synthetic Radio scenarios passed (9 languages; unverified, failure, retry, play, pause, buffer, unconfigured, metadata; no media/network download).');
})().catch(e=>{console.error(e);process.exit(1)});
