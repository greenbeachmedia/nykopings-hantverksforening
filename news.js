import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.8";

const NEWS_SUPABASE_URL = "https://wyeqkmoymizzvhbafcpf.supabase.co";
const NEWS_SUPABASE_KEY = "sb_publishable_wy2DZn8h_mLqtBmzR96RXg_8XoAQr0b";
const newsClient = window.nhfSupabase || createClient(NEWS_SUPABASE_URL, NEWS_SUPABASE_KEY);
const homeHost = document.querySelector("#association-news-list");
const archiveHost = document.querySelector("#association-news-archive");
let activeSession = null;
let renderSequence = 0;

const escapeHtml = (value = "") => String(value).replace(/[&<>"']/g, ch => ({
  "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#039;"
}[ch]));

function safeMediaUrl(value) {
  try {
    const url = new URL(String(value || ""), window.location.href);
    return ["https:", "http:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function formatDate(value, options = {}) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("sv-SE", {
    day:"numeric", month:"long", year:"numeric", ...options
  });
}

function audienceLabel(audience) {
  return ({
    public: "Publik nyhet",
    members: "För medlemmar",
    tenants: "För hyresgäster",
    members_and_tenants: "För medlemmar och hyresgäster"
  })[audience] || "Föreningsnyhet";
}

function isPdfUrl(url) {
  return /\.pdf(?:$|[?#])/i.test(String(url || ""));
}

function newsText(row) {
  return String(row.body || row.summary || "").trim();
}

function renderText(row, mode = "full") {
  const value = mode === "excerpt"
    ? String(row.summary || row.body || "").trim()
    : newsText(row);
  if (!value) return "";
  const text = mode === "excerpt" && value.length > 300
    ? value.slice(0, 297).trimEnd() + "…"
    : value;
  return '<div class="news-card-text">' + text.split(/\n\s*\n/).map(part =>
    '<p>' + escapeHtml(part).replace(/\n/g, "<br>") + '</p>'
  ).join("") + '</div>';
}

function renderMedia(row) {
  const url = safeMediaUrl(row.image_url);
  if (!url) return "";
  if (isPdfUrl(url)) {
    return '<div class="news-media news-media-pdf">' +
      '<iframe src="' + escapeHtml(url) + '#toolbar=0&navpanes=0" title="' + escapeHtml(row.title) + '" loading="lazy"></iframe>' +
      '<a class="news-media-open" href="' + escapeHtml(url) + '" target="_blank" rel="noopener">Öppna PDF i ett eget fönster <span aria-hidden="true">↗</span></a>' +
      '</div>';
  }
  return '<a class="news-media news-media-image" href="' + escapeHtml(url) + '" target="_blank" rel="noopener" aria-label="Öppna originalbilden">' +
    '<img src="' + escapeHtml(url) + '" alt="' + escapeHtml(row.image_caption || row.title || "Nyhetsbild") + '" loading="lazy">' +
    '</a>';
}

function renderEvent(row, eventById) {
  const event = row.event_id ? eventById.get(row.event_id) : null;
  if (!event) return "";
  const date = event.starts_at
    ? formatDate(event.starts_at, { weekday:"long" })
    : "";
  return '<aside class="association-news-event">' +
    '<div class="association-news-event-copy"><span>Anknutet evenemang</span><strong>' + escapeHtml(event.title) + '</strong>' +
    '<small>' + escapeHtml(date) + (event.location ? ' · ' + escapeHtml(event.location) : "") +
    (event.status === "cancelled" ? " · Inställt" : "") + '</small></div>' +
    '<a href="index.html?event=' + encodeURIComponent(event.id) + '#evenemang">Läs mer om evenemanget <span aria-hidden="true">→</span></a>' +
    '</aside>';
}

function renderComments(row, comments) {
  if (!activeSession?.user) return "";
  const items = comments.filter(comment => comment.news_id === row.id);
  const ownId = activeSession.user.id;
  return '<section class="news-comments" aria-label="Kommentarer">' +
    '<div class="news-comments-heading"><h3>Kommentarer</h3><span>' + items.length +
    (items.length === 1 ? " kommentar" : " kommentarer") + '</span></div>' +
    (items.length
      ? '<div class="news-comment-list">' + items.map(comment =>
          '<article class="news-comment"><div class="news-comment-meta"><strong>' + escapeHtml(comment.author_name) +
          '</strong><time>' + escapeHtml(formatDate(comment.created_at)) + '</time>' +
          (comment.author_id === ownId
            ? '<button type="button" class="news-comment-delete" data-delete-comment="' + escapeHtml(comment.id) + '">Ta bort</button>'
            : "") + '</div><p>' + escapeHtml(comment.body) + '</p></article>'
        ).join("") + '</div>'
      : '<p class="news-comments-empty">Inga kommentarer ännu. Skriv den första.</p>') +
    '<form class="news-comment-form" data-news-comment="' + escapeHtml(row.id) + '">' +
    '<label for="comment-' + escapeHtml(row.id) + '">Skriv en kommentar</label>' +
    '<textarea id="comment-' + escapeHtml(row.id) + '" name="body" maxlength="2000" rows="3" required placeholder="Dela en tanke eller ställ en fråga…"></textarea>' +
    '<button type="submit">Publicera kommentar <span aria-hidden="true">→</span></button>' +
    '<p class="news-comment-feedback" aria-live="polite"></p></form></section>';
}

async function fetchComments(rows) {
  if (!activeSession?.user || !rows.length) return [];
  const { data, error } = await newsClient.from("association_news_comments")
    .select("id,news_id,author_id,author_name,body,created_at")
    .in("news_id", rows.map(row => row.id))
    .order("created_at", { ascending:true });
  if (error) {
    console.warn("Kommentarerna kunde inte hämtas", error);
    return [];
  }
  return data || [];
}

async function fetchLinkedEvents(rows) {
  const ids = [...new Set(rows.map(row => row.event_id).filter(Boolean))];
  const events = new Map();
  if (!ids.length) return events;
  const { data, error } = await newsClient.from("association_events")
    .select("id,title,starts_at,location,audience,status")
    .in("id", ids).in("status", ["published", "cancelled"]);
  if (!error) (data || []).forEach(event => events.set(event.id, event));
  return events;
}

function renderCard(row, { comments = [], eventById = new Map(), featured = false } = {}) {
  const href = "nyheter.html#news-" + encodeURIComponent(row.id);
  const date = formatDate(row.published_at);
  const content = '<div class="news-card-content">' +
    '<div class="news-card-meta"><time datetime="' + escapeHtml(row.published_at || "") + '">' + escapeHtml(date) + '</time>' +
    '<span class="news-audience-label">' + escapeHtml(audienceLabel(row.audience)) + '</span></div>' +
    '<h2>' + escapeHtml(row.title) + '</h2>' +
    renderText(row, featured ? "excerpt" : "full") +
    (featured
      ? '<a class="news-card-read" href="' + href + '">Läs hela nyheten <span aria-hidden="true">↗</span></a>'
      : "") +
    renderEvent(row, eventById) +
    '</div>';
  const media = renderMedia(row);
  const commentsMarkup = featured ? "" : '<div class="news-card-comments">' + renderComments(row, comments) + '</div>';
  return '<article class="news-card' + (featured ? ' news-card-featured' : ' news-card-detail') + '" id="news-' + escapeHtml(row.id) + '">' +
    content + media + commentsMarkup + '</article>';
}

function renderTicker(rows, selectedId = "") {
  const items = rows.filter(row => row.id !== selectedId);
  if (!items.length) return "";
  return '<aside class="news-latest" aria-label="Fler nyheter">' +
    '<div class="news-latest-heading"><span>Fler nyheter</span><span>' + String(items.length).padStart(2, "0") + '</span></div>' +
    items.map((row, index) => {
      const url = safeMediaUrl(row.image_url);
      const thumb = url
        ? (isPdfUrl(url)
          ? '<span class="news-ticker-thumb news-ticker-thumb-pdf">PDF</span>'
          : '<img class="news-ticker-thumb" src="' + escapeHtml(url) + '" alt="" loading="lazy">')
        : "";
      return '<a class="news-ticker-item' + (thumb ? " has-image" : "") + '" href="#news-' + encodeURIComponent(row.id) + '">' +
        '<span class="news-ticker-number">' + String(index + 1).padStart(2, "0") + '</span>' + thumb +
        '<span class="news-ticker-copy"><time>' + escapeHtml(formatDate(row.published_at)) + '</time><strong>' +
        escapeHtml(row.title) + '</strong></span><span class="news-ticker-arrow" aria-hidden="true">↗</span></a>';
    }).join("") +
    '<a class="news-ticker-all" href="nyheter.html">Visa alla nyheter <span aria-hidden="true">→</span></a>' +
    '</aside>';
}

function renderEmpty(host, error = false) {
  host.innerHTML = '<div class="news-empty"><span>' + (error ? "NYHETER" : "HÅLL DIG UPPDATERAD") +
    '</span><div><h2>' + (error ? "Nyheterna kunde inte hämtas just nu" : "Nyheter kommer snart") +
    '</h2><p>' + (error ? "Försök gärna igen lite senare." : "Här samlar vi information från föreningen.") +
    '</p></div></div>';
}

async function bindCommentActions(rows) {
  document.querySelectorAll("[data-news-comment]").forEach(form => {
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const row = rows.find(item => item.id === form.dataset.newsComment);
      const body = String(new FormData(form).get("body") || "").trim();
      if (!row || !activeSession?.user || !body) return;
      const button = form.querySelector('button[type="submit"]');
      const feedback = form.querySelector(".news-comment-feedback");
      button.disabled = true;
      feedback.textContent = "Publicerar…";
      const user = activeSession.user;
      const authorName = String(
        user.user_metadata?.display_name ||
        user.user_metadata?.full_name ||
        user.email?.split("@")[0] ||
        "Medlem"
      ).trim().slice(0, 100);
      const { error } = await newsClient.from("association_news_comments").insert({
        news_id: row.id, author_id: user.id, author_name: authorName, body
      });
      if (error) {
        feedback.textContent = "Kommentaren kunde inte publiceras. Kontrollera behörigheten och försök igen.";
        button.disabled = false;
        return;
      }
      await loadAssociationNews();
    });
  });

  document.querySelectorAll("[data-delete-comment]").forEach(button => {
    button.addEventListener("click", async () => {
      const { error } = await newsClient.from("association_news_comments")
        .delete().eq("id", button.dataset.deleteComment)
        .eq("author_id", activeSession?.user?.id);
      if (!error) await loadAssociationNews();
    });
  });
}

