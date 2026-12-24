const menuButton = document.querySelector(".menu-toggle");
const navigation = document.querySelector(".main-nav");
if (menuButton && navigation) {
  menuButton.addEventListener("click", () => {
    const isOpen = menuButton.getAttribute("aria-expanded") === "true";
    menuButton.setAttribute("aria-expanded", String(!isOpen));
    navigation.classList.toggle("open", !isOpen);
  });
  navigation.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      menuButton.setAttribute("aria-expanded", "false");
      navigation.classList.remove("open");
    });
  });
}
const year = document.querySelector("#year");
if (year) year.textContent = new Date().getFullYear();


const portalClient = window.nhfSupabase || null;
const portalModal = document.querySelector("#portal-login-modal");
const portalForm = document.querySelector("#portal-modal-login-form");
const portalFeedback = document.querySelector("#portal-modal-feedback");
const portalSubmit = document.querySelector("#portal-modal-submit");
const portalPassword = document.querySelector("#portal-modal-password");
const portalPasswordToggle = document.querySelector("#portal-modal-password-toggle");
portalPasswordToggle?.addEventListener("click",()=>{
  const showPassword=portalPassword.type==="password";
  portalPassword.type=showPassword?"text":"password";
  portalPasswordToggle.setAttribute("aria-pressed",String(showPassword));
  portalPasswordToggle.setAttribute("aria-label",showPassword?"Dölj lösenord":"Visa lösenord");
  portalPasswordToggle.innerHTML=`<i data-lucide="${showPassword?"eye-off":"eye"}" aria-hidden="true"></i>`;
  window.lucide?.createIcons?.();
});
let portalSession = null;
function portalMessage(message,isError=false){if(!portalFeedback)return;portalFeedback.textContent=message;portalFeedback.classList.toggle("is-error",isError);}
function closePortalLogin(){if(!portalModal)return;portalModal.hidden=true;document.body.classList.remove("portal-login-open");}
function openPortalLogin(){if(!portalModal)return;portalModal.hidden=false;document.body.classList.add("portal-login-open");portalMessage("");window.setTimeout(()=>document.querySelector("#portal-modal-username")?.focus(),40);}
function renderPortalNav(session){
  if(!navigation)return;
  portalSession=session||null;
  if(!session?.user){
    navigation.querySelector(".portal-user-menu")?.remove();
    if(!navigation.querySelector("#portal-auth-trigger")&&!navigation.querySelector(".nav-login-link")){
      const button=document.createElement("button");button.type="button";button.id="portal-auth-trigger";button.className="nav-login-trigger";button.textContent="Logga in";
      navigation.insertBefore(button,navigation.querySelector(".nav-cta"));
    }
    return;
  }
  const user=session.user,displayName=user.user_metadata?.display_name||user.email?.split("@")[0]||"Mitt konto",firstName=String(displayName).trim().split(/\s+/)[0]||"Mitt konto";
  navigation.querySelector("#portal-auth-trigger")?.remove();
  navigation.querySelector(".nav-login-link")?.remove();
  let menu=navigation.querySelector(".portal-user-menu");
  if(!menu){
    menu=document.createElement("div");menu.className="portal-user-menu";
    menu.innerHTML='<button type="button" class="portal-user-trigger" id="portal-user-trigger" aria-expanded="false"><i data-lucide="user-round"></i><span></span><i data-lucide="chevron-down"></i></button><div class="portal-user-dropdown" id="portal-user-dropdown" hidden><a href="konto.html"><i data-lucide="layout-dashboard"></i> Mina sidor</a><button type="button" id="portal-user-logout"><i data-lucide="log-out"></i> Logga ut</button></div>';
    navigation.insertBefore(menu,navigation.querySelector(".nav-cta"));
    menu.querySelector("#portal-user-trigger").addEventListener("click",()=>{const dropdown=menu.querySelector("#portal-user-dropdown"),open=dropdown.hidden;dropdown.hidden=!open;menu.querySelector("#portal-user-trigger").setAttribute("aria-expanded",String(open));});
    menu.querySelector("#portal-user-logout").addEventListener("click",async()=>{const {error}=await portalClient.auth.signOut();if(!error)renderPortalNav(null);});
  }
  menu.querySelector(".portal-user-trigger span").textContent=firstName;window.lucide?.createIcons?.();
}
document.querySelectorAll("[data-close-portal-login]").forEach(button=>button.addEventListener("click",closePortalLogin));
navigation?.addEventListener("click",event=>{if(event.target.closest("#portal-auth-trigger")){if(portalSession)window.location.assign("konto.html");else openPortalLogin();}});
document.addEventListener("keydown",event=>{if(event.key==="Escape")closePortalLogin();});
portalForm?.addEventListener("submit",async event=>{
  event.preventDefault();if(!portalClient)return portalMessage("Inloggningen är inte tillgänglig just nu.",true);
  const values=new FormData(portalForm),identity=String(values.get("identity")||"").trim(),password=String(values.get("password")||"");if(!identity||!password)return;
  portalSubmit.disabled=true;portalMessage("Loggar in …");let session=null,error=null;
  if(identity.includes("@")){const result=await portalClient.auth.signInWithPassword({email:identity,password});session=result.data?.session||null;error=result.error;}
  else{const result=await portalClient.functions.invoke("username-login",{body:{username:identity.toLowerCase(),password}});error=result.error||(result.data?.error?new Error(result.data.error):null);session=result.data?.session||null;if(!error&&session){const saved=await portalClient.auth.setSession({access_token:session.access_token,refresh_token:session.refresh_token});error=saved.error;}}
  portalSubmit.disabled=false;if(error||!session)return portalMessage("Det gick inte att logga in. Kontrollera användarnamn och lösenord.",true);
  if(session.user?.app_metadata?.portal_disabled===true){await portalClient.auth.signOut();return portalMessage("Kontot är inaktiverat. Kontakta föreningen.",true);}
  if(session.user?.app_metadata?.must_change_password===true){window.location.assign("konto.html");return;}
  closePortalLogin();portalForm.reset();renderPortalNav(session);
});
if(portalClient){portalClient.auth.getSession().then(({data})=>renderPortalNav(data?.session||null));portalClient.auth.onAuthStateChange((_event,session)=>renderPortalNav(session));}
document.addEventListener("DOMContentLoaded",()=>window.lucide?.createIcons?.());
