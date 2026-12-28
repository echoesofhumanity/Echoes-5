'use strict';
// Targeted public-contact release gate. No server, account or transport calls.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const langs=['en','tr','de','fr','es','pt','ru','zh','ar'];
const parts=['hero','section-01','section-02','section-03','cta'];
const sources=[read('contact.html'),...parts.map(p=>read('sections/contact/'+p+'.html'))];
const fragments=sources.slice(1).join('\n');
let pass=0;
function check(name,fn){fn();pass++;console.log('PASS '+name);}
check('root does not load draft or contact transport',()=>{assert(!/contact-draft\.js|mailto:|supabase|<iframe\b/i.test(sources[0]));});
check('no contact form or input elements, including no-JS',()=>{assert(!/<(?:form|input|textarea|select)\b/i.test(sources.join('\n')));});
check('legacy anchors intact and status accessible',()=>{for(const id of ['contact-form','contact-pathways','responsible-communication'])assert(fragments.includes('id="'+id+'"'));assert(/role="status" aria-labelledby="contact-availability-heading"/.test(fragments));assert(fragments.includes('id="contact-availability-heading"'));});
check('all fragment hash links have destinations',()=>{for(const m of fragments.matchAll(/href="#([^"]+)"/g))assert(fragments.includes('id="'+m[1]+'"'),m[1]);});
check('English source is truthful without locale loading',()=>{assert(fragments.includes('Messages are not yet accepted'));assert(fragments.includes('This page has no message form'));assert(!/Send a Message|Prepare Message|message form below|Start a Conversation/i.test(fragments));assert(sources[0].includes('direct messages are not yet accepted'));});
const keys=[...new Set([...fragments.matchAll(/data-i18n="([^"]+)"/g)].map(m=>m[1]))];
const expected=JSON.parse(read('locales/en/pages/contact.json'));
for(const l of langs){
  const locale=JSON.parse(read('locales/'+l+'/pages/contact.json'));
  check(l+' complete contact vocabulary',()=>{assert.deepEqual(Object.keys(locale),Object.keys(expected));for(const key of keys)assert(typeof locale[key]==='string'&&locale[key].trim().length>0,key);});
  check(l+' status and notice are consistent',()=>{assert.equal(locale['hero.text006'],locale['cta.text079']);assert(locale['section02.text030'].length>4);assert(locale['section02.text048'].length>40);if(l!=='en')assert.notEqual(locale['section02.text048'],expected['section02.text048']);});
}
check('English HTML matches English locale for changed visible keys',()=>{const decode=s=>s.replace(/&quot;/g,'"').replace(/&gt;/g,'>').replace(/&lt;/g,'<').replace(/&amp;/g,'&');for(const m of fragments.matchAll(/data-i18n="([^"]+)">([^<]*)</g)){const k=m[1];if(["hero.text003","hero.text004","hero.text006","section01.text009","section01.text025","section01.text026","section02.text027","section02.text028","section02.text030","section02.text047","section02.text048","section02.text049","section02.text051","section02.text053","section02.text057","section03.text074","cta.text076","cta.text077","cta.text078","cta.text079"].includes(k))assert.equal(decode(m[2]),expected[k],k);}});
console.log(pass+'/'+pass+' static focused public-contact checks passed.');
