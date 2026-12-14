const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function fixture(saved='tr',blocked=false){
 const nodes=Object.fromEntries(['shared-commerce','scTitle','scNote','scLibrary','scWallet','scBrowse'].map(id=>[id,{hidden:false,textContent:''}])),events={};let writes=0;
 const document={documentElement:{lang:'en'},getElementById:id=>nodes[id],addEventListener:(name,fn)=>{events[name]=fn;}};
 const localStorage={getItem(){if(blocked)throw Error('blocked');return saved;},setItem(){writes++;throw Error('Unexpected state mutation');}};
 const window={};vm.runInNewContext(fs.readFileSync('assets/js/shared-commerce-navigation.js','utf8'),{document,window,localStorage});
 return {nodes,window,emit:(name,detail)=>events[name]({detail}),get writes(){return writes;}};
}
test('saved Turkish survives startup before the shared i18n module is ready',()=>{
 const f=fixture();assert.equal(f.nodes['shared-commerce'].lang,'tr');assert.equal(f.nodes.scTitle.textContent,'Dijital koleksiyon');assert.equal(f.writes,0);
 assert.equal(f.nodes['shared-commerce'].hidden,true);f.emit('echoes:layout-ready');assert.equal(f.nodes['shared-commerce'].hidden,false);assert.equal(f.nodes.scWallet.textContent,'EC cüzdanı');assert.equal(f.writes,0);
});
test('layout-ready uses current chosen language and all nine languages update without storage writes',()=>{
 const f=fixture('tr');f.window.EchoesI18n={getLanguage:()=> 'ar'};f.emit('echoes:layout-ready');assert.equal(f.nodes['shared-commerce'].dir,'rtl');
 const titles=new Set();for(const language of ['en','tr','de','fr','es','pt','ru','zh','ar']){f.emit('echoes:language-change',{language});titles.add(f.nodes.scTitle.textContent);assert.ok(f.nodes.scLibrary.textContent);assert.equal(f.nodes.scBrowse.textContent,f.nodes.scTitle.textContent);assert.equal(f.nodes['shared-commerce'].dir,language==='ar'?'rtl':'ltr');}
 assert.equal(titles.size,9);assert.equal(f.writes,0);
});
test('blocked storage does not prevent navigation labels or expose the card before the page loads',()=>{
 const f=fixture(null,true);assert.equal(f.nodes['shared-commerce'].hidden,true);assert.equal(f.nodes.scTitle.textContent,'Digital collection');f.emit('echoes:layout-ready');assert.equal(f.nodes['shared-commerce'].hidden,false);assert.equal(f.writes,0);
});
test('both entry pages start hidden and preserve the existing collection, wallet and library targets',()=>{
 for(const page of ['media.html','academy.html']){
  const html=fs.readFileSync(page,'utf8');assert.match(html,/id="shared-commerce" hidden/);assert.match(html,/<script src="assets\/js\/shared-commerce-navigation.js"><\/script>/);
  assert.ok(html.includes('commerce-v4124/index.html?channel='+page.replace('.html','')));assert.ok(html.includes('commerce-v4124/index.html#library'));assert.ok(html.includes('commerce-v4124/index.html#wallet'));
 }
});
