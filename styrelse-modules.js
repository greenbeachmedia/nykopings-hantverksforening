(function(){
"use strict";
const db=window.nhfSupabase;
const $=s=>document.querySelector(s);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let canViewRegister=false,canViewTenancyInfo=false,canManageRegister=false,canManageKeys=false,currentTenantId=null,currentUserId=null;
let state={apartments:[],tenants:[],tenancies:[],links:[],memberships:[],rentTerms:[],parkingAssignments:[],parkingSpaces:[],storageUnits:[],keys:[],keyItems:[],lockSystems:[],looseKeys:[],board:[],notices:[],documents:[],library:[],entrance:[],arvodes:[],ideas:[]};
let apartmentOccupancyFilter="all",apartmentAddressFilter="all",apartmentSort="number_asc",tenantStatusFilter="all",tenantSort="name_asc";
const setHtml=(sel,html)=>{const el=$(sel);if(el)el.innerHTML=html;};
const fail=(sel,msg)=>setHtml(sel,'<div class="board-error">'+esc(msg)+'</div>');
const empty=(msg)=>'<div class="board-empty">'+esc(msg)+'</div>';
function row(title,sub,meta){return '<article class="board-data-row"><div><strong>'+esc(title)+'</strong><small>'+esc(sub||"")+'</small></div><span>'+esc(meta||"")+'</span></article>';}
async function safeQuery(query,sel,label){const r=await query;if(r.error){fail(sel,label+": "+r.error.message);return null;}return r.data||[];}
function activeTenancy(t){const today=new Date().toISOString().slice(0,10);return (!t.start_date||t.start_date<=today)&&(!t.end_date||t.end_date>=today);}
function apartmentOccupancy(apartment){
 const today=new Date().toISOString().slice(0,10),periods=state.tenancies.filter(t=>t.apartment_id===apartment.id);
 const current=periods.filter(activeTenancy).sort((a,b)=>String(b.start_date||"").localeCompare(String(a.start_date||"")))[0]||null;
 const future=periods.filter(t=>t.start_date>today).sort((a,b)=>String(a.start_date).localeCompare(String(b.start_date)))[0]||null;
 const links=current?state.links.filter(l=>l.tenancy_id===current.id):[];
 const occupants=links.filter(l=>(!l.move_in_date||l.move_in_date<=today)&&(!l.move_out_date||l.move_out_date>=today)).map(l=>({person:state.tenants.find(p=>p.id===l.tenant_id),link:l,tenancy:current})).filter(x=>x.person);
 const plannedMoveOuts=links.filter(l=>l.move_out_date&&l.move_out_date>=today).map(l=>({full_name:state.tenants.find(p=>p.id===l.tenant_id)?.full_name||"Boende",date:l.move_out_date}));
 const allOut=links.length>0&&links.every(l=>Boolean(l.move_out_date));
 const lastOut=allOut?links.map(l=>l.move_out_date).filter(Boolean).sort().at(-1):null;
 const lastOccupied=current?.end_date||lastOut;
 let vacantFrom=null;if(lastOccupied){const d=new Date(lastOccupied+"T12:00:00");d.setDate(d.getDate()+1);vacantFrom=d.toISOString().slice(0,10);}
 const notice=Boolean(current&&(current.end_date||allOut));
 return {periods,current,future,occupants,plannedMoveOuts,vacantFrom,notice};
}
function renderStats(){
 $("#board-stat-apartments").textContent=state.apartments.length;
 $("#board-stat-tenants").textContent=state.tenants.length;
 $("#board-stat-keys").textContent=state.keys.length+state.keyItems.length+state.looseKeys.length;
 $("#board-stat-board").textContent=state.board.length;
}

function renderGlobalSearch(){
 const input=$("#board-global-search-input"),host=$("#board-global-search-results");
 if(!input||!host)return;
 const q=String(input.value||"").trim().toLocaleLowerCase("sv-SE");
 if(q.length<2){host.hidden=true;host.innerHTML="";return;}
 const hits=[],aptById=new Map(state.apartments.map(x=>[x.id,x])),tenantById=new Map(state.tenants.map(x=>[x.id,x])),systems=new Map(state.lockSystems.map(x=>[x.id,x])),spaces=new Map(state.parkingSpaces.map(x=>[x.id,x]));
 const add=(kind,id,title,detail,haystack,openKind=null)=>{
  if(![kind,title,detail,haystack].join(" ").toLocaleLowerCase("sv-SE").includes(q))return;
  hits.push({kind,id,title,detail,openKind});
 };
 if(canViewRegister)state.apartments.forEach(a=>{
  const occ=canViewTenancyInfo?apartmentOccupancy(a).occupants.map(x=>x.person?.full_name||"").join(" "):"";
  const terms=state.rentTerms.filter(x=>x.apartment_id===a.id);
  const rentText=terms.map(x=>[x.ordinary_rent,x.discount_amount].join(" ")).join(" ");
  const address=[a.street_address,a.postal_code,a.city].filter(Boolean).join(", ");
  add("Lägenhet",a.id,"Lägenhet #"+(a.apartment_number||"–"),[address,a.area_sqm?a.area_sqm+" kvm":""].filter(Boolean).join(" · "),[a.apartment_number,address,occ,rentText].join(" "),"apartment");
 });
 if(canManageRegister)state.tenants.forEach(t=>add("Person",t.id,t.full_name||"Personkort",[t.email||"",t.phone||""].filter(Boolean).join(" · "),[t.full_name,t.email,t.phone].join(" "),"tenant"));
 if(canManageKeys){
  state.keys.forEach(k=>{
   const a=aptById.get(k.apartment_id)||{};
   add("Lägenhetsnyckel",k.id,k.key_number||"Nyckel utan nummer",["Lgh "+(a.apartment_number||"–"),a.street_address].filter(Boolean).join(" · "),[k.key_number,a.apartment_number,a.street_address].join(" "),"keys");
  });
  state.keyItems.forEach(k=>{
   const sys=systems.get(k.lock_system_id)||{},a=aptById.get(sys.apartment_id)||{},t=tenantById.get(k.tenant_id)||{};
   add("Nyckelmärkning",k.id,k.marking||"Omärkt nyckel",[sys.system_name,a.street_address,a.apartment_number?"Lgh "+a.apartment_number:""].filter(Boolean).join(" · "),[k.marking,sys.system_name,a.street_address,a.apartment_number,t.full_name].join(" "),"keys");
  });
  state.looseKeys.forEach(k=>add("Fristående nyckel",k.id,k.marking||"Omärkt fristående nyckel",[k.lock_system,k.location_description].filter(Boolean).join(" · "),[k.marking,k.lock_system,k.holder_name,k.company_name,k.location_description,k.status].join(" "),"keys"));
 }
 state.parkingAssignments.forEach(p=>{
  const space=spaces.get(p.parking_space_id)||{},a=aptById.get(p.apartment_id)||{},t=tenantById.get(p.tenant_id)||{};
  const title=(space.space_type==="garage"?"Garage":space.space_type==="carport"?"Carport":"P-plats")+" "+(space.parking_number||"");
  add("Parkering",p.apartment_id||p.id,title,[a.street_address,a.apartment_number?"Lgh "+a.apartment_number:"",p.monthly_fee?p.monthly_fee+" kr/mån":""].filter(Boolean).join(" · "),[title,a.street_address,a.apartment_number,canManageRegister?t.full_name:"",p.monthly_fee].join(" "),p.apartment_id?"apartment":null);
 });
 state.notices.forEach(x=>add("Styrelsemeddelande",x.id,x.title||"Meddelande",x.created_at?new Date(x.created_at).toLocaleDateString("sv-SE"):"",[x.title,x.body].join(" "),null));
 state.documents.forEach(x=>add("Styrelsedokument",x.id,x.title||x.file_name||"Dokument",[x.category,x.description].filter(Boolean).join(" · "),[x.title,x.file_name,x.category,x.description].join(" "),null));
 state.library.forEach(x=>add("Anslag",x.id,x.title||x.notice_heading||"Anslag",x.organization_name||"",[x.title,x.notice_heading,x.organization_name].join(" "),null));
 state.entrance.forEach(x=>add("Entrétavla",x.id,x.display_name||"Entréuppgift",[x.street_address,x.apartment_number?"Lgh "+x.apartment_number:""].filter(Boolean).join(" · "),[x.street_address,x.apartment_number,x.display_name,x.description,x.floor_label].join(" "),null));
 state.board.forEach(x=>{const t=tenantById.get(x.tenant_id)||{};add("Styrelseuppdrag",x.id,x.position_title||"Styrelseuppdrag",t.full_name||"",[x.position_title,t.full_name].join(" "),null);});
 state.ideas.forEach(x=>add("Utvecklingsplan",x.id,x.title||"Utvecklingspunkt",[x.area,x.status].filter(Boolean).join(" · "),[x.title,x.description,x.area,x.notes].join(" "),null));
 state.arvodes.forEach(x=>add("Arvodespost",x.id,x.title||"Arvodespost",x.entry_date||"",[x.title,x.description,x.category_key,x.entry_date].join(" "),null));
 const ranked=hits.slice(0,14);
 if(!ranked.length){host.innerHTML='<div class="board-global-search-empty">Inga träffar i de register du har behörighet att söka i.</div>';host.hidden=false;return;}
 host.innerHTML=ranked.map(x=>{
  const action=x.openKind?'<button type="button" class="board-global-search-result" data-global-search-open="'+esc(x.openKind)+'" data-global-search-id="'+esc(x.id)+'"><span class="board-global-search-result-type">'+esc(x.kind)+'</span><strong>'+esc(x.title)+'</strong><small>'+esc(x.detail||"")+'</small></button>':'<div class="board-global-search-result is-static"><span class="board-global-search-result-type">'+esc(x.kind)+'</span><strong>'+esc(x.title)+'</strong><small>'+esc(x.detail||"")+'</small></div>';
  return action;
 }).join("");
 host.hidden=false;
}
function renderKeys(){
 const q=($("#board-key-search")?.value||"").toLocaleLowerCase("sv-SE").trim();
 const aptById=new Map(state.apartments.map(a=>[a.id,a]));
 const tenantById=new Map(state.tenants.map(t=>[t.id,t]));
 const systems=new Map(state.lockSystems.map(x=>[x.id,x]));
 let out=[];
 state.keys.forEach(k=>{const a=aptById.get(k.apartment_id)||{};const text=[k.key_number,a.street_address,a.apartment_number].join(" ");if(!q||text.toLocaleLowerCase("sv-SE").includes(q))out.push(row(k.key_number||"Nyckel utan nummer",[a.street_address,a.apartment_number?"Lgh "+a.apartment_number:""].filter(Boolean).join(" · "),"Lägenhetsnyckel"));});
 state.keyItems.forEach(k=>{const sys=systems.get(k.lock_system_id)||{};const tenant=tenantById.get(k.tenant_id)||{};const a=state.apartments.find(x=>x.id===sys.apartment_id)||{};const text=[k.marking,sys.system_name,tenant.full_name,a.street_address,a.apartment_number].join(" ");if(!q||text.toLocaleLowerCase("sv-SE").includes(q))out.push(row(k.marking||"Omärkt nyckel",[sys.system_name,a.street_address,a.apartment_number?"Lgh "+a.apartment_number:""].filter(Boolean).join(" · "),[tenant.full_name,k.issued_at].filter(Boolean).join(" · ")));});
 state.looseKeys.forEach(k=>{const text=[k.marking,k.lock_system,k.holder_name,k.company_name,k.location_description].join(" ");if(!q||text.toLocaleLowerCase("sv-SE").includes(q))out.push(row(k.marking||"Omärkt fristående nyckel",[k.lock_system,k.location_description].filter(Boolean).join(" · "),[k.holder_name||k.company_name,k.status].filter(Boolean).join(" · ")));});
 setHtml("#board-keys-list",out.length?out.join(""):empty(q?"Inga nycklar matchar sökningen.":"Inga nyckelposter kunde visas med din nuvarande behörighet."));
}
function renderApartments(){
 const q=($("#board-apartment-search")?.value||"").toLocaleLowerCase("sv-SE").trim();
 const today=new Date().toISOString().slice(0,10);
 const baseAddress=a=>{const raw=String(a.street_address||"").trim().replace(/\s+/g," ");const match=raw.match(/^(.+?\s+\d+\s*[A-Za-z]?)(?=\s|,|$)/u);return (match?match[1]:raw)||"Adress saknas";};
 const addressKey=a=>baseAddress(a).toLocaleLowerCase("sv-SE");
 const realOccupants=a=>apartmentOccupancy(a).occupants.filter(x=>String(x.person?.full_name||"").trim().toLocaleLowerCase("sv-SE")!=="gästlägenhet");
 const occupancyFor=a=>!canViewTenancyInfo?"unknown":realOccupants(a).length?"occupied":"vacant";
 const labels={all:"Alla",occupied:"Uthyrda",vacant:"Lediga"};
 const all=state.apartments.slice();
 const counts={all:all.length,occupied:0,vacant:0};
 if(canViewTenancyInfo)all.forEach(a=>counts[occupancyFor(a)]++);
 if(!["all","occupied","vacant"].includes(apartmentOccupancyFilter))apartmentOccupancyFilter="all";
 const statusButtons=canViewTenancyInfo?["all","vacant","occupied"].map(key=>'<button type="button" class="occupancy-filter '+(apartmentOccupancyFilter===key?"active":"")+'" data-apartment-status="'+key+'" aria-pressed="'+(apartmentOccupancyFilter===key)+'">'+labels[key]+'<span>'+counts[key]+'</span></button>').join(""):"";
 const statusHost=$("#board-apartment-status-filters");if(statusHost){statusHost.hidden=!canViewTenancyInfo;statusHost.innerHTML=statusButtons;}
 const groups=new Map();
 all.forEach(a=>{const key=addressKey(a);if(!groups.has(key))groups.set(key,{key,label:baseAddress(a),count:0});groups.get(key).count++;});
 const options=[...groups.values()].sort((a,b)=>a.label.localeCompare(b.label,"sv-SE",{sensitivity:"base"}));
 if(apartmentAddressFilter!=="all"&&!groups.has(apartmentAddressFilter))apartmentAddressFilter="all";
 setHtml("#board-apartment-address-filters",[
  '<button type="button" class="address-filter '+(apartmentAddressFilter==="all"?"active":"")+'" data-apartment-address="all">Alla adresser<span>'+all.length+'</span></button>',
  ...options.map(o=>'<button type="button" class="address-filter '+(apartmentAddressFilter===o.key?"active":"")+'" data-apartment-address="'+esc(o.key)+'">'+esc(o.label)+'<span>'+o.count+'</span></button>')
 ].join(""));
 const addressFiltered=all.filter(a=>apartmentAddressFilter==="all"||addressKey(a)===apartmentAddressFilter);
 const statusFiltered=canViewTenancyInfo?addressFiltered.filter(a=>apartmentOccupancyFilter==="all"||occupancyFor(a)===apartmentOccupancyFilter):addressFiltered;
 const filtered=statusFiltered.filter(a=>{
  const people=realOccupants(a).map(x=>x.person.full_name);
  const text=[a.apartment_number,a.street_address,a.city,...people].join(" ").toLocaleLowerCase("sv-SE");
  return text.includes(q);
 });
 const compareNumber=(a,b)=>String(a.apartment_number||"").localeCompare(String(b.apartment_number||""),"sv-SE",{numeric:true,sensitivity:"base"});
 const rent=a=>{const terms=state.rentTerms.filter(x=>x.apartment_id===a.id).sort((x,y)=>String(y.valid_from||"").localeCompare(String(x.valid_from||"")));return Number((terms.find(x=>(!x.valid_from||x.valid_from<=today)&&(!x.valid_to||x.valid_to>=today))||terms[0]||{}).ordinary_rent||0);};
 const statusOrder={occupied:0,notice:1,upcoming:2,vacant:3,inactive:4};
 filtered.sort((a,b)=>{
  if(apartmentSort==="number_desc")return compareNumber(b,a);
  if(apartmentSort==="address_asc")return String(a.street_address||"").localeCompare(String(b.street_address||""),"sv-SE",{numeric:true})||compareNumber(a,b);
  if(apartmentSort==="area_desc")return Number(b.area_sqm||0)-Number(a.area_sqm||0)||compareNumber(a,b);
  if(apartmentSort==="rent_desc")return rent(b)-rent(a)||compareNumber(a,b);
  if(apartmentSort==="status")return statusOrder[occupancyFor(a)]-statusOrder[occupancyFor(b)]||compareNumber(a,b);
  return compareNumber(a,b);
 });
 const sort=$("#board-apartment-sort");if(sort&&sort.value!==apartmentSort)sort.value=apartmentSort;
 const count=$("#board-apartment-count");
 if(count)count.textContent=canViewTenancyInfo?filtered.length+" av "+statusFiltered.length+" visade lägenheter · "+counts.vacant+" lediga · "+counts.occupied+" uthyrda":filtered.length+" av "+statusFiltered.length+" visade lägenheter · boendeuppgifter visas inte med denna behörighet";
 const html=filtered.map(a=>{
  const o=apartmentOccupancy(a),people=o.occupants,rentTerms=state.rentTerms.filter(x=>x.apartment_id===a.id).sort((x,y)=>String(y.valid_from||"").localeCompare(String(x.valid_from||""))),term=rentTerms.find(x=>(!x.valid_from||x.valid_from<=today)&&(!x.valid_to||x.valid_to>=today))||rentTerms[0]||{};
  const rent=Number(term.ordinary_rent||0),discount=Number(term.discount_amount||0);
  const spaces=new Map(state.parkingSpaces.map(x=>[x.id,x]));
  const parking=state.parkingAssignments.filter(p=>(!p.valid_from||p.valid_from<=today)&&(!p.valid_to||p.valid_to>=today)&&(p.apartment_id===a.id||(p.tenant_id&&o.occupants.some(x=>x.person.id===p.tenant_id)))).map(p=>({...p,space:spaces.get(p.parking_space_id)||{}}));
  const parkingFee=parking.reduce((sum,p)=>sum+Number(p.monthly_fee||0),0),total=rent-discount+parkingFee;
  const parkingLabel=parking.map(p=>p.space?.parking_number?(({parking:"Parkeringsplats",garage:"Garageplats",carport:"Carportplats"}[p.space.space_type]||"Parkeringsplats")+" "+p.space.parking_number):"").filter(Boolean).join(", ");
  const realPeople=people.filter(x=>String(x.person.full_name||"").trim().toLocaleLowerCase("sv-SE")!=="gästlägenhet");
  const tenantNames=!canViewTenancyInfo?"Boendeuppgifter visas inte med denna behörighet":realPeople.length?realPeople.map(x=>'<span class="apartment-occupant-name">'+esc(x.person.full_name)+'</span>').join(""):"Ingen aktiv hyresgäst registrerad";
  const address=[a.street_address,a.postal_code,a.city].filter(Boolean).join(", ");
  const rooms=Number(a.rooms)===1?"1 RUM MED KOKVRÅ":(a.rooms?String(a.rooms).replace(".",",")+" RUM OCH KÖK":"");
  const specs=[a.area_sqm?esc(a.area_sqm)+" KVM":"",rooms,a.floor!=null?(a.floor===0?"ENTRÉPLAN":"VÅN "+esc(a.floor)):""].filter(Boolean);
  const hasPlannedMoveOut=o.plannedMoveOuts.length>0;
  const status=!a.is_active?"INAKTIV":!canViewTenancyInfo?"BOENDEUPPGIFTER SKYDDADE":o.notice?"UPPSAGD":hasPlannedMoveOut?"UTFYTT PLANERAD":realPeople.length?"UTHYRD":o.future?"KOMMANDE INFLYTT":"LEDIG";
  const cls=!a.is_active||!canViewTenancyInfo?"status-inactive":(o.notice||hasPlannedMoveOut)?"status-notice":realPeople.length?"status-occupied":o.future?"status-upcoming":"status-vacant";
  const statusDate=value=>value?new Date(value+"T12:00:00").toLocaleDateString("sv-SE",{day:"numeric",month:"short",year:"numeric"}):"";
  const sharedSpecs=[a.area_sqm?String(a.area_sqm)+" KVM":"",a.rooms?String(a.rooms).replace(".",",")+" RUM "+(Number(String(a.rooms).replace(",", "."))===1?"MED KOKVRÅ":"OCH KÖK"):"",a.floor!=null?(a.floor===0?"ENTRÉPLAN":"VÅN "+a.floor):""].filter(Boolean);
  return window.HyresadminApartmentCard.render({
   id:a.id,number:a.apartment_number,isActive:a.is_active,isGuest:a.apartment_type==="guest",status,statusClass:cls,
   address,specs:sharedSpecs,tenants:realPeople.map(x=>x.person.full_name),
   vacancyLabel:o.vacantFrom?'<span class="apartment-status-date">Ledig från '+statusDate(o.vacantFrom)+'</span>':"",
   moveOuts:o.plannedMoveOuts.map(x=>({name:x.full_name,date:statusDate(x.date)})),
   occupancyNote:hasPlannedMoveOut&&!o.notice?'<span class="apartment-status-date">Lägenheten är fortsatt uthyrd.</span>':"",
   upcomingLabel:o.future?'<span class="apartment-status-upcoming-date">Nästa inflytt '+statusDate(o.future.start_date)+'</span>':"",
   rent,discount,hasParking:parking.length>0,parkingLabel,parkingFee,total
  },"data-open-apartment");
 }).join("");
 setHtml("#board-apartments-list",html||empty(q?"Inga lägenheter matchar sökningen.":"Inga lägenheter matchar filtreringen."));
 // Bind activation directly to each card. iOS Safari can dispatch touch,
 // pointer and synthetic click events differently, so support all three and
 // suppress duplicate opens from the same physical tap.
 document.querySelectorAll("#board-apartments-list [data-open-apartment]").forEach(card=>{
  card.setAttribute("role","button");card.setAttribute("tabindex","0");
  let lastOpenAt=0;
  const open=event=>{
   if(event?.target?.closest?.("[data-edit-apartment]"))return;
   const now=Date.now();
   if(now-lastOpenAt<1000)return;
   lastOpenAt=now;
   event?.preventDefault?.();
   event?.stopPropagation?.();
   openRegisterDetail("apartment",card.getAttribute("data-open-apartment"));
  };
  card.addEventListener("touchend",open,{passive:false});
  card.addEventListener("pointerup",event=>{
   if(event.pointerType==="touch"||event.pointerType==="pen")open(event);
  });
  card.addEventListener("click",open);
  card.addEventListener("keydown",event=>{
   if(event.key==="Enter"||event.key===" "){event.preventDefault();open(event);}
  });
 });
 window.lucide?.createIcons?.();
}

function personAge(birthDate){
 if(!birthDate)return null;
 const parts=String(birthDate).slice(0,10).split("-").map(Number);
 if(parts.length!==3||!parts.every(Number.isFinite)||parts[0]<1900||parts[1]<1||parts[1]>12||parts[2]<1||parts[2]>31)return null;
 const now=new Date();let age=now.getFullYear()-parts[0];
 if(now.getMonth()+1<parts[1]||(now.getMonth()+1===parts[1]&&now.getDate()<parts[2]))age--;
 return age>=0?age:null;
}
function residenceDuration(value){
 if(!value)return "—";
 const start=new Date(value+"T12:00:00"),now=new Date();
 if(Number.isNaN(start.getTime()))return "—";
 let months=(now.getFullYear()-start.getFullYear())*12+(now.getMonth()-start.getMonth());
 const anchor=new Date(start);anchor.setMonth(anchor.getMonth()+months);if(anchor>now)months--;
 const years=Math.floor(months/12),remaining=months%12,parts=[];
 if(years)parts.push(years+" år");
 if(remaining)parts.push(remaining+" "+(remaining===1?"månad":"månader"));
 if(!parts.length)parts.push(Math.max(0,Math.floor((now-start)/86400000))+" dagar");
 return parts.length===2?parts.join(" och "):parts[0];
}
function renderTenants(){
 const q=($("#board-tenant-search")?.value||"").toLocaleLowerCase("sv-SE").trim(),today=new Date().toISOString().slice(0,10);
 const rows=state.tenants.map(t=>{
  const personLinks=state.links.filter(l=>l.tenant_id===t.id).map(l=>({...l,tenancy:state.tenancies.find(x=>x.id===l.tenancy_id)})).filter(l=>l.tenancy);
  const active=personLinks.filter(l=>(!l.move_in_date||l.move_in_date<=today)&&(!l.move_out_date||l.move_out_date>=today)&&activeTenancy(l.tenancy));
  const upcoming=personLinks.filter(l=>{const start=l.move_in_date||l.tenancy.start_date;return start>today&&(!l.move_out_date||l.move_out_date>=start)&&(!l.tenancy.end_date||l.tenancy.end_date>=start);}).sort((a,b)=>String(a.move_in_date||a.tenancy.start_date).localeCompare(String(b.move_in_date||b.tenancy.start_date)));
  const current=active.length>0,isUpcoming=!current&&upcoming.length>0,periods=current?active:upcoming;
  const addresses=periods.map(l=>{const a=state.apartments.find(x=>x.id===l.tenancy.apartment_id)||{};return [a.street_address,a.apartment_number?"#"+a.apartment_number:""].filter(Boolean).join(" · ");}).filter(Boolean);
  const member=state.memberships.some(x=>x.tenant_id===t.id&&(!x.start_date||x.start_date<=today)&&(!x.end_date||x.end_date>=today));
  const moveIn=periods.map(l=>l.move_in_date||l.tenancy.start_date).filter(Boolean).sort()[0]||"";
  return {t,active,upcoming,current,isUpcoming,isFormer:!current&&!isUpcoming&&personLinks.length>0,isUnlinked:personLinks.length===0,addresses,member,moveIn};
 });
 const counts={all:rows.length,current:rows.filter(x=>x.current).length,upcoming:rows.filter(x=>x.isUpcoming).length,former:rows.filter(x=>!x.current&&!x.isUpcoming).length,member:rows.filter(x=>x.member).length,nonmember:rows.filter(x=>!x.member).length};
 const labels={all:"Alla personer",current:"Bor här nu",upcoming:"Kommande inflytt",former:"Tidigare/utan boende",member:"Medlemmar",nonmember:"Ej medlem"};
 setHtml("#board-tenant-status-filters",["all","current","upcoming","former","member","nonmember"].map(k=>'<button type="button" class="occupancy-filter '+(tenantStatusFilter===k?"active":"")+'" data-tenant-status="'+k+'" aria-pressed="'+(tenantStatusFilter===k)+'">'+labels[k]+'<span>'+counts[k]+'</span></button>').join(""));
 const filtered=rows.filter(x=>{
  const statusMatch=tenantStatusFilter==="all"||(tenantStatusFilter==="current"&&x.current)||(tenantStatusFilter==="upcoming"&&x.isUpcoming)||(tenantStatusFilter==="former"&&!x.current&&!x.isUpcoming)||(tenantStatusFilter==="member"&&x.member)||(tenantStatusFilter==="nonmember"&&!x.member);
  return statusMatch&&[x.t.full_name,x.t.email,x.t.phone,...x.addresses].join(" ").toLocaleLowerCase("sv-SE").includes(q);
 });
 filtered.sort((a,b)=>tenantSort==="name_desc"?String(b.t.full_name||"").localeCompare(String(a.t.full_name||""),"sv-SE"):tenantSort==="movein_desc"?String(b.moveIn).localeCompare(String(a.moveIn)):tenantSort==="movein_asc"?String(a.moveIn).localeCompare(String(b.moveIn)):String(a.t.full_name||"").localeCompare(String(b.t.full_name||""),"sv-SE"));
 const sort=$("#board-tenant-sort");if(sort&&sort.value!==tenantSort)sort.value=tenantSort;
 const count=$("#board-tenant-count");if(count)count.textContent=filtered.length+" av "+rows.length+" boende visas · "+counts.current+" bor här · "+counts.upcoming+" kommande · "+counts.member+" medlemmar";
 const html=filtered.map(x=>{
  const t=x.t,age=personAge(t.birth_date);
  const periodStart=x.moveIn,housingBadge=x.isUpcoming?"KOMMANDE INFLYTT":x.current?"HYRESGÄST":x.isFormer?"TIDIGARE HYRESGÄST":"PERSONKORT";
  return '<article class="tenant-person-card board-tenant-card board-hyresadmin-person-card" role="button" tabindex="0" data-open-tenant="'+t.id+'"><div class="member-card-top"><div class="member-main"><strong>'+esc(t.full_name)+'</strong>'+(age!==null?'<span class="tenant-age">'+age+' år</span>':"")+'<div class="member-tags tenant-person-badges"><span class="'+(x.isUpcoming?"upcoming-tag":"tenant-tag")+'">'+housingBadge+'</span>'+(x.member?'<span class="member-tag">MEDLEM</span>':"")+'</div><div class="person-contact-lines">'+(t.email?'<a class="person-contact-item" href="mailto:'+encodeURIComponent(t.email)+'"><span aria-hidden="true"><i data-lucide="mail"></i></span><span class="person-contact-value">'+esc(t.email)+'</span></a>':"")+(t.phone?'<a class="person-contact-item" href="tel:'+encodeURIComponent(t.phone)+'"><span aria-hidden="true"><i data-lucide="phone"></i></span><span class="person-contact-value">'+esc(t.phone)+'</span></a>':"")+'</div></div></div><div class="member-details tenant-card-details"><span>'+(x.isUpcoming?"Kommande lägenhet":"Nuvarande lägenhet")+'<strong>'+esc(x.addresses.join(", ")||"Adress saknas")+'</strong></span><span class="tenant-duration-detail">'+(x.isUpcoming?"Inflyttning":"Bott här")+'<strong>'+(x.isUpcoming?esc(periodStart||"—"):residenceDuration(periodStart))+'</strong>'+(!x.isUpcoming&&periodStart?'<small class="tenant-since-date">Sedan '+esc(new Date(periodStart+"T12:00:00").toLocaleDateString("sv-SE"))+'</small>':"")+'</span></div></article>';
 }).join("");
 setHtml("#board-tenants-list",html||empty(q?"Inga boende matchar sökningen.":"Inga aktiva eller kommande boende hittades."));
 window.lucide?.createIcons?.();
}
function renderMembers(){
 const q=($("#board-member-search")?.value||"").toLocaleLowerCase("sv-SE").trim(),today=new Date().toISOString().slice(0,10);
 const rows=state.tenants.map(t=>{
  const memberships=state.memberships.filter(m=>m.tenant_id===t.id).sort((a,b)=>String(b.start_date||"").localeCompare(String(a.start_date||"")));
  const active=memberships.some(m=>(!m.start_date||m.start_date<=today)&&(!m.end_date||m.end_date>=today));
  const latest=memberships[0]||null;
  return {t,memberships,active,latest};
 }).filter(x=>x.memberships.length);
 const counts={all:rows.length,active:rows.filter(x=>x.active).length,former:rows.filter(x=>!x.active).length};
 const filter=$("#board-member-status-filter")?.value||"all";
 const filtered=rows.filter(x=>(filter==="all"||(filter==="active"&&x.active)||(filter==="former"&&!x.active))&&[x.t.full_name,x.t.email,x.t.phone].join(" ").toLocaleLowerCase("sv-SE").includes(q));
 const sort=$("#board-member-sort")?.value||"name_asc";
 filtered.sort((a,b)=>sort==="name_desc"?String(b.t.full_name||"").localeCompare(String(a.t.full_name||""),"sv-SE"):sort==="date_desc"?String(b.latest?.start_date||"").localeCompare(String(a.latest?.start_date||"")):String(a.t.full_name||"").localeCompare(String(b.t.full_name||""),"sv-SE"));
 const count=$("#board-member-count");if(count)count.textContent=filtered.length+" av "+rows.length+" medlemmar visas · "+counts.active+" aktiva · "+counts.former+" tidigare";
 const html=filtered.map(x=>{
  const initials=(x.t.full_name||"?").split(/\\s+/).slice(0,2).map(v=>v[0]||"").join("").toUpperCase();
  const period=x.latest?[x.latest.start_date,x.latest.end_date].filter(Boolean).join(" – "):"";
  return '<article class="tenant-person-card board-tenant-card" role="group" tabindex="0" data-open-tenant="'+x.t.id+'"><div class="board-person-card-head"><div class="board-person-avatar">'+esc(initials)+'</div><div class="board-person-main"><strong>'+esc(x.t.full_name)+'</strong><small>'+esc([x.t.email,x.t.phone].filter(Boolean).join(" · ")||"Kontaktuppgifter saknas")+'</small></div><span class="board-person-status '+(x.active?"is-current":"is-history")+'">'+(x.active?"Aktiv medlem":"Tidigare medlem")+'</span></div><div class="tenant-card-details"><span><small>MEDLEMSPERIOD</small><strong>'+esc(period||"Datum saknas")+'</strong></span><span><small>ANTAL REGISTRERADE PERIODER</small><strong>'+x.memberships.length+'</strong></span></div><div class="tenant-card-actions"><button type="button" class="card-edit-button member-open-person-button" data-open-tenant="'+x.t.id+'">Öppna personkort <span>→</span></button>'+(canManageRegister?'<button type="button" class="card-edit-button" data-edit-tenant="'+x.t.id+'">Redigera person</button>':'')+'</div></article>';
 }).join("");
 setHtml("#board-members-list",html||empty(q?"Inga medlemmar matchar sökningen.":"Inga medlemmar matchar filtreringen."));
}
async function loadBoardApartmentContracts(overlay,apartment){
 const host=overlay.querySelector("#apartment-contracts-host");if(!host)return;
 const historyIds=(apartment.previousTenants||[]).map(x=>x.tenancy_id).filter(Boolean);
 const parkingIds=(apartment.parkingAssignments||[]).map(x=>x.id).filter(Boolean);
 const parkingSpaceIds=(apartment.parkingAssignments||[]).map(x=>x.parking_space_id).filter(Boolean);
 const residentIds=(apartment.tenants||[]).map(x=>x.id).filter(Boolean);
 const tenancyIds=[...new Set([apartment.activeTenancy?.id,...historyIds].filter(Boolean))];
 const fields="id,object_type,object_id,tenant_id,tenancy_id,rental_lease_id,parking_assignment_id,document_type,title,original_filename,storage_path,document_date,valid_from,valid_to,record_status";
 const requests=[];
 if(tenancyIds.length)requests.push(db.from("contract_documents").select(fields).in("tenancy_id",tenancyIds));
 requests.push(db.from("contract_documents").select(fields).eq("object_type","apartment").eq("object_id",apartment.id));
 if(parkingIds.length)requests.push(db.from("contract_documents").select(fields).in("parking_assignment_id",parkingIds));
 if(parkingSpaceIds.length)requests.push(db.from("contract_documents").select(fields).eq("object_type","parking_space").in("object_id",parkingSpaceIds));
 if(residentIds.length)requests.push(db.from("contract_documents").select(fields).in("tenant_id",residentIds));
 const results=await Promise.all(requests),failed=results.find(x=>x.error);
 if(failed){host.innerHTML='<span class="detail-muted">Kontrakten kunde inte hämtas med din nuvarande behörighet.</span>';return;}
 const documents=[...new Map(results.flatMap(x=>x.data||[]).map(x=>[x.id,x])).values()];
 const currentDocs=documents.filter(doc=>(apartment.activeTenancy?.id&&doc.tenancy_id===apartment.activeTenancy.id)||(doc.tenant_id&&residentIds.includes(doc.tenant_id)&&!doc.tenancy_id)||(doc.object_type==="apartment"&&doc.object_id===apartment.id&&!doc.tenancy_id&&!doc.tenant_id)||(doc.parking_assignment_id&&parkingIds.includes(doc.parking_assignment_id))||(doc.object_type==="parking_space"&&parkingSpaceIds.includes(doc.object_id)&&!doc.parking_assignment_id&&!doc.tenancy_id&&!doc.tenant_id));
 const sameAgreement=(a,b)=>a.object_type===b.object_type&&a.object_id===b.object_id&&a.document_type===b.document_type;
 const visible=currentDocs.filter(doc=>doc.record_status!=="paper_seen"||!currentDocs.some(other=>other.id!==doc.id&&other.storage_path&&sameAgreement(doc,other)));
 const label=doc=>doc.record_status==="paper_seen"||!doc.storage_path?(doc.object_type==="parking_space"?"Parkeringsavtal · Analogt · Kontrollerat och godkänt":"Hyresavtal · Analogt · Kontrollerat och godkänt"):(doc.title||doc.original_filename||"Hyresavtal");
 const renderDoc=doc=>'<div class="linked-contract-row"><div class="linked-contract-main"><strong>'+esc(label(doc))+'</strong>'+(doc.valid_from?'<small>'+esc(new Date(doc.valid_from+"T12:00:00").toLocaleDateString("sv-SE"))+(doc.valid_to?' – '+esc(new Date(doc.valid_to+"T12:00:00").toLocaleDateString("sv-SE")):'')+'</small>':'')+'</div>'+(doc.storage_path?'<button type="button" class="linked-contract-open" data-contract-open="'+esc(doc.id)+'"><i data-lucide="file-text"></i><span>Visa PDF</span></button>':'<span class="detail-muted">Analogt avtal</span>')+'</div>';
 host.innerHTML=visible.length?'<div class="linked-contracts-list">'+visible.map(renderDoc).join("")+'</div>':'<p class="linked-contracts-empty">Kontrakt finns inte i digital form i systemet ännu.</p>';
 overlay.querySelectorAll("[data-previous-contracts]").forEach(row=>{
  const related=documents.filter(doc=>doc.tenancy_id===row.dataset.previousContracts);
  row.innerHTML=related.length?related.map(doc=>doc.storage_path?'<button type="button" class="previous-contract-link" data-contract-open="'+esc(doc.id)+'"><i data-lucide="file-text"></i><span>Visa PDF</span></button>':'<span class="previous-contract-paper">Tidigare hyresavtal · Analogt</span>').join(""):'<span class="detail-muted">Inget avtal kopplat.</span>';
 });
 overlay.querySelectorAll("[data-contract-open]").forEach(button=>button.addEventListener("click",async()=>{
  button.disabled=true;
  const result=await db.storage.from("contract-documents").createSignedUrl(documents.find(x=>x.id===button.dataset.contractOpen)?.storage_path||"",60);
  button.disabled=false;
  if(result.error||!result.data?.signedUrl){button.textContent="PDF kunde inte öppnas";return;}
  window.open(result.data.signedUrl,"_blank","noopener");
 }));
 window.lucide?.createIcons?.();
}
function openRegisterDetail(kind,id){
 const item=kind==="apartment"?state.apartments.find(x=>x.id===id):state.tenants.find(x=>x.id===id);
 if(!item)return;
 const today=new Date().toISOString().slice(0,10);
 const moneyLabel=value=>new Intl.NumberFormat("sv-SE",{style:"currency",currency:"SEK",maximumFractionDigits:0}).format(Number(value||0));
 let title="",body="",contractContext=null;
 if(kind==="apartment"){
  const terms=state.rentTerms.filter(x=>x.apartment_id===id).sort((a,b)=>String(b.valid_from||"").localeCompare(String(a.valid_from||"")));
  const currentTerm=terms.find(x=>(!x.valid_from||x.valid_from<=today)&&(!x.valid_to||x.valid_to>=today))||terms[0]||{};
  const occupancy=apartmentOccupancy(item),periods=occupancy.periods,residents=occupancy.occupants.map(x=>x.person);
  const parkingSpaces=new Map(state.parkingSpaces.map(x=>[x.id,x]));
  const parking=state.parkingAssignments.filter(p=>(!p.valid_from||p.valid_from<=today)&&(!p.valid_to||p.valid_to>=today)&&(p.apartment_id===id||(p.tenant_id&&occupancy.occupants.some(x=>x.person.id===p.tenant_id)))).map(p=>({...p,space:parkingSpaces.get(p.parking_space_id)||{}}));
  const rent=Number(currentTerm.ordinary_rent||0),discount=Number(currentTerm.discount_amount||0),parkingFee=parking.reduce((sum,p)=>sum+Number(p.monthly_fee||0),0);
  const parkingLabel=parking.map(p=>p.space?.parking_number?(({parking:"Parkeringsplats",garage:"Garageplats",carport:"Carportplats"}[p.space.space_type]||"Parkeringsplats")+" "+p.space.parking_number):"").filter(Boolean).join(", ");
  const status=occupancy.notice?"UPPSAGD":occupancy.plannedMoveOuts.length?"UTFYTT PLANERAD":residents.length?"UTHYRD":occupancy.future?"KOMMANDE INFLYTT":"LEDIG";
  const heroClass=occupancy.notice||occupancy.plannedMoveOuts.length?"status-notice":residents.length?"status-occupied":occupancy.future?"status-upcoming":"status-vacant";
  const date=value=>value?new Date(value+"T12:00:00").toLocaleDateString("sv-SE",{day:"numeric",month:"long",year:"numeric"}):"";
  const occupancyNotes=occupancy.notice?'<div class="portal-housing-status portal-housing-status-notice"><strong>Lägenheten är uppsagd</strong><span>Boendeperioden avslutas '+esc(occupancy.current?.end_date||"enligt registrerade utflyttningsdatum")+'.</span>'+(occupancy.vacantFrom?'<span>Lägenheten blir ledig från '+date(occupancy.vacantFrom)+'.</span>':'')+'</div>':occupancy.plannedMoveOuts.length?'<div class="portal-housing-status portal-housing-status-notice"><strong>Planerad utflytt</strong>'+occupancy.plannedMoveOuts.map(x=>'<span>'+esc(x.full_name)+' flyttar ut '+date(x.date)+'.</span>').join("")+(!occupancy.notice?'<span>Lägenheten är fortsatt uthyrd eftersom minst en person bor kvar.</span>':'')+'</div>':"";
  const specs=[item.area_sqm?item.area_sqm+" KVM":"",item.rooms?(Number(item.rooms)===1?"1 RUM MED KOKVRÅ":String(item.rooms).replace(".",",")+" RUM OCH KÖK"):"",item.floor!=null?(item.floor===0?"ENTRÉPLAN":"VÅN "+item.floor):""].filter(Boolean);
  const periodRows=periods.length?periods.map(p=>'<div class="detail-history-row"><strong>'+esc(p.start_date||"Startdatum saknas")+'</strong><span>'+esc(p.end_date?"Avslutas "+date(p.end_date):"Pågående")+'</span><p>'+esc(state.links.filter(l=>l.tenancy_id===p.id).map(l=>(state.tenants.find(t=>t.id===l.tenant_id)||{}).full_name).filter(Boolean).join(", "))+'</p></div>').join(""):empty("Inga boendeperioder registrerade.");
  const rentRows=terms.length?terms.slice(0,8).map(x=>'<div class="detail-history-row"><strong>'+moneyLabel(x.ordinary_rent)+'</strong><span>Gäller från '+esc(date(x.valid_from)||"Datum saknas")+(Number(x.discount_amount)>0?" · rabatt "+moneyLabel(x.discount_amount):"")+'</span></div>').join(""):empty("Inga hyresvillkor hittades.");
  const residentRows=residents.length?residents.map(x=>'<div class="detail-person"><strong>'+esc(x.full_name)+'</strong><small>Nuvarande boende</small></div>').join(""):empty("Ingen aktiv hyresgäst registrerad.");
  const previousRows=periods.filter(p=>p.end_date&&p.end_date<today).length?periods.filter(p=>p.end_date&&p.end_date<today).map(p=>'<div class="detail-history-row"><strong>'+esc(p.start_date||"Startdatum saknas")+' – '+esc(date(p.end_date))+'</strong><p>'+esc(state.links.filter(l=>l.tenancy_id===p.id).map(l=>(state.tenants.find(t=>t.id===l.tenant_id)||{}).full_name).filter(Boolean).join(", "))+'</p></div>').join(""):empty("Ingen tidigare boendeperiod registrerad.");
  title="Lägenhetskort";
  const pastPeriods=periods.filter(p=>p.end_date&&p.end_date<today);
  const previousTenants=pastPeriods.flatMap(p=>state.links.filter(l=>l.tenancy_id===p.id).map(l=>({full_name:(state.tenants.find(t=>t.id===l.tenant_id)||{}).full_name,tenancyStart:p.start_date,tenancyEnd:p.end_date,tenancy_id:p.id})).filter(x=>x.full_name));
  const sharedModel={
   apartment_number:item.apartment_number,street_address:item.street_address,postal_code:item.postal_code,city:item.city,
   area_sqm:item.area_sqm,rooms:item.rooms,floor:item.floor,
   tenants:residents.map(x=>({id:x.id,full_name:x.full_name,email:x.email,phone:x.phone})),previousTenants,
   rent:{ordinary_rent:rent,discount_amount:discount},parkingAssignments:parking,
   activeTenancy:occupancy.current,householdMoveOutPlanned:occupancy.notice,
   plannedMoveOuts:occupancy.plannedMoveOuts,futureTenancy:occupancy.future?{start_date:occupancy.future.start_date}:null,
   vacantFrom:occupancy.vacantFrom,website_published:false,available_from:null,website_description:"",
   storageUnits:state.storageUnits?.filter(x=>x.apartment_id===id)||[],notes:item.notes||""
  };

  const rentHistoryRows=terms.map((term,index)=>{
   const older=terms[index+1],amount=Number(term.ordinary_rent||0),change=older?amount-Number(older.ordinary_rent||0):null;
   const pct=older&&Number(older.ordinary_rent)?change/Number(older.ordinary_rent)*100:null;
   return '<tr><td>'+esc(date(term.valid_from))+'</td><td>'+moneyLabel(amount)+'</td><td>'+(change===null?'Startvärde':(change>=0?'+':'')+moneyLabel(change))+'</td><td>'+(pct===null?'—':(pct>=0?'+':'')+pct.toLocaleString('sv-SE',{maximumFractionDigits:2})+'%')+'</td></tr>';
  }).join('');
  const oldest=Number(terms[terms.length-1]?.ordinary_rent||0),latest=Number(terms[0]?.ordinary_rent||0),change=latest-oldest,pct=oldest?change/oldest*100:0;
  const rentHistoryHtml=terms.length?'<div class="rent-history-summary"><div><span>Förändring sedan första registreringen</span><strong>'+(change>=0?'+':'')+moneyLabel(change)+'</strong></div><div><span>Total utveckling</span><strong>'+(pct>=0?'+':'')+pct.toLocaleString('sv-SE',{maximumFractionDigits:2})+'%</strong></div><div><span>Registrerade hyresperioder</span><strong>'+terms.length+'</strong></div></div><div class="rent-table-wrap"><table class="rent-table"><thead><tr><th>Gäller från</th><th>Grundhyra</th><th>Förändring</th><th>Procent</th></tr></thead><tbody>'+rentHistoryRows+'</tbody></table></div><p class="rent-warning">Statistiken gäller endast grundhyran. Individuella rabatter och parkering ingår inte.</p>':'<div class="empty-state compact-empty"><p>Ingen hyreshistorik registrerad ännu.</p></div>';
  const cohabitantsHtml=(residents.length?residents.map(person=>'<article class="detail-person"><strong>'+esc(person.full_name)+'</strong><small>Nuvarande boende</small>'+(person.email?'<a href="mailto:'+encodeURIComponent(person.email)+'">'+esc(person.email)+'</a>':'')+(person.phone?'<a href="tel:'+encodeURIComponent(person.phone)+'">'+esc(person.phone)+'</a>':'')+'</article>').join(''):'<p class="detail-muted">Ingen aktiv hyresgäst registrerad.</p>')+'<div class="apartment-board-periods"><h4>Boendeperioder</h4>'+(periods.length?periods.map(period=>'<div class="detail-history-row"><strong>'+esc(date(period.start_date))+'</strong><span>'+esc(period.end_date?'Avslutas '+date(period.end_date):'Pågående')+'</span><p>'+esc(state.links.filter(l=>l.tenancy_id===period.id).map(l=>(state.tenants.find(t=>t.id===l.tenant_id)||{}).full_name).filter(Boolean).join(', '))+'</p></div>').join(''):'<p class="detail-muted">Inga boendeperioder registrerade.</p>')+'</div>';
  const contractHtml='<p class="detail-muted">Hämtar registrerade kontrakt…</p>';
  const systems=canManageKeys?state.lockSystems.filter(system=>system.apartment_id===id):[];
  const keysHtml=canManageKeys?(systems.length?systems.map(system=>{
   const items=state.keyItems.filter(key=>key.lock_system_id===system.id);
   return '<section class="apartment-key-group"><h4>'+esc(system.system_name)+'</h4>'+(items.length?items.map(key=>'<div class="detail-history-row"><strong>'+esc(key.item_type==='tag'?'Tagg':key.item_type==='code'?'Portkod':'Nyckel')+'</strong><span>'+esc(key.marking||'Märkning saknas')+'</span><small>'+esc(state.tenants.find(person=>person.id===key.tenant_id)?.full_name||'Ej personkopplad')+'</small></div>').join(''):'<p class="detail-muted">Inga nycklar eller taggar registrerade.</p>')+'</section>';
  }).join(''):'<p class="detail-muted">Inga nyckelsystem registrerade.</p>'):'<p class="detail-muted">Nyckeluppgifter visas endast för behöriga roller.</p>';
  sharedModel.website_published=Boolean(item.website_published);
  sharedModel.available_from=item.available_from||null;
  sharedModel.website_description=item.website_description||'';
  sharedModel.notes=item.notes||'';
  sharedModel.detailSlots={rentHistory:rentHistoryHtml,cohabitants:cohabitantsHtml,contracts:contractHtml,keys:keysHtml};
  contractContext={id,activeTenancy:occupancy.current,previousTenants,tenants:sharedModel.tenants,parkingAssignments:parking};
  body=window.HyresadminApartmentDetail.renderFull(sharedModel,{
   escapeHtml:esc,displaySwedishDate:value=>value?new Date(value+"T12:00:00").toLocaleDateString("sv-SE"): "",
   money:moneyLabel,hasPermission:permission=>permission==="apartments.manage"&&canManageRegister,storageTextForApartment:apartment=>(apartment.storageUnits||[]).map(unit=>({kallare:"Källare",matkallare:"Matkällare",vind:"Vind",annat:"Annat"}[unit.storage_type]||"Annat")+" "+unit.storage_number).join("; ")
  });
 }else{
  const links=state.links.filter(l=>l.tenant_id===id).map(l=>({...l,tenancy:state.tenancies.find(t=>t.id===l.tenancy_id)})).filter(x=>x.tenancy).sort((a,b)=>String(b.move_in_date||b.tenancy.start_date||"").localeCompare(String(a.move_in_date||a.tenancy.start_date||"")));
  const active=links.filter(x=>(!x.move_in_date||x.move_in_date<=today)&&(!x.move_out_date||x.move_out_date>=today)&&activeTenancy(x.tenancy));
  const member=state.memberships.filter(m=>m.tenant_id===id&&(!m.start_date||m.start_date<=today)&&(!m.end_date||m.end_date>=today));
  const age=personAge(item.birth_date),birthDate=item.birth_date?new Date(item.birth_date+"T12:00:00").toLocaleDateString("sv-SE"):"Ej registrerat";
  const isUpcoming=links.some(x=>(x.move_in_date||x.tenancy.start_date)>today),housingLabel=active.length?"Aktiv hyresgäst":isUpcoming?"Kommande inflytt":links.length?"Tidigare hyresgäst":"Personkort utan boendeperiod";
  title="Hyresgästkort";
  body='<div class="tenant-detail-hero"><div><span class="eyebrow">PERSONREGISTER</span><h2>'+esc(item.full_name)+(age!==null?' <span class="tenant-age">'+age+' år</span>':"")+'</h2><p class="person-detail-contact">'+(item.email?'<a href="mailto:'+encodeURIComponent(item.email)+'"><i data-lucide="mail"></i>'+esc(item.email)+'</a>':"")+(item.phone?'<a href="tel:'+encodeURIComponent(item.phone)+'"><i data-lucide="phone"></i>'+esc(item.phone)+'</a>':"")+(item.email||item.phone?"":"Kontaktuppgifter saknas")+'</p></div><div class="tenant-detail-badges"><span class="apartment-type '+(active.length?"status-occupied":isUpcoming?"status-upcoming":"status-history")+'">'+housingLabel+'</span>'+(member.length?'<span class="member-tag">MEDLEM</span>':"")+(canManageRegister?'<button type="button" class="board-edit-button" data-edit-tenant="'+id+'">Redigera person</button>':"")+'</div></div>'+
   '<div class="tenant-detail-grid"><section class="detail-panel"><h3>Personuppgifter</h3><div class="detail-facts"><div><small>ÅLDER</small><strong>'+(age!==null?age+" år":"Ej registrerad")+'</strong></div><div><small>FÖDELSEDATUM</small><strong>'+esc(birthDate)+'</strong></div><div><small>MEDLEMSKAP</small><strong>'+(member.length?'<span class="member-tag">MEDLEM</span>':'Ej medlem')+'</strong></div><div><small>E-POST</small><strong>'+(item.email?'<a href="mailto:'+encodeURIComponent(item.email)+'">'+esc(item.email)+'</a>':"Ej registrerad")+'</strong></div><div><small>TELEFON</small><strong>'+(item.phone?'<a href="tel:'+encodeURIComponent(item.phone)+'">'+esc(item.phone)+'</a>':"Ej registrerat")+'</strong></div></div></section><section class="detail-panel"><h3>Boendehistorik</h3>'+(links.length?links.map(x=>{const a=state.apartments.find(y=>y.id===x.tenancy.apartment_id)||{};return '<div class="detail-history-row"><strong>'+esc([a.street_address,a.apartment_number?"Lgh "+a.apartment_number:""].filter(Boolean).join(" · "))+'</strong><span>'+esc([x.move_in_date||x.tenancy.start_date,x.move_out_date||x.tenancy.end_date].filter(Boolean).join(" – ")||"Pågående")+'</span></div>';}).join(""):empty("Ingen boendehistorik hittades."))+'</section></div>';
 }
 const overlay=document.createElement("div");overlay.className="board-edit-overlay board-detail-overlay";
 overlay.innerHTML=kind==="apartment"?'<section class="board-edit-dialog board-detail-dialog board-apartment-detail-dialog" role="dialog" aria-modal="true"><button type="button" class="board-edit-close" aria-label="Stäng">×</button><div class="board-detail-content">'+body+'</div></section>':'<section class="board-edit-dialog board-detail-dialog" role="dialog" aria-modal="true"><button type="button" class="board-edit-close" aria-label="Stäng">×</button><span class="board-kicker">HYRESADMIN · REGISTER</span><h2>'+title+'</h2><div class="board-detail-content">'+body+'</div></section>';
 document.body.appendChild(overlay);
 if(contractContext)loadBoardApartmentContracts(overlay,contractContext);
 const rentToggle=overlay.querySelector("#toggle-apartment-rent-history"),rentHost=overlay.querySelector("#apartment-rent-history-content");
 rentToggle?.addEventListener("click",()=>{const show=rentHost.hidden;rentHost.hidden=!show;rentToggle.textContent=show?"Dölj hyreshistorik":"Visa hyreshistorik";rentToggle.setAttribute("aria-expanded",String(show));});
 const close=()=>overlay.remove();
 overlay.querySelector(".board-edit-close").addEventListener("click",close);
 if(kind==="apartment"&&canManageRegister){
  const editButton=overlay.querySelector("#toggle-apartment-info-edit"),editPanel=overlay.querySelector("#apartment-info-edit");
  editButton?.addEventListener("click",()=>{editPanel.hidden=false;editButton.setAttribute("aria-expanded","true");editPanel.scrollIntoView({behavior:"smooth",block:"nearest"});});
  overlay.querySelector("#close-apartment-info-edit")?.addEventListener("click",()=>{editPanel.hidden=true;editButton?.setAttribute("aria-expanded","false");});
  overlay.querySelector("#apartment-info-form")?.addEventListener("submit",async event=>{
   event.preventDefault();const form=event.currentTarget,button=form.querySelector('button[type="submit"]'),feedback=overlay.querySelector("#apartment-info-feedback"),values=new FormData(form);
   button.disabled=true;feedback.textContent="Sparar…";
   const payload={street_address:String(values.get("street_address")||"").trim()||null,postal_code:String(values.get("postal_code")||"").trim()||null,city:String(values.get("city")||"").trim()||null,area_sqm:String(values.get("area_sqm")||"").trim()?Number(String(values.get("area_sqm")).replace(",",".")):null,rooms:String(values.get("rooms")||"").trim()?Number(String(values.get("rooms")).replace(",",".")):null,floor:String(values.get("floor")||"").trim()!==""?Number(values.get("floor")):null,notes:String(values.get("notes")||"").trim()||null};
   const result=await db.from("apartments").update(payload).eq("id",id);
   if(result.error){feedback.textContent="Uppgifterna kunde inte sparas: "+result.error.message;button.disabled=false;return;}
   feedback.textContent="Sparat.";await load();close();openRegisterDetail("apartment",id);
  });
  overlay.querySelector("#housing-publish-form")?.addEventListener("submit",async event=>{
   event.preventDefault();const form=event.currentTarget,button=form.querySelector('button[type="submit"]'),feedback=overlay.querySelector("#housing-publish-feedback"),values=new FormData(form);
   button.disabled=true;feedback.textContent="Sparar…";
   const result=await db.from("apartments").update({website_published:values.get("website_published")==="on",available_from:String(values.get("available_from")||"")||null,website_description:String(values.get("website_description")||"").trim()||null}).eq("id",id);
   if(result.error){feedback.textContent="Publiceringen kunde inte sparas: "+result.error.message;button.disabled=false;return;}
   feedback.textContent="Sparat.";await load();close();openRegisterDetail("apartment",id);
  });
 }
 const apartmentBack=overlay.querySelector("#board-apartment-detail-back, #back-to-apartments");if(apartmentBack)apartmentBack.addEventListener("click",close);
 overlay.addEventListener("click",e=>{if(e.target===overlay)close();});
}
function renderArvodes(){
 const labels={board_fee:"Årsarvode",board_meeting:"Styrelsemöte",property_work_hour:"Arbete i fastigheten",expense_reimbursement:"Kostnadsersättning",property_work_fixed:"Fastighetsarbete",representation:"Representation",other:"Övrigt"};
 const html=state.arvodes.map(x=>'<article class="board-data-row"><div><strong>'+esc(x.title)+'</strong><small>'+esc([new Date(x.entry_date+"T12:00:00").toLocaleDateString("sv-SE"),labels[x.category_key]||x.category_key,x.description].filter(Boolean).join(" · "))+'</small></div><span>'+esc(money(x.gross_amount))+' brutto · '+esc(x.status==="draft"?"Utkast":x.status==="approved"?"Attesterat":x.status==="paid"?"Utbetalt":"Makulerat")+'</span>'+(x.status==="draft"?'<button type="button" class="board-edit-button" data-edit-arvode="'+x.id+'">Redigera utkast</button>':'')+'</article>').join("");
 setHtml("#board-arvodes-list",html||empty("Du har inga registrerade arvodesposter ännu."));
}
function showBoardPage(page){
 // Stäng alltid mobilmenyn när en portalvy väljs.
 const sidebar=document.querySelector("#board-sidebar");
 const backdrop=document.querySelector("#board-mobile-menu-backdrop");
 const toggle=document.querySelector("#board-mobile-menu-toggle");
 sidebar?.classList.remove("mobile-open","is-open");
 backdrop?.setAttribute("hidden","");
 toggle?.setAttribute("aria-expanded","false");
 document.body.classList.remove("board-menu-open");

 const allowed=["oversikt","nycklar","lagenheter","hyresgaster","medlemmar","arvoden","styrelseinfo","anslag","bostadskö","utveckling"];
 if(!allowed.includes(page))page="oversikt";
 if(["lagenheter","hyresgaster","medlemmar"].includes(page)&&!canManageRegister)page="oversikt";
 if(page==="nycklar"&&!canManageKeys)page="oversikt";
 const overview=page==="oversikt";
 ["#board-overview-welcome","#board-overview-heading","#register"].forEach(sel=>{const el=$(sel);if(el)el.hidden=!overview;});
 document.querySelectorAll("[data-board-panel]").forEach(el=>{el.hidden=el.dataset.boardPanel!==page;});
 document.querySelectorAll("[data-board-page]").forEach(el=>{const active=el.dataset.boardPage===page;el.classList.toggle("active",active);if(active)el.setAttribute("aria-current","page");else el.removeAttribute("aria-current");});
 const titles={oversikt:"Styrelsens arbetsyta",nycklar:"Nyckelregister",lagenheter:"Lägenhetsregister",hyresgaster:"Hyresgästregister",medlemmar:"Medlemsregister",arvoden:"Mina arvodeskort",styrelseinfo:"Styrelseinformation",anslag:"Anslag och information","bostadskö":"Bostadskö",utveckling:"Utvecklingsplan"};
 const heading=document.querySelector(".board-topbar h1");if(heading)heading.textContent=titles[page]||titles.oversikt;
 if(page!=="oversikt")history.replaceState(null,"","#"+page);else history.replaceState(null,"",location.pathname);
 window.lucide?.createIcons?.();
 // Flytta användaren till sidans början så rubriken och den nya vyn syns direkt.
 window.scrollTo({top:0,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
}
function money(v){return new Intl.NumberFormat("sv-SE",{style:"currency",currency:"SEK",maximumFractionDigits:2}).format(Number(v||0));}
function resetArvodeForm(){
 const f=$("#board-arvode-form");if(!f)return;f.reset();f.elements.namedItem("id").value="";f.elements.namedItem("entry_date").value=new Date().toISOString().slice(0,10);f.elements.namedItem("quantity").value="1";f.elements.namedItem("unit_label").value="st";f.elements.namedItem("unit_amount").value="0";f.elements.namedItem("tax_rate").value="30";$("#board-arvode-save").textContent="Spara som utkast";$("#board-arvode-cancel").hidden=true;calcArvode();
}
function calcArvode(){
 const f=$("#board-arvode-form");if(!f)return;const d=new FormData(f),gross=Number(d.get("quantity")||0)*Number(d.get("unit_amount")||0),tax=Math.round(gross*Number(d.get("tax_rate")||0))/100,net=gross-tax;
 $("#board-arvode-calculation").textContent="Brutto "+money(gross)+" · Skatt "+money(tax)+" · Att utbetala "+money(net);
}
function editArvode(id){
 const x=state.arvodes.find(v=>v.id===id);if(!x||x.status!=="draft")return;const f=$("#board-arvode-form");
 ["id","entry_date","category_key","title","description","quantity","unit_label","unit_amount","tax_rate"].forEach(k=>{if(f.elements.namedItem(k))f.elements.namedItem(k).value=x[k]??"";});
 $("#board-arvode-save").textContent="Spara ändringar";$("#board-arvode-cancel").hidden=false;calcArvode();f.scrollIntoView({behavior:"smooth",block:"center"});
}
function renderDevelopmentIdeas(){
 const statusLabels={idea:"Ny idé",planned:"Att planera",in_progress:"Pågående",done:"Färdigt",parked:"Parkerad"};
 const priorityLabels={low:"Låg prioritet",normal:"Normal prioritet",high:"Hög prioritet"};
 const list=state.ideas||[];
 const order={in_progress:0,planned:1,idea:2,parked:3,done:4};
 list.sort((a,b)=>(order[a.status]??9)-(order[b.status]??9)||({high:0,normal:1,low:2}[a.priority]??1)-({high:0,normal:1,low:2}[b.priority]??1)||String(b.created_at||"").localeCompare(String(a.created_at||"")));
 setHtml("#board-development-list",list.length?list.map(x=>'<article class="board-idea-card"><div class="board-idea-top"><div><span class="board-kicker">'+esc(x.area||"Övrigt")+'</span><h3>'+esc(x.title)+'</h3></div><span class="board-idea-priority priority-'+esc(x.priority)+'">'+esc(priorityLabels[x.priority]||"Normal prioritet")+'</span></div><p>'+esc(x.description||"Ingen beskrivning ännu.")+'</p>'+(x.source_context?'<small class="board-idea-source">'+esc(x.source_context)+'</small>':"")+'<div class="board-idea-controls"><label>Status<select data-idea-status="'+esc(x.id)+'">'+Object.entries(statusLabels).map(([v,l])=>'<option value="'+v+'" '+(x.status===v?"selected":"")+'>'+l+'</option>').join("")+'</select></label><span>Uppdaterad '+new Date(x.updated_at||x.created_at).toLocaleDateString("sv-SE")+'</span><button type="button" class="board-idea-delete" data-idea-delete="'+esc(x.id)+'" aria-label="Ta bort idé">Ta bort</button></div>'+(x.notes?'<div class="board-idea-notes"><strong>Arbetsanteckningar</strong><p>'+esc(x.notes)+'</p></div>':"")+'</article>').join(""):empty("Inga utvecklingspunkter ännu. Lägg in nästa sak vi kommer överens om att bygga."));
 const count=$("#board-development-count");if(count)count.textContent=list.length+" sparade punkter · "+list.filter(x=>x.status!=="done"&&x.status!=="parked").length+" återstår";
}
function renderBoard(){
 setHtml("#board-assignments-list",state.board.length?state.board.map(x=>row(x.position_title,(state.tenants.find(t=>t.id===x.tenant_id)||{}).full_name||"Styrelseuppdrag",[x.start_date,x.end_date?"t.o.m. "+x.end_date:"Pågående"].filter(Boolean).join(" · "))).join(""):empty("Inga aktiva styrelseuppdrag kunde visas."));
 setHtml("#board-notices-list",state.notices.length?state.notices.map(x=>row(x.title,x.body,new Date(x.created_at).toLocaleDateString("sv-SE"))).join(""):empty("Inga styrelsemeddelanden ännu."));
 setHtml("#board-documents-list",state.documents.length?state.documents.map(x=>'<article class="board-data-row"><div><strong>'+esc(x.title||x.file_name)+'</strong><small>'+esc(x.description||x.category||x.file_name||"")+'</small></div><button type="button" class="board-edit-button" data-open-board-doc="'+esc(x.id)+'">Öppna fil</button></article>').join(""):empty("Inga styrelsedokument kunde visas."));
 setHtml("#board-entrance-list",state.entrance.length?state.entrance.map(x=>'<article class="board-data-row"><div><strong>'+esc(x.display_name||x.street_address)+'</strong><small>'+esc([x.street_address,x.display_apartment_number||x.apartment_number,x.floor_label].filter(Boolean).join(" · "))+'</small></div><span>'+esc(x.is_active?"Aktiv":"Inaktiv")+'</span>'+(canManageRegister?'<button type="button" class="board-edit-button" data-edit-entrance="'+x.id+'">Redigera</button>':'')+'</article>').join(""):empty("Inga entrétavleposter kunde visas."));
 setHtml("#board-notice-library",state.library.length?state.library.map(x=>row(x.title||x.notice_heading,x.organization_name||"Gemensam anslagsmall",new Date(x.updated_at||x.created_at).toLocaleDateString("sv-SE"))).join(""):empty("Inga gemensamma anslagsmallar hittades."));
 renderDevelopmentIdeas();
 document.querySelectorAll(".board-person-select").forEach(select=>{const keep=select.value;select.innerHTML='<option value="">Välj person…</option>'+state.tenants.slice().sort((a,b)=>String(a.full_name||"").localeCompare(String(b.full_name||""),"sv-SE")).map(t=>'<option value="'+t.id+'">'+esc(t.full_name)+'</option>').join("");if(keep)select.value=keep;});
 document.querySelectorAll(".board-apartment-select").forEach(select=>{const keep=select.value;select.innerHTML='<option value="">Välj lägenhet…</option>'+state.apartments.slice().sort((a,b)=>String(a.street_address||"").localeCompare(String(b.street_address||""),"sv-SE")).map(a=>'<option value="'+a.id+'">Lgh '+esc(a.apartment_number)+' · '+esc(a.street_address)+'</option>').join("");if(keep)select.value=keep;});
 ["#board-person-form","#board-membership-form","#board-tenancy-form","#board-apartment-form"].forEach(sel=>{const form=$(sel);if(form)form.hidden=!canManageRegister;});
 const entranceForm=$("#board-entrance-form");if(entranceForm){entranceForm.hidden=!canManageRegister;const select=entranceForm.elements.namedItem("apartment_id");select.innerHTML='<option value="">Välj lägenhet…</option>'+state.apartments.map(a=>'<option value="'+a.id+'">Lgh '+esc(a.apartment_number)+' · '+esc(a.street_address)+'</option>').join("");}
}
async function load(){
 const user=(await db.auth.getUser()).data.user;currentUserId=user?.id||null;
 if(user){
  const link=await db.from("association_account_links").select("tenant_id,tenant:tenants(full_name)").eq("user_id",user.id).maybeSingle();
  currentTenantId=link.data?.tenant_id||null;
  const person=link.data?.tenant?.full_name?.trim().toLocaleLowerCase("sv-SE");
  const roles=await db.from("user_roles").select("role").eq("user_id",user.id).eq("is_active",true);
  const associationRoles=await db.from("association_user_roles").select("role").eq("user_id",user.id).eq("is_active",true);
  const isMaster=!roles.error&&(roles.data||[]).some(x=>x.role==="master");
  canViewRegister=isMaster||(!associationRoles.error&&(associationRoles.data||[]).some(x=>["board","master","association_admin"].includes(x.role)));
  canManageRegister=isMaster||["johanna granholm","thomas andreason","stefan nemeth"].includes(person);
  canManageKeys=isMaster||["johanna granholm","carina johansson","thomas andreason","stefan nemeth"].includes(person);
 }
 $("#lagenheter").hidden=!canViewRegister;document.querySelector('[data-board-page="lagenheter"]')?.toggleAttribute("hidden",!canViewRegister);$("#nycklar").hidden=!canManageKeys;document.querySelector('[data-board-page="nycklar"]')?.toggleAttribute("hidden",!canManageKeys);
 $("#hyresgaster").hidden=!canManageRegister;$("#medlemmar").hidden=!canManageRegister;document.querySelector('[data-board-page="medlemmar"]')?.toggleAttribute("hidden",!canManageRegister);
 const tasks=[
 safeQuery(canViewRegister?db.from("apartments").select("id,apartment_number,apartment_type,street_address,postal_code,city,is_active,area_sqm,rooms,floor,notes,website_published,available_from,website_description").order("street_address").order("apartment_number"):db.rpc("get_key_register_apartment_labels"),"#board-apartments-list","Lägenhetsregistret"),
 safeQuery(db.from("tenants").select("id,full_name,email,phone,birth_date").order("full_name"),"#board-tenants-list","Hyresgästregistret"),
 safeQuery(db.from("tenancies").select("id,apartment_id,start_date,end_date").order("start_date",{ascending:false}),"#board-apartments-list","Boendeperioder"),
 safeQuery(db.from("tenancy_tenants").select("tenancy_id,tenant_id,is_primary_contact,move_in_date,move_out_date"),"#board-apartments-list","Boendekopplingar"),
  safeQuery(db.from("memberships").select("tenant_id,start_date,end_date"),"#board-tenants-list","Medlemskap"),
  safeQuery(db.from("rent_terms").select("apartment_id,valid_from,valid_to,ordinary_rent,discount_amount").order("valid_from",{ascending:false}),"#board-apartments-list","Hyresvillkor"),
 safeQuery(db.from("parking_assignments").select("id,tenant_id,apartment_id,parking_space_id,monthly_fee,valid_from,valid_to"),"#board-apartments-list","Parkeringskopplingar"),
 safeQuery(db.from("parking_spaces").select("id,parking_number,space_type"),"#board-apartments-list","Parkeringsplatser"),
 safeQuery(db.from("apartment_storage_units").select("id,apartment_id,storage_type,storage_number,notes,building_address"),"#board-apartments-list","Förrådsregister"),
 safeQuery(db.from("apartment_keys").select("id,apartment_id,key_number").order("key_number"),"#board-keys-list","Lägenhetsnycklar"),
 safeQuery(db.from("apartment_key_items").select("id,lock_system_id,item_type,marking,tenant_id,issued_at").order("marking"),"#board-keys-list","Nyckelmärkningar"),
 safeQuery(db.from("apartment_lock_systems").select("id,apartment_id,system_name").order("system_name"),"#board-keys-list","Låssystem"),
 safeQuery(db.from("loose_key_items").select("id,lock_system,marking,holder_name,company_name,location_description,status,issued_at").order("marking"),"#board-keys-list","Fristående nycklar"),
 safeQuery(db.from("board_assignments").select("id,tenant_id,position_title,start_date,end_date").lte("start_date",new Date().toISOString().slice(0,10)).or("end_date.is.null,end_date.gte."+new Date().toISOString().slice(0,10)).order("position_title"),"#board-assignments-list","Styrelseuppdrag"),
 safeQuery(db.from("board_notices").select("id,title,body,created_at").order("created_at",{ascending:false}),"#board-notices-list","Styrelsemeddelanden"),
 safeQuery(db.from("board_documents").select("id,title,category,description,file_name,storage_path,created_at").order("created_at",{ascending:false}),"#board-documents-list","Styrelsedokument"),
 safeQuery(db.from("general_notice_library").select("id,title,organization_name,notice_heading,created_at,updated_at").order("updated_at",{ascending:false}),"#board-notice-library","Anslagsbibliotek"),
 safeQuery(db.from("entrance_board_entries").select("id,apartment_id,street_address,apartment_number,display_name,description,floor_label,display_apartment_number,is_active,sort_order,valid_from,valid_to").order("street_address").order("sort_order"),"#board-notice-library","Entrétavlor"),
 safeQuery(db.from("arvode_entries").select("id,entry_date,category_key,title,description,quantity,unit_label,unit_amount,gross_amount,tax_rate,tax_amount,net_amount,status,created_at").order("entry_date",{ascending:false}),"#board-arvodes-list","Dina arvodeskort"),
 safeQuery(db.from("board_development_ideas").select("id,title,description,area,priority,status,source_context,notes,proposed_by,created_at,updated_at").order("created_at",{ascending:false}),"#board-development-list","Utvecklingsplan")
 ];
 const result=await Promise.all(tasks);
 canViewTenancyInfo=Array.isArray(result[2])&&Array.isArray(result[3]);
 [state.apartments,state.tenants,state.tenancies,state.links,state.memberships,state.rentTerms,state.parkingAssignments,state.parkingSpaces,state.storageUnits,state.keys,state.keyItems,state.lockSystems,state.looseKeys,state.board,state.notices,state.documents,state.library,state.entrance,state.arvodes,state.ideas]=result.map(x=>x||[]);
 
 renderStats();if(!canManageRegister){$("#board-stat-tenants").textContent="–";}if(!canManageKeys){$("#board-stat-keys").textContent="–";}else{renderKeys();}renderApartments();renderTenants();renderMembers();renderBoard();renderArvodes();renderDevelopmentIdeas();
}
function resetEntranceForm(){
 const f=$("#board-entrance-form");if(!f)return;f.reset();f.elements.namedItem("id").value="";f.elements.namedItem("sort_order").value="0";f.elements.namedItem("valid_from").value=new Date().toISOString().slice(0,10);f.elements.namedItem("is_active").checked=true;$("#board-entrance-save").textContent="Spara entrétavla";$("#board-entrance-cancel").hidden=true;
}
function editEntrance(id){
 const x=state.entrance.find(v=>v.id===id);if(!x||!canManageRegister)return;const f=$("#board-entrance-form");
 ["id","apartment_id","display_name","description","floor_label","display_apartment_number","sort_order","valid_from","valid_to"].forEach(k=>{if(f.elements.namedItem(k))f.elements.namedItem(k).value=x[k]??"";});
 f.elements.namedItem("is_active").checked=Boolean(x.is_active);$("#board-entrance-save").textContent="Spara ändringar";$("#board-entrance-cancel").hidden=false;f.hidden=false;f.scrollIntoView({behavior:"smooth",block:"center"});
}
function openEdit(kind,id){
 const item=kind==="apartment"?state.apartments.find(x=>x.id===id):state.tenants.find(x=>x.id===id);
 if(!item||!canManageRegister)return;
 const fields=kind==="apartment"?[
  ["street_address","Adress","text"],["apartment_number","Lägenhetsnummer","text"],["postal_code","Postnummer","text"],["city","Ort","text"],["area_sqm","Yta (m²)","number"],["rooms","Antal rum","number"],["floor","Våningsplan","number"]
 ]:[["full_name","Namn","text"],["email","E-post","email"],["phone","Telefon","tel"],["birth_date","Födelsedatum","date"]];
 const overlay=document.createElement("div");overlay.className="board-edit-overlay";
 overlay.innerHTML='<section class="board-edit-dialog" role="dialog" aria-modal="true"><button type="button" class="board-edit-close" aria-label="Stäng">×</button><span class="board-kicker">REGISTER</span><h2>'+(kind==="apartment"?"Redigera lägenhet":"Redigera hyresgäst")+'</h2><form id="board-edit-form">'+fields.map(f=>'<label>'+f[1]+'<input name="'+f[0]+'" type="'+f[2]+'" value="'+esc(item[f[0]]??"")+'"></label>').join("")+'<div class="board-edit-actions"><button type="button" class="board-edit-cancel">Avbryt</button><button type="submit" class="board-edit-save">Spara ändringar</button></div><p class="board-edit-feedback" role="status"></p></form></section>';
 document.body.appendChild(overlay);
 const close=()=>overlay.remove();
 overlay.querySelector(".board-edit-close").addEventListener("click",close);
 overlay.querySelector(".board-edit-cancel").addEventListener("click",close);
 overlay.addEventListener("click",e=>{if(e.target===overlay)close();});
 overlay.querySelector("form").addEventListener("submit",async e=>{
  e.preventDefault();const button=overlay.querySelector(".board-edit-save"),feedback=overlay.querySelector(".board-edit-feedback");button.disabled=true;feedback.textContent="Sparar…";
  const data=Object.fromEntries(new FormData(e.currentTarget).entries());
  if(kind==="apartment"){["area_sqm","rooms","floor"].forEach(k=>{data[k]=data[k]===""?null:Number(data[k]);});}
  const result=await db.from(kind==="apartment"?"apartments":"tenants").update(data).eq("id",id);
  if(result.error){feedback.textContent="Kunde inte spara: "+result.error.message;button.disabled=false;return;}
  feedback.textContent="Sparat.";await load();setTimeout(close,450);
 });
}
document.addEventListener("click",e=>{
 const openApartment=e.target.closest("[data-open-apartment]"),openTenant=e.target.closest("[data-open-tenant]"),apartment=e.target.closest("[data-edit-apartment]"),tenant=e.target.closest("[data-edit-tenant]"),arvode=e.target.closest("[data-edit-arvode]"),entrance=e.target.closest("[data-edit-entrance]");
 if(openApartment&&!e.target.closest("[data-edit-apartment]"))openRegisterDetail("apartment",openApartment.dataset.openApartment);
 if(openTenant&&!e.target.closest("[data-edit-tenant],a"))openRegisterDetail("tenant",openTenant.dataset.openTenant);
 if(apartment)openEdit("apartment",apartment.dataset.editApartment);
 if(tenant)openEdit("tenant",tenant.dataset.editTenant);
 if(arvode)editArvode(arvode.dataset.editArvode);
 if(entrance)editEntrance(entrance.dataset.editEntrance);
});
document.addEventListener("click",async e=>{
 const button=e.target.closest("[data-open-board-doc]");if(!button)return;
 const doc=state.documents.find(x=>x.id===button.dataset.openBoardDoc);if(!doc?.storage_path)return;
 const tab=window.open("about:blank","_blank");
 button.disabled=true;button.textContent="Öppnar…";
 const signed=await db.storage.from("board-documents").createSignedUrl(doc.storage_path,90);
 button.disabled=false;button.textContent="Öppna fil";
 if(signed.error){tab?.close();alert("Kunde inte öppna dokumentet: "+signed.error.message);return;}
 if(tab)tab.location=signed.data.signedUrl;else window.location.assign(signed.data.signedUrl);
});

document.addEventListener("keydown",e=>{
 if(e.key!=="Enter"&&e.key!==" ")return;
 const card=e.target.closest(".board-apartment-card,.board-tenant-card");
 if(!card||e.target!==card)return;
 e.preventDefault();
 if(card.matches(".board-apartment-card"))openRegisterDetail("apartment",card.dataset.openApartment);
 else openRegisterDetail("tenant",card.dataset.openTenant);
});
document.addEventListener("DOMContentLoaded",()=>{
 if(!db)return;
 document.querySelectorAll("[data-board-page]").forEach(link=>link.addEventListener("click",e=>{e.preventDefault();showBoardPage(link.dataset.boardPage);}));
 resetArvodeForm();
 $("#board-arvode-cancel")?.addEventListener("click",resetArvodeForm);
 resetEntranceForm();
 $("#board-entrance-cancel")?.addEventListener("click",resetEntranceForm);
 $("#board-entrance-form")?.addEventListener("submit",async e=>{
  e.preventDefault();const f=e.currentTarget,d=new FormData(f),button=$("#board-entrance-save"),feedback=$("#board-entrance-feedback"),apartment=state.apartments.find(a=>a.id===d.get("apartment_id"));
  if(!canManageRegister||!apartment){feedback.textContent="Välj en lägenhet och kontrollera behörigheten.";return;}
  const payload={apartment_id:apartment.id,street_address:apartment.street_address,apartment_number:apartment.apartment_number,display_name:String(d.get("display_name")||"").trim()||([apartment.street_address,apartment.apartment_number?"Lgh "+apartment.apartment_number:""].filter(Boolean).join(" · ")),description:String(d.get("description")||"").trim()||null,floor_label:String(d.get("floor_label")||"").trim()||null,display_apartment_number:String(d.get("display_apartment_number")||"").trim()||null,sort_order:Number(d.get("sort_order")||0),valid_from:d.get("valid_from")||null,valid_to:d.get("valid_to")||null,is_active:f.elements.namedItem("is_active").checked,updated_at:new Date().toISOString()};
  button.disabled=true;feedback.textContent="Sparar…";const id=String(d.get("id")||"");
  const result=id?await db.from("entrance_board_entries").update(payload).eq("id",id):await db.from("entrance_board_entries").insert({...payload,created_by:currentUserId});
  if(result.error){feedback.textContent="Kunde inte spara: "+result.error.message;button.disabled=false;return;}
  feedback.textContent="Entrétavlan är uppdaterad.";button.disabled=false;resetEntranceForm();await load();
 });
 $("#board-apartment-form")?.addEventListener("submit",async e=>{
  e.preventDefault();const f=e.currentTarget,d=new FormData(f),button=$("#board-apartment-save"),feedback=$("#board-apartment-feedback");
  if(!canManageRegister){feedback.textContent="Du saknar behörighet att skapa lägenheter.";return;}
  const apartment_number=String(d.get("apartment_number")||"").trim();if(!apartment_number){feedback.textContent="Ange lägenhetsnummer.";return;}
  const numeric=k=>String(d.get(k)||"").trim()?Number(String(d.get(k)).replace(",",".")):null;
  const payload={apartment_number,apartment_type:String(d.get("apartment_type")||"standard"),street_address:String(d.get("street_address")||"").trim()||null,postal_code:String(d.get("postal_code")||"").trim()||null,city:String(d.get("city")||"").trim()||null,area_sqm:numeric("area_sqm"),rooms:numeric("rooms"),floor:numeric("floor"),notes:String(d.get("notes")||"").trim()||null,is_active:true};
  button.disabled=true;feedback.textContent="Sparar lägenhet…";const result=await db.from("apartments").insert(payload);button.disabled=false;
  if(result.error){feedback.textContent=result.error.code==="23505"?"Det lägenhetsnumret finns redan.":"Lägenheten kunde inte sparas: "+result.error.message;return;}
  f.reset();feedback.textContent="Lägenheten är skapad.";await load();
 });
 $("#board-person-form")?.addEventListener("submit",async e=>{
  e.preventDefault();const f=e.currentTarget,d=new FormData(f),button=$("#board-person-save"),feedback=$("#board-person-feedback");
  if(!canManageRegister){feedback.textContent="Du saknar behörighet att skapa personkort.";return;}
  const full_name=String(d.get("full_name")||"").trim();if(full_name.length<2){feedback.textContent="Ange personens fullständiga namn.";return;}
  button.disabled=true;feedback.textContent="Skapar personkort…";
  const result=await db.from("tenants").insert({full_name,email:String(d.get("email")||"").trim()||null,phone:String(d.get("phone")||"").trim()||null,birth_date:d.get("birth_date")||null,notes:String(d.get("notes")||"").trim()||null}).select("id").single();
  button.disabled=false;if(result.error){feedback.textContent="Personkortet kunde inte skapas: "+result.error.message;return;}
  f.reset();feedback.textContent="Personkortet är skapat. Du kan nu koppla medlemskap eller boendeperiod.";await load();
 });
 $("#board-membership-form")?.addEventListener("submit",async e=>{
  e.preventDefault();const f=e.currentTarget,d=new FormData(f),button=$("#board-membership-save"),feedback=$("#board-membership-feedback");
  if(!canManageRegister){feedback.textContent="Du saknar behörighet att registrera medlemskap.";return;}
  const tenant_id=String(d.get("tenant_id")||""),start_date=String(d.get("start_date")||"");
  if(!tenant_id||!start_date){feedback.textContent="Välj person och startdatum.";return;}
  button.disabled=true;feedback.textContent="Registrerar medlemskap…";
  const result=await db.from("memberships").insert({tenant_id,start_date,end_date:d.get("end_date")||null,membership_number:String(d.get("membership_number")||"").trim()||null,notes:String(d.get("notes")||"").trim()||null,created_by:currentUserId});
  button.disabled=false;if(result.error){feedback.textContent="Medlemskapet kunde inte registreras: "+result.error.message;return;}
  f.reset();feedback.textContent="Medlemskapet är registrerat.";await load();
 });
 $("#board-tenancy-form")?.addEventListener("submit",async e=>{
  e.preventDefault();const f=e.currentTarget,d=new FormData(f),button=$("#board-tenancy-save"),feedback=$("#board-tenancy-feedback");
  if(!canManageRegister){feedback.textContent="Du saknar behörighet att registrera boendeperioder.";return;}
  const apartment_id=String(d.get("apartment_id")||""),tenant_id=String(d.get("tenant_id")||""),start_date=String(d.get("start_date")||"");
  if(!apartment_id||!tenant_id||!start_date){feedback.textContent="Välj lägenhet, person och inflyttningsdatum.";return;}
  button.disabled=true;feedback.textContent="Skapar boendeperiod…";
  const tenancy=await db.from("tenancies").insert({apartment_id,start_date,end_date:d.get("end_date")||null,notes:String(d.get("notes")||"").trim()||null}).select("id").single();
  if(tenancy.error){button.disabled=false;feedback.textContent="Boendeperioden kunde inte skapas: "+tenancy.error.message;return;}
  const linked=await db.from("tenancy_tenants").insert({tenancy_id:tenancy.data.id,tenant_id,is_primary_contact:true,move_in_date:start_date,move_out_date:d.get("end_date")||null});
  if(linked.error){await db.from("tenancies").delete().eq("id",tenancy.data.id);button.disabled=false;feedback.textContent="Personkopplingen misslyckades; boendeperioden återställdes. "+linked.error.message;return;}
  const second=String(d.get("tenant_id_2")||"");
  if(second&&second!==tenant_id){
   const extra=await db.from("tenancy_tenants").insert({tenancy_id:tenancy.data.id,tenant_id:second,is_primary_contact:false,move_in_date:start_date,move_out_date:d.get("end_date")||null});
   if(extra.error){button.disabled=false;feedback.textContent="Boendeperioden skapades men den andra boende kunde inte kopplas: "+extra.error.message;await load();return;}
  }
  button.disabled=false;f.reset();feedback.textContent="Boendeperioden och personkopplingen är sparade.";await load();
 });
 $("#board-arvode-form")?.addEventListener("input",calcArvode);
 $("#board-arvode-form")?.addEventListener("submit",async e=>{
  e.preventDefault();const f=e.currentTarget,d=new FormData(f),feedback=$("#board-arvode-feedback"),button=$("#board-arvode-save");
  if(!currentUserId||!currentTenantId){feedback.textContent="Kontot saknar koppling till ett personregister.";return;}
  const date=String(d.get("entry_date")),quantity=Number(d.get("quantity")),unitAmount=Number(d.get("unit_amount")),rate=Number(d.get("tax_rate")),gross=quantity*unitAmount,tax=Math.round(gross*rate)/100;
  const payload={tenant_id:currentTenantId,recipient_id:null,created_by:currentUserId,entry_date:date,year:Number(date.slice(0,4)),category_key:d.get("category_key"),title:String(d.get("title")).trim(),description:String(d.get("description")||"").trim()||null,quantity,unit_label:String(d.get("unit_label")||"st"),unit_amount:unitAmount,gross_amount:Math.round(gross*100)/100,tax_rate:rate,tax_amount:Math.round(tax*100)/100,net_amount:Math.round((gross-tax)*100)/100,status:"draft",source_type:"manual"};
  button.disabled=true;feedback.textContent="Sparar…";
  const id=String(d.get("id")||"");const updatePayload={entry_date:payload.entry_date,year:payload.year,category_key:payload.category_key,title:payload.title,description:payload.description,quantity:payload.quantity,unit_label:payload.unit_label,unit_amount:payload.unit_amount,gross_amount:payload.gross_amount,tax_rate:payload.tax_rate,tax_amount:payload.tax_amount,net_amount:payload.net_amount,updated_at:new Date().toISOString()};const result=id?await db.from("arvode_entries").update(updatePayload).eq("id",id).eq("status","draft"):await db.from("arvode_entries").insert(payload);
  if(result.error){feedback.textContent="Kunde inte spara: "+result.error.message;button.disabled=false;return;}
  feedback.textContent="Utkastet är sparat.";button.disabled=false;resetArvodeForm();await load();
 });
 $("#board-notice-form")?.addEventListener("submit",async e=>{
  e.preventDefault();const form=e.currentTarget,button=form.querySelector("button"),feedback=$("#board-notice-feedback"),user=(await db.auth.getUser()).data.user;
  button.disabled=true;feedback.textContent="Publicerar…";
  const values=Object.fromEntries(new FormData(form).entries());
  const result=await db.from("board_notices").insert({title:values.title.trim(),body:values.body.trim(),created_by:user.id});
  if(result.error){feedback.textContent="Kunde inte publicera: "+result.error.message;button.disabled=false;return;}
  form.reset();feedback.textContent="Meddelandet är publicerat.";button.disabled=false;await load();
 });
 $("#board-document-form")?.addEventListener("submit",async e=>{
  e.preventDefault();const form=e.currentTarget,button=form.querySelector("button"),feedback=$("#board-document-feedback"),user=(await db.auth.getUser()).data.user,file=form.elements.namedItem("file").files[0];
  if(!file)return;button.disabled=true;feedback.textContent="Laddar upp…";
  const clean=file.name.replace(/[^a-zA-Z0-9._-]+/g,"-"),path=user.id+"/"+Date.now()+"-"+clean;
  const upload=await db.storage.from("board-documents").upload(path,file,{upsert:false});
  if(upload.error){feedback.textContent="Uppladdningen misslyckades: "+upload.error.message;button.disabled=false;return;}
  const values=Object.fromEntries(new FormData(form).entries());
  const saved=await db.from("board_documents").insert({title:values.title.trim(),category:values.category.trim()||null,description:values.description.trim()||null,storage_path:path,file_name:file.name,file_size:file.size,uploaded_by:user.id});
  if(saved.error){await db.storage.from("board-documents").remove([path]);feedback.textContent="Dokumentet kunde inte registreras: "+saved.error.message;button.disabled=false;return;}
  form.reset();feedback.textContent="Dokumentet är uppladdat.";button.disabled=false;await load();
 });
 ["#board-key-search","#board-apartment-search","#board-tenant-search"].forEach(sel=>$(sel)?.addEventListener("input",()=>({ "#board-key-search":renderKeys,"#board-apartment-search":renderApartments,"#board-tenant-search":renderTenants}[sel])()));
 $("#board-global-search-input")?.addEventListener("input",renderGlobalSearch);
 $("#board-global-search-input")?.addEventListener("focus",renderGlobalSearch);
 document.addEventListener("click",event=>{
  const result=event.target.closest("[data-global-search-open]");
  if(result){
   const kind=result.dataset.globalSearchOpen,id=result.dataset.globalSearchId;
   $("#board-global-search-results").hidden=true;$("#board-global-search-input").value="";
   if(kind==="apartment"){showBoardPage("lagenheter");openRegisterDetail("apartment",id);}
   else if(kind==="tenant"&&canManageRegister){showBoardPage("hyresgaster");openRegisterDetail("tenant",id);}
   else if(kind==="keys"&&canManageKeys)showBoardPage("nycklar");
   return;
  }
  if(!event.target.closest(".board-global-search"))$("#board-global-search-results").hidden=true;
 });
 $("#board-global-search-input")?.addEventListener("keydown",event=>{if(event.key==="Escape"){$("#board-global-search-results").hidden=true;event.currentTarget.blur();}});

 $("#board-apartment-sort")?.addEventListener("change",e=>{apartmentSort=e.target.value;renderApartments();});
 $("#board-tenant-sort")?.addEventListener("change",e=>{tenantSort=e.target.value;renderTenants();});
 $("#board-member-search")?.addEventListener("input",renderMembers);
 $("#board-member-sort")?.addEventListener("change",renderMembers);
 $("#board-member-status-filter")?.addEventListener("change",renderMembers);
 document.addEventListener("click",e=>{const status=e.target.closest("[data-tenant-status]");if(status){tenantStatusFilter=status.dataset.tenantStatus;renderTenants();}});
 document.addEventListener("click",e=>{const status=e.target.closest("[data-apartment-status]"),address=e.target.closest("[data-apartment-address]");if(status){apartmentOccupancyFilter=status.dataset.apartmentStatus;renderApartments();}if(address){apartmentAddressFilter=address.dataset.apartmentAddress;renderApartments();}});
 $("#board-development-form")?.addEventListener("submit",async e=>{e.preventDefault();const f=e.currentTarget,d=new FormData(f),button=$("#board-development-save"),feedback=$("#board-development-feedback");const title=String(d.get("title")||"").trim();if(title.length<3){feedback.textContent="Ange en tydlig rubrik.";return;}button.disabled=true;feedback.textContent="Sparar idén…";const result=await db.from("board_development_ideas").insert({title,description:String(d.get("description")||"").trim()||null,area:String(d.get("area")||"Övrigt"),priority:String(d.get("priority")||"normal"),status:"idea",source_context:"Föreslagen från styrelsens utvecklingsplan",proposed_by:currentUserId});button.disabled=false;if(result.error){feedback.textContent="Kunde inte spara: "+result.error.message;return;}f.reset();feedback.textContent="Idén är sparad.";await load();});
 document.addEventListener("change",async e=>{const select=e.target.closest("[data-idea-status]");if(!select)return;const result=await db.from("board_development_ideas").update({status:select.value,updated_at:new Date().toISOString()}).eq("id",select.dataset.ideaStatus);if(result.error){alert("Statusen kunde inte uppdateras: "+result.error.message);return;}await load();});
 document.addEventListener("click",async e=>{const button=e.target.closest("[data-idea-delete]");if(!button)return;if(!confirm("Vill du ta bort den här utvecklingspunkten?"))return;const result=await db.from("board_development_ideas").delete().eq("id",button.dataset.ideaDelete);if(result.error){alert("Punkten kunde inte tas bort: "+result.error.message);return;}await load();});
 load().then(()=>{showBoardPage(location.hash.replace("#","")||"oversikt");}).catch(e=>{console.error(e);});
});
})();