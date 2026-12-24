function spontaneousApplicationMarkup() {
  return '<article class="vacancy-card vacancy-spontaneous"><span class="vacancy-tag">KOMMANDE UTHYRNING</span><h3>Hittar du ingen ledig lägenhet?</h3><p class="vacancy-description">Skicka en spontan intresseanmälan. Då kan föreningen kontakta dig när en bostad som passar dina önskemål blir ledig.</p><form class="vacancy-form vacancy-spontaneous-form" data-application-type="spontaneous"><label>Namn *<input name="name" autocomplete="name" maxlength="160" required></label><label>E-postadress *<input name="email" type="email" autocomplete="email" maxlength="254" required></label><label>Telefonnummer<input name="phone" type="tel" autocomplete="tel" maxlength="40"></label><label>Önskat antal rum<select name="rooms"><option value="">Spelar ingen roll</option><option>1 rum</option><option>2 rum</option><option>3 rum</option><option>4 rum</option><option>5 rum eller fler</option></select></label><label>Önskat område eller adress<input name="area" maxlength="120" placeholder="Ex. Nyköping, S:t Annegatan"></label><label>Antal personer i hushållet<input name="household_size" type="number" min="1" max="20" step="1"></label><label>Önskad inflyttning<input name="desired_move_date" type="date"></label><label>Meddelande<textarea name="message" maxlength="3000" placeholder="Berätta gärna mer om vad du söker."></textarea></label><label class="consent-label"><input type="checkbox" name="consent" required><span>Jag samtycker till att föreningen behandlar mina uppgifter för att hantera min spontana intresseanmälan. Uppgifterna är endast tillgängliga för behöriga personer i föreningen.</span></label><div class="vacancy-honeypot" aria-hidden="true"><label>Lämna detta fält tomt<input name="website" tabindex="-1" autocomplete="off"></label></div><button type="submit">Skicka spontan intresseanmälan</button><p class="vacancy-feedback" role="status"></p><p class="vacancy-privacy">Du kan kontakta föreningen om du vill få dina uppgifter rättade eller raderade.</p></form></article>';
}

const HOUSING_API = "https://wyeqkmoymizzvhbafcpf.supabase.co/functions/v1/housing-public";
const HOUSING_API_KEY = "sb_publishable_wy2DZn8h_mLqtBmzR96RXg_8XoAQr0b";

function vacancyEscape(value = "") {
  return String(value).replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[ch]));
}
function vacancyDate(value) {
  if (!value) return "Enligt överenskommelse";
  return new Date(value + "T12:00:00").toLocaleDateString("sv-SE",{day:"numeric",month:"long",year:"numeric"});
}
function vacancyMoney(value) {
  return new Intl.NumberFormat("sv-SE",{style:"currency",currency:"SEK",maximumFractionDigits:0}).format(Number(value));
}

