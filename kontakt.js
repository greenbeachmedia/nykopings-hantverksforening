const client=window.nhfSupabase,endpoint="association-contact";
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));
const boardHost=document.querySelector("#contact-board-list"),form=document.querySelector("#association-contact-form"),status=form?.querySelector(".contact-form-status"),submitButton=form?.querySelector('button[type="submit"]');
async function invoke(action,values={}){if(!client)throw new Error("Tjänsten kunde inte startas.");const {data,error}=await client.functions.invoke(endpoint,{body:{action,...values}});if(error)throw error;if(data?.error)throw new Error(data.error);return data||{};}
function renderBoard(rows,privateAccess){
 if(!boardHost)return;
 if(!rows.length){boardHost.innerHTML='<div class="board-loading"><strong>Styrelseuppgifter saknas</strong><span>Kontakta föreningen via e-post om du behöver hjälp.</span></div>';return;}
 const priority={"Ordförande":0,"Vice ordförande":1,"Kassör":2,"Sekreterare":3,"Ledamot":4};
 const rank=person=>Math.min(...(person.positions||[]).map(role=>priority[role]??99),99);
 const ordered=[...rows].sort((a,b)=>rank(a)-rank(b)||String(a.name||"").localeCompare(String(b.name||""),"sv"));
 const card=person=>{
  const roles=[...(person.positions||[])].sort((a,b)=>(priority[a]??99)-(priority[b]??99));
  const className=roles.includes("Ordförande")?"is-chair":roles.includes("Vice ordförande")?"is-vice":"";
  return '<article class="board-person-card '+className+'"><div class="board-person-mark"><i data-lucide="user-round"></i></div><h3>'+esc(person.name)+'</h3><div class="board-person-roles">'+roles.map(x=>'<span class="board-role">'+esc(x)+'</span>').join("")+'</div>'+(privateAccess&&(person.email||person.phone)?'<div class="board-private-contact">'+(person.email?'<a href="mailto:'+esc(person.email)+'"><i data-lucide="mail"></i>'+esc(person.email)+'</a>':'')+(person.phone?'<a href="tel:'+esc(person.phone)+'"><i data-lucide="phone"></i>'+esc(person.phone)+'</a>':'')+'</div>':'')+'</article>';
 };
 const leadership=ordered.filter(p=>(p.positions||[]).some(role=>role==="Ordförande"||role==="Vice ordförande"));
 const members=ordered.filter(p=>!leadership.includes(p));
 boardHost.innerHTML=(leadership.length?'<section class="board-hierarchy-group board-leadership"><div class="board-hierarchy-heading"><span>FÖRENINGENS LEDNING</span><h3>Ordförande och vice ordförande</h3></div><div class="board-hierarchy-grid">'+leadership.map(card).join("")+'</div></section>':'')+(members.length?'<section class="board-hierarchy-group"><div class="board-hierarchy-heading"><span>STYRELSEN</span><h3>Övriga styrelseuppdrag</h3></div><div class="board-hierarchy-grid">'+members.map(card).join("")+'</div></section>':'');
 window.lucide?.createIcons?.();
}
async function loadBoard(){if(!boardHost)return;try{const data=await invoke("board");renderBoard(data.board||[],data.can_see_private===true);}catch(_){boardHost.innerHTML='<div class="board-loading"><strong>Styrelsen kunde inte hämtas just nu</strong><span>Försök ladda om sidan eller kontakta föreningen via e-post.</span></div>';}}
async function prefill(){if(!form||!client)return;try{const {data}=await client.auth.getSession();if(!data?.session)return;const profile=await invoke("prefill");if(profile.profile?.name&&!form.elements.name.value)form.elements.name.value=profile.profile.name;if(profile.profile?.email&&!form.elements.email.value)form.elements.email.value=profile.profile.email;}catch(_){}}
form?.addEventListener("submit",async e=>{e.preventDefault();if(!form.reportValidity()||!submitButton)return;submitButton.disabled=true;status.textContent="Skickar meddelandet…";status.classList.remove("is-error","is-success");const values=new FormData(form);try{const result=await invoke("submit",{name:values.get("name"),email:values.get("email"),topic:values.get("topic"),message:values.get("message"),consent:values.get("consent")==="on",website:values.get("website")||""});status.textContent=result.message||"Tack! Ditt meddelande har skickats till föreningen.";status.classList.add("is-success");form.reset();await prefill();}catch(error){status.textContent=error.message||"Meddelandet kunde inte skickas. Försök igen senare.";status.classList.add("is-error");}finally{submitButton.disabled=false;}});
function decodeContactEmail(key){
 const encoded={general:"6e796b66616272696b68616e747665726b73666f72656e696e6740676d61696c2e636f6d",invoice:"696e626f782e6c65762e313335303933314061726b6976706c6174732e7365"};
 const hex=encoded[key];return hex?hex.match(/.{2}/g).map(part=>String.fromCharCode(parseInt(part,16))).join(""):"";
}
document.querySelectorAll("[data-contact-email]").forEach(link=>{
 const email=decodeContactEmail(link.dataset.contactEmail);if(!email)return;
 if(link.classList.contains("contact-email-link"))link.textContent=email;
 link.addEventListener("click",event=>{event.preventDefault();window.location.href="mailto:"+email;});
});
loadBoard();prefill();
