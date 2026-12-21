const refreshNewsLucide = () => window.lucide?.createIcons?.();
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.8";

const NEWS_SUPABASE_URL = "https://wyeqkmoymizzvhbafcpf.supabase.co";
const NEWS_SUPABASE_KEY = "sb_publishable_wy2DZn8h_mLqtBmzR96RXg_8XoAQr0b";
const newsClient = window.nhfSupabase || createClient(NEWS_SUPABASE_URL, NEWS_SUPABASE_KEY);
const newsHost = document.querySelector("#association-news-list");
const archiveHost = document.querySelector("#association-news-archive");
let activeSession = null;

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
function commentsMarkup(row, comments) {
  if (!activeSession?.user) return "";
  const items = comments.filter(comment => comment.news_id === row.id);
  const ownId = activeSession.user.id;
  return '<section class="news-comments" aria-label="Kommentarer"><div class="news-comments-heading"><h3>Kommentarer</h3><span>' + items.length + (items.length === 1 ? ' kommentar' : ' kommentarer') + '</span></div>' +
    (items.length ? '<div class="news-comment-list">' + items.map(comment => '<article class="news-comment"><div class="news-comment-meta"><strong>' + newsEscape(comment.author_name) + '</strong><time>' + newsEscape(newsDate(comment.created_at)) + '</time>' + (comment.author_id === ownId ? '<button type="button" class="news-comment-delete" data-delete-comment="' + newsEscape(comment.id) + '">Ta bort</button>' : '') + '</div><p>' + newsEscape(comment.body) + '</p></article>').join("") + '</div>' : '<p class="news-comments-empty">Inga kommentarer ännu. Skriv den första.</p>') +
    '<form class="news-comment-form" data-news-comment="' + newsEscape(row.id) + '"><label for="comment-' + newsEscape(row.id) + '">Skriv en kommentar</label><textarea id="comment-' + newsEscape(row.id) + '" name="body" maxlength="2000" rows="3" required placeholder="Dela en tanke eller ställ en fråga…"></textarea><button type="submit">Publicera kommentar <i data-lucide="arrow-right"></i></button><p class="news-comment-feedback" aria-live="polite"></p></form></section>';
}
async function loadComments(rows) {
  if (!activeSession?.user) return [];
  const accessibleIds = rows.map(row => row.id);
  if (!accessibleIds.length) return [];
  const { data, error } = await newsClient.from("association_news_comments")
    .select("id,news_id,author_id,author_name,body,created_at")
    .in("news_id", accessibleIds).order("created_at", { ascending:true });
  if (error) { console.warn("Kommentarerna kunde inte hämtas", error); return []; }
  return data || [];
}
async function bindCommentActions(rows) {
  document.querySelectorAll("[data-news-comment]").forEach(form => form.addEventListener("submit", async event => {
    event.preventDefault();
    const row = rows.find(item => item.id === form.dataset.newsComment);
    const body = String(new FormData(form).get("body") || "").trim();
    if (!row || !activeSession?.user || !body) return;
    const button = form.querySelector("button[type=submit]"), feedback = form.querySelector(".news-comment-feedback");
    button.disabled = true; feedback.textContent = "Publicerar…";
    const user = activeSession.user;
    const authorName = String(user.user_metadata?.display_name || user.user_metadata?.full_name || user.email?.split("@")[0] || "Medlem").trim().slice(0,100);
    const { error } = await newsClient.from("association_news_comments").insert({news_id:row.id,author_id:user.id,author_name:authorName,body});
    if (error) { feedback.textContent = "Kommentaren kunde inte publiceras. Försök igen."; button.disabled = false; return; }
    await loadAssociationNews();
  }));
  document.querySelectorAll("[data-delete-comment]").forEach(button => button.addEventListener("click", async () => {
    const { error } = await newsClient.from("association_news_comments").delete().eq("id",button.dataset.deleteComment).eq("author_id",activeSession?.user?.id);
    if (!error) await loadAssociationNews();
  }));
}
async function loadAssociationNews() {
  if (!newsHost && !archiveHost) return;
  const isArchive = Boolean(archiveHost);
  const { data, error } = await newsClient.from("association_news")
    .select("id,title,summary,body,audience,published_at,image_url,image_caption,event_id")
    .eq("status", "published").lte("published_at", new Date().toISOString()).order("published_at", { ascending:false, nullsFirst:false })
    .limit(isArchive ? 100 : 6);
  const host = isArchive ? archiveHost : newsHost;
  if (error) {
    host.innerHTML = '<div class="news-placeholder"><div class="news-date">NYHETER</div><div><h3>Nyheterna kunde inte hämtas just nu</h3><p>Försök gärna igen lite senare.</p></div></div>';
    return;
  }
  const rows = data || [];
  const comments = await loadComments(rows);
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
    refreshNewsLucide(); return;
  }
  if (isArchive) {
    const requestedId = decodeURIComponent(location.hash.replace(/^#news-/, ""));
    const selected = rows.find(row => String(row.id) === requestedId) || rows[0];
    const otherRows = rows.filter(row => row.id !== selected.id);
    host.classList.add("archive-news-detail-mode");
    const isImageNews = Boolean(selected.image_url && !String(selected.body || "").trim() && !String(selected.summary || "").trim());
    const isPdf = /\\.pdf(?:$|[?#])/i.test(String(selected.image_url || ""));
    const image = selected.image_url ? (isPdf
      ? '<div class="association-news-pdf-preview"><span>PDF · AFFISCH</span><iframe src="' + newsEscape(selected.image_url) + '#toolbar=0&navpanes=0" title="' + newsEscape(selected.title) + '" loading="lazy"></iframe><a href="' + newsEscape(selected.image_url) + '" target="_blank" rel="noopener">Öppna PDF i full storlek ↗</a></div>'
      : '<a class="archive-news-image-link" href="' + newsEscape(selected.image_url) + '" target="_blank" rel="noopener" aria-label="Öppna originalbilden"><img class="association-news-image' + (isImageNews ? ' association-news-image-poster' : '') + '" src="' + newsEscape(selected.image_url) + '" alt="' + newsEscape(selected.image_caption || selected.title) + '" loading="eager"></a>') : "";
    const audience = selected.audience === "public" ? "" : '<span class="news-audience-label">För inloggade</span>';
    const fullText = String(selected.body || selected.summary || "").trim();
    const textMarkup = fullText ? '<div class="archive-news-fulltext">' + fullText.split(/\\n\\s*\\n/).map(part => '<p>' + newsEscape(part).replace(/\\n/g,"<br>") + '</p>').join("") + '</div>' : "";
    const article = '<article class="archive-news-card archive-news-card-single' + (isImageNews ? ' archive-news-card-poster' : '') + '" id="news-' + newsEscape(selected.id) + '"><div class="archive-news-content"><time>' + newsEscape(newsDate(selected.published_at)) + '</time>' + audience + '<h2>' + newsEscape(selected.title) + '</h2>' + textMarkup + eventMarkup(selected,eventById) + '</div>' + image + '<div class="archive-news-comments">' + commentsMarkup(selected,comments) + '</div></article>';
    const ticker = '<aside class="news-latest archive-news-ticker" aria-label="Fler nyheter"><div class="news-latest-heading"><span>FLER NYHETER</span><span>' + String(otherRows.length).padStart(2,"0") + '</span></div>' + (otherRows.length ? otherRows.map((row,index) => '<a class="news-ticker-item' + (row.image_url ? ' has-image' : '') + '" href="#news-' + encodeURIComponent(row.id) + '"><span class="news-ticker-number">' + String(index+1).padStart(2,"0") + '</span>' + (row.image_url ? (/\\.pdf(?:$|[?#])/i.test(String(row.image_url)) ? '<span class="news-ticker-thumb news-ticker-thumb-pdf">PDF</span>' : '<img class="news-ticker-thumb" src="' + newsEscape(row.image_url) + '" alt="" loading="lazy">') : '') + '<span class="news-ticker-copy"><time>' + newsEscape(newsDate(row.published_at)) + '</time><strong>' + newsEscape(row.title) + '</strong></span><i data-lucide="arrow-up-right"></i></a>').join("") : '<p class="news-ticker-empty">Fler nyheter publiceras här.</p>') + '</aside>';
    host.innerHTML = '<div class="archive-news-layout"><div class="archive-news-active">' + article + '</div>' + ticker + '</div>';
    if (requestedId) window.scrollTo({top:0,behavior:"instant"});

  } else {
    const [featured,...latest] = rows;
    const isImageNews = Boolean(featured.image_url && !String(featured.body || "").trim() && !String(featured.summary || "").trim());
    const featuredPdf = /\.pdf(?:$|[?#])/i.test(String(featured.image_url || ""));
    const image = featured.image_url ? (featuredPdf ? '<div class="association-news-pdf-preview feature-pdf"><span>PDF · AFFISCH</span><iframe src="' + newsEscape(featured.image_url) + '#toolbar=0&navpanes=0' + '" title="' + newsEscape(featured.title) + '" loading="lazy"></iframe><a href="' + newsEscape(featured.image_url) + '" target="_blank" rel="noopener">Öppna PDF i full storlek ↗</a></div>' : '<a class="news-feature-image-link" href="nyheter.html#news-' + encodeURIComponent(featured.id) + '" aria-label="Öppna nyheten"><img class="news-feature-image' + (isImageNews ? ' news-feature-image-poster' : '') + '" src="' + newsEscape(featured.image_url) + '" alt="' + newsEscape(featured.image_caption || featured.title) + '" loading="eager"></a>') : '<div class="news-feature-image news-feature-image-empty" aria-hidden="true"><span>NYTT FRÅN FÖRENINGEN</span></div>';
    const excerpt = newsExcerpt(featured,300);
    const featureContent = '<div class="news-feature-content"><p class="news-feature-label">' + (isImageNews ? 'BILDNYHET' : 'SENASTE NYTT') + '</p><time>' + newsEscape(newsDate(featured.published_at)) + '</time><h3>' + newsEscape(featured.title) + '</h3>' + (excerpt ? '<p class="news-feature-excerpt">' + newsEscape(excerpt) + '</p>' : '') + eventMarkup(featured,eventById) + '<a class="news-feature-read" href="nyheter.html#news-' + encodeURIComponent(featured.id) + '">' + (isImageNews ? 'Visa nyheten' : 'Läs hela nyheten') + ' <i data-lucide="arrow-up-right"></i></a>' + commentsMarkup(featured,comments) + '</div>';
    const lead = '<article class="news-featured' + (isImageNews ? ' news-featured-poster' : '') + '">' + (isImageNews ? featureContent + image : image + featureContent) + '</article>';
    const ticker = '<aside class="news-latest" aria-label="Fem senaste nyheterna"><div class="news-latest-heading"><span>FLER NYHETER</span><span>01 — 05</span></div>' + (latest.length ? latest.map((row,index) => '<a class="news-ticker-item' + (row.image_url ? ' has-image' : '') + '" href="nyheter.html#news-' + encodeURIComponent(row.id) + '"><span class="news-ticker-number">' + String(index+1).padStart(2,"0") + '</span>' + (row.image_url ? (/\.pdf(?:$|[?#])/i.test(String(row.image_url)) ? '<span class="news-ticker-thumb news-ticker-thumb-pdf">PDF</span>' : '<img class="news-ticker-thumb" src="' + newsEscape(row.image_url) + '" alt="" loading="lazy">') : '') + '<span class="news-ticker-copy"><time>' + newsEscape(newsDate(row.published_at)) + '</time><strong>' + newsEscape(row.title) + '</strong></span><i data-lucide="arrow-up-right"></i></a>').join("") : '<p class="news-ticker-empty">Fler nyheter publiceras här.</p>') + '<a class="news-ticker-all" href="nyheter.html">Visa alla nyheter <i data-lucide="arrow-right"></i></a></aside>';
    newsHost.innerHTML = lead + ticker;
  }
  await bindCommentActions(rows);
  refreshNewsLucide();
}
window.addEventListener("hashchange", () => { if (archiveHost) loadAssociationNews(); });

async function refreshSessionAndNews() {
  const { data } = await newsClient.auth.getSession();
  activeSession = data?.session || null;
  await loadAssociationNews();
}
if (newsClient?.auth) {
  refreshSessionAndNews();
  newsClient.auth.onAuthStateChange((_event, session) => { activeSession = session || null; loadAssociationNews(); });
} else {
  loadAssociationNews();
}
