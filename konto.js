const refreshPortalLucide = () => window.lucide?.createIcons?.();
const client = window.nhfSupabase;
let editingNewsId = null;
const greeting = document.querySelector("#account-greeting");
const roleList = document.querySelector("#account-roles");
const status = document.querySelector("#account-status");
const logout = document.querySelector("#logout-button");
const resetPanel = document.querySelector("#password-reset-panel");
const resetForm = document.querySelector("#password-reset-form");
const resetFeedback = document.querySelector("#password-reset-feedback");
let accountUser = null;
let accountRoles = [];
let isAssociationAdmin = false;
let isNewsEditor = false;
let canManageTasks = false;
let portalChannels = [];
let portalData = null;

function roleLabel(role) {
  return ({ master:"Systemadministratör",member:"Medlem",tenant:"Hyresgäst",board:"Styrelse",event_manager:"Evenemangsansvarig",association_admin:"Föreningsadministratör",news_editor:"Nyhetsredaktör" })[role] || "Föreningskonto";
}
function message(text,error=false) {
  resetFeedback.textContent=text;
  resetFeedback.classList.toggle("is-error",error);
}
function setFeedback(id,text,error=false) {
  const node=document.querySelector("#"+id);
  if(!node)return;
  node.textContent=text;
  node.classList.toggle("is-error",error);
}
function escapeHtml(value="") {
  return String(value).replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[char]));
}
function dateTime(value) {
  return value?new Date(value).toLocaleString("sv-SE",{dateStyle:"medium",timeStyle:"short"}):"";
}

function ageOnDate(birthDate, today=new Date()) {
  if(!birthDate)return null;
  const [year,month,day]=String(birthDate).split("-").map(Number);
  if(!year||!month||!day)return null;
  let age=today.getFullYear()-year;
  if(today.getMonth()+1<month||(today.getMonth()+1===month&&today.getDate()<day))age--;
  return age>=0?age:null;
}
function easterSunday(year) {
  const a=year%19,b=Math.floor(year/100),c=year%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),month=Math.floor((h+l-7*m+114)/31),day=((h+l-7*m+114)%31)+1;
  return new Date(year,month-1,day);
}
function greetingFor(fullName,birthDate) {
  const today=new Date(), name=String(fullName||"").trim().split(/\s+/)[0], suffix=name?" "+name:"";
  const month=today.getMonth()+1,day=today.getDate();
  if(birthDate&&Number(birthDate.slice(5,7))===month&&Number(birthDate.slice(8,10))===day)return "Grattis på födelsedagen"+suffix+"!";
  if((month===12&&day>=24&&day<=26))return "God Jul"+suffix+"!";
  if((month===12&&day===31)||(month===1&&day===1))return "Gott nytt år"+suffix+"!";
  if(month===6&&day===6)return "Glad nationaldag"+suffix+"!";
  const easter=easterSunday(today.getFullYear()), diff=Math.round((new Date(today.getFullYear(),today.getMonth(),today.getDate())-easter)/86400000);
  if(diff>=-2&&diff<=1)return "Glad påsk"+suffix+"!";
  const midsummerEve=new Date(today.getFullYear(),5,19);
  while(midsummerEve.getDay()!==5)midsummerEve.setDate(midsummerEve.getDate()+1);
  if((month===6&&day===midsummerEve.getDate())||(month===6&&day===midsummerEve.getDate()+1))return "Glad midsommar"+suffix+"!";
  return "Välkommen"+suffix+"!";
}
function renderBirthSummary(birthDate) {
  const node=document.querySelector("#profile-birth-summary");
  if(!node)return;
  const age=ageOnDate(birthDate);
  if(!birthDate||age===null){node.textContent="Fyll i om föreningen saknar ditt födelsedatum.";return;}
  const date=new Date(birthDate+"T12:00:00").toLocaleDateString("sv-SE",{day:"numeric",month:"long",year:"numeric"});
  node.textContent=date+" · "+age+" år";
}

