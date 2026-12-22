(function(){
"use strict";
const db=window.nhfSupabase;
const $=s=>document.querySelector(s);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=v=>new Intl.NumberFormat("sv-SE").format(Number(v||0));
let canManageRegister=false;
let state={apartments:[],tenants:[],tenancies:[],links:[],keys:[],keyItems:[],lockSystems:[],looseKeys:[],board:[],notices:[],documents:[],library:[],entrance:[],entries:[]};
const setHtml=(sel,html)=>{const el=$(sel);if(el)el.innerHTML=html;};
const fail=(sel,msg)=>setHtml(sel,'<div class="board-error">'+esc(msg)+'</div>');
const empty=(msg)=>'<div class="board-empty">'+esc(msg)+'</div>';
function row(title,sub,meta){return '<article class="board-data-row"><div><strong>'+esc(title)+'</strong><small>'+esc(sub||"")+'</small></div><span>'+esc(meta||"")+'</span></article>';}
async function safeQuery(query,sel,label){const r=await query;if(r.error){fail(sel,label+": "+r.error.message);return null;}return r.data||[];}
function activeTenancy(t){return !t.end_date||t.end_date>=new Date().toISOString().slice(0,10);}
function renderStats(){
 $("#board-stat-apartments").textContent=state.apartments.length;
 $("#board-stat-tenants").textContent=state.tenants.length;
 $("#board-stat-keys").textContent=state.keys.length+state.keyItems.length+state.looseKeys.length;
 $("#board-stat-board").textContent=state.board.length;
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
 const filtered=state.apartments.filter(a=>[a.street_address,a.apartment_number,a.city,a.apartment_type].join(" ").toLocaleLowerCase("sv-SE").includes(q));
 const html=filtered.map(a=>{
 const ts=state.tenancies.filter(t=>t.apartment_id===a.id&&activeTenancy(t));
 const names=ts.flatMap(t=>state.links.filter(l=>l.tenancy_id===t.id).map(l=>(state.tenants.find(p=>p.id===l.tenant_id)||{}).full_name)).filter(Boolean);
 const meta=[a.area_sqm?a.area_sqm+" m²":null,a.rooms?a.rooms+" rum":null,a.floor!=null?"Vån "+a.floor:null].filter(Boolean).join(" · ");
 return '<article class="board-data-row"><div><strong>'+esc((a.street_address||"Adress saknas")+(a.apartment_number?" · Lgh "+a.apartment_number:""))+'</strong><small>'+esc(names.length?names.join(", "):"Ingen aktiv boendeperiod")+'</small></div><span>'+esc(meta)+'</span>'+(canManageRegister?'<button type="button" class="board-edit-button" data-edit-apartment="'+a.id+'">Redigera</button>':'')+'</article>';
 }).join("");
 setHtml("#board-apartments-list",html||empty(q?"Inga lägenheter matchar sökningen.":"Inga lägenheter kunde visas med din nuvarande behörighet."));
}
function renderTenants(){
 const q=($("#board-tenant-search")?.value||"").toLocaleLowerCase("sv-SE").trim();
 const filtered=state.tenants.filter(t=>[t.full_name,t.email,t.phone].join(" ").toLocaleLowerCase("sv-SE").includes(q));
 const html=filtered.map(t=>{
 const active=state.links.filter(l=>l.tenant_id===t.id).map(l=>state.tenancies.find(x=>x.id===l.tenancy_id)).filter(Boolean).filter(activeTenancy);
 const addresses=active.map(x=>{const a=state.apartments.find(y=>y.id===x.apartment_id)||{};return [a.street_address,a.apartment_number?"Lgh "+a.apartment_number:""].filter(Boolean).join(" ");}).filter(Boolean);
 return '<article class="board-data-row"><div><strong>'+esc(t.full_name)+'</strong><small>'+esc([t.email,t.phone].filter(Boolean).join(" · "))+'</small></div><span>'+esc(addresses.join(", ")||"Ingen aktiv boendeperiod")+'</span>'+(canManageRegister?'<button type="button" class="board-edit-button" data-edit-tenant="'+t.id+'">Redigera</button>':'')+'</article>';
 }).join("");
 setHtml("#board-tenants-list",html||empty(q?"Inga hyresgäster matchar sökningen.":"Inga hyresgäster kunde visas med din nuvarande behörighet."));
}
function renderBoard(){
 setHtml("#board-assignments-list",state.board.length?state.board.map(x=>row(x.position_title,(state.tenants.find(t=>t.id===x.tenant_id)||{}).full_name||"Styrelseuppdrag",[x.start_date,x.end_date?"t.o.m. "+x.end_date:"Pågående"].filter(Boolean).join(" · "))).join(""):empty("Inga aktiva styrelseuppdrag kunde visas."));
 setHtml("#board-notices-list",state.notices.length?state.notices.map(x=>row(x.title,x.body,new Date(x.created_at).toLocaleDateString("sv-SE"))).join(""):empty("Inga styrelsemeddelanden ännu."));
 setHtml("#board-documents-list",state.documents.length?state.documents.map(x=>'<article class="board-data-row"><div><strong>'+esc(x.title||x.file_name)+'</strong><small>'+esc(x.description||x.category||x.file_name||"")+'</small></div><button type="button" class="board-edit-button" data-open-board-doc="'+esc(x.id)+'">Öppna fil</button></article>').join(""):empty("Inga styrelsedokument kunde visas."));
 setHtml("#board-notice-library",(state.library.length?state.library.map(x=>row(x.title||x.notice_heading,x.organization_name||"Gemensam anslagsmall",new Date(x.updated_at||x.created_at).toLocaleDateString("sv-SE"))).join(""):"")+ (state.entrance.length?state.entrance.map(x=>row(x.display_name||x.street_address,[x.street_address,x.display_apartment_number||x.apartment_number,x.floor_label].filter(Boolean).join(" · "),x.is_active?"Aktiv":"Inaktiv")).join(""):"") || empty("Inga anslagsmallar eller entrétavleposter kunde visas."));
}
async function load(){
 const user=(await db.auth.getUser()).data.user;
 if(user){
  const link=await db.from("association_account_links").select("tenant_id,tenant:tenants(full_name)").eq("user_id",user.id).maybeSingle();
  const person=link.data?.tenant?.full_name?.trim().toLocaleLowerCase("sv-SE");
  canManageRegister=["johanna granholm","carina johansson","thomas andreason","stefan nemeth"].includes(person);
 }
 const tasks=[
 safeQuery(db.from("apartments").select("id,apartment_number,apartment_type,street_address,postal_code,city,is_active,area_sqm,rooms,floor").eq("is_active",true).order("street_address").order("apartment_number"),"#board-apartments-list","Lägenhetsregistret"),
 safeQuery(db.from("tenants").select("id,full_name,email,phone").order("full_name"),"#board-tenants-list","Hyresgästregistret"),
 safeQuery(db.from("tenancies").select("id,apartment_id,start_date,end_date").order("start_date",{ascending:false}),"#board-apartments-list","Boendeperioder"),
 safeQuery(db.from("tenancy_tenants").select("tenancy_id,tenant_id,is_primary_contact,move_in_date,move_out_date"),"#board-apartments-list","Boendekopplingar"),
 safeQuery(db.from("apartment_keys").select("id,apartment_id,key_number").order("key_number"),"#board-keys-list","Lägenhetsnycklar"),
 safeQuery(db.from("apartment_key_items").select("id,lock_system_id,item_type,marking,tenant_id,issued_at").order("marking"),"#board-keys-list","Nyckelmärkningar"),
 safeQuery(db.from("apartment_lock_systems").select("id,apartment_id,system_name").order("system_name"),"#board-keys-list","Låssystem"),
 safeQuery(db.from("loose_key_items").select("id,lock_system,marking,holder_name,company_name,location_description,status,issued_at").order("marking"),"#board-keys-list","Fristående nycklar"),
 safeQuery(db.from("board_assignments").select("id,tenant_id,position_title,start_date,end_date").lte("start_date",new Date().toISOString().slice(0,10)).or("end_date.is.null,end_date.gte."+new Date().toISOString().slice(0,10)).order("position_title"),"#board-assignments-list","Styrelseuppdrag"),
 safeQuery(db.from("board_notices").select("id,title,body,created_at").order("created_at",{ascending:false}),"#board-notices-list","Styrelsemeddelanden"),
 safeQuery(db.from("board_documents").select("id,title,category,description,file_name,storage_path,created_at").order("created_at",{ascending:false}),"#board-documents-list","Styrelsedokument"),
 safeQuery(db.from("general_notice_library").select("id,title,organization_name,notice_heading,created_at,updated_at").order("updated_at",{ascending:false}),"#board-notice-library","Anslagsbibliotek"),
 safeQuery(db.from("entrance_board_entries").select("id,street_address,apartment_number,display_name,description,floor_label,display_apartment_number,is_active").order("street_address").order("sort_order"),"#board-notice-library","Entrétavlor")
 ];
 const result=await Promise.all(tasks);
 [state.apartments,state.tenants,state.tenancies,state.links,state.keys,state.keyItems,state.lockSystems,state.looseKeys,state.board,state.notices,state.documents,state.library,state.entrance]=result.map(x=>x||[]);
 renderStats();renderKeys();renderApartments();renderTenants();renderBoard();
}
function openEdit(kind,id){
 const item=kind==="apartment"?state.apartments.find(x=>x.id===id):state.tenants.find(x=>x.id===id);
 if(!item||!canManageRegister)return;
 const fields=kind==="apartment"?[
  ["street_address","Adress","text"],["apartment_number","Lägenhetsnummer","text"],["postal_code","Postnummer","text"],["city","Ort","text"],["area_sqm","Yta (m²)","number"],["rooms","Antal rum","number"],["floor","Våningsplan","number"]
 ]:[["full_name","Namn","text"],["email","E-post","email"],["phone","Telefon","tel"]];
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
 const apartment=e.target.closest("[data-edit-apartment]"),tenant=e.target.closest("[data-edit-tenant]");
 if(apartment)openEdit("apartment",apartment.dataset.editApartment);
 if(tenant)openEdit("tenant",tenant.dataset.editTenant);
});
document.addEventListener("click",async e=>{
 const button=e.target.closest("[data-open-board-doc]");if(!button)return;
 const doc=state.documents.find(x=>x.id===button.dataset.openBoardDoc);if(!doc?.storage_path)return;
 button.disabled=true;button.textContent="Öppnar…";
 const signed=await db.storage.from("board-documents").createSignedUrl(doc.storage_path,90);
 button.disabled=false;button.textContent="Öppna fil";
 if(signed.error){alert("Kunde inte öppna dokumentet: "+signed.error.message);return;}
 window.open(signed.data.signedUrl,"_blank","noopener");
});

document.addEventListener("DOMContentLoaded",()=>{
 if(!db)return;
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
 load().catch(e=>{console.error(e);});
});
})();