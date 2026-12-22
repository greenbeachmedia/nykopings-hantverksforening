const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));
const today = () => new Date().toISOString().slice(0,10);
const aptLabel = a => [a.street_address,a.apartment_number ? "Lgh "+a.apartment_number : ""].filter(Boolean).join(" · ");
const parseKeyNumbers=value=>{const text=String(value||"").trim();const match=text.match(/(?:^|\s)(\d+(?:\s*,\s*\d+)*)$/);if(!match||!text.slice(0,match.index).trim())return null;return match[1].split(",").map(part=>part.trim());};
const parseKeyCount=value=>parseKeyNumbers(value)?.length??null;
const renderPhysicalKeys=value=>{const numbers=parseKeyNumbers(value);const raw=String(value||"").trim();const model=numbers?raw.slice(0,raw.lastIndexOf(numbers[0])).trim():raw;return numbers?'<div class="physical-key-list"><strong>'+numbers.length+' NYCKLAR</strong><span class="physical-key-model">'+esc(model)+'</span><small>Unika nyckelnummer</small><span class="physical-key-numbers">'+numbers.map(esc).join(", ")+'</span></div>':'<div class="physical-key-list"><strong>1 NYCKEL</strong><span class="physical-key-model">'+esc(raw)+'</span></div>';};
export function renderNewKeyRegister(){
 return `
 <div class="import-intro"><div class="import-symbol"><i data-lucide="key-round"></i></div><div><span class="eyebrow">FASTIGHETSREGISTER</span><h2>Nyckelregister</h2><p>Registrera låssystem och märkningar direkt per lägenhet. Bor en person i lägenheten kopplas nycklar och portkoder automatiskt till den personen. Vid flera boende kan du välja en person eller låta märkningen vara gemensam.</p></div></div>
 <details class="key-bulk-panel key-register-collapsible">
  <summary class="key-bulk-heading key-register-collapsible-summary"><div><span class="eyebrow">MASSINMATNING · NYCKLAR OCH PORTKODER</span><h2>Registrera nycklar</h2><p>Öppna endast när du ska lägga till eller ändra nycklar för en lägenhet.</p></div><span class="key-register-disclosure-icon" aria-hidden="true">⌄</span></summary>
  <div class="key-bulk-tools"><button class="secondary-button" id="key-bulk-refresh" type="button">Uppdatera</button></div>
  <div class="key-bulk-toolbar"><label>Lägenhet<select id="key-bulk-address"><option value="">Hämtar fastigheter…</option></select></label><label class="key-bulk-search">Sök lägenhet eller person<input id="key-bulk-search" type="search" placeholder="Sök…" /></label></div><div class="key-shared-date"><label for="key-shared-date-input">Gemensamt utlämningsdatum<input id="key-shared-date-input" type="date" /></label><button type="button" class="secondary-button" id="key-apply-shared-date">Använd datum på alla nycklar och portkoder</button><span>Klicka för att fylla datumet på alla rader. Du kan sedan ändra datumet på en enskild nyckel eller portkod innan du sparar.</span></div>
  <div id="key-bulk-feedback" class="form-feedback" role="status"></div>
  <div id="key-bulk-apartments"><div class="loading-card">Hämtar lägenheter och nyckeluppgifter…</div></div>
 </details>
 <section class="key-register-list-panel"><div class="key-register-heading"><div class="section-title"><div><span class="eyebrow">SÖKBART REGISTER</span><h2>Registrerade märkningar</h2></div></div></div><div class="key-register-search-wrap" id="key-register-search-wrap"><label class="key-register-search"><span class="sr-only">Sök i nyckelregistret</span><i data-lucide="search"></i><input id="key-register-search" type="search" autocomplete="off" placeholder="Nyckelnummer, portkod, låssystem, adress eller person…"><button type="button" id="key-register-search-clear" class="key-register-search-clear" aria-label="Rensa sökning" hidden><i data-lucide="x"></i></button></label><p class="key-register-search-hint">Sökningen hittar även delar av ord och nummer. Mellanslag och skiljetecken behöver inte stämma exakt.</p>
<div class="key-register-filter-row"><label for="key-register-filter">Visa</label><select id="key-register-filter"><option value="all">Alla nyckelposter</option><option value="tenant">Hyresgästers nycklar</option><option value="apartment">Lägenhetsnycklar utan personkoppling</option><option value="loose">Fristående nycklar</option></select></div></div><div id="key-register-list"><div class="loading-card">Laddar registret…</div></div></section>
 <section class="key-register-list-panel loose-key-panel">
  <div class="key-register-heading"><div class="section-title"><div><span class="eyebrow">FÖRENINGENS ÖVRIGA NYCKLAR</span><h2>Fristående nycklar</h2><p>Nycklar som inte hör till en specifik lägenhet, exempelvis hantverkar- och servicenycklar.</p></div></div></div>
  <details class="loose-key-entry-disclosure key-register-collapsible"><summary class="key-register-collapsible-summary"><div><strong>Lägg till eller ändra fristående nycklar</strong><small>Öppna formuläret när du behöver registrera något.</small></div><span class="key-register-disclosure-icon" aria-hidden="true">⌄</span></summary>
  <form id="loose-key-form" class="loose-key-form">
   <input type="hidden" name="id"><input type="hidden" name="key_type" value="key"><input type="hidden" name="status" value="available">
   <div class="loose-key-form-grid loose-key-simple-grid">
    <label>Nyckelns märkning<input name="marking" placeholder="Ex. FS 8"></label>
    <label>Låssystem<select name="lock_system"><option value="">Välj låssystem</option><option value="Portkod">Portkod</option><option value="CMU722">CMU722</option></select></label>
    <label>Namn / innehavare<input name="holder_name" placeholder="Vem nyckeln hör till"></label>
    <label>Utlämningsdatum<input name="issued_at" type="date"></label>
    <label class="loose-key-notes">Anteckning<textarea name="notes" rows="2" placeholder="Frivillig information…"></textarea></label>
   </div>
   <div class="loose-key-form-actions"><span id="loose-key-feedback" class="form-feedback" role="status">Du kan spara även om någon uppgift saknas.</span><button type="submit" class="primary-button" id="loose-key-save">Spara nyckel</button><button type="button" class="secondary-button" id="loose-key-cancel" hidden>Avbryt redigering</button></div>
  </form>
  </details>
  <div id="loose-key-list"><div class="loading-card">Laddar fristående nycklar…</div></div>
 </section>`;
}
export async function bindNewKeyRegisterPage({supabase,hasPermission,refreshIcons}){
 const canEdit=()=>hasPermission("keys.manage");
 const pageSize=20;let showAllKeys=false,keyPage=1,loosePage=1;
 const pager=(page,total,unit)=>{const pages=Math.max(1,Math.ceil(total/pageSize)),from=total?(page-1)*pageSize+1:0,to=Math.min(page*pageSize,total);return `<nav class="key-register-pagination" aria-label="Sidnavigering"><span class="key-register-pagination-count">Visar <strong>${from}–${to}</strong> av <strong>${total}</strong> ${unit}</span><div class="key-register-pagination-controls"><button type="button" class="secondary-button" data-key-page="${Math.max(1,page-1)}" ${page<=1?"disabled":""} aria-label="Föregående sida">‹</button><span>Sida ${page} av ${pages}</span><button type="button" class="secondary-button" data-key-page="${Math.min(pages,page+1)}" ${page>=pages?"disabled":""} aria-label="Nästa sida">›</button></div></nav>`;};
 const initialListMessage=(kind)=>`<div class="empty-state key-register-empty"><h3>${kind==="loose"?"Fristående nycklar":"Nycklar och portkoder"} visas här när du söker</h3><p>Sök efter märkning, låssystem, adress eller innehavare – eller visa hela registret.</p><button type="button" class="secondary-button" data-key-show-all>Visa alla</button></div>`;
 if(!canEdit()){document.querySelector(".key-bulk-panel")?.setAttribute("hidden","");document.querySelector(".loose-key-entry-disclosure")?.setAttribute("hidden","");}
 const host=document.querySelector("#key-bulk-apartments"),select=document.querySelector("#key-bulk-address"),feedback=document.querySelector("#key-bulk-feedback");
 const looseForm=document.querySelector("#loose-key-form"),looseList=document.querySelector("#loose-key-list"),looseFeedback=document.querySelector("#loose-key-feedback");
 const looseField=name=>looseForm?.elements.namedItem(name);
 const resetLooseForm=()=>{looseForm?.reset();if(looseField("issued_at"))looseField("issued_at").value=today();if(looseField("id"))looseField("id").value="";if(looseField("status"))looseField("status").value="available";const save=document.querySelector("#loose-key-save");if(save)save.textContent="Spara nyckel";const cancel=document.querySelector("#loose-key-cancel");if(cancel)cancel.hidden=true;};
 const loadLooseKeys=async()=>{if(!looseList)return;const [itemsResult,eventsResult]=await Promise.all([supabase.from("loose_key_items").select("*").order("created_at",{ascending:false}),supabase.from("loose_key_events").select("key_item_id,event_type,event_date,person_name,company_name,comment").order("event_date",{ascending:false})]);if(itemsResult.error){looseList.innerHTML='<div class="import-error">Kunde inte läsa fristående nycklar: '+esc(itemsResult.error.message)+'</div>';return;}const rawQuery=document.querySelector("#key-register-search")?.value.trim()||"";const needle=normalizeKeySearch(rawQuery);const category=document.querySelector("#key-register-filter")?.value||"all";if(category!=="all"&&category!=="loose"){looseList.innerHTML=initialListMessage("loose");return;}if(!needle&&!showAllKeys&&category==="all"){looseList.innerHTML=initialListMessage("loose");return;}const events=eventsResult.data||[];const labels={key:"Nyckel",tag:"Tagg / bricka",remote:"Fjärrkontroll",other:"Annat"},statuses={available:"Tillgänglig",issued:"Utlämnad",returned:"Återlämnad",retired:"Utgången / spärrad"};const rows=(itemsResult.data||[]).filter(item=>!needle||matchesKeySearch([item.holder_name,item.lock_system,item.marking,item.notes,item.status==="issued"?"utlamnad":"tillganglig"],rawQuery,item.marking,item.lock_system));if(!rows.length){looseList.innerHTML=needle?'<div class="empty-state key-register-empty"><h3>Inga träffar bland fristående nycklar</h3><p>Prova en annan märkning, ett låssystem eller ett innehavarnamn.</p></div>':'<div class="empty-state"><h3>Inga fristående nycklar ännu</h3><p>Lägg till föreningens första lösa nyckel i formuläret ovan.</p></div>';return;}const groups=new Map();rows.forEach(item=>{const key=String(item.holder_name||"").trim().toLocaleLowerCase("sv-SE")||"__unassigned_"+item.id;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(item);});const groupRows=[...groups.values()];const loosePageCount=Math.max(1,Math.ceil(groupRows.length/pageSize));loosePage=Math.min(loosePage,loosePageCount);const visibleGroups=groupRows.slice((loosePage-1)*pageSize,loosePage*pageSize);looseList.innerHTML='<div class="loose-key-cards">'+visibleGroups.map(group=>{const first=group[0],holder=String(first.holder_name||"").trim(),physicalCount=group.reduce((sum,item)=>sum+(parseKeyCount(item.marking||item.unique_key_number)??1),0);return '<article class="loose-key-card loose-key-standard-card"><div class="loose-key-card-head"><div><span class="eyebrow">NYCKEL · FRISTÅENDE</span><h3>'+physicalCount+' '+(physicalCount===1?'NYCKEL':'NYCKLAR')+'</h3><p>'+esc(first.lock_system||"Låssystem saknas")+'</p></div><button type="button" class="secondary-button" data-loose-open="'+esc(first.id)+'">Visa nycklar</button></div><div class="loose-key-holder-line"><strong>'+esc(holder||first.company_name||"Innehavare saknas")+'</strong></div><div class="loose-key-group-items">'+group.map(item=>{const history=events.filter(e=>e.key_item_id===item.id).slice(0,3),marking=String(item.marking||item.unique_key_number||"Märkning saknas").trim(),numbers=parseKeyNumbers(marking),model=numbers?marking.slice(0,marking.lastIndexOf(numbers[0])).trim():marking;return '<section class="loose-key-item-row key-apartment-card apartment-key-card loose-key-apartment-style"><div><span class="eyebrow">NYCKEL · FRISTÅENDE</span><h3>'+((parseKeyCount(marking)??1))+' '+((parseKeyCount(marking)??1)===1?'NYCKEL':'NYCKLAR')+'</h3><p>'+esc(item.lock_system||first.lock_system||"Låssystem saknas")+'</p>'+'<div class="physical-key-list"><strong>'+esc(model)+'</strong>'+(numbers?'<div class="physical-key-number-pills">'+numbers.map(number=>'<span class="physical-key-tag">'+esc(number)+'</span>').join("")+'</div>':"")+'</div>'+(item.notes?'<p class="loose-key-notes">'+esc(item.notes)+'</p>':"")+'</div><div class="key-number-list"><div class="key-holder-info"><span class="key-register-holder">'+esc(item.holder_name||holder||"Tillgänglig i föreningens nyckelförråd")+'</span><span class="loose-key-status status-'+esc(item.status)+'">'+esc(statuses[item.status]||item.status)+'</span>'+(item.issued_at?'<small class="key-issued-date"><span>Utlämnad</span><strong>'+esc(formatIssuedDate(item.issued_at))+'</strong></small>':"")+(item.returned_at?'<small class="key-issued-date"><span>Återlämnad</span><strong>'+esc(formatIssuedDate(item.returned_at))+'</strong></small>':"")+'</div></div>'+(history.length?'<div class="loose-key-history"><strong>Senaste händelser</strong>'+history.map(e=>'<span>'+esc(e.event_date)+' · '+esc(({created:"Registrerad",issued:"Utlämnad",returned:"Återlämnad",updated:"Uppdaterad"})[e.event_type]||e.event_type)+(e.person_name?" – "+esc(e.person_name):"")+'</span>').join("")+'</div>':"")+'<div class="loose-key-card-actions"><button type="button" class="secondary-button" data-loose-edit="'+esc(item.id)+'">Redigera</button>'+(item.status==="issued"?'<button type="button" class="secondary-button" data-loose-return="'+esc(item.id)+'">Registrera återlämning</button>':'<button type="button" class="secondary-button" data-loose-issue="'+esc(item.id)+'">Registrera utlämning</button>')+'</div></section>';}).join("")+'</div></article>';}).join("")+'</div>'+pager(loosePage,groupRows.length,"innehavarkort");};
 if(looseForm&&!looseForm.dataset.bound){looseForm.dataset.bound="1";looseForm.addEventListener("submit",async event=>{event.preventDefault();if(!canEdit())return;const formData=new FormData(looseForm),id=String(formData.get("id")||"");const payload={};["holder_name","lock_system","marking","notes","key_type","status"].forEach(name=>{const value=String(formData.get(name)||"").trim();payload[name]=value||null;});const issuedAt=String(formData.get("issued_at")||"").trim();if(issuedAt)payload.issued_at=issuedAt;payload.key_type=payload.key_type||"key";payload.status=payload.status||"available";payload.updated_at=new Date().toISOString();const save=document.querySelector("#loose-key-save");save.disabled=true;if(looseFeedback)looseFeedback.textContent="Sparar…";try{let result;if(id){result=await supabase.from("loose_key_items").update(payload).eq("id",id).select("id").single();}else{result=await supabase.from("loose_key_items").insert(payload).select("id").single();}if(result.error)throw result.error;const eventType=id?"updated":"created";const eventResult=await supabase.from("loose_key_events").insert({key_item_id:result.data.id,event_type:eventType,event_date:today(),person_name:payload.holder_name,company_name:payload.company_name,created_by:(await supabase.auth.getUser()).data.user?.id||null,comment:"Uppgifter sparade"});if(eventResult.error)throw eventResult.error;resetLooseForm();if(looseFeedback)looseFeedback.textContent="Nyckeln är sparad.";await loadLooseKeys();}catch(error){if(looseFeedback)looseFeedback.textContent="Kunde inte spara: "+(error.message||"Okänt fel");}finally{save.disabled=false;}});document.querySelector("#loose-key-cancel")?.addEventListener("click",resetLooseForm);looseList?.addEventListener("click",async event=>{if(event.target.closest("[data-key-show-all]")){showAllKeys=true;keyPage=1;loosePage=1;renderList(tenantById);loadLooseKeys();return;}const pageButton=event.target.closest("[data-key-page]");if(pageButton){loosePage=Number(pageButton.dataset.keyPage)||1;loadLooseKeys();return;}const open=event.target.closest("[data-loose-open]"),edit=event.target.closest("[data-loose-edit]"),issue=event.target.closest("[data-loose-issue]"),ret=event.target.closest("[data-loose-return]");if(open){const card=open.closest(".loose-key-card");card?.classList.toggle("is-expanded");open.textContent=card?.classList.contains("is-expanded")?"Dölj nycklar":"Visa nycklar";return;}if(edit){const {data,error}=await supabase.from("loose_key_items").select("*").eq("id",edit.dataset.looseEdit).single();if(error){if(looseFeedback)looseFeedback.textContent=error.message;return;}Object.entries(data).forEach(([name,value])=>{const field=looseField(name);if(field)field.value=value??"";});document.querySelector("#loose-key-save").textContent="Spara ändringar";document.querySelector("#loose-key-cancel").hidden=false;looseForm.scrollIntoView({behavior:"smooth",block:"start"});return;}const target=issue||ret;if(!target)return;const id=target.dataset.looseIssue||target.dataset.looseReturn;const {data,error}=await supabase.from("loose_key_items").select("*").eq("id",id).single();if(error){if(looseFeedback)looseFeedback.textContent=error.message;return;}let eventPayload;if(issue){const name=prompt("Vem får nyckeln? (frivilligt)",data.holder_name||"");if(name===null)return;const company=prompt("Företag / organisation (frivilligt)",data.company_name||"");if(company===null)return;eventPayload={status:"issued",holder_name:name.trim()||null,company_name:company.trim()||null,issued_at:today(),returned_at:null};}else{if(!confirm("Registrera att nyckeln har återlämnats?"))return;eventPayload={status:"returned",returned_at:today()};}const upd=await supabase.from("loose_key_items").update({...eventPayload,updated_at:new Date().toISOString()}).eq("id",id);if(upd.error){if(looseFeedback)looseFeedback.textContent=upd.error.message;return;}const ev=await supabase.from("loose_key_events").insert({key_item_id:id,event_type:issue?"issued":"returned",event_date:today(),person_name:eventPayload.holder_name??data.holder_name,company_name:eventPayload.company_name??data.company_name,created_by:(await supabase.auth.getUser()).data.user?.id||null});if(ev.error){if(looseFeedback)looseFeedback.textContent=ev.error.message;return;}await loadLooseKeys();});if(!canEdit()){looseForm.querySelectorAll("input,select,textarea,button").forEach(control=>control.disabled=true);document.querySelectorAll("[data-loose-edit],[data-loose-issue],[data-loose-return]").forEach(control=>control.disabled=true);}}
 await loadLooseKeys();
 if(!host||!select)return;
 let apartments=[],systems=[],items=[],keyEvents=[],peopleByApartment=new Map(),tenantById=new Map(),selectedApartmentId="",busy=false;
 const activeDate=t=>t.start_date<=today()&&(!t.end_date||t.end_date>=today());
 const load=async()=>{
  host.innerHTML='<div class="loading-card">Hämtar register…</div>';
  const [a,s,i,t,l,p,e]=await Promise.all([
   supabase.from("apartments").select("id,apartment_number,street_address,postal_code,city").order("street_address").order("apartment_number"),
   supabase.from("apartment_lock_systems").select("id,apartment_id,system_name").order("system_name"),
   supabase.from("apartment_key_items").select("id,lock_system_id,item_type,marking,tenant_id,issued_at").order("marking"),
   supabase.from("tenancies").select("id,apartment_id,start_date,end_date"),
   supabase.from("tenancy_tenants").select("tenancy_id,tenant_id,move_in_date,move_out_date"),
   supabase.from("tenants").select("id,full_name").order("full_name"),
   supabase.from("apartment_key_number_events").select("id,key_item_id,key_number,event_type,event_date,person_name,comment,created_at").order("event_date",{ascending:false}).order("created_at",{ascending:false})
  ]);
  const failed=[a,s,i,t,l,p,e].find(x=>x.error);if(failed){host.innerHTML='<div class="import-error">Kunde inte läsa nyckelregistret: '+esc(failed.error.message)+'</div>';return;}
  apartments=(a.data||[]).sort((left,right)=>{
   const number=String(left.apartment_number||"").localeCompare(String(right.apartment_number||""),"sv-SE",{numeric:true,sensitivity:"base"});
   if(number)return number;
   return String(left.street_address||"").localeCompare(String(right.street_address||""),"sv-SE",{numeric:true,sensitivity:"base"});
  });systems=s.data||[];items=i.data||[];keyEvents=e.data||[];
  const tenantMap=new Map((p.data||[]).map(x=>[x.id,x]));tenantById=tenantMap;
  peopleByApartment=new Map();
  const tenancyMap=new Map((t.data||[]).map(x=>[x.id,x]));
  (l.data||[]).forEach(link=>{const period=tenancyMap.get(link.tenancy_id);if(!period||!activeDate(period)||link.move_out_date&&link.move_out_date<=today())return;const person=tenantMap.get(link.tenant_id);if(!person)return;if(!peopleByApartment.has(period.apartment_id))peopleByApartment.set(period.apartment_id,[]);if(!peopleByApartment.get(period.apartment_id).some(x=>x.id===person.id))peopleByApartment.get(period.apartment_id).push(person);});
  const old=selectedApartmentId;select.innerHTML=apartments.map(apartment=>'<option value="'+esc(apartment.id)+'">#'+esc(apartment.apartment_number)+' · '+esc(apartment.street_address||"Adress saknas")+(apartment.postal_code?' · '+esc(apartment.postal_code):"")+'</option>').join("");
  selectedApartmentId=apartments.some(x=>x.id===old)?old:(apartments[0]?.id||"");select.value=selectedApartmentId;
  renderEditor();renderList(tenantMap);refreshIcons?.();
 };
 const systemsFor=apartmentId=>systems.filter(x=>x.apartment_id===apartmentId);
 const itemsFor=systemId=>items.filter(x=>x.lock_system_id===systemId);
 const personOptions=(apartmentId,selectedId)=>{const people=[...(peopleByApartment.get(apartmentId)||[])];if(selectedId&&tenantById.has(selectedId)&&!people.some(x=>x.id===selectedId))people.push(tenantById.get(selectedId));return people;};
 const renderItem=(apartment,system,item={})=>{
  const people=personOptions(apartment.id,item.tenant_id);
  // One active resident: assign automatically. With multiple residents, leave it shared unless a person is chosen.
  const selectedPersonId=item.tenant_id||(people.length===1?people[0].id:"");
  const sharedDate=document.querySelector("#key-shared-date-input")?.value||"";
  const personOptionsHtml=people.map(person=>'<option value="'+esc(person.id)+'" '+(person.id===selectedPersonId?'selected':'')+'>'+esc(person.full_name)+'</option>').join("");
  
  return '<div class="key-bulk-item" data-key-item="'+esc(item.id||"")+'"><select data-item-type aria-label="Typ"><option value="key" '+(item.item_type!=="tag"?"selected":"")+'>Nyckel</option><option value="tag" '+(item.item_type==="tag"?"selected":"")+'>portkod</option></select><input data-item-marking value="'+esc(item.marking||"")+'" placeholder="Märkning / nummer" aria-label="Märkning" /><select data-item-person aria-label="Personlig nyckel eller portkod – person"><option value="">Gemensam / ingen särskild person</option>'+personOptionsHtml+'</select><input data-item-date type="date" value="'+esc(item.issued_at||sharedDate||"")+'" aria-label="Utlämningsdatum" /><small class="key-item-count" data-key-item-count>Antal räknas från märkningen</small><button type="button" class="icon-button" data-remove-key-item aria-label="Ta bort raden"><i data-lucide="trash-2"></i><span>Ta bort</span></button></div>';
 };
 const renderSystem=(apartment,system={})=>{
  const existing=system.id?itemsFor(system.id):[];
  return '<section class="key-bulk-system" data-key-system="'+esc(system.id||"")+'"><div class="key-bulk-system-head"><label>Låssystem<input data-system-name value="'+esc(system.system_name||"")+'" placeholder="Ex. CMU722 eller ASSA ABLOY" /></label><button type="button" class="key-remove-system-button" data-remove-key-system><i data-lucide="trash-2"></i><span>Ta bort</span></button></div><div class="key-bulk-items-heading"><strong>Märkningar</strong><span>Typ · märkning · person vid personlig nyckel eller portkod · datum</span></div><div class="key-system-count" data-key-system-summary></div><div class="key-bulk-items">'+(existing.length?existing.map(item=>renderItem(apartment,system,item)).join(""):renderItem(apartment,system,{}))+'</div><button type="button" class="secondary-button key-add-item" data-add-key-item><i data-lucide="plus"></i> Lägg till märkning</button></section>';
 };
 const renderApartment=(a)=>{
  const own=systemsFor(a.id),people=peopleByApartment.get(a.id)||[];
  return '<article class="key-bulk-apartment" data-key-apartment="'+esc(a.id)+'"><div class="key-bulk-apartment-head"><div><span class="eyebrow">LÄGENHET</span><h3>#'+esc(a.apartment_number)+'</h3><p>'+esc(a.street_address||"Adress saknas")+'</p></div><div class="key-bulk-residents">'+(people.length?people.map(x=>esc(x.full_name)).join(" · "):"Inga aktiva boende")+'</div></div><div class="key-inventory-summary" data-key-inventory-summary></div><div class="key-bulk-systems">'+(own.length?own.map(system=>renderSystem(a,system)).join(""):renderSystem(a,{}))+'</div><button type="button" class="secondary-button key-add-system" data-add-key-system><i data-lucide="plus"></i> Lägg till låssystem</button></article>';
 };
 function updateInventorySummary(){
  const apartmentNode=host.querySelector("[data-key-apartment]");if(!apartmentNode)return;
  let known=0,unreadable=0,tags=0;
  apartmentNode.querySelectorAll("[data-key-system]").forEach(systemNode=>{let systemKnown=0,systemUnreadable=0,systemTags=0;
   systemNode.querySelectorAll("[data-key-item]").forEach(row=>{const type=row.querySelector("[data-item-type]")?.value||"key";const marking=row.querySelector("[data-item-marking]")?.value||"";const countNode=row.querySelector("[data-key-item-count]");if(type==="tag"){systemTags++;tags++;if(countNode)countNode.textContent="1 portkod";}else{const count=parseKeyCount(marking);if(count===null){systemUnreadable++;unreadable++;if(countNode)countNode.textContent="Antal ej tolkat";}else{systemKnown+=count;known+=count;if(countNode)countNode.textContent=count+" nycklar";}}});
   const summary=systemNode.querySelector("[data-key-system-summary]");if(summary)summary.textContent=systemKnown+" räknade nycklar"+(systemUnreadable?" · "+systemUnreadable+" ej tolkade":"")+(systemTags?" · "+systemTags+" portkoder":"");
  });
  const summary=apartmentNode.querySelector("[data-key-inventory-summary]");if(summary)summary.innerHTML='<div><strong>'+known+'</strong><span>Räknade nycklar</span></div><div><strong>'+tags+'</strong><span>portkoder</span></div><div><strong>'+unreadable+'</strong><span>Ej tolkade märkningar</span></div>';
 }
 function renderEditor(){
  const q=(document.querySelector("#key-bulk-search")?.value||"").trim().toLocaleLowerCase("sv-SE");
  const chosen=apartments.find(a=>a.id===selectedApartmentId);
  const rows=chosen&&(!q||[chosen.apartment_number,chosen.street_address,...(peopleByApartment.get(chosen.id)||[]).map(p=>p.full_name)].join(" ").toLocaleLowerCase("sv-SE").includes(q))?[chosen]:[];
  host.innerHTML=rows.length?rows.map(renderApartment).join(""):'<div class="empty-state"><h3>Inga lägenheter hittades</h3><p>Kontrollera sökningen eller välj en annan fastighet.</p></div>';
  host.querySelectorAll("[data-add-key-system]").forEach(button=>button.addEventListener("click",()=>{const apt=apartments.find(a=>a.id===button.closest("[data-key-apartment]").dataset.keyApartment);button.insertAdjacentHTML("beforebegin",renderSystem(apt,{}));refreshIcons?.();}));
  host.querySelectorAll("[data-add-key-item]").forEach(button=>button.addEventListener("click",()=>{const apt=apartments.find(a=>a.id===button.closest("[data-key-apartment]").dataset.keyApartment);const system=button.closest("[data-key-system]");button.insertAdjacentHTML("beforebegin",renderItem(apt,{id:system.dataset.keySystem},{}));updateInventorySummary();refreshIcons?.();}));
  // Delegated handlers also cover rows and systems added after the initial render.
  if(!host.dataset.keyDelegated){host.dataset.keyDelegated="1";host.addEventListener("click",event=>{const itemButton=event.target.closest("[data-remove-key-item]");if(itemButton&&host.contains(itemButton)){itemButton.closest("[data-key-item]")?.remove();updateInventorySummary();return;}const systemButton=event.target.closest("[data-remove-key-system]");if(systemButton&&host.contains(systemButton)){systemButton.closest("[data-key-system]")?.remove();updateInventorySummary();}});host.addEventListener("change",event=>{const sel=event.target.closest("[data-item-type]");if(!sel||!host.contains(sel))return;const person=sel.closest("[data-key-item]").querySelector("[data-item-person]");person.hidden=false;});}
  host.querySelectorAll("input,select,button").forEach(control=>{if(!canEdit())control.disabled=true;});
  const save=document.createElement("div");save.className="key-bulk-savebar";save.innerHTML='<span>Ändringar sparas på den valda lägenheten.</span><button type="button" class="primary-button" id="save-key-bulk" '+(!canEdit()?'disabled':'')+'>Spara nyckelregistret</button>';host.appendChild(save);
  save.querySelector("#save-key-bulk")?.addEventListener("click",saveChanges);
  if(!host.dataset.keyInventoryEvents){host.dataset.keyInventoryEvents="1";host.addEventListener("input",event=>{if(event.target.matches("[data-item-marking]"))updateInventorySummary();});host.addEventListener("change",event=>{if(event.target.matches("[data-item-type]"))updateInventorySummary();});}
  updateInventorySummary();
  refreshIcons?.();
 }
 function normalizePhysicalKeyNumber(value){return String(value||"").trim().replace(/^0+(?=\\d)/,"");}
 function getPhysicalKeyNumbers(value){
  const text=String(value||"").trim();
  const match=text.match(/(?:^|\\s)(\\d+(?:\\s*,\\s*\\d+)*)$/);
  if(!match||!text.slice(0,match.index).trim())return [];
  return match[1].split(",").map(normalizePhysicalKeyNumber).filter(Boolean);
 }
 function validateUniqueKeys(apartmentNodes){
  const registered=new Map();
  const describe=item=>{
   const system=systems.find(entry=>entry.id===item.lock_system_id);
   const apartment=apartments.find(entry=>entry.id===system?.apartment_id);
   return (apartment?"lägenhet #"+apartment.apartment_number:"annat låssystem")+" · "+(system?.system_name||"låssystem saknas");
  };
  for(const item of items.filter(entry=>entry.item_type==="key")){
   for(const number of getPhysicalKeyNumbers(item.marking)){
    if(!registered.has(number))registered.set(number,{item,location:describe(item)});
   }
  }
  const pending=new Map();
  for(const aptNode of apartmentNodes){
   const apartmentId=aptNode.dataset.keyApartment;
   const apartment=apartments.find(entry=>entry.id===apartmentId);
   for(const systemNode of aptNode.querySelectorAll("[data-key-system]")){
    const systemName=systemNode.querySelector("[data-system-name]")?.value.trim()||"";
    for(const node of systemNode.querySelectorAll("[data-key-item]")){
     if(node.querySelector("[data-item-type]")?.value!=="key")continue;
     const marking=node.querySelector("[data-item-marking]")?.value.trim()||"";
     if(!marking)continue;
     const numbers=getPhysicalKeyNumbers(marking);
     if(!numbers.length)continue;
     const itemId=node.dataset.keyItem||null;
     const ownNumbers=new Set();
     for(const number of numbers){
      if(ownNumbers.has(number))throw new Error('Nyckelnummer '+number+' förekommer flera gånger i märkningen "'+marking+'". Varje nyckelnummer måste vara unikt.');
      ownNumbers.add(number);
      const old=registered.get(number);
      if(old&&old.item.id!==itemId)throw new Error('Nyckelnummer '+number+' är redan registrerat på ett annat kort ('+old.location+'). Samma fysiska nyckelnummer får bara finnas en gång i registret.');
      const current=pending.get(number);
      if(current&&current.node!==node)throw new Error('Nyckelnummer '+number+' förekommer flera gånger i den här registreringen ('+apartmentLabel(apartment)+' · '+systemName+'). Varje fysiskt nyckelnummer ska bara registreras en gång.');
      pending.set(number,{itemId,node,marking,apartmentId,systemName});
     }
    }
   }
  }
 }
 async function saveChanges(){
  if(busy||!canEdit())return;
  busy=true;const button=host.querySelector("#save-key-bulk");button.disabled=true;feedback.textContent="Kontrollerar dubbletter och sparar…";
  try{
   const apartmentNodes=[...host.querySelectorAll("[data-key-apartment]")];
   validateUniqueKeys(apartmentNodes);
   const visibleApartmentIds=new Set(apartmentNodes.map(node=>node.dataset.keyApartment)),existingSystemIds=new Set(systems.filter(s=>visibleApartmentIds.has(s.apartment_id)).map(s=>s.id)),keepSystemIds=new Set(),keepItemIds=new Set();
   for(const aptNode of apartmentNodes){
    const apartmentId=aptNode.dataset.keyApartment;
    for(const systemNode of aptNode.querySelectorAll("[data-key-system]")){
     const name=systemNode.querySelector("[data-system-name]").value.trim();const oldId=systemNode.dataset.keySystem;
     const itemNodes=[...systemNode.querySelectorAll("[data-key-item]")];
     if(!name&&!itemNodes.some(n=>n.querySelector("[data-item-marking]").value.trim()))continue;
     if(!name)throw new Error("Ange låssystem för varje grupp med märkningar.");
     let systemId=oldId;
     if(systemId){const upd=await supabase.from("apartment_lock_systems").update({system_name:name,updated_at:new Date().toISOString()}).eq("id",systemId);if(upd.error)throw upd.error;}
     else{const ins=await supabase.from("apartment_lock_systems").insert({apartment_id:apartmentId,system_name:name}).select("id").single();if(ins.error)throw ins.error;systemId=ins.data.id;systemNode.dataset.keySystem=systemId;}
     keepSystemIds.add(systemId);
     for(const node of itemNodes){
      const marking=node.querySelector("[data-item-marking]").value.trim(),type=node.querySelector("[data-item-type]").value,tenantId=node.querySelector("[data-item-person]").value||null,date=node.querySelector("[data-item-date]").value||null,oldItemId=node.dataset.keyItem||null;
      if(!marking)continue;
      const payload={lock_system_id:systemId,item_type:type,marking,tenant_id:tenantId,issued_at:date,updated_at:new Date().toISOString()};
      let result;
      if(oldItemId){result=await supabase.from("apartment_key_items").update(payload).eq("id",oldItemId);}
      else{result=await supabase.from("apartment_key_items").insert(payload).select("id").single();if(!result.error)node.dataset.keyItem=result.data.id;}
      if(result.error)throw result.error;
      if(oldItemId)keepItemIds.add(oldItemId);else keepItemIds.add(result.data.id);
     }
    }
   }
   const removedItems=items.filter(x=>{const system=systems.find(s=>s.id===x.lock_system_id);return system&&visibleApartmentIds.has(system.apartment_id)&&!keepItemIds.has(x.id);});
   if(removedItems.length){const del=await supabase.from("apartment_key_items").delete().in("id",removedItems.map(x=>x.id));if(del.error)throw del.error;}
   const removedSystems=[...existingSystemIds].filter(id=>!keepSystemIds.has(id));
   if(removedSystems.length){const del=await supabase.from("apartment_lock_systems").delete().in("id",removedSystems);if(del.error)throw del.error;}
   feedback.textContent="Nyckelregistret är sparat.";await load();
  }catch(error){feedback.textContent="Kunde inte spara: "+(error.message||"Okänt fel");}
  finally{busy=false;const current=host.querySelector("#save-key-bulk");if(current)current.disabled=!canEdit();}
 }
 function normalizeKeySearch(value){return String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("sv-SE").replace(/[^a-z0-9]/g,"");}
 function keyMarkingMatches(marking,rawQuery){
  const needle=normalizeKeySearch(rawQuery);if(!needle)return true;
  const raw=String(marking||"").trim();
  const match=raw.match(/^(.*?)\s+(\d+(?:\s*,\s*\d+)*)$/);
  if(!match)return false;
  const base=normalizeKeySearch(match[1]);
  const numbers=match[2].split(",").map(value=>normalizeKeySearch(value)).filter(Boolean);
  if(needle===base)return true;
  // Exact full marking plus one individually registered physical key number.
  if(needle.startsWith(base)&&numbers.includes(needle.slice(base.length)))return true;
  // Compact form: 2l102. Only accept a complete base suffix + exact key number,
  // never a loose substring of another marking.
  const compactRaw=String(rawQuery||"").trim();
  const hasSeparator=/[\s,;:/_-]/.test(compactRaw);
  if(hasSeparator){
   const baseTokens=match[1].trim().split(/[\s_-]+/).filter(Boolean);
   const lastBaseToken=normalizeKeySearch(baseTokens[baseTokens.length-1]||"");
   if(lastBaseToken&&needle===lastBaseToken+numbers.find(number=>needle===lastBaseToken+number))return true;
   const suffix=base.slice(-2);
   if(suffix&&needle===suffix+numbers.find(number=>needle===suffix+number))return true;
  }
  return false;
 }
 function matchesKeySearch(fields,rawQuery,marking,systemName){
  const needle=normalizeKeySearch(rawQuery);if(!needle)return true;
  const system=normalizeKeySearch(systemName);
  // Dessa skrivsätt avser samma låssystem och ska aldrig tolkas som nyckelnummer.
  const cmu722Aliases=["cmu722","cmu722u","cmu7222"];
  if(cmu722Aliases.includes(needle))return system==="cmu722";
  if(marking&&keyMarkingMatches(marking,rawQuery))return true;
  return fields.some(value=>{const candidate=normalizeKeySearch(value);if(!candidate)return false;return needle.length<=2?candidate===needle:candidate.includes(needle);});
 }
 function formatIssuedDate(value){if(!value)return "";const date=new Date(value+"T12:00:00");return new Intl.DateTimeFormat("sv-SE",{day:"numeric",month:"long",year:"numeric"}).format(date);}
 function renderList(tenantMap){
  const list=document.querySelector("#key-register-list");if(!list)return;
  const bySystem=new Map(systems.map(s=>[s.id,s]));
  const query=document.querySelector("#key-register-search")?.value.trim()||"";
  const category=document.querySelector("#key-register-filter")?.value||"all";if(!query&&!showAllKeys&&category==="all"){list.innerHTML=initialListMessage("keys");return;}
  const rows=items.map(item=>{const system=bySystem.get(item.lock_system_id),apartment=apartments.find(a=>a.id===system?.apartment_id);return {item,system,apartment,person:tenantMap.get(item.tenant_id)};}).filter(x=>x.apartment).filter(x=>category==="loose"?false:category==="tenant"?Boolean(x.item.tenant_id):category==="apartment"?!x.item.tenant_id:true).filter(x=>matchesKeySearch([x.system.system_name,x.apartment.apartment_number,x.apartment.street_address,x.apartment.postal_code,x.apartment.city,x.person?.full_name,...(peopleByApartment.get(x.apartment.id)||[]).map(person=>person.full_name),x.item.tenant_id?"":"Tillhör lägenheten",x.item.item_type==="tag"?"portkod kod porttagg tagg":"nyckel"],query,x.item.marking,x.system.system_name));
  if(!rows.length){const searching=Boolean(query);list.innerHTML='<div class="empty-state key-register-empty"><h3>'+(searching?'Inga träffar på din sökning':'Inga märkningar registrerade ännu')+'</h3><p>'+(searching?'Prova ett annat nyckelnummer, en del av adressen eller personens namn.':'Välj en fastighet ovan och börja lägga in låssystem och märkningar.')+'</p>'+(searching?'<button type="button" class="secondary-button" data-key-search-reset>Rensa sökning</button>':'')+'</div>';return;}
  const pageCount=Math.max(1,Math.ceil(rows.length/pageSize));keyPage=Math.min(keyPage,pageCount);const visibleRows=rows.slice((keyPage-1)*pageSize,keyPage*pageSize);
  const totals=items.reduce((acc,item)=>{if(item.item_type==="tag")acc.tags++;else{const count=parseKeyCount(item.marking);if(count===null)acc.unknown++;else acc.keys+=count;}return acc;},{keys:0,tags:0,unknown:0});
  const renderIndividualKeys=item=>{
   const numbers=parseKeyNumbers(item.marking);
   if(!numbers)return renderPhysicalKeys(item.marking);
   const raw=String(item.marking||"").trim(),model=raw.slice(0,raw.lastIndexOf(numbers[0])).trim();
   return '<div class="physical-key-list"><strong>'+numbers.length+' '+(numbers.length===1?'NYCKEL':'NYCKLAR')+'</strong><span class="physical-key-model">'+esc(model)+'</span><div class="physical-key-number-pills">'+numbers.map(number=>{const latest=keyEvents.find(event=>event.key_item_id===item.id&&String(event.key_number)===String(number));const returned=latest?.event_type==="returned";return '<span class="physical-key-entry"><span class="physical-key-tag">'+esc(number)+'</span>'+(canEdit()?returned?'<small class="key-number-returned">Återlämnad</small>':'<button type="button" class="key-number-return-button" data-apartment-key-return="'+esc(item.id)+'" data-key-number="'+esc(number)+'">Återlämna</button>':"")+'</span>';}).join("")+'</div></div>';
  };
  list.innerHTML='<div class="key-register-total">'+(query?'Sökresultat: <strong>'+rows.length+'</strong> märkningar':'Totalt i registret: <strong>'+totals.keys+'</strong> nycklar · <strong>'+totals.tags+'</strong> portkoder · <strong>'+totals.unknown+'</strong> ej tolkade märkningar')+'</div><div class="key-register-grid">'+visibleRows.map(({item,system,apartment,person})=>'<article class="key-apartment-card"><div><span class="eyebrow">'+esc(item.item_type==="tag"?"PORTKOD":"NYCKEL")+' · LÄGENHET '+esc(apartment.apartment_number)+'</span><h3>'+(item.item_type==="key"?((parseKeyCount(item.marking)??1)===1?"1 NYCKEL":parseKeyCount(item.marking)+" NYCKLAR"):"1 PORTKOD")+'</h3><p>'+esc(apartment.street_address||"")+' · '+esc(system.system_name)+'</p>'+(item.item_type==="key"?renderIndividualKeys(item):'<span class="physical-key-tag">'+esc(item.marking||"Kod saknas")+'</span>')+'</div><div class="key-number-list"><div class="key-holder-info"><span class="key-register-holder">'+esc(person?.full_name||(item.item_type==="tag"?"Ej personkopplad":"Tillhör lägenheten"))+'</span>'+(item.issued_at?'<small class="key-issued-date"><span>Utlämnad</span><strong>'+esc(formatIssuedDate(item.issued_at))+'</strong></small>':"")+'<div class="key-register-card-actions"><button type="button" class="secondary-button" data-open-key-apartment="'+esc(apartment.id)+'"><i data-lucide="house"></i> Lägenhetskort</button>'+(person?'<button type="button" class="secondary-button" data-open-key-person="'+esc(person.id)+'"><i data-lucide="user-round"></i> Personkort</button>':"")+'</div></div></div></article>').join("")+'</div>'+pager(keyPage,rows.length,"märkningar");refreshIcons?.();
 }
 const keyList=document.querySelector("#key-register-list");
 keyList?.addEventListener("click",async event=>{
  const button=event.target.closest("[data-apartment-key-return]");
  if(!button||!canEdit())return;
  const itemId=button.dataset.apartmentKeyReturn,number=button.dataset.keyNumber,item=items.find(row=>row.id===itemId);
  if(!item||!number)return;
  if(!confirm("Registrera nyckel "+number+" som återlämnad?"))return;
  button.disabled=true;button.textContent="Sparar…";
  const person=tenantById.get(item.tenant_id);
  const payload={key_item_id:itemId,key_number:String(number),event_type:"returned",event_date:today(),person_name:person?.full_name||null,comment:"Återlämnad via nyckelregistret",created_at:new Date().toISOString()};
  const {data,error}=await supabase.from("apartment_key_number_events").insert(payload).select("id,key_item_id,key_number,event_type,event_date,person_name,comment,created_at").single();
  if(error){button.disabled=false;button.textContent="Återlämna";alert("Kunde inte registrera återlämningen: "+error.message);return;}
  keyEvents.unshift(data);renderList(tenantById);
 });
 select.addEventListener("change",()=>{selectedApartmentId=select.value;renderEditor();});
 const searchWrap=document.querySelector("#key-register-search-wrap"),searchInput=document.querySelector("#key-register-search"),searchToggle=document.querySelector("#key-register-search-toggle"),searchClear=document.querySelector("#key-register-search-clear");
 const updateSearchUI=()=>{const active=Boolean(searchInput?.value.trim());if(searchClear)searchClear.hidden=!active;if(searchToggle){searchToggle.setAttribute("aria-expanded",String(!searchWrap?.hidden));searchToggle.setAttribute("aria-label",searchWrap?.hidden?"Öppna sökning":"Stäng sökning");searchToggle.classList.toggle("is-active",active);}};
 searchToggle?.addEventListener("click",()=>{if(!searchWrap)return;searchWrap.hidden=!searchWrap.hidden;updateSearchUI();if(!searchWrap.hidden)searchInput?.focus();});
 searchInput?.addEventListener("input",()=>{keyPage=1;loosePage=1;updateSearchUI();renderList(tenantById);loadLooseKeys();});
 document.querySelector("#key-register-filter")?.addEventListener("change",()=>{const category=document.querySelector("#key-register-filter").value;showAllKeys=category!=="all";keyPage=1;loosePage=1;renderList(tenantById);loadLooseKeys();});
 searchClear?.addEventListener("click",()=>{if(searchInput){searchInput.value="";searchInput.focus();}showAllKeys=false;keyPage=1;loosePage=1;updateSearchUI();renderList(tenantById);loadLooseKeys();});
 document.querySelector("#key-register-list")?.addEventListener("click",event=>{if(event.target.closest("[data-key-show-all]")){showAllKeys=true;keyPage=1;loosePage=1;renderList(tenantById);loadLooseKeys();return;}const pageButton=event.target.closest("[data-key-page]");if(pageButton){keyPage=Number(pageButton.dataset.keyPage)||1;renderList(tenantById);return;}if(event.target.closest("[data-key-search-reset]")){if(searchInput){searchInput.value="";searchInput.focus();}if(searchWrap)searchWrap.hidden=false;showAllKeys=false;keyPage=1;loosePage=1;updateSearchUI();renderList(tenantById);loadLooseKeys();}});
 updateSearchUI();
 document.querySelector("#key-register-list")?.addEventListener("click",async event=>{
  const apartmentButton=event.target.closest("[data-open-key-apartment]");
  if(apartmentButton){document.querySelector("#lagenheter")?.scrollIntoView({behavior:"smooth"});return;}
  const personButton=event.target.closest("[data-open-key-person]");
  if(personButton){document.querySelector("#hyresgaster")?.scrollIntoView({behavior:"smooth"});return;}

 });

 const sharedDateInput=document.querySelector("#key-shared-date-input");let sharedDateValue=sharedDateInput?.value||"";sharedDateInput?.addEventListener("input",()=>{sharedDateValue=sharedDateInput.value||"";});sharedDateInput?.addEventListener("change",()=>{sharedDateValue=sharedDateInput.value||"";});
 document.querySelector("#key-apply-shared-date")?.addEventListener("click",()=>{const date=sharedDateInput?.value||sharedDateValue;if(!date){feedback.textContent="Datumet kunde inte läsas. Välj datumet igen i datumfältet.";return;}sharedDateValue=date;const dateInputs=[...host.querySelectorAll("[data-item-date]")];dateInputs.forEach(input=>{input.value=date;input.setAttribute("value",date);});feedback.textContent=dateInputs.length+" rader har fått datumet "+new Date(date+"T12:00:00").toLocaleDateString("sv-SE")+". Klicka på Spara nyckelregistret för att spara.";});
 document.querySelector("#key-bulk-search")?.addEventListener("input",renderEditor);
 document.querySelector("#key-bulk-refresh")?.addEventListener("click",load);
 await load();
}