function roleHas(role) { return accountRoles.some(row=>row.role===role); }

function renderPortalData(data) {
  if (!data) return;
  const housingPanel=document.querySelector("#portal-housing-panel");
  const membershipPanel=document.querySelector("#portal-membership-panel");
  const parkingPanel=document.querySelector("#portal-parking-panel");
  const housingHost=document.querySelector("#portal-housing");
  const membershipHost=document.querySelector("#portal-membership");
  const parkingHost=document.querySelector("#portal-parking");
  housingPanel.hidden=false;
  membershipPanel.hidden=false;
  parkingPanel.hidden=false;
  const housing=data.housing||[];
  const parking=data.parking||[];
  housingHost.innerHTML=housing.length?housing.map(item=>{
    const address=item.street_address||"Adress saknas";
    const rooms=Number(item.rooms)===1?"1 rum med kokvrå":(item.rooms?String(item.rooms).replace(".",",")+" rum och kök":"Rum ej angivet");
    const storage=(item.storage||[]).map(s=>escapeHtml((s.storage_type||"Förråd")+" "+(s.storage_number||""))).join(", ");
    const residents=(item.co_residents||[]).map(escapeHtml).join(", ");
    const apartmentParking=(item.parking||parking.filter(p=>p.apartment_id===item.apartment_id)).map(p=>'<span>'+escapeHtml(({parking:"Parkering",garage:"Garage",carport:"Carport"})[p.space_type]||"Parkering")+' '+escapeHtml(p.parking_number)+(p.assigned_to?' · '+escapeHtml(p.assigned_to):'')+' · '+Number(p.monthly_fee||0).toLocaleString("sv-SE")+' kr/mån</span>').join("");
    const rent=Number(item.ordinary_rent||0),discount=Number(item.discount_amount||0),parkingFee=Number(item.parking_fee||0),total=Number(item.total_monthly||Math.max(0,rent-discount+parkingFee));
    const money=value=>Number(value||0).toLocaleString("sv-SE",{maximumFractionDigits:0})+" kr";
    return '<article class="portal-housing-card"><div class="portal-housing-address"><strong>'+escapeHtml(address)+'</strong><span>'+escapeHtml([item.postal_code,item.city].filter(Boolean).join(" "))+'</span></div><div class="portal-housing-meta">'+(item.area_sqm?'<span class="portal-housing-badge">'+escapeHtml(String(item.area_sqm).replace(".",","))+' m²</span>':'')+'<span class="portal-housing-badge">'+escapeHtml(rooms)+'</span><span class="portal-housing-movein">Inflyttad '+(item.move_in_date?new Date(item.move_in_date+"T12:00:00").toLocaleDateString("sv-SE"):"—")+'</span></div>'+(residents?'<div class="portal-housing-detail"><span>Bor tillsammans med</span><strong>'+residents+'</strong></div>':'')+'<div class="portal-housing-rent"><div><span>Grundhyra</span><strong>'+money(rent)+'</strong></div>'+(discount?'<div><span>Hyresrabatt</span><strong>− '+money(discount)+'</strong></div>':'')+(apartmentParking?'<div><span>Parkering</span><strong>'+money(parkingFee)+'</strong></div>':'')+'<div class="portal-housing-total"><span>Totalt per månad</span><strong>'+money(total)+'</strong></div></div>'+(apartmentParking?'<div class="portal-housing-detail"><span>Parkering</span><strong>'+apartmentParking+'</strong></div>':'')+(storage?'<div class="portal-housing-detail"><span>Förråd</span><strong>'+storage+'</strong></div>':'')+'</article>';
  }).join(""):'<p class="portal-empty">Inget aktivt boende finns registrerat på ditt personkort.</p>';
  const roles=data.roles||{};
  membershipHost.innerHTML=roles.member
    ?'<div class="portal-status-line"><span class="portal-status-dot is-active"></span><strong>Du är medlem i föreningen.</strong></div>'
    :'<div class="portal-status-line"><span class="portal-status-dot"></span><strong>Du är inte registrerad som medlem.</strong></div>';
  if(roles.board)membershipHost.innerHTML+='<p>Du har även ett aktivt styrelseuppdrag'+((roles.board_positions||[]).length?': '+escapeHtml(roles.board_positions.join(", ")):"")+'.</p>';
  parkingPanel.hidden=true;
  parkingHost.replaceChildren();
  refreshPortalLucide();
}

