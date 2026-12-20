const client=window.nhfSupabase;
let boardUser=null,isMaster=false,isAssociationAdmin=false,boardMembers=[],boardRoster=[],yearItems=[],associationEvents=[],tasks=[],documents=[],notices=[],boardChannel=null;
let calendarYear=new Date().getFullYear(),calendarMonth=new Date().getMonth(),activeCalendarItem=null;
const $=selector=>document.querySelector(selector);
const escapeHtml=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[char]));
const dateLabel=value=>value?new Date(value+"T12:00:00").toLocaleDateString("sv-SE",{day:"numeric",month:"long",year:"numeric"}):"";
const localDateKey=(date=new Date())=>date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0")+"-"+String(date.getDate()).padStart(2,"0");
const setFeedback=(id,text,error=false)=>{const node=$("#"+id);if(node){node.textContent=text;node.classList.toggle("is-error",error);}};
const refreshIcons=()=>window.lucide?.createIcons?.();

async function bootBoardroom(){
  const {data:{session},error}=await client.auth.getSession();
  if(error||!session){window.location.replace("login.html");return;}
  boardUser=session.user;
  if(boardUser.app_metadata?.portal_disabled===true){await client.auth.signOut();window.location.replace("login.html");return;}
  if(boardUser.app_metadata?.must_change_password===true){window.location.replace("konto.html");return;}
  try{await client.functions.invoke("admin-users",{body:{action:"sync_my_board_access"}});}catch(error){console.warn("Styrelseåtkomsten kunde inte synkroniseras",error);}
  try{await client.functions.invoke("admin-users",{body:{action:"portal_data"}});}catch(error){console.warn("Personrollerna kunde inte synkroniseras",error);}
  const [roles,master,access]=await Promise.all([
    client.from("association_user_roles").select("role,is_active").eq("user_id",boardUser.id).eq("is_active",true),
    client.from("user_roles").select("role,is_active").eq("user_id",boardUser.id).eq("is_active",true).maybeSingle(),
    client.from("board_access").select("is_active").eq("user_id",boardUser.id).maybeSingle()
  ]);
  isMaster=master.data?.role==="master";
  isAssociationAdmin=(roles.data||[]).some(x=>x.role==="association_admin");
  const isBoard=(roles.data||[]).some(x=>x.role==="board")||access.data?.is_active===true;
  if(!isMaster&&!isAssociationAdmin&&!isBoard){window.location.replace("konto.html");return;}
  $("#boardroom-user").textContent=boardUser.user_metadata?.display_name||"Inloggad styrelseledamot";
  await loadBoardroom();
  boardChannel=client.channel("public-boardroom-"+boardUser.id)
    .on("postgres_changes",{event:"*",schema:"public",table:"work_tasks"},loadTasks)
    .on("postgres_changes",{event:"*",schema:"public",table:"board_notices"},loadNotices)
    .on("postgres_changes",{event:"*",schema:"public",table:"board_documents"},loadDocuments)
    .on("postgres_changes",{event:"*",schema:"public",table:"board_year_wheel_items"},loadCalendar)
    .subscribe();
}
async function loadBoardroom(){
  const today=localDateKey();
  const [members,peopleResult,assignmentsResult]=await Promise.all([
    client.from("board_access").select("user_id,display_name").eq("is_active",true),
    client.from("tenants").select("id,full_name,email,phone"),
    client.from("board_assignments").select("tenant_id,position_title,start_date,end_date").lte("start_date",today)
  ]);
  boardMembers=members.data||[];
  const peopleById=new Map((peopleResult.data||[]).map(person=>[person.id,person]));
  const unique=new Map();
  (assignmentsResult.data||[]).filter(row=>!row.end_date||row.end_date>=today).forEach(row=>{
    const person=peopleById.get(row.tenant_id);if(!person)return;
    const item=unique.get(person.id)||{person,roles:[]};
    if(row.position_title&&!item.roles.includes(row.position_title))item.roles.push(row.position_title);
    unique.set(person.id,item);
  });
  const order=["Ordförande","Vice ordförande","Kassör","Sekreterare","Ledamot"];
  boardRoster=[...unique.values()].sort((a,b)=>{
    const rank=x=>Math.min(...x.roles.map(role=>{const index=order.indexOf(role);return index<0?order.length:index;}));
    return rank(a)-rank(b)||String(a.person.full_name||"").localeCompare(String(b.person.full_name||""),"sv");
  });
  renderBoardRoster();
  ["#board-task-assignee","#board-calendar-assignee"].forEach(selector=>{
    const select=$(selector);if(!select)return;
    select.innerHTML='<option value="">Inte tilldelad</option><option value="board">Styrelsen · alla med STYRELSE-roll</option>'+boardMembers.map(x=>'<option value="'+escapeHtml(x.user_id)+'">'+escapeHtml(x.display_name||"Styrelsemedlem")+'</option>').join("");
  });
  await Promise.all([loadTasks(),loadCalendar(),loadDocuments(),loadNotices()]);
}
function renderBoardRoster(){
  const host=$("#boardroom-roster-list");if(!host)return;
  host.innerHTML=boardRoster.length?boardRoster.map(({person,roles})=>'<article class="boardroom-roster-card"><div class="boardroom-roster-avatar"><i data-lucide="user-round"></i></div><div class="boardroom-roster-copy"><strong>'+escapeHtml(person.full_name||"Namnlös person")+'</strong><span>'+escapeHtml(roles.join(" · "))+'</span><div class="boardroom-roster-contact">'+(person.email?'<a href="mailto:'+escapeHtml(person.email)+'"><i data-lucide="mail"></i>'+escapeHtml(person.email)+'</a>':'')+(person.phone?'<a href="tel:'+escapeHtml(person.phone.replace(/[^+\\d]/g,""))+'"><i data-lucide="phone"></i>'+escapeHtml(person.phone)+'</a>':'')+(!person.email&&!person.phone?'<small>Inga kontaktuppgifter registrerade.</small>':'')+'</div></div></article>').join(""):'<p class="portal-empty">Inga aktiva styrelseuppdrag finns registrerade.</p>';
  refreshIcons();
}
async function loadTasks(){
  const {data,error}=await client.from("work_tasks").select("*").order("status").order("due_date",{ascending:true,nullsFirst:false}).order("created_at",{ascending:false});
  if(error){$("#board-task-list").innerHTML='<p class="portal-empty">Uppgifterna kunde inte hämtas.</p>';return;}
  tasks=(data||[]).sort((a,b)=>{
    if(a.status!==b.status)return a.status==="open"?-1:1;
    return String(a.due_date||"9999-12-31").localeCompare(String(b.due_date||"9999-12-31"));
  });
  const open=tasks.filter(x=>x.status==="open");
  $("#board-stat-open").textContent=String(open.length);
  $("#board-task-list").innerHTML=tasks.length?tasks.map(x=>{
    const done=x.status==="completed";
    const assigned=x.assigned_to_board?"Styrelsen":(boardMembers.find(m=>m.user_id===x.assigned_to)?.display_name||"Inte tilldelad");
    return '<article class="boardroom-row '+(done?"is-done":"")+'"><button class="boardroom-check" data-task-toggle="'+x.id+'" aria-label="Ändra status">'+(done?"✓":"")+'</button><div class="boardroom-row-copy"><strong>'+escapeHtml(x.title)+'</strong>'+(x.description?'<p>'+escapeHtml(x.description)+'</p>':'')+'<small>'+escapeHtml(assigned)+(x.due_date?' · Klart senast '+dateLabel(x.due_date):'')+'</small></div></article>';
  }).join(""):'<p class="portal-empty">Inga uppgifter finns ännu.</p>';
  $("#board-task-list").querySelectorAll("[data-task-toggle]").forEach(button=>button.addEventListener("click",()=>toggleTask(button.dataset.taskToggle)));
}
async function toggleTask(id){
  const task=tasks.find(x=>x.id===id);if(!task)return;
  const completing=task.status!=="completed";
  const {error}=await client.from("work_tasks").update({
    status:completing?"completed":"open",
    completed_by:completing?boardUser.id:null,
    completed_at:completing?new Date().toISOString():null,
    completed_by_name:completing?(boardUser.user_metadata?.display_name||null):null
  }).eq("id",id);
  if(error){setFeedback("board-task-feedback","Du kan bara ändra uppgifter du ansvarar för eller har skapat.",true);return;}
  await loadTasks();
}
$("#board-task-form").addEventListener("submit",async event=>{
  event.preventDefault();const form=event.currentTarget,data=new FormData(form),assigned=String(data.get("assigned_to")||"");
  const title=String(data.get("title")||"").trim();if(!title)return;
  const {error}=await client.from("work_tasks").insert({title,description:String(data.get("description")||"").trim()||null,assigned_to:assigned&&assigned!=="board"?assigned:null,assigned_to_board:assigned==="board",due_date:data.get("due_date")||null,priority:"normal",created_by:boardUser.id});
  if(error){setFeedback("board-task-feedback","Uppgiften kunde inte sparas.",true);return;}
  form.reset();setFeedback("board-task-feedback","Uppgiften har lagts till.");await loadTasks();
});
async function loadCalendar(){
  const [plans,events]=await Promise.all([
    client.from("board_year_wheel_items").select("*").order("start_date"),
    client.from("association_events").select("id,title,summary,description,location,audience,status,starts_at,ends_at").eq("status","published").in("audience",["public","members","board"]).order("starts_at")
  ]);
  if(plans.error){$("#board-calendar-list").innerHTML='<p class="portal-empty">Kalendern kunde inte hämtas.</p>';return;}
  yearItems=plans.data||[];
  associationEvents=events.error?[]:(events.data||[]);
  const today=localDateKey();
  const upcomingPlans=yearItems.filter(x=>(x.end_date||x.start_date)>=today);
  const upcomingEvents=associationEvents.filter(x=>String(x.starts_at||"").slice(0,10)>=today);
  const rows=[
    ...upcomingPlans.map(x=>({...x,source:"plan",date:x.start_date})),
    ...upcomingEvents.map(x=>({...x,source:"event",date:String(x.starts_at).slice(0,10)}))
  ].sort((a,b)=>(a.date+(a.start_time||"")).localeCompare(b.date+(b.start_time||"")));
  $("#board-stat-calendar").textContent=String(rows.length);
  $("#board-calendar-list").innerHTML=rows.length?rows.map(x=>{
    const date=x.source==="event"?new Date(x.starts_at):new Date(x.start_date+"T12:00:00");
    const time=x.source==="event"?new Date(x.starts_at).toLocaleTimeString("sv-SE",{hour:"2-digit",minute:"2-digit"}):(x.start_time||"").slice(0,5);
    const assigned=x.assigned_to_board?"Styrelsen":(boardMembers.find(m=>m.user_id===x.assigned_to)?.display_name||"");
    return '<article class="boardroom-row"><div class="boardroom-date-chip"><strong>'+date.toLocaleDateString("sv-SE",{day:"numeric"})+'</strong><small>'+date.toLocaleDateString("sv-SE",{month:"short"})+'</small></div><div class="boardroom-row-copy"><strong>'+escapeHtml(x.title)+'</strong><small>'+(x.source==="event"?"Föreningsevenemang":"Styrelseaktivitet")+(time?" · "+escapeHtml(time):"")+(x.location?" · "+escapeHtml(x.location):"")+(assigned?" · "+escapeHtml(assigned):"")+'</small>'+(x.description?'<p>'+escapeHtml(x.description)+'</p>':'')+'</div>'+(x.source==="plan"?'<div class="boardroom-row-actions"><button type="button" data-edit-calendar="'+x.id+'">Ändra</button><button type="button" data-delete-calendar="'+x.id+'">Ta bort</button></div>':'')+'</article>';
  }).join(""):'<p class="portal-empty">Inga kommande händelser är inlagda.</p>';
  $("#board-calendar-list").querySelectorAll("[data-edit-calendar]").forEach(b=>b.addEventListener("click",()=>editCalendarItem(b.dataset.editCalendar)));
  $("#board-calendar-list").querySelectorAll("[data-delete-calendar]").forEach(b=>b.addEventListener("click",()=>deleteCalendarItem(b.dataset.deleteCalendar)));
  renderCalendarGrid();
}
function calendarItemsForGrid(){
  return [
    ...yearItems.map(x=>({...x,source:"plan",calendar_start:x.start_date,calendar_end:x.end_date||x.start_date})),
    ...associationEvents.map(x=>({...x,source:"event",calendar_start:String(x.starts_at).slice(0,10),calendar_end:String(x.ends_at||x.starts_at).slice(0,10),start_time:String(x.starts_at).slice(11,16),location:x.location,description:x.summary||x.description||""}))
  ];
}
function renderCalendarGrid(){
  const host=$("#board-calendar-grid");if(!host)return;
  const monthStart=new Date(calendarYear,calendarMonth,1),days=new Date(calendarYear,calendarMonth+1,0).getDate(),offset=(monthStart.getDay()+6)%7;
  $("#board-calendar-month").textContent=monthStart.toLocaleDateString("sv-SE",{month:"long",year:"numeric"});
  const weekdayNames=["Mån","Tis","Ons","Tor","Fre","Lör","Sön"];
  const cells=weekdayNames.map(day=>'<div class="boardroom-calendar-weekday">'+day+'</div>');
  for(let n=0;n<offset;n++)cells.push('<div class="boardroom-calendar-day is-empty"></div>');
  const today=new Date(),todayKey=today.getFullYear()+"-"+String(today.getMonth()+1).padStart(2,"0")+"-"+String(today.getDate()).padStart(2,"0");
  const items=calendarItemsForGrid();
  for(let day=1;day<=days;day++){
    const date=calendarYear+"-"+String(calendarMonth+1).padStart(2,"0")+"-"+String(day).padStart(2,"0");
    const events=items.filter(x=>x.calendar_start<=date&&x.calendar_end>=date);
    cells.push('<div class="boardroom-calendar-day '+(date===todayKey?"is-today ":"")+(events.length?"has-events":"")+'"><span class="boardroom-calendar-day-number">'+day+'</span>'+events.slice(0,3).map(x=>'<button type="button" class="boardroom-calendar-chip '+(x.source==="event"?"is-public-event":"is-board-event")+'" data-calendar-open="'+escapeHtml(x.id)+'" data-calendar-source="'+x.source+'">'+escapeHtml(x.title)+'</button>').join("")+(events.length>3?'<small>+'+(events.length-3)+' till</small>':"")+'</div>');
  }
  host.innerHTML=cells.join("");
  host.querySelectorAll("[data-calendar-open]").forEach(button=>button.addEventListener("click",()=>openCalendarItem(button.dataset.calendarSource,button.dataset.calendarOpen)));
}
function openCalendarItem(source,id){
  const item=source==="event"?associationEvents.find(x=>x.id===id):yearItems.find(x=>x.id===id);
  if(!item)return;
  activeCalendarItem={source,id};
  const isEvent=source==="event";
  const start=isEvent?new Date(item.starts_at):new Date(item.start_date+"T12:00:00");
  const end=isEvent?new Date(item.ends_at||item.starts_at):new Date((item.end_date||item.start_date)+"T12:00:00");
  $("#board-calendar-modal-kind").textContent=isEvent?"FÖRENINGSEVENEMANG":"STYRELSEAKTIVITET";
  $("#board-calendar-modal-title").textContent=item.title||"";
  const eventTime=isEvent?start.toLocaleTimeString("sv-SE",{hour:"2-digit",minute:"2-digit"}):String(item.start_time||"").slice(0,5);
  $("#board-calendar-modal-date").textContent=start.toLocaleDateString("sv-SE",{day:"numeric",month:"long",year:"numeric"})+(end.toDateString()!==start.toDateString()?" – "+end.toLocaleDateString("sv-SE",{day:"numeric",month:"long",year:"numeric"}):"")+(eventTime?" · "+eventTime:"");
  $("#board-calendar-modal-location").textContent=item.location||"";
  $("#board-calendar-modal-description").textContent=item.description||item.summary||"";
  $("#board-calendar-modal-edit").hidden=isEvent;
  $("#board-calendar-modal-delete").hidden=isEvent;
  $("#board-calendar-modal").hidden=false;
}
function closeCalendarModal(){ $("#board-calendar-modal").hidden=true;activeCalendarItem=null; }
$("#board-calendar-modal").addEventListener("click",event=>{if(event.target.hasAttribute("data-calendar-modal-close"))closeCalendarModal();});
$("#board-calendar-modal-edit").addEventListener("click",()=>{if(activeCalendarItem?.source==="plan"){const id=activeCalendarItem.id;closeCalendarModal();editCalendarItem(id);}});
$("#board-calendar-modal-delete").addEventListener("click",()=>{if(activeCalendarItem?.source==="plan"){const id=activeCalendarItem.id;closeCalendarModal();deleteCalendarItem(id);}});
document.addEventListener("keydown",event=>{if(event.key==="Escape")closeCalendarModal();});
$("#board-calendar-prev").addEventListener("click",()=>{calendarMonth--;if(calendarMonth<0){calendarMonth=11;calendarYear--;}renderCalendarGrid();});
$("#board-calendar-next").addEventListener("click",()=>{calendarMonth++;if(calendarMonth>11){calendarMonth=0;calendarYear++;}renderCalendarGrid();});
$("#board-calendar-today").addEventListener("click",()=>{calendarYear=new Date().getFullYear();calendarMonth=new Date().getMonth();renderCalendarGrid();});
function editCalendarItem(id){
  const item=yearItems.find(x=>x.id===id),form=$("#board-calendar-form");if(!item)return;
  form.elements.id.value=item.id;form.elements.title.value=item.title;form.elements.start_date.value=item.start_date;form.elements.end_date.value=item.end_date||"";
  form.elements.start_time.value=item.start_time||"";form.elements.end_time.value=item.end_time||"";form.elements.location.value=item.location||"";
  form.elements.category.value=item.category||"styrelse";form.elements.assigned_to.value=item.assigned_to_board?"board":(item.assigned_to||"");
  form.elements.description.value=item.description||"";$("#board-calendar-cancel").hidden=false;form.scrollIntoView({behavior:"smooth",block:"center"});
}
$("#board-calendar-cancel").addEventListener("click",()=>{const f=$("#board-calendar-form");f.reset();f.elements.id.value="";$("#board-calendar-cancel").hidden=true;});
$("#board-calendar-form").addEventListener("submit",async event=>{
  event.preventDefault();const form=event.currentTarget,d=new FormData(form),id=String(d.get("id")||""),assigned=String(d.get("assigned_to")||"");
  const start=String(d.get("start_date")||""),end=String(d.get("end_date")||"");
  if(end&&end<start){setFeedback("board-calendar-feedback","Slutdatumet kan inte vara före startdatumet.",true);return;}
  const startTime=String(d.get("start_time")||""),endTime=String(d.get("end_time")||"");
  if(Boolean(startTime)!==Boolean(endTime)){setFeedback("board-calendar-feedback","Ange både start- och sluttid, eller lämna båda tomma.",true);return;}
  if(startTime&&endTime&&(end||start)===start&&endTime<=startTime){setFeedback("board-calendar-feedback","Sluttiden måste vara efter starttiden.",true);return;}
  const payload={title:String(d.get("title")||"").trim(),description:String(d.get("description")||"").trim(),category:String(d.get("category")||"styrelse"),start_date:start,end_date:end||null,start_time:startTime||null,end_time:endTime||null,location:String(d.get("location")||"").trim()||null,assigned_to:assigned&&assigned!=="board"?assigned:null,assigned_to_board:assigned==="board",updated_at:new Date().toISOString()};
  const result=id?await client.from("board_year_wheel_items").update(payload).eq("id",id):await client.from("board_year_wheel_items").insert({...payload,created_by:boardUser.id});
  if(result.error){setFeedback("board-calendar-feedback","Aktiviteten kunde inte sparas.",true);return;}
  form.reset();form.elements.id.value="";$("#board-calendar-cancel").hidden=true;setFeedback("board-calendar-feedback","Aktiviteten har sparats.");await loadCalendar();
});
async function deleteCalendarItem(id){
  const item=yearItems.find(x=>x.id===id);if(!item||!confirm("Ta bort aktiviteten "+item.title+"?"))return;
  const {error}=await client.from("board_year_wheel_items").delete().eq("id",id);
  if(error){setFeedback("board-calendar-feedback","Aktiviteten kunde inte tas bort.",true);return;}await loadCalendar();
}
$("#board-calendar-export").addEventListener("click",()=>{
  const rows=[
    ...yearItems.map(x=>({...x,uid:x.id+"@foreningswebb.se"})),
    ...associationEvents.map(x=>({id:x.id,title:x.title,start_date:String(x.starts_at).slice(0,10),start_time:String(x.starts_at).slice(11,16),end_date:String(x.ends_at||x.starts_at).slice(0,10),end_time:String(x.ends_at||"").slice(11,16),location:x.location,description:x.summary||x.description,uid:x.id+"@foreningswebb.se"}))
  ];
  if(!rows.length){setFeedback("board-calendar-feedback","Det finns inget att exportera.");return;}
  const esc=s=>String(s||"").replace(/\\/g,"\\\\").replace(/\n/g,"\\n").replace(/,/g,"\\,").replace(/;/g,"\\;");
  const events=rows.map(x=>{
    const start=String(x.start_date||"").replace(/-/g,""),end=String(x.end_date||x.start_date||"").replace(/-/g,"");
    const timed=Boolean(x.start_time);
    const startLine=timed?"DTSTART:"+start+"T"+String(x.start_time).slice(0,5).replace(":","")+"00":"DTSTART;VALUE=DATE:"+start;
    let endLine;
    if(timed)endLine="DTEND:"+end+"T"+String(x.end_time||x.start_time).slice(0,5).replace(":","")+"00";
    else{const d=new Date((x.end_date||x.start_date)+"T12:00:00");d.setDate(d.getDate()+1);endLine="DTEND;VALUE=DATE:"+d.getFullYear()+String(d.getMonth()+1).padStart(2,"0")+String(d.getDate()).padStart(2,"0");}
    return ["BEGIN:VEVENT","UID:"+x.uid,"DTSTAMP:"+new Date().toISOString().replace(/[-:]/g,"").replace(/\.\d{3}/,""),startLine,endLine,"SUMMARY:"+esc(x.title),x.location?"LOCATION:"+esc(x.location):"",x.description?"DESCRIPTION:"+esc(x.description):"","END:VEVENT"].filter(Boolean).join("\r\n");
  }).join("\r\n");
  const blob=new Blob(["BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Foreningswebb//Styrelserummet//SV\r\n"+events+"\r\nEND:VCALENDAR"],{type:"text/calendar;charset=utf-8"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="styrelserummet-kalender.ics";a.click();URL.revokeObjectURL(url);
});
async function loadDocuments(){
  const {data,error}=await client.from("board_documents").select("*").order("created_at",{ascending:false});
  if(error){$("#board-document-list").innerHTML='<p class="portal-empty">Dokumentarkivet kunde inte hämtas.</p>';return;}
  documents=data||[];$("#board-stat-documents").textContent=String(documents.length);
  $("#board-document-list").innerHTML=documents.length?documents.map(x=>'<article class="boardroom-row"><div class="boardroom-file-icon">PDF</div><div class="boardroom-row-copy"><strong>'+escapeHtml(x.title)+'</strong><small>'+escapeHtml(x.category)+' · '+escapeHtml(x.file_name)+' · '+new Date(x.created_at).toLocaleDateString("sv-SE")+'</small>'+(x.description?'<p>'+escapeHtml(x.description)+'</p>':'')+'</div><div class="boardroom-row-actions"><button type="button" data-download-doc="'+x.id+'">Öppna</button>'+(isMaster||x.uploaded_by===boardUser.id?'<button type="button" data-delete-doc="'+x.id+'">Ta bort</button>':'')+'</div></article>').join(""):'<p class="portal-empty">Inga dokument finns i arkivet ännu.</p>';
  $("#board-document-list").querySelectorAll("[data-download-doc]").forEach(b=>b.addEventListener("click",()=>downloadDocument(b.dataset.downloadDoc)));
  $("#board-document-list").querySelectorAll("[data-delete-doc]").forEach(b=>b.addEventListener("click",()=>deleteDocument(b.dataset.deleteDoc)));
}
$("#board-document-form").addEventListener("submit",async event=>{
  event.preventDefault();const form=event.currentTarget,data=new FormData(form),file=data.get("file");
  if(!(file instanceof File)||!file.size)return;
  if(file.size>25*1024*1024){setFeedback("board-document-feedback","Filen får vara högst 25 MB.",true);return;}
  const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,"_"),path=boardUser.id+"/"+Date.now()+"_"+safeName;
  setFeedback("board-document-feedback","Laddar upp dokument …");
  const upload=await client.storage.from("board-documents").upload(path,file,{upsert:false,contentType:file.type||undefined});
  if(upload.error){setFeedback("board-document-feedback","Uppladdningen misslyckades.",true);return;}
  const {error}=await client.from("board_documents").insert({title:String(data.get("title")||file.name).trim(),category:String(data.get("category")||"ovrigt"),description:String(data.get("description")||"").trim()||null,storage_path:path,file_name:file.name,file_size:file.size,uploaded_by:boardUser.id});
  if(error){await client.storage.from("board-documents").remove([path]);setFeedback("board-document-feedback","Dokumentposten kunde inte sparas.",true);return;}
  form.reset();setFeedback("board-document-feedback","Dokumentet har laddats upp.");await loadDocuments();
});
async function downloadDocument(id){
  const doc=documents.find(x=>x.id===id);if(!doc)return;
  const popup=window.open("about:blank","_blank");
  const {data,error}=await client.storage.from("board-documents").createSignedUrl(doc.storage_path,300);
  if(error){popup?.close();setFeedback("board-document-feedback","Dokumentet kunde inte öppnas.",true);return;}
  if(popup)popup.location.href=data.signedUrl;else window.location.href=data.signedUrl;
}
async function deleteDocument(id){
  const doc=documents.find(x=>x.id===id);if(!doc||(!isMaster&&doc.uploaded_by!==boardUser.id))return;
  if(!confirm("Ta bort dokumentet "+doc.title+"?"))return;
  const storage=await client.storage.from("board-documents").remove([doc.storage_path]);
  if(storage.error){setFeedback("board-document-feedback","Filen kunde inte tas bort.",true);return;}
  const {error}=await client.from("board_documents").delete().eq("id",id);
  if(error){setFeedback("board-document-feedback","Filen togs bort men dokumentposten kunde inte raderas.",true);return;}
  await loadDocuments();
}
async function loadNotices(){
  const {data,error}=await client.from("board_notices").select("*").order("created_at",{ascending:false});
  if(error){$("#board-notice-list").innerHTML='<p class="portal-empty">Informationen kunde inte hämtas.</p>';return;}
  notices=data||[];
  $("#board-notice-list").innerHTML=notices.length?notices.map(x=>'<article class="boardroom-notice"><div><strong>'+escapeHtml(x.title)+'</strong><small>'+new Date(x.created_at).toLocaleString("sv-SE")+'</small></div><p>'+escapeHtml(x.body)+'</p>'+(isMaster||x.created_by===boardUser.id?'<button type="button" data-delete-notice="'+x.id+'">Ta bort</button>':'')+'</article>').join(""):'<p class="portal-empty">Inga interna meddelanden ännu.</p>';
  $("#board-notice-list").querySelectorAll("[data-delete-notice]").forEach(b=>b.addEventListener("click",()=>deleteNotice(b.dataset.deleteNotice)));
}
$("#board-notice-form").addEventListener("submit",async event=>{
  event.preventDefault();const form=event.currentTarget,data=new FormData(form);
  const {error}=await client.from("board_notices").insert({title:String(data.get("title")||"").trim(),body:String(data.get("body")||"").trim(),created_by:boardUser.id});
  if(error){setFeedback("board-notice-feedback","Meddelandet kunde inte publiceras.",true);return;}
  form.reset();setFeedback("board-notice-feedback","Meddelandet har publicerats.");await loadNotices();
});
async function deleteNotice(id){
  const item=notices.find(x=>x.id===id);if(!item||(!isMaster&&item.created_by!==boardUser.id))return;
  if(!confirm("Ta bort meddelandet "+item.title+"?"))return;
  const {error}=await client.from("board_notices").delete().eq("id",id);
  if(error){setFeedback("board-notice-feedback","Meddelandet kunde inte tas bort.",true);return;}await loadNotices();
}
$("#boardroom-logout").addEventListener("click",async()=>{await client.auth.signOut();window.location.replace("login.html");});
window.addEventListener("beforeunload",()=>{if(boardChannel)client.removeChannel(boardChannel);});
bootBoardroom().catch(error=>{console.error(error);window.location.replace("konto.html");});