async function loadVacancies() {
  const host=document.querySelector("#vacancy-list");
  try {
    const response=await fetch(HOUSING_API,{headers:{"apikey":HOUSING_API_KEY}});
    const payload=await response.json();
    if(!response.ok) throw new Error(payload.error||"Kunde inte hämta lägenheterna.");
    const listings=payload.listings||[];
    if(!listings.length) {
      host.innerHTML='<div class="vacancy-empty"><div><strong>Just nu finns inga publicerade lediga lägenheter.</strong><p>Du kan ändå anmäla intresse inför kommande uthyrningar.</p></div></div>'+spontaneousApplicationMarkup();
      host.querySelectorAll(".vacancy-form").forEach(form=>form.addEventListener("submit",submitVacancyApplication));
      return;
    }
    host.innerHTML=listings.map(item=>{
      const rawAddress=String(item.street_address||"");
      const lowerAddress=rawAddress.toLocaleLowerCase("sv-SE");
      const markers=[" lgh"," lägenhet"].map(marker=>lowerAddress.indexOf(marker)).filter(position=>position>=0);
      const addressEnd=markers.length?Math.min(...markers):rawAddress.length;
      let address=rawAddress.slice(0,addressEnd).trim()||rawAddress;
      while(address.endsWith(",")||address.endsWith(" ")) address=address.slice(0,-1);
      const type=item.apartment_type==="guest"?"Gästlägenhet":"Bostad";
      const rooms=item.rooms!==null&&item.rooms!==undefined?Number(item.rooms).toLocaleString("sv-SE",{maximumFractionDigits:1})+" rum":null;
      const area=item.area_sqm!==null&&item.area_sqm!==undefined?Number(item.area_sqm).toLocaleString("sv-SE",{maximumFractionDigits:1})+" m²":null;
      const facts=[rooms,area,"Tillgänglig: "+vacancyDate(item.available_from),item.monthly_rent!==null?"Hyra: "+vacancyMoney(item.monthly_rent)+"/mån":null].filter(Boolean);
      return '<article class="vacancy-card"><div class="vacancy-card-top"><div><span class="vacancy-tag">'+type+'</span><h3>'+vacancyEscape(address||"Adress ej angiven")+'</h3></div></div><div class="vacancy-facts">'+facts.map(fact=>'<span>'+vacancyEscape(fact)+'</span>').join("")+'</div>'+(item.description?'<p class="vacancy-description">'+vacancyEscape(item.description).replace(/\n/g,"<br>")+'</p>':'')+'<details class="vacancy-apply"><summary>Jag är intresserad <span>＋</span></summary><form class="vacancy-form" data-apartment-id="'+vacancyEscape(item.id)+'"><label>Namn *<input name="name" autocomplete="name" maxlength="160" required></label><label>E-postadress *<input name="email" type="email" autocomplete="email" maxlength="254" required></label><label>Telefonnummer<input name="phone" type="tel" autocomplete="tel" maxlength="40"></label><label>Meddelande<textarea name="message" maxlength="3000" placeholder="Berätta gärna lite om dig och din situation."></textarea></label><label class="consent-label"><input type="checkbox" name="consent" required><span>Jag samtycker till att föreningen behandlar mina uppgifter för att hantera denna intresseanmälan. Uppgifterna är endast tillgängliga för behöriga personer i föreningen.</span></label><div class="vacancy-honeypot" aria-hidden="true"><label>Lämna detta fält tomt<input name="website" tabindex="-1" autocomplete="off"></label></div><button type="submit">Skicka intresseanmälan</button><p class="vacancy-feedback" role="status"></p><p class="vacancy-privacy">Du kan kontakta föreningen om du vill få dina uppgifter rättade eller raderade.</p></form></details></article>';
    }).join("")+spontaneousApplicationMarkup();
    host.querySelectorAll(".vacancy-form").forEach(form=>form.addEventListener("submit",submitVacancyApplication));
  } catch(error) {
    host.innerHTML='<div class="vacancy-empty">Det gick inte att hämta lediga lägenheter just nu. Försök gärna igen senare.</div>';
  }
}

async function submitVacancyApplication(event) {
  event.preventDefault();
  const form=event.currentTarget,button=form.querySelector("button"),feedback=form.querySelector(".vacancy-feedback");
  const values=new FormData(form);
  const payload={
    application_type:form.dataset.applicationType||"apartment",
    apartment_id:form.dataset.apartmentId||null,
    preferences:{
      rooms:String(values.get("rooms")||"").trim(),
      area:String(values.get("area")||"").trim(),
      household_size:String(values.get("household_size")||"").trim(),
      desired_move_date:String(values.get("desired_move_date")||"").trim()
    },
    name:String(values.get("name")||"").trim(),
    email:String(values.get("email")||"").trim(),
    phone:String(values.get("phone")||"").trim(),
    message:String(values.get("message")||"").trim(),
    consent:values.get("consent")==="on",
    website:String(values.get("website")||"")
  };
  button.disabled=true;feedback.classList.remove("error");feedback.textContent="Skickar din intresseanmälan…";
  try {
    const response=await fetch(HOUSING_API,{method:"POST",headers:{"Content-Type":"application/json","apikey":HOUSING_API_KEY},body:JSON.stringify(payload)});
    const result=await response.json();
    if(!response.ok) throw new Error(result.error||"Anmälan kunde inte skickas.");
    feedback.textContent="Tack! Din intresseanmälan är mottagen. Föreningen återkommer om det blir aktuellt med visning.";
    form.reset();
    form.querySelectorAll("input,select,textarea,button").forEach(el=>{if(el.name!=="website")el.disabled=true;});
  } catch(error) {
    feedback.textContent=error.message||"Något gick fel. Försök igen senare.";
    feedback.classList.add("error");
    button.disabled=false;
  }
}
loadVacancies();