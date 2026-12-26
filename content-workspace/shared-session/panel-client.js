/* Embedded panel only. The host owns authentication and all network requests. */
(function(){'use strict';
let api=null;
try{
 if(window.parent===window)throw Error('shared_session_required');
 const host=window.parent.EchoesSharedPanel;
 if(typeof host?.connectBound==='function')api=host.connectBound(window);
 else{
  const path=location.pathname,dir=path.replace(/\/$/,'').split('/').at(-2),section=/\/content-workspace\/(?:index(?:\.html)?)?$/.test(path)?'home':({'staging-commerce':'commerce','staging-creator':'creator'})[dir]||dir;
  api=host.connect(section,window);
 }
}catch{}
Object.defineProperty(window,'EchoesEmbeddedSession',{value:api,writable:false});
})();
