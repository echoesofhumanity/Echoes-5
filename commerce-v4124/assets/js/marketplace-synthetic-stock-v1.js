/* Synthetic stock reference engine. No network, money or production access. */
(function(root){
"use strict";
const key=(id,size,color)=>JSON.stringify([id,size,color]);
const safe=n=>Number.isSafeInteger(n)&&n>=0;
function create(catalog,balance){
 if(!safe(balance)||!Array.isArray(catalog))throw Error("invalid fixture");
 const stock=new Map(), prices=new Map(), orders=new Map();
 for(const x of catalog){const k=key(x.id,x.size,x.color);if(typeof x.id!=="string"||!x.id||stock.has(k)||!safe(x.stock)||!safe(x.price)||!x.price)throw Error("invalid fixture");stock.set(k,x.stock);prices.set(k,x.price)}
 function checkout(request,lines){
 if(typeof request!=="string"||!request||!Array.isArray(lines)||!lines.length||lines.length>50)throw Error("invalid request");
 const seen=new Set();let total=0;
 const normalized=lines.map(x=>{const k=key(x.product_id,x.size,x.color);if(seen.has(k)||!prices.has(k)||!Number.isInteger(x.quantity)||x.quantity<1||x.quantity>99)throw Error("invalid line");seen.add(k);const subtotal=prices.get(k)*x.quantity;total+=subtotal;if(!safe(subtotal)||!safe(total))throw Error("overflow");return {k,quantity:x.quantity,subtotal}}).sort((a,b)=>a.k<b.k?-1:a.k>b.k?1:0);
 const signature=JSON.stringify(normalized),prior=orders.get(request);
 if(prior){if(prior.signature!==signature)throw Error("conflicting replay");return prior.order}
 for(const x of normalized)if(stock.get(x.k)<x.quantity)throw Error("insufficient stock");
 if(balance<total)throw Error("insufficient balance");
 const order=Object.freeze({request,total_ec:total,mode:"synthetic_only",checkout_enabled:false,lines:Object.freeze(normalized.map(x=>Object.freeze({...x})))});
 for(const x of normalized)stock.set(x.k,stock.get(x.k)-x.quantity);
 balance-=total;orders.set(request,{signature,order});return order;
 }
 return Object.freeze({checkout,snapshot:()=>({balance_ec:balance,stock:Object.fromEntries(stock),order_count:orders.size})});
}
const api=Object.freeze({create,key});if(typeof module==="object"&&module.exports)module.exports=api;else root.EchoesSyntheticStock=api;
})(typeof globalThis==="object"?globalThis:this);
