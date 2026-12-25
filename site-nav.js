/* Gemensam navigationskomponent för hela föreningswebben. */
(() => {
  const init = () => {
    const header = document.querySelector(".site-header .header-inner");
    if (!header) return;
    const body = document.body;
    const isAccount = body.classList.contains("account-page") && location.pathname.endsWith("/konto.html");
    const isBoard = body.classList.contains("board-workspace-page");
    const isBoardroom = body.classList.contains("boardroom-portal-page");
    let nav = header.querySelector(".main-nav");
    const existingAccountIdentity = nav?.querySelector("#portal-account-identity");
    if (!nav) {
      nav = document.createElement("nav");
      nav.className = "main-nav";
      header.append(nav);
    }
    nav.classList.add("site-nav");
    nav.setAttribute("aria-label", "Huvudmeny");
    const common = [
      '<a href="index.html#om">Om föreningen</a>',
      '<a href="index.html#aktuellt">Aktuellt</a>',
      '<a href="index.html#evenemang" data-member-only-nav hidden>Evenemang</a>',
      '<details class="nav-dropdown"><summary>Boende &amp; lokaler <i data-lucide="chevron-down" aria-hidden="true"></i></summary><div class="nav-submenu"><a href="lediga-lagenheter.html">Lediga lägenheter</a><a href="hyra-foreningslokal.html">Hyra lokalen</a></div></details>',
      '<a href="bli-medlem.html">Bli medlem</a>',
      '<a href="stipendier.html">Stipendier</a>'
    ];
    if (isAccount) {
      nav.id = "account-main-nav";
      nav.classList.add("account-nav");
      nav.innerHTML = common.join("") +
        '<a href="konto.html" aria-current="page" class="account-nav-active">Mina sidor</a>' +
        '<a href="kontakt.html" class="nav-cta">Kontakta oss</a>' +
        '<span id="portal-account-identity" class="portal-account-identity" hidden></span>' +
        '<button id="menu-logout-button" class="account-menu-logout" type="button"><i data-lucide="log-out"></i><span>Logga ut</span></button>';
    } else if (isBoardroom) {
      nav.classList.add("account-nav");
      nav.innerHTML = '<a href="styrelse.html">Styrelsens arbetsyta</a><a href="konto.html">Mina sidor</a><a href="index.html">Föreningens webbplats</a>';
    } else if (isBoard) {
      nav.classList.add("account-nav");
      nav.innerHTML = '<a href="konto.html"><i data-lucide="user-round"></i> Mina sidor</a><a href="index.html">Tillbaka till webbplatsen</a>';
    } else {
      nav.innerHTML = common.join("") +
        '<a href="login.html" class="nav-login-link" aria-label="Logga in" title="Logga in"><i data-lucide="user-round" aria-hidden="true"></i></a>' +
        '<a href="kontakt.html" class="nav-cta">Kontakta oss</a>';
    }
    if (isAccount && existingAccountIdentity) nav.querySelector("#portal-account-identity")?.replaceWith(existingAccountIdentity);
    const currentFile = location.pathname.split("/").pop() || "index.html";
    nav.querySelectorAll("a[href]").forEach(link => {
      const target = link.getAttribute("href").split("#")[0];
      if (currentFile !== "index.html" && target && target === currentFile && !link.hasAttribute("data-member-only-nav")) {
        link.setAttribute("aria-current", "page");
        link.classList.add("site-nav-current");
      }
    });
    let toggle = header.querySelector(".menu-toggle");
    if (!toggle && !isBoard) {
      toggle = document.createElement("button");
      toggle.className = "menu-toggle";
      toggle.type = "button";
      toggle.setAttribute("aria-label", "Öppna meny");
      toggle.setAttribute("aria-expanded", "false");
      toggle.innerHTML = "<span></span><span></span>";
      header.insertBefore(toggle, nav);
    }
    if (toggle && !body.classList.contains("home-page") && !toggle.dataset.siteNavBound) {
      toggle.dataset.siteNavBound = "true";
      toggle.addEventListener("click", () => {
        const opening = toggle.getAttribute("aria-expanded") !== "true";
        toggle.setAttribute("aria-expanded", String(opening));
        toggle.setAttribute("aria-label", opening ? "Stäng meny" : "Öppna meny");
        nav.classList.toggle("open", opening);
      });
      document.addEventListener("click", e => {
        if (!nav.contains(e.target) && !toggle.contains(e.target)) {
          nav.classList.remove("open");
          toggle.setAttribute("aria-expanded", "false");
          toggle.setAttribute("aria-label", "Öppna meny");
        }
      });
      document.addEventListener("keydown", e => {
        if (e.key === "Escape") {
          nav.classList.remove("open");
          toggle.setAttribute("aria-expanded", "false");
          toggle.setAttribute("aria-label", "Öppna meny");
        }
      });
    }
    nav.addEventListener("click", async e => {
      const logout = e.target.closest("#menu-logout-button");
      if (logout) {
        e.preventDefault();
        if (logout.disabled) return;
        logout.disabled = true;
        try {
          const client = window.nhfSupabase;
          if (!client?.auth?.signOut) throw new Error("Auth saknas");
          const {error} = await client.auth.signOut({scope:"local"});
          if (error) throw error;
          window.location.replace("login.html");
        } catch (_) {
          logout.disabled = false;
          const status = document.querySelector("#account-status");
          if (status) { status.hidden = false; status.textContent = "Det gick inte att logga ut just nu. Försök igen."; }
        }
        return;
      }
      if (e.target.closest("a")) {
        nav.classList.remove("open");
        toggle?.setAttribute("aria-expanded", "false");
        toggle?.setAttribute("aria-label", "Öppna meny");
      }
    });
    const refresh = session => {
      nav.querySelectorAll("[data-member-only-nav]").forEach(link => { link.hidden = !session?.user; });
    };
    refresh(null);
    const client = window.nhfSupabase;
    if (client?.auth) {
      client.auth.getSession().then(({data}) => refresh(data?.session || null));
      client.auth.onAuthStateChange((_event, session) => refresh(session));
    }
    window.lucide?.createIcons?.();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, {once:true});
  else init();
})();