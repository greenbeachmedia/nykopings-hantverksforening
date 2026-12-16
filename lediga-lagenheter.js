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
      host.innerHTML='<div class="vacancy-empty">Just nu finns inga publicerade lediga lägenheter. Titta gärna in igen längre fram.</div>';
      return;
    }
    host.innerHTML=listings.map(item=>{
      const address=[item.street_address,item.postal_code,item.city].filter(Boolean).join(", ");
      const type=item.apartment_type==="guest"?"Gästlägenhet":"Bostad";
      return '<article class="vacancy-card"><div class="vacancy-card-top"><div><span class="vacancy-tag">'+type+'</span><h3>Lägenhet #'+vacancyEscape(item.apartment_number)+'</h3></div></div><p class="vacancy-address">'+vacancyEscape(address||"Nyköping")+'</p><div class="vacancy-facts"><span>Tillgänglig: '+vacancyEscape(vacancyDate(item.available_from))+'</span>'+(item.monthly_rent!==null?'<span>Hyra: '+vacancyMoney(item.monthly_rent)+'/mån</span>':'')+'</div>'+(item.description?'<p class="vacancy-description">'+vacancyEscape(item.description).replace(/\n/g,"<br>")+'</p>':'')+'<details class="vacancy-apply"><summary>Jag är intresserad <span>＋</span></summary><form class="vacancy-form" data-apartment-id="'+vacancyEscape(item.id)+'"><label>Namn *<input name="name" autocomplete="name" maxlength="160" required></label><label>E-postadress *<input name="email" type="email" autocomplete="email" maxlength="254" required></label><label>Telefonnummer<input name="phone" type="tel" autocomplete="tel" maxlength="40"></label><label>Meddelande<textarea name="message" maxlength="3000" placeholder="Berätta gärna lite om dig och din situation."></textarea></label><label class="consent-label"><input type="checkbox" name="consent" required><span>Jag samtycker till att föreningen behandlar mina uppgifter för att hantera denna intresseanmälan. Uppgifterna är endast tillgängliga för behöriga personer i föreningen.</span></label><div class="vacancy-honeypot" aria-hidden="true"><label>Lämna detta fält tomt<input name="website" tabindex="-1" autocomplete="off"></label></div><button type="submit">Skicka intresseanmälan</button><p class="vacancy-feedback" role="status"></p><p class="vacancy-privacy">Du kan kontakta föreningen om du vill få dina uppgifter rättade eller raderade.</p></form></details></article>';
    }).join("");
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
    apartment_id:form.dataset.apartmentId,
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
    form.querySelectorAll("input,textarea,button").forEach(el=>{if(el.name!=="website")el.disabled=true;});
  } catch(error) {
    feedback.textContent=error.message||"Något gick fel. Försök igen senare.";
    feedback.classList.add("error");
    button.disabled=false;
  }
}
loadVacancies();