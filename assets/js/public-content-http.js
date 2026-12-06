/* Explicit staging-only reader factory. Loading this file makes no request. */
(function(root){
 'use strict';
 const project='ymxpbkviadypsvahrqwt';
 const fields='id,title,summary,body,type,status,language,published_at';
 const languages=['en','tr','ru','de','es','fr','pt','zh','ar'];
 const types=['story','essay','manifesto','poetry','audio','visual','technical','blueprint'];
 function createStaging({publishableKey,fetch:transport=root.fetch}={}){
  if(typeof publishableKey!=='string'||!/^sb_publishable_[A-Za-z0-9_-]{10,}$/.test(publishableKey))throw Error('A publishable staging key is required');
  if(typeof transport!=='function')throw Error('Fetch unavailable');
  return Object.freeze({from(table){
   if(table!=='public_content_items')throw Error('Only the public content projection can be read');
   let selected=false,sort=false;const filters=new Map();
   const query={
    select(value){if(value!==fields)throw Error('Unexpected public fields');selected=true;return query;},
    eq(name,value){
     if(filters.has(name))throw Error('Duplicate content filter');
     if(!((name==='status'&&value==='published')||(name==='language'&&languages.includes(value))||(name==='type'&&types.includes(value))))throw Error('Invalid public filter');
     filters.set(name,value);return query;
    },
    order(name,options){if(name!=='published_at'||options?.ascending!==false)throw Error('Invalid content order');sort=true;return query;},
    async limit(value){
     if(!selected||!sort||filters.size!==3||!Number.isInteger(value)||value<1||value>50)throw Error('Incomplete or unbounded reader query');
     const url=new URL('https://'+project+'.supabase.co/rest/v1/public_content_items');url.searchParams.set('select',fields);
     for(const [name,filter] of filters)url.searchParams.set(name,'eq.'+filter);
     url.searchParams.set('order','published_at.desc');url.searchParams.set('limit',String(value));
     const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),8000);
     try{
      const response=await transport(url.href,{method:'GET',headers:{apikey:publishableKey,Accept:'application/json'},credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal});
      if(!response.ok)return {data:null,error:{message:'Public content request failed',status:response.status}};
      const rows=await response.json();
      if(!Array.isArray(rows)||rows.length>value)throw Error('Invalid public response');
      const keys=fields.split(',');
      if(rows.some(row=>!row||typeof row!=='object'||Object.keys(row).some(k=>!keys.includes(k))||keys.some(k=>!Object.prototype.hasOwnProperty.call(row,k))||typeof row.published_at!=='string'||!Number.isFinite(Date.parse(row.published_at))||row.status!=='published'||row.language!==filters.get('language')||row.type!==filters.get('type')))throw Error('Public response violates its contract');
      return {data:rows,error:null};
     }catch(_){return {data:null,error:{message:'Public content is unavailable'}};}
     finally{clearTimeout(timer);}
    }
   };return Object.freeze(query);
  }});
 }
 root.EchoesPublicContentHttp=Object.freeze({createStaging,project,fields});
})(typeof window==='undefined'?globalThis:window);
