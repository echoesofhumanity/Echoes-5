(function(){
  const page=document.body.dataset.page;
  if(!page)return;

  const ensureCinematicUniverse=()=>{
    if(!document.querySelector('link[href^="assets/css/echoes-universe.css"]')){
      const link=document.createElement("link");
      link.rel="stylesheet";
      link.href="assets/css/echoes-universe.css";
      document.head.appendChild(link);
    }
    if(!document.querySelector('link[href^="assets/css/header-cinematic.css"]')){
      const link=document.createElement("link");
      link.rel="stylesheet";
      link.href="assets/css/header-cinematic.css?v=a029bcf";
      document.head.appendChild(link);
    }
    if(!document.querySelector('script[src^="assets/js/echoes-universe.js"]')){
      const script=document.createElement("script");
      script.src="assets/js/echoes-universe.js";
      document.head.appendChild(script);
    }
    if(!document.querySelector('script[src^="assets/js/symphony.js"]')){
      const script=document.createElement("script");
      script.src="assets/js/symphony.js";
      document.head.appendChild(script);
    }
  };

  ensureCinematicUniverse();

  const loadScript=(url)=>new Promise((resolve,reject)=>{
    if(window.EchoesI18n){resolve();return;}
    const script=document.createElement("script");
    script.src=url;
    script.onload=resolve;
    script.onerror=()=>reject(new Error("Failed to load "+url));
    document.head.appendChild(script);
  });

  const failures=new Set();
  const errorText={
    en:"This section could not be loaded. Please try again later.",
    tr:"Bu bölüm yüklenemedi. Lütfen daha sonra tekrar deneyin.",
    ar:"تعذر تحميل هذا القسم. يرجى المحاولة مرة أخرى لاحقًا.",
    es:"No se pudo cargar esta sección. Inténtalo de nuevo más tarde.",
    fr:"Cette section n’a pas pu être chargée. Veuillez réessayer plus tard.",
    de:"Dieser Bereich konnte nicht geladen werden. Bitte versuche es später erneut.",
    pt:"Não foi possível carregar esta seção. Tente novamente mais tarde.",
    ru:"Не удалось загрузить этот раздел. Повторите попытку позже.",
    zh:"无法加载此部分，请稍后重试。"
  };
  const showFailure=host=>{
    const code=window.EchoesI18n?.getLanguage()||"en";
    const message=document.createElement("p");
    message.setAttribute("role","status");message.textContent=errorText[code]||errorText.en;
    host.replaceChildren(message);host.dataset.layoutState="error";
  };
  document.addEventListener("echoes:language-change",()=>failures.forEach(showFailure));
  const load=async(selector,url)=>{
    const host=document.querySelector(selector);if(!host)return;
    // Independent, read-only fragments: retry once and bound each network wait.
    for(let attempt=0;attempt<2;attempt++){
      const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
      try{
        const response=await fetch(url,{cache:"no-store",signal:controller.signal});
        if(!response.ok)throw new Error("Failed to load "+url);
        const html=await response.text();host.innerHTML=html;host.dataset.layoutState="loaded";return;
      }catch(error){if(attempt===1){failures.add(host);showFailure(host);throw error;}}
      finally{clearTimeout(timer);}
    }
  };

  const start=async()=>{
    try{
      await loadScript("assets/js/i18n.js?v=publication-preflight-v1");
      const sections=["hero"];
      if(page==="marketplace")sections.push("search","stores","storefronts","featured","products","library","collections","economy");
      if(page==="merchandise")sections.push("products");
      if(page!=="marketplace")sections.push("section-01","section-02","section-03");
      if(page==="media")sections.push("section-04");
      if(page==="partners")sections.push("partnership-action");
      sections.push("cta");
      const results=await Promise.allSettled([
        load('[data-component="header"]',"components/header/header.html"),
        ...sections.map(section=>load('[data-section="'+section+'"]',"sections/"+page+"/"+section+".html")),
        load('[data-component="footer"]',"components/footer/footer.html")
      ]);
      results.filter(result=>result.status==="rejected").forEach(result=>console.error(result.reason));
      if(window.EchoesI18n)await window.EchoesI18n.init({page});
      // Emit once, after all fragments settle; existing handlers must not bind twice.
      document.dispatchEvent(new CustomEvent("echoes:layout-ready",{detail:{partial:failures.size>0}}));
    }catch(error){console.error(error);}
  };

  if(document.readyState==="loading"){
    document.addEventListener("DOMContentLoaded",start,{once:true});
  }else{
    start();
  }
})();