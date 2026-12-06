/* Public content projection. No admin client, credentials or database configuration. */
(function (root) {
  'use strict';
  const fields = 'id,title,summary,body,type,status,language,published_at';
  const languages = ['en','tr','ru','de','es','fr','pt','zh','ar'];
  const types = ['story','essay','manifesto','poetry','audio','visual','technical','blueprint'];
  const labels = {
    en:['Published stories','Read story','No published stories in this language yet.','Stories could not be loaded. Try again.'],
    tr:['Yayımlanmış hikâyeler','Hikâyeyi oku','Bu dilde henüz yayımlanmış hikâye yok.','Hikâyeler yüklenemedi. Yeniden deneyin.'],
    ru:['Опубликованные истории','Читать историю','На этом языке пока нет опубликованных историй.','Не удалось загрузить истории. Повторите попытку.'],
    de:['Veröffentlichte Geschichten','Geschichte lesen','In dieser Sprache gibt es noch keine veröffentlichten Geschichten.','Geschichten konnten nicht geladen werden. Bitte erneut versuchen.'],
    es:['Historias publicadas','Leer historia','Aún no hay historias publicadas en este idioma.','No se pudieron cargar las historias. Inténtelo de nuevo.'],
    fr:['Récits publiés','Lire le récit','Aucun récit publié dans cette langue pour le moment.','Impossible de charger les récits. Réessayez.'],
    pt:['Histórias publicadas','Ler história','Ainda não há histórias publicadas neste idioma.','Não foi possível carregar as histórias. Tente novamente.'],
    zh:['已发布的故事','阅读故事','此语言暂时没有已发布的故事。','无法加载故事，请重试。'],
    ar:['قصص منشورة','اقرأ القصة','لا توجد قصص منشورة بهذه اللغة بعد.','تعذر تحميل القصص. حاول مرة أخرى.']
  };
  const retryLabels={en:'Try again',tr:'Yeniden dene',ru:'Повторить',de:'Erneut versuchen',es:'Reintentar',fr:'Réessayer',pt:'Tentar novamente',zh:'重试',ar:'حاول مجددًا'};
  function language(code) { if (!languages.includes(code)) throw Error('Unsupported content language'); return code; }
  function project(rows, code, type='story') {
    language(code); if(!types.includes(type)) throw Error('Unsupported content type');
    if(!Array.isArray(rows) || rows.length>50) throw Error('Invalid public content response');
    const seen=new Set();
    return rows.filter(row=>row && row.status==='published' && row.language===code && row.type===type).map(row=>{
      if(typeof row.id!=='string'||!row.id||row.id.length>100||seen.has(row.id)) throw Error('Invalid public content identity');
      seen.add(row.id);
      if(typeof row.title!=='string'||!row.title.trim()||row.title.length>500) throw Error('Invalid public content title');
      if(row.summary!=null && (typeof row.summary!=='string'||row.summary.length>10000)) throw Error('Invalid public summary');
      if(row.body!=null && (typeof row.body!=='string'||row.body.length>200000)) throw Error('Invalid public body');
      // Return only reader fields: no owner, email, private file path, roles or review notes.
      return {id:row.id,title:row.title,summary:row.summary||'',body:row.body||'',language:code,type};
    });
  }
  async function load(client,code,type='story') {
    language(code); if(!types.includes(type)) throw Error('Unsupported content type');
    if(!client || typeof client.from!=='function') throw Error('Public content source is not configured');
    const {data,error}=await client.from('public_content_items').select(fields).eq('status','published').eq('language',code).eq('type',type).order('published_at',{ascending:false}).limit(50);
    if(error) throw Error('Public content request failed');
    return project(data,code,type);
  }
  function render(container,items,code) {
    const text=labels[language(code)], doc=container.ownerDocument;
    const make=(tag,value,parent)=>{const el=doc.createElement(tag);if(value)el.textContent=value;if(parent)parent.append(el);return el;};
    container.replaceChildren();container.hidden=false;container.lang=code;container.dir=code==='ar'?'rtl':'ltr';
    make('h2',text[0],container);
    if(!items.length){make('p',text[2],container);return;}
    const grid=make('div','',container);grid.className='card-grid';
    for(const row of items){
      const article=make('article','',grid);article.className='cinematic-card';
      make('h3',row.title,article);if(row.summary)make('p',row.summary,article);
      if(row.body){const detail=make('details','',article);make('summary',text[1],detail);const body=make('p',row.body,detail);body.style.whiteSpace='pre-wrap';}
    }
  }
  const api=Object.freeze({fields,project,load,render});root.EchoesPortalFeed=api;
  if(typeof document==='undefined') return;
  let request=0;
  async function refresh(){
    const container=document.querySelector('[data-public-content="story"]');
    if(!container) return;
    const id=++request, code=document.documentElement.lang||'en';
    // Only a separately verified public provider may enable this. Never reuse an admin session.
    const client=root.EchoesPublicContentClient;
    if(!client){container.hidden=true;container.replaceChildren();return;}
    container.hidden=true;container.replaceChildren();
    try {const items=await load(client,code);if(id===request)render(container,items,code);}
    catch(_){if(id!==request)return;container.replaceChildren();container.hidden=false;const p=document.createElement('p');p.setAttribute('role','status');p.textContent=(labels[code]||labels.en)[3];container.append(p);const retry=document.createElement('button');retry.type='button';retry.textContent=retryLabels[code]||retryLabels.en;retry.className='cinematic-btn';retry.addEventListener('click',refresh);container.append(retry);}
  }
  document.addEventListener('echoes:layout-ready',refresh);
  document.addEventListener('echoes:language-change',refresh);
  document.addEventListener('echoes:public-content-ready',refresh);
  if(document.readyState!=='loading')refresh();else document.addEventListener('DOMContentLoaded',refresh,{once:true});
})(typeof window==='undefined'?globalThis:window);