async function loadAccount() {
  const {data:{session},error:sessionError}=await client.auth.getSession();
  if(sessionError||!session){window.location.replace("login.html");return;}
  accountUser=session.user;
  if(accountUser.app_metadata?.portal_disabled===true){await client.auth.signOut();window.location.replace("login.html");return;}
  if(accountUser.app_metadata?.must_change_password===true){
    resetPanel.hidden=false;
    resetPanel.querySelector("h2").textContent="Byt ditt tillfälliga lösenord";
    const dashboard=document.querySelector(".account-dashboard");
    Array.from(dashboard.children).forEach(node=>{if(node!==resetPanel)node.hidden=true;});
    document.querySelector(".account-actions").hidden=true;
    return;
  }
  const [rolesRes,masterRes,portalRes]=await Promise.all([
    client.from("association_user_roles").select("role,is_active").eq("user_id",accountUser.id).eq("is_active",true),
    client.from("user_roles").select("role,is_active").eq("user_id",accountUser.id).eq("is_active",true).maybeSingle(),
    client.functions.invoke("admin-users",{body:{action:"portal_data"}})
  ]);
  if(rolesRes.error){status.textContent="Kontot är inloggat, men föreningsuppgifterna kunde inte hämtas just nu.";return;}
  portalData=portalRes.error?null:portalRes.data;
  if(portalData?.roles){
    accountRoles=(rolesRes.data||[]).filter(item=>!["tenant","member","board"].includes(item.role));
  }else{
    const refreshedRoles=await client.from("association_user_roles").select("role,is_active").eq("user_id",accountUser.id).eq("is_active",true);
    accountRoles=refreshedRoles.data||rolesRes.data||[];
  }
  if(portalData?.profile){
    document.querySelector("#profile-name").value=portalData.profile.full_name||"";
    document.querySelector("#profile-email").value=portalData.profile.email||"";
    document.querySelector("#profile-phone").value=portalData.profile.phone||"";
    document.querySelector("#profile-birth-date").value=portalData.profile.birth_date||"";
    document.querySelector("#profile-birth-date-field").hidden=false;
    const fullName=portalData.profile.full_name||accountUser.user_metadata?.display_name||""; if(greeting)greeting.textContent=greetingFor(fullName,portalData.profile.birth_date); renderBirthSummary(portalData.profile.birth_date);
    renderPortalData(portalData);
  }else{
    document.querySelector("#profile-name").value=accountUser.user_metadata?.display_name||"";
    document.querySelector("#profile-email").value="";
    document.querySelector("#profile-phone").value=accountUser.user_metadata?.phone||"";
    const fullName=accountUser.user_metadata?.display_name||""; if(greeting)greeting.textContent=greetingFor(fullName,null);
    document.querySelector("#portal-housing-panel").hidden=true;
    document.querySelector("#portal-membership-panel").hidden=true;
    document.querySelector("#portal-parking-panel").hidden=true;
  }
  if(portalData?.roles){
    ["tenant","member","board"].forEach(role=>{
      if(portalData.roles[role])accountRoles.push({role,is_active:true});
    });
  }
  const isMaster=masterRes.data?.role==="master";
  isAssociationAdmin=isMaster||roleHas("association_admin");
  isNewsEditor=isAssociationAdmin||roleHas("news_editor");
  canManageTasks=isAssociationAdmin||roleHas("board");
  const boardroomLink=document.querySelector("#portal-boardroom-link");
  if(boardroomLink)boardroomLink.hidden=!canManageTasks;
  roleList.replaceChildren();
  if(isMaster){const item=document.createElement("span");item.className="account-role";item.textContent="Systemadministratör";roleList.append(item);}
  accountRoles.forEach(({role})=>{if(isMaster&&role==="association_admin")return;const item=document.createElement("span");item.className="account-role";item.textContent=roleLabel(role);roleList.append(item);});
  status.textContent=accountRoles.length||isMaster?"":"Ditt konto är aktivt, men ännu inte kopplat till en medlems- eller hyresgästroll. Kontakta föreningen så hjälper vi dig."; status.hidden=Boolean(accountRoles.length||isMaster);
  document.querySelector("#portal-tasks-panel").hidden=!canManageTasks;
  document.querySelector("#portal-applications-panel").hidden=!isAssociationAdmin;
  document.querySelector("#portal-news-form").hidden=!isNewsEditor;
  if(isNewsEditor){document.querySelector("#portal-news-heading").textContent="Hantera nyheter";document.querySelector("#portal-news-description").textContent="Skapa nyheter och följ publiceringsstatus direkt här.";}
  await Promise.all([loadNotifications(),loadNews(),canManageTasks?loadTasks():Promise.resolve(),isAssociationAdmin?loadApplications():Promise.resolve()]);
  subscribePortalRealtime();
}

