const refreshAssociationLucide = () => window.lucide?.createIcons?.();
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.8";

const EVENTS_SUPABASE_URL = "https://wyeqkmoymizzvhbafcpf.supabase.co";
const EVENTS_SUPABASE_KEY = "sb_publishable_wy2DZn8h_mLqtBmzR96RXg_8XoAQr0b";
const eventsClient = createClient(EVENTS_SUPABASE_URL, EVENTS_SUPABASE_KEY);
const eventsHost = document.querySelector("#association-events-list");
const historyHost = document.querySelector("#association-event-history");

function eventEscape(value = "") {
  return String(value).replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[ch]));
}
function eventDate(value, options = {}) {
  return value ? new Date(value).toLocaleDateString("sv-SE", options) : "";
}
function eventTime(value) {
  return value ? new Date(value).toLocaleTimeString("sv-SE",{hour:"2-digit",minute:"2-digit"}) : "";
}
function eventDateParts(value) {
  const d = new Date(value);
  return { day:d.toLocaleDateString("sv-SE",{day:"2-digit"}), month:d.toLocaleDateString("sv-SE",{month:"short"}).replace(".","").toUpperCase(), weekday:d.toLocaleDateString("sv-SE",{weekday:"long"}) };
}
function eventCard(event, user, ownRegistrations) {
  const date = eventDateParts(event.starts_at);
  const own = ownRegistrations.get(event.id);
  const closed = event.registration_deadline && new Date(event.registration_deadline) < new Date();
  const canGuest = event.audience === "public" && event.allow_guest_registration;
  let registration = "";
  if (event.status === "cancelled") {
    registration = '<p class="event-registration-note is-cancelled">Det här evenemanget är inställt.</p>';
  } else if (own && own.status !== "cancelled") {
    registration = '<p class="event-registration-note"><i data-lucide="check-circle"></i> Du är redan ' + (own.status === "waitlist" ? "placerad på väntelistan." : "anmäld.") + '</p>';
  } else if (closed) {
    registration = '<p class="event-registration-note">Anmälningstiden har gått ut.</p>';
  } else if (user) {
    registration = '<button class="event-register-button" type="button" data-event-self-register="' + event.id + '">Anmäl mig <span class="icon-inline"><i data-lucide="arrow-right"></i></span></button><p class="event-registration-feedback" id="event-feedback-' + event.id + '" role="status"></p>';
  } else if (canGuest) {
    registration = '<form class="event-guest-form" data-event-guest-form="' + event.id + '"><label>Namn<input name="name" required maxlength="160" autocomplete="name" placeholder="För- och efternamn"></label><label>E-post<input name="email" type="email" required maxlength="254" autocomplete="email" placeholder="namn@exempel.se"></label><label>Telefon <span>(valfritt)</span><input name="phone" maxlength="60" autocomplete="tel" placeholder="Telefonnummer"></label><button class="event-register-button" type="submit">Skicka anmälan <span><i data-lucide="arrow-right"></i></span></button><p class="event-registration-feedback" role="status"></p></form>';
  } else {
    registration = '<p class="event-registration-note">Logga in på Mina sidor för att se om du har behörighet att delta.</p><a class="event-login-link" href="login.html">Logga in <i data-lucide="arrow-right"></i></a>';
  }
  return '<details class="event-card" data-event-id="' + event.id + '"><summary><span class="event-date-tile"><strong>' + date.day + '</strong><small>' + date.month + '</small></span><span class="event-card-main"><small>' + eventEscape(date.weekday) + ' · ' + eventEscape(eventTime(event.starts_at)) + (event.location ? ' · ' + eventEscape(event.location) : '') + '</small><strong>' + eventEscape(event.title) + '</strong><span>' + eventEscape(event.summary || "") + '</span></span><span class="event-card-arrow"><i data-lucide="plus"></i></span></summary><div class="event-card-details"><p>' + eventEscape(event.description || event.summary || "Mer information kommer.") + '</p>' + (event.ends_at ? '<small class="event-end-time">Slutar ' + eventEscape(eventTime(event.ends_at)) + '</small>' : '') + registration + '</div></details>';
}
async function submitRegistration(eventId, name, email, phone, feedback) {
  feedback.textContent = "Registrerar anmälan…";
  const {data,error} = await eventsClient.rpc("register_for_association_event",{
    p_event_id:eventId,p_name:name||null,p_email:email||null,p_phone:phone||null
  });
  if(error || !data?.success) {
    feedback.textContent = data?.message || "Anmälan kunde inte registreras. Försök igen.";
    feedback.classList.add("is-error");
    return false;
  }
  feedback.classList.remove("is-error");
  feedback.textContent = data.status === "waitlist" ? "Du står på väntelistan. Tack för din anmälan!" : "Tack! Din anmälan är registrerad.";
  return true;
}
async function loadAssociationEvents() {
  if(!eventsHost)return;
  const [{data:{user}},eventsResult] = await Promise.all([
    eventsClient.auth.getUser(),
    eventsClient.from("association_events")
      .select("id,title,summary,description,starts_at,ends_at,location,audience,capacity,registration_deadline,allow_guest_registration,status")
      .in("status",["published","cancelled"]).order("starts_at",{ascending:true}).limit(100)
  ]);
  if(eventsResult.error) {
    eventsHost.innerHTML='<div class="events-placeholder">Evenemangen kunde inte hämtas just nu.</div>';
    return;
  }
  const now=Date.now();
  const requestedEventId = new URLSearchParams(window.location.search).get("event");
  let rows=eventsResult.data||[];
  if (requestedEventId && !rows.some(item=>item.id===requestedEventId)) {
    const {data:requestedRows}=await eventsClient.from("association_events")
      .select("id,title,summary,description,starts_at,ends_at,location,audience,capacity,registration_deadline,allow_guest_registration,status")
      .eq("id",requestedEventId).eq("audience","public").in("status",["published","cancelled"]).limit(1);
    if (requestedRows?.[0]) rows=[...rows,requestedRows[0]];
  }
  const upcoming=rows.filter(x=>new Date(x.ends_at || x.starts_at).getTime()>=now);
  const past=rows.filter(x=>new Date(x.ends_at || x.starts_at).getTime()<now).sort((a,b)=>new Date(b.starts_at)-new Date(a.starts_at));
  const ownRegistrations=new Map();
  if(user) {
    const {data}=await eventsClient.from("association_event_registrations").select("event_id,status").eq("user_id",user.id);
    (data||[]).forEach(row=>ownRegistrations.set(row.event_id,row));
  }
  eventsHost.innerHTML=upcoming.length?upcoming.map(event=>eventCard(event,user,ownRegistrations)).join(""):'<div class="events-placeholder">Just nu finns inga kommande evenemang publicerade. Titta gärna in igen snart.</div>';
  refreshAssociationLucide();
  const requestedEvent = requestedEventId ? rows.find(item => item.id === requestedEventId && item.audience === "public") : null;
  if (requestedEvent && !upcoming.some(item => item.id === requestedEvent.id)) {
    eventsHost.insertAdjacentHTML("afterbegin",eventCard(requestedEvent,user,ownRegistrations));
  }
  if(historyHost) historyHost.innerHTML=past.length?'<details class="events-history-details"><summary>Tidigare evenemang <span>Visa historik ('+past.length+')</span></summary><div class="events-history-list">'+past.slice(0,12).map(event=>'<article><time>'+eventEscape(eventDate(event.starts_at,{day:"numeric",month:"long",year:"numeric"}))+'</time><strong>'+eventEscape(event.title)+'</strong>'+(event.location?'<span>'+eventEscape(event.location)+'</span>':'')+'</article>').join("")+'</div></details>':"";
  eventsHost.querySelectorAll("[data-event-self-register]").forEach(button=>button.addEventListener("click",async()=>{
    button.disabled=true;
    const feedback=document.querySelector("#event-feedback-"+button.dataset.eventSelfRegister);
    const ok=await submitRegistration(button.dataset.eventSelfRegister,null,null,null,feedback);
    if(ok)await loadAssociationEvents();else button.disabled=false;
  }));
  eventsHost.querySelectorAll("[data-event-guest-form]").forEach(form=>form.addEventListener("submit",async event=>{
    event.preventDefault();
    const button=form.querySelector("button[type=submit]");
    const values=new FormData(form);
    const feedback=form.querySelector(".event-registration-feedback");
    button.disabled=true;
    const ok=await submitRegistration(form.dataset.eventGuestForm,String(values.get("name")||"").trim(),String(values.get("email")||"").trim(),String(values.get("phone")||"").trim(),feedback);
    if(ok) { form.reset(); button.textContent="Anmälan mottagen"; refreshAssociationLucide(); }
    else button.disabled=false;
  }));
  if (requestedEvent) {
    const target = eventsHost.querySelector('[data-event-id="' + requestedEvent.id + '"]');
    if (target) {
      target.open = true;
      window.setTimeout(() => target.scrollIntoView({behavior:"smooth",block:"center"}),80);
    }
  }
}
loadAssociationEvents();
