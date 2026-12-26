const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const L=require('../producer_catalog/i18n'),V=require('../producer_catalog/contract');
const langCodes=['tr','en','de','fr','es','ru','pt','zh','ar'];
const dir=path.join(__dirname,'../producer_catalog');
const source=fs.readFileSync(path.join(dir,'ui.js'),'utf8'),html=fs.readFileSync(path.join(dir,'shared.html'),'utf8');
test('producer UI has all nine locales, exact direction and all country labels',()=>{
 assert.deepEqual(Object.keys(L.languages),langCodes);assert.equal(L.keys.length,91);
 for(const lang of langCodes){assert.equal(L.normalize(lang),lang);assert.equal(L.direction(lang),lang==='ar'?'rtl':'ltr');for(const country of L.regionCodes)assert.ok(L.country(lang,country).trim())}
 assert.equal(L.normalize('not-a-locale'),'tr');assert.equal(L.direction('not-a-locale'),'ltr');
 assert.throws(()=>L.t('ar','missing'));
});
test('all UI/HTML message keys are defined and every locale preserves placeholders',()=>{
 for(const m of [...source.matchAll(/label\('([a-zA-Z]+)'/g),...html.matchAll(/data-i18n="([a-zA-Z]+)"/g)])assert.ok(L.keys.includes(m[1]),m[1]);
 const tokens=['@@0@@','@@1@@','@@2@@'];
 for(const key of L.keys){const expected=tokens.filter(t=>L.t('tr',key,...tokens).includes(t));for(const lang of langCodes){const text=L.t(lang,key,...tokens);assert.ok(text.trim());assert.deepEqual(tokens.filter(t=>text.includes(t)),expected,key+'/'+lang)}}
});
test('UI language labels are independent of persisted content language and contract',()=>{
 for(const language of langCodes){const p={title:'Synthetic product',description:'Synthetic',language,rights:true,gallery:[],variants:[{label:'Blue',price_ec:250,stock:3}],master:null};assert.equal(V.data('collection',p).language,language);for(const ui of langCodes){L.t(ui,'contentLanguage');assert.equal(p.language,language);assert.equal(p.variants[0].price_ec,250);assert.equal(p.variants[0].stock,3)}}
 assert.match(html,/connect-src 'none'/);assert.match(html,/form-action 'none'/);assert.match(html,/src="i18n.js"><\/script><script src="ui.js"/);
});