async function loadAssociationNews() {
  const host = archiveHost || homeHost;
  if (!host) return;
  const sequence = ++renderSequence;
  const isArchive = Boolean(archiveHost);
  const { data, error } = await newsClient.from("association_news")
    .select("id,title,summary,body,audience,status,published_at,image_url,image_caption,event_id")
    .eq("status", "published")
    .lte("published_at", new Date().toISOString())
    .order("published_at", { ascending:false, nullsFirst:false })
    .limit(isArchive ? 100 : 6);

  if (sequence !== renderSequence) return;
  if (error) {
    console.error("Nyheterna kunde inte hämtas", error);
    renderEmpty(host, true);
    return;
  }

  const rows = data || [];
  if (!rows.length) {
    renderEmpty(host);
    return;
  }

  const [comments, eventById] = isArchive
    ? await Promise.all([fetchComments(rows), fetchLinkedEvents(rows)])
    : [[], await fetchLinkedEvents(rows)];
  if (sequence !== renderSequence) return;

  if (isArchive) {
    const requestedId = location.hash.startsWith("#news-") ? location.hash.slice(6) : "";
    const selected = requestedId
      ? rows.find(row => String(row.id) === requestedId)
      : rows[0];
    host.classList.add("archive-news-detail-mode");
    if (!selected) {
      host.innerHTML = '<div class="news-empty"><span>NYHETER</span><div><h2>Nyheten kan inte visas</h2><p>Den kan vara borttagen eller så saknar du behörighet att läsa den.</p><a class="news-card-read" href="nyheter.html">Visa tillgängliga nyheter</a></div></div>';
      return;
    }
    host.innerHTML = '<div class="archive-news-layout' + (rows.length > 1 ? " has-ticker" : " single-news") + '"><div class="archive-news-active">' +
      renderCard(selected, { comments, eventById }) +
      '</div>' + renderTicker(rows, selected.id) + '</div>';
    if (requestedId) window.scrollTo({ top:0, behavior:"instant" });
    await bindCommentActions(rows);
  } else {
    const [featured, ...latest] = rows;
    homeHost.innerHTML = '<div class="news-home-layout">' +
      renderCard(featured, { eventById, featured:true }) +
      renderTicker(latest) +
      '</div>';
  }

  window.lucide?.createIcons?.();
}

window.addEventListener("hashchange", () => {
  if (archiveHost) loadAssociationNews();
});

async function refreshSessionAndNews() {
  const { data } = await newsClient.auth.getSession();
  activeSession = data?.session || null;
  await loadAssociationNews();
}

if (newsClient?.auth) {
  refreshSessionAndNews();
  newsClient.auth.onAuthStateChange((_event, session) => {
    activeSession = session || null;
    loadAssociationNews();
  });
} else {
  loadAssociationNews();
}
