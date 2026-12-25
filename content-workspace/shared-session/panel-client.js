/* Embedded panel only. The host owns authentication and all network requests. */
(function(){'use strict';
let api=null;
try{
 if(window.parent===window)throw Error('shared_session_required');
 const path=location.pathname,dir=path.split('/').at(-2),section=path.endsWith('/content-workspace/index.html')?'home':({'staging-commerce':'commerce','staging-creator':'creator'})[dir]||dir;
 api=window.parent.EchoesSharedPanel.connect(section,window);
}catch{}
Object.defineProperty(window,'EchoesEmbeddedSession',{value:api,writable:false});
})();