async function loadNotifications() {
  const host=document.querySelector("#portal-notifications");
  const count=document.querySelector("#portal-notification-count");
  const {data,error}=await client.from("app_notifications").select("id,title,body,notification_type,target_page,target_record_id,created_at").order("created_at",{ascending:false}).limit(30);
  if(error){host.innerHTML="<p>Notiserna kunde inte hämtas just nu.</p>";return;}
  const rows=data||[];
  const ids=rows.map(x=>x.id);
  const readRes=ids.length?await client.from("user_notification_reads").select("notification_id").eq("user_id",accountUser.id).in("notification_id",ids):{data:[]};
  const readIds=new Set((readRes.data||[]).map(x=>x.notification_id));
  const unread=rows.filter(x=>!readIds.has(x.id));
  count.hidden=!unread.length;count.textContent=unread.length?String(unread.length):"";
  const headerCount=document.querySelector("#portal-header-count");if(headerCount){headerCount.hidden=!unread.length;headerCount.textContent=unread.length?String(unread.length):"";}
  if(!rows.length){host.innerHTML='<p class="portal-empty">Du har inga notiser just nu.</p>';return;}
  host.innerHTML=rows.map(n=>'<button type="button" class="portal-notification '+(readIds.has(n.id)?"is-read":"is-unread")+'" data-portal-notification="'+escapeHtml(n.id)+'"><span class="portal-notification-dot"></span><span><strong>'+escapeHtml(n.title)+'</strong><small>'+escapeHtml(n.body||"")+'</small><time>'+dateTime(n.created_at)+'</time></span></button>').join("");
  host.querySelectorAll("[data-portal-notification]").forEach(button=>button.addEventListener("click",async()=>{
    const item=rows.find(x=>x.id===button.dataset.portalNotification);
    if(!readIds.has(item.id))await client.from("user_notification_reads").insert({notification_id:item.id,user_id:accountUser.id});
    await loadNotifications();
    if(item.target_page==="tasks"){if(canManageTasks)await loadTasks();document.querySelector("#portal-tasks-panel")?.scrollIntoView({behavior:"smooth"});}
    if(item.target_page==="association"){if(isAssociationAdmin)await loadApplications();document.querySelector("#portal-applications-panel")?.scrollIntoView({behavior:"smooth"});}
  }));
}

