const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function fixture(){
 const events=new Map(),nodes={};let focused=null,language='ar';
 class Node{
  constructor(name){this.name=name;this.attrs={};this.handlers={};this.children=[];this.hidden=true;this.dataset={};this.style={};const classes=new Set();this.classList={contains:x=>classes.has(x),add:x=>classes.add(x),remove:x=>classes.delete(x),toggle:x=>{if(classes.has(x)){classes.delete(x);return false;}classes.add(x);return true;}};}
  addEventListener(type,fn){(this.handlers[type]??=[]).push(fn);}
  fire(type,key,target=this){const e={target,key,button:0,preventDefault(){this.defaultPrevented=true;},stopPropagation(){}};for(const fn of this.handlers[type]||[])fn(e);return e;}
  setAttribute(k,v){this.attrs[k]=v;}getAttribute(k){return this.attrs[k];}removeAttribute(k){delete this.attrs[k];}
  contains(n){return n===this||this.children.includes(n);}
  closest(selector){return selector==='[data-language]'&&this.dataset.language?this:null;}
  querySelectorAll(){return this.children;}querySelector(){return null;}focus(){focused=this;}
 }
 for(const selector of ['[data-menu-toggle]','[data-site-nav]','[data-language-toggle]','[data-language-menu]'])nodes[selector]=new Node(selector);
 const nav=nodes['[data-site-nav]'],menu=nodes['[data-language-menu]'];
 nav.children=[new Node('home')];nav.children[0].attrs.href='index.html';
 for(const code of ['en','tr','ar','es','fr','de','pt','ru','zh']){const button=new Node(code);button.dataset.language=code;menu.children.push(button);}
 const document={body:{dataset:{}},get activeElement(){return focused;},querySelector:s=>nodes[s]||null,addEventListener:(type,fn)=>{(events.get(type)||events.set(type,[]).get(type)).push(fn);}};
 const window={location:{pathname:'/stories.html'},matchMedia:()=>({matches:true}),EchoesI18n:{getLanguage:()=>language,setLanguage:x=>{language=x;}}};
 vm.runInNewContext(fs.readFileSync('assets/js/navigation.js','utf8'),{document,window});
 const emit=(type,e={})=>{for(const fn of events.get(type)||[])fn(e);};emit('echoes:layout-ready');
 return {nodes,nav,menu,emit,Node,get focused(){return focused;},get language(){return language;}};
}
test('navigation closes with Escape and returns focus to its toggle',()=>{
 const f=fixture(),toggle=f.nodes['[data-menu-toggle]'];toggle.fire('click');assert.equal(toggle.attrs['aria-expanded'],'true');
 f.emit('keydown',{key:'Escape',preventDefault(){}});assert.equal(f.nav.classList.contains('is-open'),false);assert.equal(toggle.attrs['aria-expanded'],'false');assert.equal(f.focused,toggle);
});
test('outside click and keyboard focus departure close navigation without stealing focus',()=>{
 const f=fixture(),toggle=f.nodes['[data-menu-toggle]'],outside=new f.Node('outside');
 toggle.fire('click');f.emit('click',{target:outside});assert.equal(f.nav.classList.contains('is-open'),false);
 toggle.fire('click');f.emit('focusin',{target:f.nav.children[0]});assert.equal(f.nav.classList.contains('is-open'),true);
 outside.focus();f.emit('focusin',{target:outside});assert.equal(f.nav.classList.contains('is-open'),false);assert.equal(f.focused,outside);
});
test('language keyboard navigation starts at current Arabic selection and wraps all nine languages',()=>{
 const f=fixture(),toggle=f.nodes['[data-language-toggle]'];toggle.fire('keydown','ArrowDown');assert.equal(f.menu.hidden,false);assert.equal(f.focused.dataset.language,'ar');assert.equal(f.focused.attrs['aria-checked'],'true');
 f.menu.fire('keydown','End',f.focused);assert.equal(f.focused.dataset.language,'zh');
 f.menu.fire('keydown','ArrowDown',f.focused);assert.equal(f.focused.dataset.language,'en');
 f.menu.fire('keydown','ArrowUp',f.focused);assert.equal(f.focused.dataset.language,'zh');
 f.menu.fire('keydown','Home',f.focused);assert.equal(f.focused.dataset.language,'en');
 f.menu.fire('click',null,f.focused);assert.equal(f.language,'en');assert.equal(f.menu.hidden,true);assert.equal(f.focused,toggle);
});
test('language Escape restores toggle focus; Tab departure closes without trapping focus',()=>{
 const f=fixture(),toggle=f.nodes['[data-language-toggle]'];toggle.fire('keydown','ArrowUp');assert.equal(f.focused.dataset.language,'zh');
 f.menu.fire('keydown','Escape');assert.equal(f.menu.hidden,true);assert.equal(f.focused,toggle);
 toggle.fire('click');const outside=new f.Node('outside');outside.focus();f.emit('focusin',{target:outside});assert.equal(f.menu.hidden,true);assert.equal(toggle.attrs['aria-expanded'],'false');assert.equal(f.focused,outside);
});
