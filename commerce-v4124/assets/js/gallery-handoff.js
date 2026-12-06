/* Synthetic only. Same-document object URLs; never production authorization. */
(function(root){"use strict";
function project(state,images,cover){
 if(!state||!state.placed||!root.EchoesProducerPublicationPolicyV1.eligible(state))return null;
 if(!Array.isArray(images)||images.length<1||images.length>6||!images.includes(cover))throw Error("Invalid gallery");
 if(images.some(x=>!x||typeof x.url!=="string"||!/^blob:/.test(x.url))||new Set(images.map(x=>x.url)).size!==images.length)throw Error("Invalid image identity");
 return Object.freeze({mode:"synthetic_only",title:state.productData.title,description:state.productData.description,type:state.productData.kind,target:state.target,checkout_enabled:false,images:Object.freeze([cover,...images.filter(x=>x!==cover)].map(x=>Object.freeze({url:x.url,cover:x===cover})))});
}
root.EchoesGalleryHandoff=Object.freeze({project});
})(typeof window!=="undefined"?window:globalThis);
