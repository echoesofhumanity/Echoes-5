(function(){'use strict';
 // Direct navigation never supplies a capability. All requests remain with the existing parent session.
 if(window.parent===window)return;
 try{
  const api=window.parent.EchoesProductionAppointments.connect(window,location.pathname,location.origin);
  if(api)Object.defineProperty(window,'EchoesEmbeddedSession',{value:api,writable:false,configurable:false});
 }catch{/* Denied by default. */}
})();
