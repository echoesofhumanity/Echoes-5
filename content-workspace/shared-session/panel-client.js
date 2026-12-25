/* Embedded panel only. The host owns authentication and all network requests. */
(function(){'use strict';
let api=null;
try{
 if(window.parent===window)throw Error('shared_session_required');
 const section=location.pathname.split('/').at(-2);
 api=window.parent.EchoesSharedPanel.connect(section,window);
}catch{}
Object.defineProperty(window,'EchoesEmbeddedSession',{value:api,writable:false});
})();
