/* Disabled unless an explicitly configured, anonymous project projection exists.
   Never imports editor, synthetic store or creator credentials. */
(function(){'use strict';
const provider=window.EchoesPublishedProjectProvider;
if(typeof provider?.list!=='function')return;
const host=document.getElementById('echoes-project-records'),C=window.EchoesProjects,P=window.EchoesProjectPresentation,I=window.EchoesProjectI18n;if(!host)return;
let sequence=0;
async function refresh(){const current=++sequence,language=document.documentElement.lang;host.hidden=true;host.replaceChildren();if(!C.languages.includes(language))return;
 try{const rows=await provider.list(language);if(current!==sequence||document.documentElement.lang!==language)return;if(!Array.isArray(rows)||rows.length>100)throw Error('invalid projection');const safe=rows.map(r=>C.publicRecord(r,language));if(new Set(safe.map(r=>r.project_id)).size!==safe.length)throw Error('duplicate project');if(!safe.length)return;const heading=document.createElement('h2');heading.textContent=I.messages[language].public;const list=document.createElement('div');P.render(document,list,safe,language);host.replaceChildren(heading,list);host.hidden=false;}catch{if(current===sequence){host.hidden=true;host.replaceChildren();}}
}
document.addEventListener('echoes:language-change',()=>{sequence++;host.hidden=true;host.replaceChildren();});document.addEventListener('echoes:page-translated',e=>{if(e.detail?.page==='projects')refresh();});
})();

