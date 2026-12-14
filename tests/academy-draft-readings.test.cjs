const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const api=require('../academy/catalog/academy-draft-readings.js');
const source=JSON.parse(fs.readFileSync('academy/catalog/conscious-parenting-draft-readings.json','utf8'));
test('prepared readings map 32 unique draft lessons to existing program modules',()=>{
 assert.equal(api.validate(source),source);assert.equal(new Set(source.lessons.map(l=>l.id)).size,32);
 const catalog=JSON.parse(fs.readFileSync('academy/catalog/academy-curriculum-inventory.json','utf8'));
 const program=catalog.pilot_programs.find(p=>p.id===api.programId),modules=new Set(program.indicative_modules_en.map(m=>m.id));
 assert.ok(source.lessons.every(l=>modules.has(l.module_id)));assert.equal(program.lessons.length,1);assert.equal(program.lessons[0].status,'draft');
});
test('all nine first-lesson texts resolve; missing translations never fall back to Turkish',()=>{
 for(const lang of api.languages){const first=api.reading(source,source.lessons[0].id,lang);assert.ok(first.text);assert.equal(first.language,lang);assert.equal(first.status,'draft');}
 for(const lesson of source.lessons.slice(1)){assert.ok(api.reading(source,lesson.id,'tr').text);for(const lang of api.languages.filter(l=>l!=='tr'))assert.equal(api.reading(source,lesson.id,lang).text,null);}
 assert.throws(()=>api.reading(source,source.lessons[0].id,'xx'),/Unsupported/);
});
test('student draft projection rejects release activation and assessment fields',()=>{
 for(const key of ['publication_enabled','enrollment_enabled','credential_enabled']){const bad=structuredClone(source);bad[key]=true;assert.throws(()=>api.validate(bad));}
 const answer=structuredClone(source);answer.lessons[0].correct=0;assert.throws(()=>api.validate(answer),/Unexpected/);
 const duplicate=structuredClone(source);duplicate.lessons[1]=duplicate.lessons[0];assert.throws(()=>api.validate(duplicate));
});
function view(program=api.programId){
 const nodes=new Map();let fetches=0;
 class Node{
  constructor(tag){this.tag=tag;this.children=[];this.style={};this.handlers={};this.attrs={};this.value='';}
  set id(id){this._id=id;nodes.set(id,this);}get id(){return this._id;}
  append(...items){this.children.push(...items);for(const item of items)item.parentElement=this;}
  replaceChildren(...items){this.children=[];this.append(...items);}
  addEventListener(type,fn){this.handlers[type]=fn;}setAttribute(k,v){this.attrs[k]=v;}
  set innerHTML(_){throw Error('HTML injection is forbidden');}
 }
 const panel=new Node('article'),list=new Node('ul');list.id='readingList';panel.append(list);
 const doc={documentElement:{lang:'ar'},getElementById:id=>nodes.get(id)||null,createElement:tag=>new Node(tag),addEventListener(){},querySelector(){return null;}};
 const window={EchoesAcademyDraftReadings:api};
 vm.runInNewContext(fs.readFileSync('academy/catalog/academy-draft-reading-view.js','utf8'),{window,document:doc,location:{search:'?program='+program+'&materials=draft'},URLSearchParams,AbortController,setTimeout,clearTimeout,fetch:async()=>{fetches++;return {ok:true,json:async()=>source};}});
 return {nodes,doc,panel,get fetches(){return fetches;}};
}
test('existing reading area receives Arabic draft text and shows missing translation explicitly',async()=>{
 const f=view();await new Promise(r=>setImmediate(r));const section=f.nodes.get('academy-draft-readings'),choice=f.nodes.get('academy-draft-reading-choice');
 assert.equal(f.fetches,1);assert.equal(section.dir,'rtl');assert.equal(choice.children.length,32);const body=section.children[5];assert.equal(body.children[1].textContent,source.lessons[0].texts.ar);
 choice.value=source.lessons[1].id;choice.handlers.change();assert.equal(choice.value,source.lessons[1].id);assert.equal(body.children.length,0);assert.match(section.children[4].textContent,/غير متاح/);
});
test('other programs retain their existing classroom without fetching this draft package',async()=>{
 const f=view('art-of-being-human');await new Promise(r=>setImmediate(r));assert.equal(f.fetches,0);assert.equal(f.nodes.has('academy-draft-readings'),false);assert.equal(f.panel.children.length,1);
});
