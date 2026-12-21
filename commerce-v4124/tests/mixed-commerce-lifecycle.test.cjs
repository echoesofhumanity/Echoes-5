/* Offline acceptance across the same .js modules loaded by the storefront.
 * No server, browser, real account, money or private download is exercised. */
const test=require('node:test'),assert=require('node:assert/strict');
const stock=require('../assets/js/marketplace-stock-lifecycle.js');
const allocation=require('../assets/js/marketplace-allocation.js');
const settlement=require('../assets/js/marketplace-settlement.js').create(allocation,stock);
const fulfillment=require('../assets/js/marketplace-fulfillment.js');
const returns=require('../assets/js/marketplace-return-settlement.js');
const now=Date.parse('2026-12-14T10:00:00Z'),at=new Date(now).toISOString();
const policy={mode:'synthetic_only',version:'mixed-acceptance-v1',seller:7000,humanitarian:2700,operating:300};
const reviewer={id:'DEMO-REVIEWER',role:'reviewer',mode:'synthetic_only',reason:'Synthetic acceptance only'};
function fixture(){
 const lines=[
  {product_id:'synthetic-shirt',product_type:'physical',seller_id:'synthetic-maker',size:'M',color:'navy',quantity:1,unit_price_ec:1990,subtotal_ec:1990},
  {product_id:'synthetic-academy-reading',product_type:'digital',seller_id:'synthetic-publisher',size:'',color:'',quantity:1,unit_price_ec:701,subtotal_ec:701},
  {product_id:'synthetic-media-audio',product_type:'digital',seller_id:'synthetic-publisher',size:'',color:'',quantity:1,unit_price_ec:309,subtotal_ec:309}
 ];
 const fixtures=lines.map(l=>({id:l.product_id,size:l.size,color:l.color,stock:1,price:l.unit_price_ec}));
 const order={id:'SYNTHETIC-MIXED-ACCEPTANCE',customer_id:'synthetic-customer',stock_version:1,status:'created',total_ec:3000,delivery_country:'TR',reservation_ms:60000,history:[{at}],lines};
 return {fixtures,order};
}
function paid(){const f=fixture();let orders=stock.reserve(f.fixtures,[],f.order);orders=settlement.pay(orders,f.order.id,now,policy);let order=fulfillment.initialize(orders[0],at);for(const row of order.fulfillment)if(row.type==='digital')order=fulfillment.advance(order,row.id,'demo_access_ready',at);return {...f,order,orders:[order]};}
function refundLine(order,index,restock=false){return returns.reverseLine(order,index,policy,allocation.allocate,at,restock,reviewer);}
function balance(order){return stock.wallet([order]).balance_ec;}
function net(order){return settlement.journal([order]).reduce((sum,row)=>sum+row.seller_ec+row.humanitarian_ec+row.operating_ec,0);}
test('mixed physical, Academy and Media purchase debits once and grants only synthetic library entries',()=>{
 const f=paid();assert.equal(stock.wallet([]).balance_ec,100000);assert.equal(balance(f.order),97000);assert.equal(net(f.order),3000);
 assert.equal(settlement.pay(f.orders,f.order.id,now,policy),f.orders);
 const library=fulfillment.library(f.orders);assert.deepEqual(library.map(l=>l.product_id),['synthetic-academy-reading','synthetic-media-audio']);assert.ok(library.every(l=>l.download_enabled===false&&l.mode==='synthetic_only'));
 assert.equal(stock.available(f.fixtures,f.orders,'synthetic-shirt','M','navy'),0);
 const second={...fixture().order,id:'SYNTHETIC-SECOND-ORDER'};assert.throws(()=>stock.reserve(f.fixtures,f.orders,second),/stock/);
 assert.deepEqual(stock.wallet(f.orders).journal.map(j=>j.delta_ec),[-3000]);
});
test('independent line refunds reconcile EC, library revocation, physical return and rounding',()=>{
 const f=paid(),academy=refundLine(f.order,1);assert.equal(balance(academy),97701);assert.equal(net(academy),2299);
 assert.deepEqual(fulfillment.library([academy]).map(l=>l.product_id),['synthetic-media-audio']);assert.equal(academy.fulfillment[0].status,'preparing');assert.equal(academy.fulfillment[2].status,'demo_access_ready');assert.equal(refundLine(academy,1),academy);
 const media=refundLine(academy,2);assert.equal(balance(media),98010);assert.equal(net(media),1990);assert.deepEqual(fulfillment.library([media]),[]);assert.throws(()=>settlement.refund([media],media.id,now),/partial/);
 let physical=media;const id=physical.fulfillment[0].id;for(const state of ['packed','shipped','delivered'])physical=fulfillment.advance(physical,id,state,at);
 assert.equal(fulfillment.canRefund(physical),false);physical=fulfillment.requestReturn(physical,id,at);for(const state of ['approved','received','refund_review'])physical=fulfillment.reviewReturn(physical,id,state,reviewer,at);
 const complete=refundLine(physical,0,true);assert.equal(balance(complete),100000);assert.equal(net(complete),0);assert.equal(stock.available(f.fixtures,[complete],'synthetic-shirt','M','navy'),1);assert.equal(complete.return_credits.length,3);assert.deepEqual(stock.wallet([complete]).journal.map(j=>j.delta_ec),[-3000,701,309,1990]);
 for(const field of ['seller_ec','humanitarian_ec','operating_ec'])assert.equal(settlement.journal([complete]).reduce((sum,j)=>sum+j[field],0),0);
 assert.equal(refundLine(complete,0,true),complete);
});
test('full refund before shipment restores the wallet, stock and revokes both library entries',()=>{
 const f=paid();assert.equal(fulfillment.canRefund(f.order),true);const refunded=fulfillment.refund(settlement.refund(f.orders,f.order.id,now)[0],at);
 assert.equal(balance(refunded),100000);assert.equal(net(refunded),0);assert.deepEqual(fulfillment.library([refunded]),[]);assert.deepEqual(refunded.fulfillment.map(l=>l.status),['cancelled','revoked','revoked']);assert.equal(stock.available(f.fixtures,[refunded],'synthetic-shirt','M','navy'),1);
 assert.equal(settlement.refund([refunded],refunded.id,now)[0],refunded);
});
test('unreviewed digital refund and expired mixed reservation cannot alter the wallet',()=>{
 const f=paid();for(const actor of [null,{...reviewer,id:'synthetic-outsider'},{...reviewer,reason:''}])assert.throws(()=>returns.reverseLine(f.order,1,policy,allocation.allocate,at,false,actor),/review/);
 assert.equal(balance(f.order),97000);assert.equal(fulfillment.library([f.order]).length,2);
 const draft=fixture(),reserved=stock.reserve(draft.fixtures,[],draft.order);assert.throws(()=>settlement.pay(reserved,draft.order.id,now+60000,policy),/expired/);
 const expired=stock.resolveExpired(reserved,now+60000,60000);assert.equal(stock.wallet(expired).balance_ec,100000);assert.equal(stock.available(draft.fixtures,expired,'synthetic-shirt','M','navy'),1);assert.deepEqual(fulfillment.library(expired),[]);
});
