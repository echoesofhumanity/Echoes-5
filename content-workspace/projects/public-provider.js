/* Anonymous staging public text only; no private file or session access. */
(function(root){'use strict';const config=root.EchoesProjectsConfig;
if(config?.readerEnabled===true){try{root.EchoesPublishedProjectProvider=root.EchoesProjectsServer.createPublic({publishableKey:config.publishableKey});}catch{}}
})(typeof window==='undefined'?globalThis:window);
