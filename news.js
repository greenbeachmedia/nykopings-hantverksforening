const refreshNewsLucide = () => window.lucide?.createIcons?.();
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.8";

const NEWS_SUPABASE_URL = "https://wyeqkmoymizzvhbafcpf.supabase.co";
const NEWS_SUPABASE_KEY = "sb_publishable_wy2DZn8h_mLqtBmzR96RXg_8XoAQr0b";
const newsClient = createClient(NEWS_SUPABASE_URL, NEWS_SUPABASE_KEY);
const newsHost = document.querySelector("#association-news-list");

function newsEscape(value = "") {
  return String(value).replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[ch]));
}
function newsDate(value) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("sv-SE", { day:"numeric", month:"long", year:"numeric" });
}
function newsExcerpt(row) {
  const value = String(row.summary || row.body || "").trim();
  return value.length > 240 ? value.slice(0,237).trimEnd() + "…" : value;
}
async function loadAssociationNews() {
  if (!newsHost) return;
  const { data, error } = await newsClient
    .from("association_news")
    .select("id,title,summary,body,published_at,image_url,image_caption,event_id")
    .eq("status", "published")
    .eq("audience", "public")
    .order("published_at", { ascending:false, nullsFirst:false })
    .limit(3);
  if (error) {
    newsHost.innerHTML = '<div class="news-placeholder"><div class="news-date">NYHETER</div><div><h3>Nyheterna kunde inte hämtas just nu</h3><p>Försök gärna igen lite senare.</p></div></div>';
    return;
  }
  const rows = data || [];
  const linkedIds = [...new Set(rows.map(row => row.event_id).filter(Boolean))];
  const eventById = new Map();
  if (linkedIds.length) {
    const {data:linkedEvents,error:linkedError} = await newsClient.from("association_events")
      .select("id,title,starts_at,location,audience,status")
      .in("id",linkedIds).eq("audience","public").in("status",["published","cancelled"]);
    if (!linkedError) (linkedEvents || []).forEach(event => eventById.set(event.id,event));
  }
  if (!rows.length) {
    newsHost.innerHTML = '<div class="news-placeholder"><div class="news-date">HÅLL DIG UPPDATERAD</div><div><h3>Nyheter och aktiviteter kommer snart</h3><p>Här samlar vi information om föreningens aktiviteter, möten och annat som är aktuellt.</p></div><span class="news-arrow"><i data-lucide="arrow-up-right"></i></span></div>';
    refreshNewsLucide();
    return;
  }
  newsHost.innerHTML = rows.map(row => {
    const image = row.image_url ? '<img class="association-news-image" src="' + newsEscape(row.image_url) + '" alt="' + newsEscape(row.image_caption || row.title) + '" loading="lazy">' : "";
    const linkedEvent = row.event_id ? eventById.get(row.event_id) : null;
    const eventCard = linkedEvent ? '<div class="association-news-event"><div class="association-news-event-copy"><span>ANKNUTET EVENEMANG</span><strong>' + newsEscape(linkedEvent.title) + '</strong><small>' + newsEscape(new Date(linkedEvent.starts_at).toLocaleDateString("sv-SE",{weekday:"long",day:"numeric",month:"long",year:"numeric"})) + (linkedEvent.location ? ' · ' + newsEscape(linkedEvent.location) : '') + (linkedEvent.status === "cancelled" ? ' · Inställt' : '') + '</small></div><a href="?event=' + encodeURIComponent(linkedEvent.id) + '#evenemang">Läs mer om evenemanget <span><i data-lucide="arrow-right"></i></span></a></div>' : "";
    return '<article class="association-news-card">' + image + '<div class="association-news-card-content"><time>' + newsEscape(newsDate(row.published_at)) + '</time><h3>' + newsEscape(row.title) + '</h3><p>' + newsEscape(newsExcerpt(row)) + '</p>' + eventCard + '</div></article>';
  }).join("");
  refreshNewsLucide();
}
loadAssociationNews();
