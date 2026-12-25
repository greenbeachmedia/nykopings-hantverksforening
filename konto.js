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
const passwordRecoveryKey = "nhf_password_recovery_pending";
let isPasswordRecovery = new URLSearchParams(window.location.search).get("reset") === "1" || new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery" || sessionStorage.getItem(passwordRecoveryKey) === "1";
let isForcedPasswordChange = false;

function showPasswordRecovery(forced = false) {
  isPasswordRecovery = true;
  sessionStorage.setItem(passwordRecoveryKey, "1");
  document.body.classList.add("password-recovery-active");
  resetPanel.hidden = false;
  resetPanel.querySelector("h2").textContent = forced ? "Byt ditt tillfälliga lösenord" : "Välj ett nytt lösenord";
  resetPanel.querySelector(".account-lead").textContent = forced
    ? "Av säkerhetsskäl behöver du byta ditt tillfälliga lösenord innan du kan fortsätta."
    : "Ange och bekräfta ett nytt lösenord för ditt konto.";
  const dashboard = document.querySelector(".account-dashboard");
  Array.from(dashboard.children).forEach(node => { if (node !== resetPanel) node.hidden = true; });
  document.querySelector(".account-actions").hidden = true;
}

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
  const housingHost=document.querySelector("#portal-housing");
  const housing=data.housing||[], parking=data.parking||[];
  housingPanel.hidden=!(housing.length || data.roles?.tenant);
  const money=value=>Number(value||0).toLocaleString("sv-SE",{maximumFractionDigits:0})+" kr";
  housingHost.innerHTML=housing.length?housing.map(item=>{
    const rooms=Number(item.rooms)===1?"1 rum med kokvrå":(item.rooms?String(item.rooms).replace(".",",")+" rum och kök":"Rum ej angivet");
    const storage=(item.storage||[]).map(s=>escapeHtml((s.storage_type||"Förråd")+" "+(s.storage_number||""))).join(", ");
    const residents=(item.co_residents||[]).map(escapeHtml).join(", ");
    const itemParking=Array.isArray(item.parking)?item.parking:[];
    const residentIds=new Set([data.profile?.id,...(item.co_resident_ids||[])].filter(Boolean));
    const assignedParking=Array.from(new Map([...itemParking,...parking.filter(p=>p.apartment_id===item.apartment_id||(!p.apartment_id&&p.tenant_id&&residentIds.has(p.tenant_id)))].map(p=>[p.id||[p.tenant_id,p.parking_number].join("-"),p])).values());
    const parkingFee=assignedParking.reduce((sum,p)=>sum+Number(p.monthly_fee||0),0);
    const rent=Number(item.ordinary_rent||0),discount=Number(item.discount_amount||0),total=Math.max(0,rent-discount+parkingFee);
    const statusDate=value=>value?new Date(value+"T12:00:00").toLocaleDateString("sv-SE",{day:"numeric",month:"long",year:"numeric"}):"";
    const tenureDuration=value=>{
      if(!value)return "";
      const start=new Date(value+"T12:00:00"),now=new Date();
      let years=now.getFullYear()-start.getFullYear();
      let months=now.getMonth()-start.getMonth();
      if(now.getDate()<start.getDate())months--;
      if(months<0){years--;months+=12;}
      if(years<0)return "";
      const parts=[];
      if(years)parts.push(years+" år");
      if(months||!years)parts.push(months+" "+(months===1?"månad":"månader"));
      return parts.join(" och ");
    };
    const householdNarrative=item=>{
      if(!item.move_in_date)return "";
      const ownName=String(data.profile?.full_name||"Du").trim();
      const history=(item.household_history||[]).filter(x=>x.full_name&&x.move_in_date).slice();
      if(!history.some(x=>x.full_name===ownName))history.push({full_name:ownName||"Du",move_in_date:item.move_in_date});
      history.sort((a,b)=>String(a.move_in_date).localeCompare(String(b.move_in_date)));
      if(history.length<2)return "Du har bott här sedan "+statusDate(item.move_in_date)+" – i "+tenureDuration(item.move_in_date)+".";
      const starts=[...new Set(history.map(x=>x.move_in_date))].sort();
      const latest=starts[starts.length-1];
      if(starts.length===1)return "Ni har bott tillsammans sedan "+statusDate(latest)+" – i "+tenureDuration(latest)+".";
      const others=history.filter(x=>x.full_name!==ownName).map(x=>x.full_name+" flyttade in "+statusDate(x.move_in_date));
      return "Du har bott här sedan "+statusDate(item.move_in_date)+". "+others.join("; ")+". Ni har bott tillsammans sedan "+statusDate(latest)+" – i "+tenureDuration(latest)+".";
    };
    const upcoming=item.upcoming_rent;
    const upcomingDate=upcoming?.valid_from?new Date(upcoming.valid_from+"T00:00:00"):null;
    const today=new Date();today.setHours(0,0,0,0);
    const upcomingRent=Number(upcoming?.ordinary_rent||0),upcomingDiscount=Number(upcoming?.discount_amount||0);
    const upcomingTotal=Math.max(0,upcomingRent-upcomingDiscount+parkingFee);
    const rentDifference=upcomingTotal-total;
    const rentChangeText=rentDifference>0?"höjs med "+money(rentDifference):rentDifference<0?"sänks med "+money(Math.abs(rentDifference)):"är oförändrad";
    const rentNotice=upcomingDate&&upcomingDate>today
      ? '<aside class="portal-upcoming-rent" role="status"><div class="portal-upcoming-rent-heading"><strong><i data-lucide="calendar-clock"></i> Kommande hyresändring</strong><span>Gäller från '+statusDate(upcoming.valid_from)+'</span></div><p>Din månadskostnad '+rentChangeText+'.</p><div class="portal-upcoming-rent-values"><div><span>Nuvarande per månad</span><strong>'+money(total)+'</strong></div><div><span>Från '+statusDate(upcoming.valid_from)+'</span><strong>'+money(upcomingTotal)+'</strong></div></div>'+(upcoming.change_note?'<small>'+escapeHtml(upcoming.change_note)+'</small>':'')+'<small class="portal-upcoming-rent-note">Beloppen visar total månadskostnad inklusive registrerad parkering.</small></aside>'
      : '';
    const parkingSection='<div class="portal-housing-detail portal-housing-parking"><span>Parkering</span><strong>'+ (assignedParking.length?assignedParking.map(p=>escapeHtml(({parking:"P-plats",garage:"Garage",carport:"Carport"})[p.space_type]||"Parkering")+" "+escapeHtml(p.parking_number||"")+(p.assigned_to?" · "+escapeHtml(p.assigned_to):"")).join(", "):"Ingen parkering registrerad")+'</strong></div>';
    const housingStatus=item.tenancy_end_date
      ? '<div class="portal-housing-status portal-housing-status-notice"><strong>Boendet är uppsagt</strong><span>Boendeperioden avslutas '+statusDate(item.tenancy_end_date)+'.</span>'+(item.vacant_from?'<span>Lägenheten blir ledig från '+statusDate(item.vacant_from)+'.</span>':'')+'</div>'
      : item.person_move_out_date
        ? '<div class="portal-housing-status portal-housing-status-notice"><strong>Din utflytt är planerad</strong><span>Registrerat utflyttningsdatum: '+statusDate(item.person_move_out_date)+'.</span>'+(item.co_residents?.length?'<span>Lägenheten är fortsatt uthyrd eftersom fler boende finns registrerade.</span>':item.vacant_from?'<span>Lägenheten blir ledig från '+statusDate(item.vacant_from)+'.</span>':'')+'</div>'
        : item.vacant_from
          ? '<div class="portal-housing-status portal-housing-status-notice"><strong>Utflytt är planerad</strong><span>Lägenheten blir ledig från '+statusDate(item.vacant_from)+'.</span></div>'
          : '';
    return `<article class="portal-housing-card"><div class="portal-housing-address"><strong>${escapeHtml(item.street_address||"Adress saknas")}</strong><span>${escapeHtml([item.postal_code,item.city].filter(Boolean).join(" "))}</span></div><div class="portal-housing-internal-number"><span>Föreningens lägenhetsnummer</span><strong>${item.apartment_number?escapeHtml(item.apartment_number):"Ej angivet"}</strong></div>${housingStatus}${rentNotice}<div class="portal-housing-meta">${item.area_sqm?`<span class="portal-housing-badge">${escapeHtml(String(item.area_sqm).replace(".",","))} m²</span>`:""}<span class="portal-housing-badge">${escapeHtml(rooms)}</span><span class="portal-housing-movein">Inflyttad ${item.move_in_date?new Date(item.move_in_date+"T12:00:00").toLocaleDateString("sv-SE"):"—"}</span>${item.move_in_date?`<span class="portal-housing-tenure">${escapeHtml(householdNarrative(item))}</span>`:""}</div>${residents?`<div class="portal-housing-detail"><span>Bor tillsammans med</span><strong>${residents}</strong></div>`:""}<div class="portal-housing-rent"><div><span>Grundhyra</span><strong>${money(rent)}</strong></div>${discount?`<div><span>Hyresrabatt</span><strong>− ${money(discount)}</strong></div>`:""}${parkingFee?`<div><span>Parkering</span><strong>+ ${money(parkingFee)}</strong></div>`:""}<div class="portal-housing-total"><span>Totalt per månad</span><strong>${money(total)}</strong></div></div>${parkingSection}${storage?`<div class="portal-housing-detail"><span>Förråd</span><strong>${storage}</strong></div>`:""}</article>`;
  }).join(""):'<p class="portal-empty">Inget aktivt boende finns registrerat på ditt personkort.</p>';
  refreshPortalLucide();
  const localPanel=document.querySelector("#portal-local-rentals-panel");
  const localHost=document.querySelector("#portal-local-rentals");
  const localRentals=data.local_rentals||[];
  if(localPanel&&localHost){
    localPanel.hidden=!localRentals.length;
    localHost.innerHTML=localRentals.map(item=>{
      const rent=Number(item.monthly_rent||0);
      const date=value=>value?new Date(value+"T12:00:00").toLocaleDateString("sv-SE",{day:"numeric",month:"long",year:"numeric"}):"";
      return '<article class="portal-local-rental-card"><div class="portal-local-rental-heading"><div><strong>'+escapeHtml(item.name||"Lokal")+'</strong><span>'+escapeHtml(item.address||"Adress saknas")+'</span></div><span class="portal-local-rental-type">Lokal</span></div><div class="portal-local-rental-meta">'+(item.area_sqm?'<span>'+escapeHtml(String(item.area_sqm).replace(".",","))+' m²</span>':"")+'<span>Hyresstart '+date(item.start_date)+'</span>'+(item.end_date?'<span>Avslutas '+date(item.end_date)+'</span>':'<span>Pågående avtal</span>')+'</div><div class="portal-local-rental-fee"><span>Hyra per månad</span><strong>'+(rent>0?money(rent):'Hyresbelopp saknas i registret')+'</strong></div></article>';
    }).join("");
  }
  const documentsPanel=document.querySelector("#portal-documents-panel");
  const documentsHost=document.querySelector("#portal-documents");
  const documents=data.documents||[];
  if(documentsPanel&&documentsHost){
    documentsPanel.hidden=!documents.length;
    documentsHost.innerHTML=documents.length?documents.map(doc=>{
      const date=doc.document_date?new Date(doc.document_date+"T12:00:00").toLocaleDateString("sv-SE"):"";
      return '<article class="portal-document-card"><span class="portal-document-icon"><i data-lucide="file-pdf"></i></span><div><strong>'+escapeHtml(doc.title||"Avtal")+'</strong><small>'+escapeHtml([doc.document_type,date].filter(Boolean).join(" · "))+'</small></div><a href="'+escapeHtml(doc.signed_url)+'" target="_blank" rel="noopener noreferrer">Öppna PDF <span>↗</span></a></article>';
    }).join(""):'<p class="portal-empty">Inga avtal är publicerade för ditt konto ännu.</p>';
  }
  const roles=data.roles||{};
  const tenantContactPanel=document.querySelector(".account-contact-panel");
  if(tenantContactPanel)tenantContactPanel.hidden=!Boolean(roles.tenant);
  const roleDefinitions=[["member","MEDLEM","Medlem i föreningen."],["tenant","HYRESGÄST","Aktivt hyresboende hos föreningen."],["board","STYRELSE","Uppdrag i föreningens styrelse."]];
  const activeRoleDefinitions=roleDefinitions.filter(([key])=>roles[key]);
  if(roleList){roleList.innerHTML=activeRoleDefinitions.map(([,label])=>'<span class="account-role">'+label+'</span>').join("");roleList.hidden=!activeRoleDefinitions.length;}
  const roleGuide=document.querySelector(".account-role-guide");
  if(roleGuide){roleGuide.hidden=!activeRoleDefinitions.length;roleGuide.innerHTML=activeRoleDefinitions.length?'<p class="account-guide-title">Märkningarna på ditt personkort</p>'+activeRoleDefinitions.map(([,label,description])=>'<div class="account-role-guide-row"><span class="account-role">'+label+'</span><span>'+description+'</span></div>').join(""):"";}
  refreshPortalLucide();
}
async function loadAccount() {
  const housingPanel=document.querySelector("#portal-housing-panel");
  const housingHost=document.querySelector("#portal-housing");
  if(housingPanel)housingPanel.hidden=true;
  if(housingHost)housingHost.innerHTML="";
  if(isPasswordRecovery){
    showPasswordRecovery();
    const {data:{session}}=await client.auth.getSession();
    if(!session)message("Återställningslänken är ogiltig eller har gått ut. Begär en ny länk och försök igen.",true);
    return;
  }
  const sessionResult=await Promise.race([
    client.auth.getSession(),
    new Promise((_,reject)=>setTimeout(()=>reject(new Error("Inloggningen svarar inte. Kontrollera anslutningen och ladda om sidan.")),10000))
  ]);
  const {data:{session},error:sessionError}=sessionResult;
  if(sessionError||!session){window.location.replace("login.html");return;}
  if(isPasswordRecovery){showPasswordRecovery();return;}
  accountUser=session.user;
  if(accountUser.app_metadata?.portal_disabled===true){await client.auth.signOut();window.location.replace("login.html");return;}
  if(accountUser.app_metadata?.must_change_password===true){
    isForcedPasswordChange=true;
    showPasswordRecovery(true);
    return;
  }
  // Styrelseåtkomst ska inte vara beroende av att Mina sidor kan läsa boendeuppgifter.
  // Kontrollera rollerna separat innan portal_data hämtas, så att länken finns även vid serverfel.
  const viewRoleResult=await client.from("association_user_roles").select("role").eq("user_id",accountUser.id).eq("is_active",true).in("role",["association_admin","master","board"]);
  const viewRoles=viewRoleResult.error?[]:(viewRoleResult.data||[]).map(row=>row.role);
  const canSwitchWorkspace=viewRoles.includes("association_admin")||viewRoles.includes("master");
  const switcher=document.querySelector("#role-view-switcher");
  if(switcher)switcher.hidden=!canSwitchWorkspace;
  if(!viewRoleResult.error&&viewRoles.some(role=>["board","master","association_admin"].includes(role))){
    const welcome=document.querySelector(".account-welcome");
    if(welcome&&!document.querySelector("#open-board-workspace")){
      const link=document.createElement("a");
      link.id="open-board-workspace";
      link.className="button button-dark account-workspace-link";
      link.href="styrelse.html";
      link.innerHTML='Öppna styrelsens arbetsyta <i data-lucide="arrow-up-right"></i>';
      welcome.append(link);
      refreshPortalLucide();
    }
  }

  if(isPasswordRecovery){showPasswordRecovery();return;}
  const portalRequest=client.functions.invoke("portal-data",{body:{}});
  const portalTimeout=new Promise(resolve=>setTimeout(()=>resolve({
    data:{error:"Servern svarar inte på boendeförfrågan ännu. Försök igen om en liten stund."},
    error:null
  }),15000));
  const {data,error}=await Promise.race([portalRequest,portalTimeout]);
  if(error||data?.error){
    const loginEmailNode=document.querySelector("#account-login-email");
    if(loginEmailNode)loginEmailNode.textContent=accountUser.email||"Ingen e-postadress registrerad";
    status.hidden=false;
    status.classList.add("is-error");
    status.textContent=data?.error||"Dina föreningsuppgifter kunde inte hämtas just nu.";
    console.error("Mina sidor: portal_data kunde inte hämtas", error||data?.error);
    const housingPanel=document.querySelector("#portal-housing-panel");
    if(housingPanel)housingPanel.hidden=true;
    return;
  }
  portalData=data;
  const loginEmailNode=document.querySelector("#account-login-email");
  if(loginEmailNode)loginEmailNode.textContent=accountUser.email||"Ingen e-postadress registrerad";
  if(!data.profile){status.textContent="Ditt konto är inte kopplat till ett personkort. Kontakta föreningen.";return;}
  const headerIdentity=document.querySelector("#portal-account-identity");
  if(headerIdentity){
    const fullName=String(data.profile.full_name||accountUser.user_metadata?.display_name||accountUser.email||"Mitt konto").trim();
    const initials=fullName.split(/\\s+/).slice(0,2).map(part=>part.charAt(0)).join("").toUpperCase();
    headerIdentity.innerHTML='<span class="portal-user-avatar" aria-hidden="true">'+escapeHtml(initials)+'</span><span class="portal-user-name">'+escapeHtml(fullName)+'</span>';
    headerIdentity.hidden=false;
  }
  document.querySelector("#profile-name").value=data.profile.full_name||"";
  document.querySelector("#profile-email").value=data.profile.email||"";
  document.querySelector("#profile-phone").value=data.profile.phone||"";
  document.querySelector("#contact-name").value=data.profile.full_name||"";
  document.querySelector("#contact-email").value=data.profile.email||accountUser.email||"";
  const contactAddress=(data.housing||[]).map(home=>[home.street_address,home.apartment_number?"lgh "+home.apartment_number:"",home.postal_code,home.city].filter(Boolean).join(" ")).join("; ");
  document.querySelector("#contact-address").value=contactAddress||"Ingen aktiv bostadsadress registrerad";
  const boardHost=document.querySelector("#portal-board-contacts");
  const boardContacts=Array.isArray(data.board_contacts)?data.board_contacts:[];
  if(boardHost){
    boardHost.innerHTML=boardContacts.length?boardContacts.map(person=>{
      const positions=(person.positions||[]).map(escapeHtml).join(" · ");
      const email=person.email?'<a href="mailto:'+escapeHtml(person.email)+'">'+escapeHtml(person.email)+'</a>':"";
      const phone=person.phone?'<a href="tel:'+escapeHtml(String(person.phone).replace(/[^+\\d]/g,""))+'">'+escapeHtml(person.phone)+'</a>':"";
      return '<article class="portal-board-contact"><div><strong>'+escapeHtml(person.name||"")+'</strong><span>'+positions+'</span></div><div class="portal-board-contact-links">'+email+phone+'</div></article>';
    }).join(""):'<p class="portal-empty">Styrelsens kontaktuppgifter kunde inte hämtas just nu.</p>';
  }

  const contactStatus=await client.functions.invoke("admin-users",{body:{action:"portal_contact_status"}});
  const contactButton=document.querySelector("#portal-contact-form button[type=submit]");
  const contactNote=document.querySelector("#contact-setup-note");
  const contactReady=!contactStatus.error&&contactStatus.data?.configured===true;
  if(contactButton)contactButton.disabled=!contactReady;
  if(contactNote)contactNote.textContent=contactReady?"Meddelandet skickas direkt till föreningens gemensamma e-postadress. Dina personuppgifter hämtas från ditt inloggade konto.":"Kontaktformuläret aktiveras när föreningens Brevo-konto är anslutet.";
  document.querySelector("#profile-birth-date").value=data.profile.birth_date||"";
  document.querySelector("#profile-birth-date-field").hidden=false;
  if(greeting)greeting.textContent=greetingFor(data.profile.full_name||accountUser.user_metadata?.display_name||"",data.profile.birth_date);
  renderBirthSummary(data.profile.birth_date);renderPortalData(data);
  document.querySelector(".account-status-panel")?.setAttribute("hidden","");
  status.hidden=true;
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

document.querySelector("#portal-contact-form").addEventListener("submit",async event=>{
  event.preventDefault();
  const form=event.currentTarget,button=form.querySelector('button[type="submit"]');
  const subject=String(form.elements.subject.value||"").trim();
  const messageText=String(form.elements.message.value||"").trim();
  if(messageText.length<10){setFeedback("contact-feedback","Skriv ett meddelande på minst 10 tecken.",true);return;}
  button.disabled=true;setFeedback("contact-feedback","Skickar meddelandet…");
  const {data,error}=await client.functions.invoke("admin-users",{body:{action:"portal_contact",subject,message:messageText}});
  button.disabled=false;
  if(error||data?.error){setFeedback("contact-feedback",data?.error||"Meddelandet kunde inte skickas just nu.",true);return;}
  form.elements.message.value="";
  form.elements.subject.value="Föreningen";
  setFeedback("contact-feedback","Tack! Ditt meddelande har skickats till föreningen.");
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
async function signOutAccount(button) {
  const buttons=[logout,document.querySelector("#menu-logout-button")].filter(Boolean);
  buttons.forEach(item=>{item.disabled=true;});
  if(button)button.setAttribute("aria-busy","true");
  try {
    const {error}=await client.auth.signOut({scope:"local"});
    if(error)throw error;
    window.location.replace("login.html");
  } catch(error) {
    buttons.forEach(item=>{item.disabled=false;item.removeAttribute("aria-busy");});
    status.hidden=false;
    status.textContent="Det gick inte att logga ut just nu. Kontrollera anslutningen och försök igen.";
  }
}
logout?.addEventListener("click",()=>signOutAccount(logout));

document.querySelector("#account-password-form")?.addEventListener("submit",async event=>{
  event.preventDefault();
  const form=event.currentTarget,button=form.querySelector("button[type=submit]"),password=document.querySelector("#account-new-password").value,confirmation=document.querySelector("#account-new-password-confirm").value,feedback=document.querySelector("#account-password-feedback");
  if(password.length<10){feedback.textContent="Lösenordet behöver vara minst 10 tecken.";feedback.classList.add("is-error");return;}
  if(password!==confirmation){feedback.textContent="Lösenorden stämmer inte överens.";feedback.classList.add("is-error");return;}
  button.disabled=true;feedback.classList.remove("is-error");feedback.textContent="Uppdaterar lösenord…";
  const {error}=await client.auth.updateUser({password});
  button.disabled=false;
  if(error){feedback.textContent="Lösenordet kunde inte uppdateras. Försök igen.";feedback.classList.add("is-error");return;}
  form.reset();feedback.textContent="Ditt lösenord har uppdaterats.";
});
resetForm.addEventListener("submit",async event=>{
  event.preventDefault();const password=document.querySelector("#new-password").value;
  const confirmation=document.querySelector("#new-password-confirm").value;
  if(password.length<10)return message("Lösenordet behöver vara minst 10 tecken.",true);
  if(password!==confirmation)return message("Lösenorden stämmer inte överens.",true);
  const {error}=await client.auth.updateUser({password});
  if(error)return message("Lösenordet kunde inte uppdateras. Öppna återställningslänken igen och försök på nytt.",true);
  if(isForcedPasswordChange){
    const completed=await client.functions.invoke("admin-users",{body:{action:"complete_first_login"}});
    if(completed.error||completed.data?.error)return message("Lösenordet är ändrat, men kontot kunde inte slutföra första inloggningen. Kontakta föreningen.",true);
    await client.auth.refreshSession();
    sessionStorage.removeItem(passwordRecoveryKey);
    message("Ditt lösenord är uppdaterat.");resetForm.reset();window.location.replace("konto.html");
    return;
  }
  message("Ditt lösenord är uppdaterat. Mina sidor öppnas nu.");
  resetForm.reset();
  sessionStorage.removeItem(passwordRecoveryKey);
  await client.auth.refreshSession();
  window.location.replace("konto.html");
});
client.auth.onAuthStateChange((event,session)=>{
  if(event==="PASSWORD_RECOVERY"){showPasswordRecovery();return;}
  if(event==="SIGNED_OUT"||(!session&&event==="INITIAL_SESSION"))window.location.replace("login.html");
});
document.querySelector("#portal-header-bell")?.addEventListener("click",()=>document.querySelector("#portal-notifications")?.scrollIntoView({behavior:"smooth",block:"start"}));

loadAccount().catch(error=>{
  console.error("Mina sidor: oväntat fel vid inläsning",error);
  status.hidden=false;
  status.classList.add("is-error");
  status.textContent="Mina sidor kunde inte läsa in uppgifterna. Försök ladda om sidan.";
  const housingPanel=document.querySelector("#portal-housing-panel");
  if(housingPanel)housingPanel.hidden=true;
});