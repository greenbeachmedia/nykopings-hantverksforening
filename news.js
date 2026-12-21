const refreshNewsLucide = () => window.lucide?.createIcons?.();
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.8";

const NEWS_SUPABASE_URL = "https://wyeqkmoymizzvhbafcpf.supabase.co";
const NEWS_SUPABASE_KEY = "sb_publishable_wy2DZn8h_mLqtBmzR96RXg_8XoAQr0b";
const newsClient = createClient(NEWS_SUPABASE_URL, NEWS_SUPABASE_KEY);
const newsHost = document.querySelector("#association-news-list");
const archiveHost = document.querySelector("#association-news-archive");

function newsEscape(value = "") {
  return String(value).replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[ch]));
}
function newsDate(value) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("sv-SE", { day:"numeric", month:"long", year:"numeric" });
}
function newsExcerpt(row, max = 240) {
  const value = String(row.summary || row.body || "").trim();
  return value.length > max ? value.slice(0,max-3).trimEnd() + "…" : value;
}
function eventMarkup(row, eventById) {
  const event = row.event_id ? eventById.get(row.event_id) : null;
  if (!event) return "";
  const date = event.starts_at ? new Date(event.starts_at).toLocaleDateString("sv-SE",{weekday:"long",day:"numeric",month:"long",year:"numeric"}) : "";
  return '<div class="association-news-event"><div class="association-news-event-copy"><span>ANKNUTET EVENEMANG</span><strong>' + newsEscape(event.title) + '</strong><small>' + newsEscape(date) + (event.location ? ' · ' + newsEscape(event.location) : '') + (event.status === "cancelled" ? ' · Inställt' : '') + '</small></div><a href="?event=' + encodeURIComponent(event.id) + '#evenemang">Läs mer om evenemanget <span><i data-lucide="arrow-right"></i></span></a></div>';
}
async function loadAssociationNews() {
  if (!newsHost && !archiveHost) return;
  const isArchive = Boolean(archiveHost);
  const { data, error } = await newsClient
    .from("association_news")
    .select("id,title,summary,body,published_at,image_url,image_caption,event_id")
    .eq("status", "published")
    .eq("audience", "public")
    .order("published_at", { ascending:false, nullsFirst:false })
    .limit(isArchive ? 100 : 6);
  const host = isArchive ? archiveHost : newsHost;
  if (error) {
    host.innerHTML = '<div class="news-placeholder"><div class="news-date">NYHETER</div><div><h3>Nyheterna kunde inte hämtas just nu</h3><p>Försök gärna igen lite senare.</p></div></div>';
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
    host.innerHTML = '<div class="news-placeholder"><div class="news-date">HÅLL DIG UPPDATERAD</div><div><h3>Nyheter kommer snart</h3><p>Här samlar vi information om föreningens aktiviteter, möten och annat som är aktuellt.</p></div></div>';
    refreshNewsLucide();
    return;
  }
  if (isArchive) {
    host.innerHTML = rows.map(row => {
      const image = row.image_url ? '<img class="association-news-image" src="' + newsEscape(row.image_url) + '" alt="' + newsEscape(row.image_caption || row.title) + '" loading="lazy">' : "";
      return '<article class="archive-news-card" id="news-' + newsEscape(row.id) + '">' + image + '<div class="archive-news-content"><time>' + newsEscape(newsDate(row.published_at)) + '</time><h2>' + newsEscape(row.title) + '</h2><p>' + newsEscape(String(row.body || row.summary || "").trim()) + '</p>' + eventMarkup(row,eventById) + '</div></article>';
    }).join("");
  } else {
    const [featured,...latest] = rows;
    const image = featured.image_url ? '<img class="news-feature-image" src="' + newsEscape(featured.image_url) + '" alt="' + newsEscape(featured.image_caption || featured.title) + '" loading="eager">' : '<div class="news-feature-image news-feature-image-empty" aria-hidden="true"><span>NYTT FRÅN FÖRENINGEN</span></div>';
    const lead = '<article class="news-featured">' + image + '<div class="news-feature-content"><p class="news-feature-label">SENASTE NYTT</p><time>' + newsEscape(newsDate(featured.published_at)) + '</time><h3>' + newsEscape(featured.title) + '</h3><p class="news-feature-excerpt">' + newsEscape(newsExcerpt(featured,300)) + '</p>' + eventMarkup(featured,eventById) + '<a class="news-feature-read" href="nyheter.html#news-' + encodeURIComponent(featured.id) + '">Läs hela nyheten <i data-lucide="arrow-up-right"></i></a></div></article>';
    const ticker = '<aside class="news-latest" aria-label="Fem senaste nyheterna"><div class="news-latest-heading"><span>FLER NYHETER</span><span>01 — 05</span></div>' + (latest.length ? latest.map((row,index) => '<a class="news-ticker-item" href="nyheter.html#news-' + encodeURIComponent(row.id) + '"><span class="news-ticker-number">' + String(index+1).padStart(2,"0") + '</span><span class="news-ticker-copy"><time>' + newsEscape(newsDate(row.published_at)) + '</time><strong>' + newsEscape(row.title) + '</strong></span><i data-lucide="arrow-up-right"></i></a>').join("") : '<p class="news-ticker-empty">Fler nyheter publiceras här.</p>') + '<a class="news-ticker-all" href="nyheter.html">Visa alla nyheter <i data-lucide="arrow-right"></i></a></aside>';
    newsHost.innerHTML = lead + ticker;
  }
  refreshNewsLucide();
}
loadAssociationNews();
