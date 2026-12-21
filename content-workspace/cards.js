/* Shared card contract. No network, credentials, storage or automatic publication. */
(function(root){'use strict';
 const languages=['en','tr','ru','de','es','fr','pt','zh','ar'];
 function text(value,max,required=false){if(typeof value!=='string'||value.length>max||(required&&!value.trim()))throw Error('Metin alanını kontrol edin.');return value.trim();}
 function target(value){if(typeof value!=='string'||!/^[a-z0-9][a-z0-9/_-]*\.html(?:#[a-zA-Z0-9_-]+)?$/.test(value)||value.includes('..'))throw Error('Yalnız portal içi HTML bağlantısı kullanılabilir.');return value;}
 function validate(input){if(!input||!languages.includes(input.language))throw Error('Desteklenen içerik dilini seçin.');
  if(!Number.isInteger(input.order)||input.order<0||input.order>999)throw Error('Sıra 0–999 arasında olmalı.');
  const cover=input.cover_png??null;if(cover!==null&&(typeof cover!=='string'||cover.length>174764||!/^iVBORw0KGgo[A-Za-z0-9+/=]+$/.test(cover)))throw Error('Geçersiz PNG kapak.');
  return Object.freeze({...(cover?{cover_png:cover}:{}),title:text(input.title,160,true),summary:text(input.summary,1000),language:input.language,target:target(input.target),order:input.order});
 }
 function published(rows,language){if(!languages.includes(language)||!Array.isArray(rows)||rows.length>50)throw Error('Geçersiz kart yanıtı.');const seen=new Set();return rows.filter(x=>x&&x.status==='published'&&x.language===language).map(x=>{
  if(typeof x.id!=='string'||!x.id||seen.has(x.id))throw Error('Geçersiz kart kimliği.');seen.add(x.id);
  return Object.freeze({...validate(x),id:x.id});
 }).sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id));}
 function render(host,cards,language,{base='../',preview=false}={}){if(!languages.includes(language)||!['../','./',''].includes(base))throw Error('Geçersiz görünüm.');const doc=host.ownerDocument;host.replaceChildren();host.lang=language;host.dir=language==='ar'?'rtl':'ltr';
  for(const card of cards){const row=validate(card),article=doc.createElement('article'),title=doc.createElement('h3'),p=doc.createElement('p'),a=doc.createElement('a');article.className='cinematic-card';title.textContent=row.title;p.textContent=row.summary;a.textContent=row.title;a.href=base+row.target;if(preview){a.removeAttribute('href');a.setAttribute('aria-disabled','true');}if(row.cover_png){const image=doc.createElement('img');image.src='data:image/png;base64,'+row.cover_png;image.alt='';image.loading='lazy';image.style.maxWidth='100%';image.style.height='auto';article.append(image);}article.append(title,p,a);host.append(article);}
 }
 root.EchoesContentCards=Object.freeze({validate,published,render,languages:Object.freeze(languages)});
})(typeof window==='undefined'?globalThis:window);
