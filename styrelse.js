const client=window.nhfSupabase;
const loading=document.querySelector("#board-loading"),denied=document.querySelector("#board-denied"),app=document.querySelector("#board-app");
function showDenied(){loading.hidden=true;app.hidden=true;denied.hidden=false;window.lucide?.createIcons?.();}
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
 // Fånga alla menylänkar centralt, även interna modullänkar som hanteras av annan kod.
 document.addEventListener("click",event=>{if(event.target.closest(".board-sidebar .board-side-link"))closeMobileMenu();},true);
 window.addEventListener("hashchange",closeMobileMenu);
 window.addEventListener("popstate",closeMobileMenu);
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
}
document.addEventListener("DOMContentLoaded",bootBoardWorkspace);
