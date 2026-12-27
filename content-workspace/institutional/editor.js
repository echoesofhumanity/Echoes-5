(function(){'use strict';
const $=s=>document.querySelector(s),contract=EchoesInstitutional,ui=EchoesInstitutionalI18n.dictionaries,page=$('#page'),language=$('#content-language'),uiSelect=$('#ui-language'),fieldset=$('#fields'),form=$('#draft'),status=$('#status'),exportButton=$('#export');
const labels={tr:'Türkçe',en:'English',ru:'Русский',de:'Deutsch',es:'Español',fr:'Français',pt:'Português',zh:'简体中文',ar:'العربية'};
for(const select of [uiSelect,language]){for(const [code,label]of Object.entries(labels)){const option=document.createElement('option');option.value=code;option.textContent=label;select.append(option);}select.value='tr';}
let baseline=null,current=null,statusKey=null;const drafts=new Map(),dirty=new Set();let locked=false;
function text(key){return ui[uiSelect.value][key];}
function relabel(){document.documentElement.lang=uiSelect.value;document.documentElement.dir=uiSelect.value==='ar'?'rtl':'ltr';for(const el of document.querySelectorAll('[data-ui]'))el.textContent=text(el.dataset.ui);if(statusKey)status.textContent=text(statusKey);}
function say(key){statusKey=key;status.textContent=text(key);}
function create(tag,key){const el=document.createElement(tag);if(key){el.dataset.ui=key;el.textContent=text(key);}return el;}
function draftFor(p,l){const id=p+':'+l;if(!drafts.has(id)){const values=contract.validate(p,l,baseline.pages[p][l]);drafts.set(id,Object.fromEntries(Object.entries(values).map(([k,v])=>[k,{text:v.text,marks:[]}])));}return drafts.get(id);}
function scopeId(){return page.value+':'+language.value;}function changed(){dirty.add(scopeId());window.dispatchEvent(new Event('echoes:institutional-changed'));}function render(){if(!baseline)return;const p=page.value,l=language.value;current=draftFor(p,l);const legend=fieldset.querySelector('legend');fieldset.replaceChildren(legend);
for(const key of contract.pages[p].keys){const article=create('article'),label=create('label'),original=create('span'),input=create('textarea'),previewLabel=create('h3','preview'),preview=create('div');original.textContent=baseline.pages[p][l][key];original.lang=l;original.dir=l==='ar'?'rtl':'ltr';input.lang=l;input.dir=original.dir;input.name=key;input.value=current[key].text;input.required=true;input.maxLength=5000;preview.className='preview';preview.lang=l;preview.dir=original.dir;label.append(original,input);article.append(label);
const renderPreview=()=>{try{preview.replaceChildren(contract.nodes(document,contract.normalize(current[key],contract.pages[p].rich.includes(key))));}catch(_){preview.textContent=input.value;}};
input.addEventListener('input',()=>{const had=current[key].marks.length>0;current[key]={text:input.value,marks:[]};renderPreview();say(had?'cleared':'changed');changed();});
if(contract.pages[p].rich.includes(key)){const controls=create('div');controls.className='controls';for(const style of ['bold','italic']){const button=create('button',style);button.type='button';button.addEventListener('mousedown',e=>e.preventDefault());button.onclick=()=>{try{const marks=[...current[key].marks,{start:input.selectionStart,end:input.selectionEnd,style}].sort((a,b)=>a.start-b.start);current[key]=contract.normalize({text:input.value,marks},true);renderPreview();say('changed');changed();}catch(_){say('selection');}};controls.append(button);}const clear=create('button','clear');clear.type='button';clear.onclick=()=>{current[key]={text:input.value,marks:[]};renderPreview();say('changed');changed();};controls.append(clear);article.append(controls);}
article.append(previewLabel,preview);fieldset.append(article);renderPreview();}
fieldset.disabled=locked;exportButton.disabled=locked;say('ready');relabel();window.dispatchEvent(new Event('echoes:institutional-ready'));}
window.EchoesInstitutionalDraft=Object.freeze({
 ready:()=>!!baseline&&!!current,
 scope:()=>({page:page.value,language:language.value}),
 dirty:()=>dirty.has(scopeId()),
 get(){if(!baseline||!current)throw Error('Editor not ready');return {page:page.value,language:language.value,fields:contract.validate(page.value,language.value,current)};},
 load(record){if(locked||!baseline)throw Error('Editor not ready');const values=contract.validate(record.page,record.language,record.fields);page.value=record.page;language.value=record.language;drafts.set(scopeId(),Object.fromEntries(Object.entries(values).map(([key,v])=>[key,{text:v.text,marks:[...v.marks]}])));dirty.delete(scopeId());render();},
 clean(){dirty.delete(scopeId());},
 lock(value){locked=value===true;fieldset.disabled=locked||!baseline;exportButton.disabled=locked||!baseline;page.disabled=locked;language.disabled=locked;}
});
page.addEventListener('change',render);language.addEventListener('change',render);uiSelect.addEventListener('change',relabel);
form.addEventListener('submit',e=>{e.preventDefault();if(!current)return;try{const p=page.value,l=language.value,fields=contract.validate(p,l,current);const data={schema:'echoes.institutional.draft.v1',page:p,language:l,synthetic_only:true,fields};const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='echoes-'+p+'-'+l+'-draft.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);say('downloaded');}catch(_){say('invalid');}});
relabel();fetch('baseline.json',{cache:'no-store',credentials:'same-origin',redirect:'error'}).then(r=>{if(!r.ok)throw Error('baseline');return r.json();}).then(value=>{if(value.schema!=='echoes.institutional.baseline.v1')throw Error('schema');for(const p of Object.keys(contract.pages))for(const l of contract.languages)contract.validate(p,l,value.pages[p][l]);baseline=value;render();}).catch(()=>{fieldset.disabled=true;exportButton.disabled=true;say('loadFailed');});
})();