async function loadTasks() {
  const host=document.querySelector("#portal-tasks");
  const {data,error}=await client.from("work_tasks").select("*").order("status",{ascending:true}).order("due_date",{ascending:true,nullsFirst:false}).order("created_at",{ascending:false});
  if(error){host.innerHTML='<p class="portal-empty">Uppgifterna kunde inte hämtas. Kontrollera din behörighet.</p>';return;}
  const rows=data||[];
  if(!rows.length){host.innerHTML='<p class="portal-empty">Det finns inga uppgifter just nu.</p>';return;}
  host.innerHTML=rows.map(task=>{
    const done=task.status==="completed";
    return '<article class="portal-task '+(done?"is-completed":"")+'"><button type="button" class="portal-task-check" data-portal-task="'+escapeHtml(task.id)+'">'+(done?'<i data-lucide="check"></i>':"")+'</button><div><strong>'+escapeHtml(task.title)+'</strong>'+(task.description?'<p>'+escapeHtml(task.description)+'</p>':'')+(task.due_date?'<small>Klart senast '+new Date(task.due_date+"T12:00:00").toLocaleDateString("sv-SE")+'</small>':'')+(done?'<small class="portal-task-done">Slutförd av '+escapeHtml(task.completed_by_name||"Användare")+' · '+dateTime(task.completed_at)+'</small>':'')+'</div></article>';
  }).join("");
  refreshPortalLucide();
  host.querySelectorAll("[data-portal-task]").forEach(button=>button.addEventListener("click",async()=>{
    const task=rows.find(x=>x.id===button.dataset.portalTask);
    button.disabled=true;
    const {error:updateError}=await client.from("work_tasks").update({status:task.status==="completed"?"open":"completed"}).eq("id",task.id);
    if(updateError){button.disabled=false;setFeedback("portal-task-feedback","Uppgiften kunde inte uppdateras.",true);return;}
    await loadTasks();
  }));
}
document.querySelector("#portal-task-form").addEventListener("submit",async event=>{
  event.preventDefault();
  const form=event.currentTarget,values=new FormData(form),button=form.querySelector("button");
  const title=String(values.get("title")||"").trim();if(!title)return;
  button.disabled=true;setFeedback("portal-task-feedback","Sparar…");
  const {error}=await client.from("work_tasks").insert({title,description:String(values.get("description")||"").trim()||null,due_date:String(values.get("due_date")||"")||null,priority:"normal",created_by:accountUser.id,assigned_to:values.get("assign_to_me")?accountUser.id:null});
  button.disabled=false;
  if(error){setFeedback("portal-task-feedback","Uppgiften kunde inte sparas. Kontrollera behörigheten.",true);return;}
  form.reset();form.querySelector('[name="assign_to_me"]').checked=true;setFeedback("portal-task-feedback","Uppgiften har lagts till.");await loadTasks();
});

