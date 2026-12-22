/* Read-only bridge for the unified Marketplace + Merchandise preview.
 * Uses existing synthetic selection and calculator; digital books are
 * display-only until server-side rights, delivery and checkout are approved.
 * Never creates orders, writes storage, transfers EC or grants entitlements.
 */
(function(root){"use strict";
const SLUG=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
function project(merchandise, literary, selected, calculator) {
 if(!Array.isArray(merchandise)||!literary||literary.mode!=="prelaunch_catalog"||
    literary.checkout_enabled!==false||literary.currency!=="EC"||
    !Array.isArray(literary.products)||!Array.isArray(selected)||
    !calculator||typeof calculator.calculate!=="function") throw Error("Unsafe unified demo inputs");
 const bySlug=new Map();
 merchandise.forEach(p=>{
   if(!p||!SLUG.test(p.concept_id||"")||bySlug.has(p.concept_id)||
      p.status!=="concept"||p.published!==false||p.checkout_enabled!==false)
      throw Error("Unsafe merchandise entry");
   bySlug.set(p.concept_id,p);
 });
 const digital=literary.products.map(p=>{
   if(!p||!SLUG.test(p.id||"")||!Number.isSafeInteger(p.price_ec)||
      p.price_ec<=0||p.sale_enabled!==false||p.status!=="prelaunch_review")
      throw Error("Unsafe digital entry");
   return Object.freeze({id:p.id,title_en:p.title_en,title_tr:p.title_tr,
      price_ec:p.price_ec,checkout_enabled:false,selectable:false});
 });
 if(literary.pricing&&literary.pricing.bundle&&literary.pricing.bundle.sale_enabled!==false)
    throw Error("Unsafe digital bundle");
 const lines=selected.map(s=>{
   if(!s||!SLUG.test(s.concept_id||"")||!Number.isSafeInteger(s.quantity)||
      s.quantity<1||s.quantity>99||!bySlug.has(s.concept_id))
      throw Error("Unknown demo merchandise selection");
   return {product_id:bySlug.get(s.concept_id).product_id,quantity:s.quantity};
 });
 const cart=lines.length?calculator.calculate(merchandise,lines):null;
 return Object.freeze({mode:"synthetic_demo",checkout_enabled:false,
   merchandise_lines:cart?cart.lines:Object.freeze([]),
   merchandise_total_ec:cart?cart.total_ec:0,
   digital:Object.freeze(digital),digital_total_ec:0,
   payable_total_ec:null,combined_checkout_enabled:false});
}
root.EchoesMarketplaceUnifiedDemoCart=Object.freeze({project});
})(window);
