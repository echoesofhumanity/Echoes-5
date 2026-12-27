const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=(...parts)=>fs.readFileSync(path.join(__dirname,'..',...parts),'utf8');
test('home approval label is card-specific in every supported language',()=>{
 const ctx=vm.createContext({});vm.runInContext(source('i18n.js'),ctx);
 const ui=ctx.EchoesContentI18n,expected={en:'Approve card',tr:'Kartı onayla',ru:'Одобрить карточку',de:'Karte genehmigen',es:'Aprobar tarjeta',fr:'Approuver la carte',pt:'Aprovar cartão',zh:'批准卡片',ar:'الموافقة على البطاقة'};
 a.equal(ui.languages.length,9);
 for(const [lang,label] of Object.entries(expected)){ui.setLanguage(lang);a.equal(ui.t('approve'),label)}
});
function element(tag){
 return {tag,label:null,children:[],disabled:false,value:'',hidden:false,append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x},setAttribute(){},addEventListener(name,fn){this.events??={};this.events[name]=fn;},querySelectorAll(){return this.children.flatMap(c=>[...(c.tag==='button'?[c]:[]),...(c.querySelectorAll?.()||[])])},before(...x){this.beforeNodes=x}};
}
test('About footer save uses same authorization and subsequent edit targets saved draft, while pending local edits are retained',async()=>{
 const host=element('section'),form=element('form'),download=element('button'),language=element('select'),back=element('a'),events={},nodes={'#about-server':host,'#about-fields':form,'#download':download,'#content-language':language,'a[href="../index.html"]':back};language.value='tr';
 let val='Initial',cleans=0,draftId='',version=0,receiptWait=null;const calls=[],rows=[];
 const win={parent:{},EchoesHomeCardConfig:{},EchoesEmbeddedSession:{
  membership:async()=>({can_submit:true,active:true}),aboutSnapshots:async()=>rows,identity:()=>({id:'synthetic'}),
  changeAbout:async(action,id,v,req,data)=>{calls.push({action,id,v,data:structuredClone(data)});if(receiptWait)await receiptWait;draftId=id;version=action==='create'?1:v+1;return {id,version,status:'draft'}},
 },addEventListener(n,fn){events[n]=fn}};
 const ctx=vm.createContext({window:win,document:{querySelector:s=>nodes[s],createElement:element},EchoesAboutContent:{keys:['x'],validate(x){return x}},EchoesAboutI18n:{text(n,k){n.label=k;n.textContent=k},attr(){}},EchoesAboutDraft:{get:()=>({language:language.value,fields:{x:val}}),clean:()=>{cleans++},load(){}},crypto:{randomUUID:()=>String(calls.length+1).padStart(36,'0')}});
 vm.runInContext(source('about','writer.js'),ctx);
 const flush=()=>new Promise(r=>setImmediate(r));await flush();events['echoes:about-ready']();const [bottom]=download.beforeNodes;
 const top=host.children.find(n=>n.label==='save');a.equal(bottom.disabled,false);a.equal(bottom.onclick,top.onclick);bottom.onclick();await flush();a.equal(calls[0].action,'create');a.equal(cleans,1);a.equal(bottom.disabled,true);
 val='Edited';form.events.input();a.equal(bottom.disabled,false);let release;receiptWait=new Promise(r=>release=r);bottom.onclick();await flush();a.equal(calls[1].action,'edit');a.equal(calls[1].id,draftId);a.equal(calls[1].v,1);a.equal(bottom.disabled,true);
 val='New edit during await';form.events.input();release();await flush();a.equal(cleans,1);a.equal(bottom.disabled,false);
 receiptWait=null;bottom.onclick();await flush();a.equal(calls[2].action,'edit');a.equal(calls[2].v,2);a.equal(calls[2].data.fields.x,'New edit during await');a.equal(cleans,2);a.equal(bottom.disabled,true);
});
test('institutional footer save mirrors the existing authorization lock, not a separate request path',()=>{
 const js=source('institutional','writer.js');a.match(js,/document\.querySelector\('#export'\)\.before\(saveBottom,bottomStatus\)/);a.match(js,/saveBottom\.disabled=save\.disabled/);a.match(js,/saveBottom\.onclick=save\.onclick/);
});
test('shared reviewer note has nine explicit required translations and guards blank input before request',()=>{
 const js=source('shared','server-ui.js'),m=js.match(/const requiredNote=(\{[^\n]+\});/);a.ok(m);const obj=vm.runInNewContext('('+m[1]+')');a.equal(Object.keys(obj).length,9);a.match(js,/n\.required=true;n\.maxLength=300/);a.match(js,/if\(!n\.value\.trim\(\)\)\{n\.setCustomValidity\(requiredNote\[lang\]\);n\.reportValidity\(\);n\.focus\(\);return\}command/);
});