async function loadApplications() {
  const host=document.querySelector("#portal-applications");
  const {data,error}=await client.from("membership_applications").select("id,applicant_name,email,phone,birth_date,street_address,postal_code,city,message,status,fee_amount,payment_reference,created_at").order("created_at",{ascending:false});
  if(error){host.innerHTML='<p class="portal-empty">Medlemsansökningarna kunde inte hämtas.</p>';return;}
  const rows=data||[];
  if(!rows.length){host.innerHTML='<p class="portal-empty">Inga medlemsansökningar ännu.</p>';return;}
  const labels={submitted:"Inskickad",approved_awaiting_payment:"Godkänd – inväntar betalning",payment_received:"Betalning registrerad – aktivering återstår",active:"Aktiv medlem",rejected:"Avslagen"};
  host.innerHTML=rows.map(row=>{
    const address=[row.street_address,row.postal_code,row.city].filter(Boolean).join(", ");
    const actions=row.status==="submitted"?'<button data-portal-approve="'+row.id+'">Godkänn</button><button data-portal-reject="'+row.id+'">Avslå</button>':row.status==="approved_awaiting_payment"?'<button data-portal-paid="'+row.id+'">Registrera betalning</button>':"";
    return '<article class="portal-application"><div><strong>'+escapeHtml(row.applicant_name)+'</strong><small>'+escapeHtml(row.email)+' · '+escapeHtml(address||"Adress saknas")+'</small><small>'+escapeHtml(labels[row.status]||row.status)+' · '+Number(row.fee_amount).toLocaleString("sv-SE")+' kr · '+dateTime(row.created_at)+'</small>'+(row.message?'<p>'+escapeHtml(row.message)+'</p>':'')+'</div><div class="portal-application-actions">'+actions+'</div></article>';
  }).join("");
  refreshPortalLucide();
  host.querySelectorAll("[data-portal-approve]").forEach(b=>b.addEventListener("click",()=>updateApplication(b.dataset.portalApprove,{status:"approved_awaiting_payment",approved_at:new Date().toISOString(),approved_by:accountUser.id},"Ansökan godkänd. Betalningsmejl skickas inte ännu eftersom e-postutskick inte är konfigurerat.")));
  host.querySelectorAll("[data-portal-reject]").forEach(b=>b.addEventListener("click",()=>updateApplication(b.dataset.portalReject,{status:"rejected"},"Ansökan har avslagits.")));
  host.querySelectorAll("[data-portal-paid]").forEach(b=>b.addEventListener("click",()=>updateApplication(b.dataset.portalPaid,{status:"payment_received",payment_received_at:new Date().toISOString()},"Betalningen är registrerad. Medlemskapet är ännu inte aktiverat.")));
}
async function updateApplication(id,values,success) {
  const {error}=await client.from("membership_applications").update({...values,updated_at:new Date().toISOString()}).eq("id",id);
  if(error){window.alert("Ändringen kunde inte sparas. Kontrollera behörigheten.");return;}
  window.alert(success);await loadApplications();
}

