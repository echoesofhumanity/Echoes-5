// Management panels for persistent categories, promotions and archive.
// Public output and actual promotion placement remain server deployment tasks.
(()=>{"use strict";
const el=id=>document.getElementById(id), api=window.tvPrivateAPI, t=k=>window.tvText(k);
const msg=(id,key)=>window.tvMessage(id,key);
const paths=["categories","policy","campaigns","archive"];
let actor=null,cats=[],campaigns=[],items=[],archive=[],policy=null,busy=false,loaded=false;
const admin=()=>loaded&&actor?.role==="admin";
const publish=()=>loaded&&["admin","publisher"].includes(actor?.role);
const editor=()=>loaded&&["admin","editor"].includes(actor?.role);
const producer=()=>loaded&&["admin","editor","producer"].includes(actor?.role);
const validId=x=>typeof x==="string"&&/^[a-f0-9]{32}$/.test(x);
const states={submitted:"İncelemede",approved:"Onaylandı",rejected:"Reddedildi",published:"Yayımlandı",withdrawn:"Yayından kaldırıldı"};
function optionList(id,list,key,label,empty=true){
 const s=el(id),old=s.value;s.replaceChildren();
 if(empty){const o=document.createElement("option");o.value="";o.textContent=t("Seçiniz");s.append(o)}
 for(const item of list){const o=document.createElement("option");o.value=key(item);o.textContent=label(item);s.append(o)}
 if([...s.options].some(x=>x.value===old))s.value=old;
}
function draw(){
 const ready=!!api?.configured()&&!busy;
 for(const id of ["catalogRefresh","promotionRefresh"])el(id).disabled=!ready;
 for(const id of ["categoryKey","categoryLabel","categoryCreate","categoryRename","policySave"])el(id).disabled=!ready||!admin();
 for(const id of ["campaignAsset","campaignLimit","campaignCreate"])el(id).disabled=!ready||!producer();
 el("campaignRecord").disabled=!ready||!loaded;
 if(loaded){
 optionList("category",cats,x=>x.id,x=>x.label,false);
 optionList("categoryExisting",cats,x=>x.id,x=>x.label);
 optionList("campaignAsset",items.filter(x=>x.state==="published"&&x.owner===actor.id&&x.duration_ms>0),x=>x.asset_id,x=>x.metadata.title);
 optionList("campaignRecord",campaigns,x=>x.id,x=>x.body.title+" · "+t(states[x.state]));
 }
 el("categoryExisting").disabled=!ready||!admin();
 const selected=campaigns.find(x=>x.id===el("campaignRecord").value);
 const canReview=!!selected&&selected.state==="submitted"&&editor()&&selected.owner!==actor.id;
 el("campaignReview").disabled=!ready||!canReview;
 const root=el("campaignActions");root.replaceChildren();
 if(selected){
 const actions=canReview?["approve","reject"]:selected.state==="approved"&&publish()?["publish"]:selected.state==="published"&&publish()?["withdraw"]:[];
 for(const action of actions){const b=document.createElement("button");b.type="button";b.textContent=t({approve:"Onayla",reject:"Reddet",publish:"Yayımla",withdraw:"Yayından kaldır"}[action]);b.disabled=!ready;b.onclick=()=>review(action,selected);root.append(b)}
 }
 const ar=el("archiveRecords");ar.replaceChildren();
 for(const item of archive){const li=document.createElement("li");li.textContent=item.title+" · "+(cats.find(x=>x.id===item.categoryId)?.label||item.categoryId);ar.append(li)}
 if(loaded)window.tvMessage("archiveCount","Kayıt sayısı: {0}",archive.length);
}
async function load(){
 const c=await api.call("GET","content");
 if(!c?.actor||!["admin","publisher","editor","producer"].includes(c.actor.role)||!Array.isArray(c.items))throw Error("invalid");
 const [a,p,m,v]=await Promise.all(paths.map(path=>api.call("GET",path)));
 if(!Array.isArray(a.categories)||!Array.isArray(m.campaigns)||!Array.isArray(v.items)||!p.policy||!Number.isInteger(p.revision))throw Error("invalid");
 actor=c.actor;items=c.items;cats=a.categories;policy=p;campaigns=m.campaigns;archive=v.items;
 for(const [key,id] of [["secondsPerHour","promoSeconds"],["institutional","promoInstitution"],["department","promoDepartment"],["sponsor","promoSponsor"]])el(id).value=policy.policy[key];
 loaded=true;
}
async function run(status,fn){if(busy||!api?.configured())return;busy=true;draw();try{await fn();await load();msg(status,"Sunucu işlemi doğrulandı.")}catch(e){loaded=false;actor=null;items=[];cats=[];campaigns=[];archive=[];policy=null;msg(status,e.message==="denied"?"Erişim reddedildi.":e.message==="session"?"Mevcut yönetici oturumu gerekli.":"İşlem doğrulanamadı. Kayıtları yenileyin.")}finally{busy=false;draw()}}
el("catalogRefresh").onclick=()=>run("catalogStatus",async()=>{});
el("promotionRefresh").onclick=()=>run("campaignServerStatus",async()=>{});
el("categoryExisting").onchange=()=>{const x=cats.find(x=>x.id===el("categoryExisting").value);el("categoryLabel").value=x?.label||""};
for(const action of ["create","rename"])el(action==="create"?"categoryCreate":"categoryRename").onclick=()=>run("catalogStatus",()=>api.call("POST","categories",{action,id:action==="create"?el("categoryKey").value.trim():el("categoryExisting").value,label:el("categoryLabel").value.trim()}));
el("policySave").onclick=()=>run("campaignServerStatus",()=>api.call("POST","policy",{revision:policy.revision,secondsPerHour:Number(el("promoSeconds").value),institutional:Number(el("promoInstitution").value),department:Number(el("promoDepartment").value),sponsor:Number(el("promoSponsor").value)}));
el("campaignCreate").onclick=()=>run("campaignServerStatus",()=>api.call("POST","campaigns",{action:"create",id:crypto.randomUUID(),asset_id:el("campaignAsset").value,kind:el("campaignKind").value,language:el("campaignLanguage").value,title:el("campaignTitle").value,subject:el("campaignSubject").value,start_ms:+new Date(el("campaignStart").value),end_ms:+new Date(el("campaignEnd").value),priority:Number(el("campaignPriority").value),maxAiringsPerHour:Number(el("campaignLimit").value)}));
function clearReview(){for(const id of ["campaignRights","campaignSafety","campaignSponsor"])el(id).checked=false}
function review(action,x){const body={id:x.id,revision:x.revision,action,rights:el("campaignRights").checked,safety:el("campaignSafety").checked,sponsor:el("campaignSponsor").checked};clearReview();run("campaignServerStatus",()=>api.call("POST","campaigns",body))}
el("campaignRecord").onchange=()=>{clearReview();draw()};
el("uiLanguage").addEventListener("change",draw);
draw();
})();