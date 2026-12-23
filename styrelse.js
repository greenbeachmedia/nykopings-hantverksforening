const client=window.nhfSupabase;
const loading=document.querySelector("#board-loading"),denied=document.querySelector("#board-denied"),app=document.querySelector("#board-app");
function showDenied(){loading.hidden=true;app.hidden=true;denied.hidden=false;window.lucide?.createIcons?.();}
let hyresadminLoadPromise=null;
function showBoardSection(page){
 const hyresadmin=document.querySelector("#board-hyresadmin-panel");
 const overview=[...document.querySelectorAll("#board-app > .board-welcome-card, #board-app > .board-section-heading, #board-app > .board-live-summary, #board-app > .board-info-panel, #board-app > .board-footer")];
 const panels=[...document.querySelectorAll("#board-app > [data-board-panel]")];
 const isHyresadmin=page==="hyresadmin";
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
  if(existing){resolve();return;}
  const s=document.createElement("script");s.src=src;if(type==="module")s.type="module";
  s.onload=resolve;s.onerror=()=>reject(new Error("Kunde inte ladda "+src));document.body.appendChild(s);
 });
}
async function loadOriginalHyresadmin(){
 if(hyresadminLoadPromise)return hyresadminLoadPromise;
 hyresadminLoadPromise=(async()=>{
  const root=document.querySelector("#app");
  root.innerHTML='<div class="boot-screen"><img class="brand-mark brand-logo" src="/hyresadmin/HYRESADMIN%20LOGOS/HYRESADMIN_LOGO_GREEN.png" alt="HYRESADMIN"><p>Startar HYRESADMIN…</p></div>';
  const styles=["/hyresadmin/styles.css?v=20261223-embedded1"];
  for(const href of styles){if(![...document.styleSheets].some(x=>x.href===new URL(href,location.href).href)){const l=document.createElement("link");l.rel="stylesheet";l.href=href;document.head.appendChild(l);}}
  await loadScript("/hyresadmin/config.js");
  await loadScript("https://cdn.jsdelivr.net/npm/flatpickr");
  await loadScript("https://cdn.jsdelivr.net/npm/flatpickr/dist/l10n/sv.js");
  await loadScript("https://cdn.jsdelivr.net/npm/flatpickr/dist/plugins/monthSelect/index.js");
  await loadScript("https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js");
  await loadScript("https://cdn.jsdelivr.net/gh/greenbeachmedia/nykopings-hantverksforening@main/shared-apartment-card.js?v=20261223-shared-card2");
  await loadScript("/hyresadmin/shared-apartment-detail.js?v=20261223-canonical6");
  window.__HYRESADMIN_EMBEDDED__=true;
  await import("/hyresadmin/app.js?v=20261223-embedded-portal1");
 })().catch(error=>{
  const root=document.querySelector("#app");
  if(root)root.innerHTML='<div class="board-error">HYRESADMIN kunde inte starta. Ladda om sidan och försök igen. '+String(error.message||error)+'</div>';
  throw error;
 });
 return hyresadminLoadPromise;
}
async function bootBoardWorkspace(){
 if(!client){showDenied();return;}
 const {data:{session},error:sessionError}=await client.auth.getSession();
 if(sessionError||!session){window.location.replace("login.html");return;}
 if(session.user?.app_metadata?.portal_disabled===true||session.user?.app_metadata?.must_change_password===true){window.location.replace("konto.html");return;}
 const {data:roles,error}=await client.from("association_user_roles").select("role").eq("user_id",session.user.id).eq("is_active",true).in("role",["board","master","association_admin"]);
 if(error||!roles?.length){showDenied();return;}
 const sidebar=document.querySelector(".board-sidebar");
 const mobileMenu=document.querySelector("#board-mobile-menu-toggle");
 const closeMobileMenu=()=>{sidebar?.classList.remove("is-open");mobileMenu?.setAttribute("aria-expanded","false");};
 mobileMenu?.addEventListener("click",()=>{
  const open=!sidebar?.classList.contains("is-open");
  sidebar?.classList.toggle("is-open",open);
  mobileMenu?.setAttribute("aria-expanded",String(Boolean(open)));
 });
 sidebar?.querySelectorAll(".board-side-link").forEach(link=>link.addEventListener("click",event=>{
  closeMobileMenu();
  if(link.dataset.boardPage==="hyresadmin"){
   event.preventDefault();
   showBoardSection("hyresadmin");
   history.replaceState({boardPage:"hyresadmin"},"",location.pathname+location.search+"#hyresadmin");
   loadOriginalHyresadmin().catch(()=>{});
  }else if(link.dataset.boardPage){
   showBoardSection(link.dataset.boardPage);
   history.replaceState({boardPage:link.dataset.boardPage},"",location.pathname+location.search+"#"+link.dataset.boardPage);
  }
 }));
 document.addEventListener("keydown",event=>{if(event.key==="Escape")closeMobileMenu();});
 window.addEventListener("resize",()=>{if(window.innerWidth>760)closeMobileMenu();});
 const viewSwitcher=document.querySelector("#board-role-view-switcher");
 if(viewSwitcher)viewSwitcher.hidden=!roles.some(x=>["association_admin","master"].includes(x.role));
 const meta=session.user.user_metadata||{};
 const fullName=meta.display_name||session.user.email?.split("@")[0]||"Styrelsemedlem";
 const first=fullName.trim().split(/\s+/)[0]||"Hej";
 document.querySelector("#board-user-name").textContent=fullName;
 document.querySelector("#board-user-role").textContent=roles.some(x=>["master","association_admin"].includes(x.role))?"Administratör – styrelsevy":"Styrelse";
 document.querySelector("#board-avatar").textContent=fullName.split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase();
 document.querySelector("#board-greeting").textContent="Hej "+first+"!";
 loading.hidden=true;app.hidden=false;window.lucide?.createIcons?.();
 if(location.hash==="#hyresadmin"){showBoardSection("hyresadmin");loadOriginalHyresadmin().catch(()=>{});}
}
document.addEventListener("DOMContentLoaded",bootBoardWorkspace);