async function loadNews() {
  const host=document.querySelector("#portal-news");
  const {data,error}=await client.from("association_news").select("id,title,summary,body,audience,status,published_at,created_at,event_id").order("created_at",{ascending:false}).limit(30);
  if(error){host.innerHTML='<p class="portal-empty">Nyheterna kunde inte hämtas just nu.</p>';return;}
  const rows=data||[];
  const linkedIds=[...new Set(rows.map(row=>row.event_id).filter(Boolean))];
  const eventById=new Map();
  if(linkedIds.length){
    const {data:linkedEvents}=await client.from("association_events").select("id,title,starts_at,location,audience,status").in("id",linkedIds).in("status",["published","cancelled"]);
    (linkedEvents||[]).forEach(item=>eventById.set(item.id,item));
  }
  if(!rows.length){host.innerHTML='<p class="portal-empty">Det finns inga nyheter att visa ännu.</p>';return;}
  const audience={public:"Alla",members:"Medlemmar",tenants:"Hyresgäster",members_and_tenants:"Medlemmar och hyresgäster"};
  host.innerHTML=rows.map(row=>{
    const linked=row.event_id?eventById.get(row.event_id):null;
    const linkedCard=linked?'<div class="portal-news-event"><span>ANKNUTET EVENEMANG</span><strong>'+escapeHtml(linked.title)+'</strong><small>'+escapeHtml(new Date(linked.starts_at).toLocaleDateString("sv-SE",{weekday:"long",day:"numeric",month:"long",year:"numeric"}))+(linked.location?' · '+escapeHtml(linked.location):'')+(linked.status==="cancelled"?' · Inställt':'')+'</small><a href="index.html?event='+encodeURIComponent(linked.id)+'#evenemang">Läs mer om evenemanget <i data-lucide="arrow-right"></i></a></div>':'';
    return '<article class="portal-news-item"><div><strong>'+escapeHtml(row.title)+'</strong><small>'+escapeHtml(audience[row.audience]||row.audience)+' · '+(row.status==="published"?"Publicerad":row.status==="draft"?"Utkast":"Arkiverad")+'</small><p>'+escapeHtml(row.summary||row.body||"")+'</p>'+linkedCard+'</div>'+(isNewsEditor?'<div class="portal-news-actions"><button data-news-edit="'+row.id+'">Redigera</button><select data-news-status="'+row.id+'"><option value="draft" '+(row.status==="draft"?"selected":"")+' >Utkast</option><option value="published" '+(row.status==="published"?"selected":"")+' >Publicerad</option><option value="archived" '+(row.status==="archived"?"selected":"")+' >Arkiverad</option></select><button data-news-save="'+row.id+'">Spara status</button></div>':"")+'</article>';
  }).join("");
  refreshPortalLucide();
  host.querySelectorAll("[data-news-edit]").forEach(button=>button.addEventListener("click",()=>{
    const row=rows.find(x=>x.id===button.dataset.newsEdit),form=document.querySelector("#portal-news-form");
    if(!row||!form)return;
    editingNewsId=row.id;
    form.elements.title.value=row.title;
    form.elements.audience.value=row.audience;
    form.elements.summary.value=row.summary||"";
    form.elements.body.value=row.body||"";
    form.elements.status.value=row.status;
    form.querySelector('button[type="submit"]').innerHTML='Spara ändringar <i data-lucide="arrow-right"></i>'; refreshPortalLucide();
    setFeedback("portal-news-feedback","Redigerar: "+row.title);
    form.scrollIntoView({behavior:"smooth",block:"center"});
  }));
  if(isNewsEditor) host.querySelectorAll(".portal-news-item").forEach((article,index)=>{
    const edit=document.createElement("button");
    edit.type="button";edit.className="portal-news-edit";edit.textContent="Redigera";
    edit.addEventListener("click",()=>{
      const row=rows[index],form=document.querySelector("#portal-news-form");
      editingNewsId=row.id;
      form.elements.title.value=row.title;
      form.elements.audience.value=row.audience;
      form.elements.summary.value=row.summary||"";
      form.elements.body.value=row.body||"";
      form.elements.status.value=row.status;
      form.querySelector('button[type="submit"]').innerHTML='Spara ändringar <i data-lucide="arrow-right"></i>'; refreshPortalLucide();
      setFeedback("portal-news-feedback","Redigerar: "+row.title);
      form.scrollIntoView({behavior:"smooth",block:"center"});
    });
    article.querySelector(".portal-news-actions")?.prepend(edit);
  });
  host.querySelectorAll("[data-news-save]").forEach(button=>button.addEventListener("click",async()=>{
    const id=button.dataset.newsSave,select=host.querySelector('[data-news-status="'+id+'"]');
    const values={status:select.value,updated_at:new Date().toISOString()};
    if(select.value==="published")values.published_at=new Date().toISOString();
    const {error:updateError}=await client.from("association_news").update(values).eq("id",id);
    if(updateError){setFeedback("portal-news-feedback","Nyheten kunde inte uppdateras.",true);return;}
    setFeedback("portal-news-feedback","Publiceringsstatus uppdaterad.");await loadNews();
  }));
}
document.querySelector("#portal-news-form").addEventListener("submit",async event=>{
  event.preventDefault();
  const form=event.currentTarget,values=new FormData(form),button=form.querySelector("button");
  const title=String(values.get("title")||"").trim(),body=String(values.get("body")||"").trim();if(!title||!body)return;
  button.disabled=true;setFeedback("portal-news-feedback","Sparar nyhet…");
  const newsStatus=String(values.get("status")||"draft");
  const payload={title,summary:String(values.get("summary")||"").trim(),body,audience:String(values.get("audience")||"public"),status:newsStatus,published_at:newsStatus==="published"?new Date().toISOString():null,updated_at:new Date().toISOString()};
  const result=editingNewsId?await client.from("association_news").update(payload).eq("id",editingNewsId):await client.from("association_news").insert({...payload,created_by:accountUser.id});
  const {error}=result;
  button.disabled=false;
  if(error){setFeedback("portal-news-feedback","Nyheten kunde inte sparas. Kontrollera behörigheten.",true);return;}
  form.reset();editingNewsId=null;form.querySelector("button[type=\"submit\"]").innerHTML='Spara nyhet <i data-lucide="arrow-right"></i>'; refreshPortalLucide();setFeedback("portal-news-feedback","Nyheten har sparats.");await loadNews();
});

