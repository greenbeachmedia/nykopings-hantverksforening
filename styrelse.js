const client=window.nhfSupabase;
const loading=document.querySelector("#board-loading"),denied=document.querySelector("#board-denied"),app=document.querySelector("#board-app");
function showDenied(){loading.hidden=true;app.hidden=true;denied.hidden=false;window.lucide?.createIcons?.();}
function showStartupError(){
 loading.hidden=false;app.hidden=true;denied.hidden=true;
 loading.innerHTML='<div class="board-error" role="alert"><h2>Det gick inte att kontrollera inloggningen</h2><p>Styrelseportalen kunde inte verifiera din session eller behörighet just nu. Kontrollera anslutningen och försök igen.</p><p><a href="login.html">Gå till inloggningen</a> · <button type="button" id="board-retry-startup">Försök igen</button></p></div>';
 loading.querySelector("#board-retry-startup")?.addEventListener("click",()=>location.reload());
 window.lucide?.createIcons?.();
}
function withStartupTimeout(promise,label,timeoutMs=15000){
 let timer;
 const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(label+" tog för lång tid.")),timeoutMs);});
 return Promise.race([promise,timeout]).finally(()=>clearTimeout(timer));
}
// Behåll föreningens namn i webbläsarfliken även när HYRESADMIN byter sidtitel.
const boardDocumentTitle="Styrelseportal | Nyköpings Fabriks- och Hantverksförening";
const enforceBoardDocumentTitle=()=>{
 if(document.title!==boardDocumentTitle) document.title=boardDocumentTitle;
};
enforceBoardDocumentTitle();
const boardTitleObserver=new MutationObserver(enforceBoardDocumentTitle);
boardTitleObserver.observe(document.head,{subtree:true,childList:true,characterData:true});
let hyresadminLoadPromise=null;
function showBoardSection(page){
 const hyresadmin=document.querySelector("#board-hyresadmin-panel");
 const overview=[...document.querySelectorAll("#board-app > .board-welcome-card, #board-app > .board-section-heading, #board-app > .board-live-summary, #board-app > .board-info-panel, #board-app > .board-footer")];
 const panels=[...document.querySelectorAll("#board-app > [data-board-panel]")];
 const isHyresadmin=page==="hyresadmin";
 document.body.classList.toggle("board-hyresadmin-active",isHyresadmin);
 const navHost=document.querySelector("#board-hyresadmin-nav");if(navHost)navHost.hidden=!isHyresadmin;const footerHost=document.querySelector("#board-hyresadmin-footer");if(footerHost)footerHost.hidden=!isHyresadmin;
 overview.forEach(el=>el.hidden=isHyresadmin);
 panels.forEach(el=>el.hidden=isHyresadmin || el.dataset.boardPanel!==page);
 if(hyresadmin)hyresadmin.hidden=!isHyresadmin;
 document.querySelectorAll(".board-side-link").forEach(link=>link.classList.toggle("active",link.dataset.boardPage===page || (!link.dataset.boardPage&&page==="oversikt")));
 document.querySelector(".board-topbar h1").textContent=isHyresadmin?"HYRESADMIN":"Styrelsens arbetsyta";
 document.querySelector(".board-breadcrumb").textContent=isHyresadmin?"FÖRENINGEN / HYRESADMIN":"FÖRENINGEN / ADMINISTRATION";
}
function loadScript(src,type="text/javascript"){
 return new Promise((resolve,reject)=>{
  const existing=[...document.scripts].find(s=>s.src===new URL(src,location.href).href);
  if(existing){if(existing.dataset.loaded==="true")resolve();else{existing.addEventListener("load",resolve,{once:true});existing.addEventListener("error",()=>reject(new Error("Kunde inte ladda "+src)),{once:true});}return;}
  const s=document.createElement("script");s.src=src;if(type==="module")s.type="module";
  s.onload=()=>{s.dataset.loaded="true";resolve();};s.onerror=()=>reject(new Error("Kunde inte ladda "+src));document.body.appendChild(s);
 });
}
async function loadOriginalHyresadmin(){
 if(hyresadminLoadPromise)return hyresadminLoadPromise;
 hyresadminLoadPromise=(async()=>{
  const root=document.querySelector("#app");
  root.innerHTML='<div class="boot-screen"><img class="brand-mark brand-logo" src="/assets/fabriklogo_black.png" alt="Nyköpings Fabriks- och Hantverksförening" style="display:block;width:176px;height:110px;object-fit:contain;object-position:center center;margin:0 auto 0"><p>Startar HYRESADMIN…</p></div>';
  const styles=["/hyresadmin/styles.css?v=20261223-embedded1","/hyresadmin/shared-apartment-card.css?v=20261223-card-proxy-fix1","/hyresadmin/shared-apartment-detail.css?v=20261223-detail-proxy-fix1","https://cdn.jsdelivr.net/npm/flatpickr/dist/flatpickr.min.css","https://cdn.jsdelivr.net/npm/flatpickr/dist/plugins/monthSelect/style.css"];
  for(const href of styles){if(![...document.styleSheets].some(x=>x.href===new URL(href,location.href).href)){const l=document.createElement("link");l.rel="stylesheet";l.href=href;document.head.appendChild(l);}}
  await loadScript("/hyresadmin/config.js");
  // The portal imports app.js directly, so load the canonical shared card renderer first.
  await loadScript("/hyresadmin/shared-apartment-card.js?v=20261223-card-proxy-fix1");
  // The canonical apartment detail renderer is required by app.js when a card is opened.
  await loadScript("/hyresadmin/shared-apartment-detail.js?v=20261223-detail-proxy-fix1");
  await loadScript("https://cdn.jsdelivr.net/npm/flatpickr");
  await loadScript("https://cdn.jsdelivr.net/npm/flatpickr/dist/l10n/sv.js");
  await loadScript("https://cdn.jsdelivr.net/npm/flatpickr/dist/plugins/monthSelect/index.js");
  await loadScript("https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js");
  window.__HYRESADMIN_EMBEDDED__=true;
  // Normalize every canonical app history navigation into the board-shell URL space.
  // This catches detail-card handlers that pushState directly instead of calling updatePageUrl().
  if(!window.__HYRESADMIN_PORTAL_HISTORY_BRIDGE__){
   window.__HYRESADMIN_PORTAL_HISTORY_BRIDGE__=true;
   const normalizePortalUrl=(value)=>{
    if(typeof value!=="string"||!value.startsWith("/"))return value;
    const url=new URL(value,location.origin);
    if(url.origin!==location.origin)return value;
    let path=url.pathname;
    if(path==="/hyresadmin")path="/";
    else if(path.startsWith("/hyresadmin/"))path=path.slice("/hyresadmin".length);
    if(path.startsWith("/register/lagenheter"))path=path.replace(/^\/register\/lagenheter/,"/lagenheter");
    else if(path.startsWith("/register/hyresgaster"))path=path.replace(/^\/register\/hyresgaster/,"/hyresgaster");
    else if(path.startsWith("/register/losa-kort"))path=path.replace(/^\/register\/losa-kort/,"/losa-kort");
    if(path!=="/"&&!path.startsWith("/styrelse/")&&path!=="/styrelse")path="/styrelse"+path;
    const hash=url.hash.startsWith("#hyresadmin")?"":url.hash;
    return path+url.search+hash;
   };
   for(const method of ["pushState","replaceState"]){
    const original=history[method].bind(history);
    history[method]=(state,title,url)=>original(state,title,normalizePortalUrl(url));
   }
  }
  // Migrate old hash-based portal links to clean paths and remove the legacy hash.
  if(location.hash.startsWith("#hyresadmin")){
   const legacy=location.hash.slice("#hyresadmin".length)||"/oversikt";
   const clean="/styrelse"+(legacy.startsWith("/")?legacy:"/"+legacy);
   history.replaceState(history.state,"",clean+location.search);
  }
  // Byt endast laddningslogotyp i den inbäddade föreningsvyn; HYRESADMIN behåller sin egen logotyp fristående.
  const replaceEmbeddedBootLogo=()=>{
   const image=root.querySelector(".boot-screen img.brand-logo");
   if(image){
    image.src="/assets/fabriklogo_black.png";
    image.alt="Nyköpings Fabriks- och Hantverksförening";
    image.style.cssText="display:block;justify-self:center;align-self:center;width:176px;height:110px;object-fit:contain;object-position:center center;margin:0 auto";
   }
  };
  replaceEmbeddedBootLogo();
  const bootLogoObserver=new MutationObserver(replaceEmbeddedBootLogo);
  bootLogoObserver.observe(root,{childList:true,subtree:true});

  // Flytta originalets meny och sidfot när HYRESADMIN faktiskt har renderat dem.
  // Originalappen renderar om sin sidebar vid sidbyten, därför bevakar vi #app.
  const syncCanonicalNavigation=()=>{
   const source=root.querySelector("#app-sidebar");
   const nav=source?.querySelector(".main-nav");
   const host=document.querySelector("#board-hyresadmin-nav");
   const footer=source?.querySelector(".sidebar-bottom");
   const footerHost=document.querySelector("#board-hyresadmin-footer");
   if(nav&&host&&nav.parentElement!==host)host.replaceChildren(nav);
   if(footer&&footerHost&&footer.parentElement!==footerHost)footerHost.replaceChildren(footer);
   if(source){
    source.setAttribute("aria-hidden","true");
    source.querySelector(".sidebar-brand")?.setAttribute("hidden","");
    source.querySelector(".workspace-label")?.setAttribute("hidden","");
   }
   const canonicalToggle=document.querySelector("#mobile-nav-toggle");
   canonicalToggle?.removeAttribute("hidden");
   canonicalToggle?.setAttribute("aria-controls","board-sidebar");
   canonicalToggle?.setAttribute("aria-label","Öppna menyn");
   document.querySelector("#board-mobile-menu-toggle")?.setAttribute("hidden","");
   document.querySelector("#board-hyresadmin-panel")?.classList.add("is-integrated");
   if(host&&host.dataset.canonicalNavBridge!=="true"){
    host.dataset.canonicalNavBridge="true";
    // Capture before the original buttons' local handlers. This delegates
    // navigation through the guarded HYRESADMIN bridge after the menu is moved.
    host.addEventListener("click",event=>{
     const control=event.target.closest(".nav-link[data-page], .nav-section-toggle[data-nav-toggle]");
     if(!control||!host.contains(control))return;
     event.preventDefault();
     event.stopPropagation();
     event.stopImmediatePropagation();
     const api=window.__HYRESADMIN_NAV__;
     if(control.matches(".nav-link[data-page]")){
      const navigated=api?.navigate?.(control.dataset.page);
      if(navigated){
       closeMobileMenu();
      }
     }else{
      api?.toggleSection?.(control.dataset.navToggle);
     }
    },true);
   }
  };
  window.__HYRESADMIN_PORTAL_SYNC__=syncCanonicalNavigation;
  const canonicalNavObserver=new MutationObserver(syncCanonicalNavigation);
  canonicalNavObserver.observe(root,{childList:true,subtree:true});
  await import("/hyresadmin/app.js?v=20261224-embedded-nav-bridge1");
  syncCanonicalNavigation();
 })().catch(error=>{
  const root=document.querySelector("#app");
  if(root)root.innerHTML='<div class="board-error">HYRESADMIN kunde inte starta. Ladda om sidan och försök igen. '+String(error.message||error)+'</div>';
  throw error;
 });
 return hyresadminLoadPromise;
}
async function bootBoardWorkspace(){
 if(!client){showDenied();return;}
 const {data:{session},error:sessionError}=await withStartupTimeout(client.auth.getSession(),"Kontroll av inloggningen");
 if(sessionError||!session){window.location.replace("login.html");return;}
 if(session.user?.app_metadata?.portal_disabled===true||session.user?.app_metadata?.must_change_password===true){window.location.replace("konto.html");return;}
 const {data:roles,error}=await withStartupTimeout(client.from("association_user_roles").select("role").eq("user_id",session.user.id).eq("is_active",true).in("role",["board","master","association_admin"]),"Kontroll av styrelsebehörigheten");
 if(error)throw error;
 if(!roles?.length){showDenied();return;}
 const sidebar=document.querySelector("#board-sidebar");
 const mobileMenu=()=>document.querySelector("#mobile-nav-toggle")||document.querySelector("#board-mobile-menu-toggle");
 const mobileMenuClose=document.querySelector("#board-mobile-menu-close");
 const menuBackdrop=document.querySelector("#board-mobile-menu-backdrop");
 const closeMobileMenu=()=>{
  sidebar?.classList.remove("mobile-open","is-open");
  menuBackdrop?.setAttribute("hidden","");
  mobileMenu()?.setAttribute("aria-expanded","false");
  document.body.classList.remove("board-menu-open");
 };
 const openMobileMenu=()=>{
  sidebar?.classList.add("mobile-open");
  menuBackdrop?.removeAttribute("hidden");
  mobileMenu()?.setAttribute("aria-expanded","true");
  document.body.classList.add("board-menu-open");
 };
 document.addEventListener("click",event=>{
  const control=event.target.closest("#mobile-nav-toggle,#board-mobile-menu-toggle");
  if(!control)return;
  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation();
  if(sidebar?.classList.contains("mobile-open"))closeMobileMenu();
  else openMobileMenu();
 },true);
 mobileMenuClose?.addEventListener("click",closeMobileMenu);
 menuBackdrop?.addEventListener("click",closeMobileMenu);
 document.addEventListener("click",event=>{
  if(event.target.closest(".board-sidebar .nav-link,.board-sidebar .board-side-link"))closeMobileMenu();
 },true);
 document.addEventListener("keydown",event=>{if(event.key==="Escape")closeMobileMenu();});
 window.addEventListener("resize",()=>{if(window.innerWidth>760)closeMobileMenu();});
 const viewSwitcher=document.querySelector("#board-role-view-switcher");
 if(viewSwitcher)viewSwitcher.hidden=!roles.some(x=>["association_admin","master"].includes(x.role));
 const meta=session.user.user_metadata||{};
 const fullName=meta.display_name||session.user.email?.split("@")[0]||"Styrelsemedlem";
 let birthDate=null;
 try {
  const {data:accountLink}=await client.from("association_account_links").select("tenant_id").eq("user_id",session.user.id).maybeSingle();
  if(accountLink?.tenant_id){
   const {data:linkedTenant}=await client.from("tenants").select("birth_date").eq("id",accountLink.tenant_id).maybeSingle();
   birthDate=linkedTenant?.birth_date||null;
  }
 } catch(error) { console.warn("Födelsedatum kunde inte hämtas till välkomsthälsningen:",error?.message||error); }
 const {getContextualGreeting}=await import("/hyresadmin/greeting.js?v=20261224-context-greeting1");
 document.querySelector("#board-user-name").textContent=fullName;
 document.querySelector("#board-user-role").textContent=roles.some(x=>["master","association_admin"].includes(x.role))?"Administratör – styrelsevy":"Styrelse";
 document.querySelector("#board-avatar").textContent=fullName.split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase();
 document.querySelector("#board-greeting").textContent=getContextualGreeting({name:fullName,birthDate});
 loading.hidden=true;app.hidden=false;window.lucide?.createIcons?.();
 showBoardSection("hyresadmin");
 // Keep the association portal shell mounted; canonical module and detail routes use /styrelse/*.
 loadOriginalHyresadmin().catch(()=>{});
}
// When the embedded original HYRESADMIN signs out, return to the association portal home.
// This is deliberately scoped to the portal shell; standalone HYRESADMIN keeps its own logout flow.
client?.auth?.onAuthStateChange((event,session)=>{
 if(event==="SIGNED_OUT"&&!session)window.location.replace("/");
});

document.addEventListener("DOMContentLoaded",()=>{bootBoardWorkspace().catch(error=>{console.error("Styrelseportalens startkontroll misslyckades:",error);showStartupError();});});
