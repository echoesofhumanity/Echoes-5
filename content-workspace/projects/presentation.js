(function(root){'use strict';
const C=root.EchoesProjects,I=root.EchoesProjectI18n;
function render(doc,host,records,language,ui=language,appendFiles=null){const m=I.messages[ui]||I.messages.en;const frag=doc.createDocumentFragment();
 function node(tag,text){const el=doc.createElement(tag);el.textContent=text;return el;}
 for(const isArchive of [false,true]){
  const list=records.filter(x=>(x.phase==='archived')===isArchive);
  frag.append(node('h3',m[isArchive?'archive':'active']));
  if(!list.length){frag.append(node('p',m.empty));continue;}
  for(const value of list){const r=C.publicRecord(value,language);const card=doc.createElement('article');card.className='project-card cinematic-card';card.lang=language;card.dir=language==='ar'?'rtl':'ltr';card.append(node('h4',r.title),node('p',m[r.category]+' · '+m[r.phase]),node('p',r.summary));if(r.team.length){card.append(node('h5',m.team));const ul=doc.createElement('ul');r.team.forEach(x=>ul.append(node('li',x)));card.append(ul);}if(r.result)card.append(node('h5',m.result),node('p',r.result));if(appendFiles)appendFiles(card,r);frag.append(card);}
 }
 host.replaceChildren(frag);
}
root.EchoesProjectPresentation=Object.freeze({render});
})(typeof window==='undefined'?globalThis:window);