document.querySelector("#profile-form").addEventListener("submit",async event=>{
  event.preventDefault();
  const form=event.currentTarget,values=new FormData(form),button=form.querySelector("button");
  const email=String(values.get("email")||"").trim(),phone=String(values.get("phone")||"").trim(),birthDate=String(values.get("birth_date")||"").trim();
  button.disabled=true;setFeedback("profile-feedback","Sparar…");
  if(portalData?.profile){
    const {data,error}=await client.functions.invoke("admin-users",{body:{action:"portal_update_contact",email,phone,birth_date:birthDate}});
    button.disabled=false;
    if(error||data?.error){setFeedback("profile-feedback",data?.error||"Kontaktuppgifterna kunde inte sparas.",true);return;}
    portalData.profile.email=email;portalData.profile.phone=phone;portalData.profile.birth_date=birthDate||null;
    renderBirthSummary(portalData.profile.birth_date);
    if(greeting)greeting.textContent=greetingFor(portalData.profile.full_name||accountUser.user_metadata?.display_name||"",portalData.profile.birth_date);
    setFeedback("profile-feedback","Dina kontaktuppgifter har uppdaterats i föreningens personregister.");
    return;
  }
  const {data,error}=await client.auth.updateUser({data:{...accountUser.user_metadata,phone}});
  button.disabled=false;
  if(error){setFeedback("profile-feedback","Profilen kunde inte uppdateras.",true);return;}
  accountUser=data.user;setFeedback("profile-feedback","Dina uppgifter har sparats.");
});

function subscribePortalRealtime() {
  portalChannels.forEach(channel=>client.removeChannel(channel));portalChannels=[];
  portalChannels.push(client.channel("portal-notifications-"+accountUser.id).on("postgres_changes",{event:"INSERT",schema:"public",table:"app_notifications"},loadNotifications).subscribe());
  if(canManageTasks)portalChannels.push(client.channel("portal-tasks-"+accountUser.id).on("postgres_changes",{event:"*",schema:"public",table:"work_tasks"},loadTasks).subscribe());
}
logout.addEventListener("click",async()=>{
  logout.disabled=true;const {error}=await client.auth.signOut();
  if(error){logout.disabled=false;status.textContent="Det gick inte att logga ut just nu. Försök igen.";return;}
  window.location.replace("login.html");
});
if(new URLSearchParams(window.location.search).get("reset")==="1")resetPanel.hidden=false;
resetForm.addEventListener("submit",async event=>{
  event.preventDefault();const password=document.querySelector("#new-password").value;
  const confirmation=document.querySelector("#new-password-confirm").value;
  if(password.length<10)return message("Lösenordet behöver vara minst 10 tecken.",true);
  if(password!==confirmation)return message("Lösenorden stämmer inte överens.",true);
  const {error}=await client.auth.updateUser({password});
  if(error)return message("Lösenordet kunde inte uppdateras. Öppna återställningslänken igen och försök på nytt.",true);
  const completed=await client.functions.invoke("admin-users",{body:{action:"complete_first_login"}});
  if(completed.error||completed.data?.error)return message("Lösenordet är ändrat, men kontot kunde inte slutföra första inloggningen. Kontakta föreningen.",true);
  await client.auth.refreshSession();
  message("Ditt lösenord är uppdaterat.");resetForm.reset();window.location.replace("konto.html");
});
client.auth.onAuthStateChange((event,session)=>{if(event==="SIGNED_OUT"||(!session&&event==="INITIAL_SESSION"))window.location.replace("login.html");});
document.querySelector("#portal-header-bell")?.addEventListener("click",()=>document.querySelector("#portal-notifications")?.scrollIntoView({behavior:"smooth",block:"start"}));
loadAccount();