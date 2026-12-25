/* Embedded panel only. The host owns authentication and all network requests. */
(function(){'use strict';
let api=null;
try{
 if(window.parent===window)throw Error('shared_session_required');
 const dir=location.pathname.split('/').at(-2),section=({'staging-commerce':'commerce','staging-creator':'creator'})[dir]||dir;
 api=window.parent.EchoesSharedPanel.connect(section,window);
}catch{}
Object.defineProperty(window,'EchoesEmbeddedSession',{value:api,writable:false});
})();
