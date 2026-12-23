(function(global){
"use strict";
const esc=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const money=value=>new Intl.NumberFormat("sv-SE",{style:"currency",currency:"SEK",maximumFractionDigits:0}).format(Number(value||0));
function render(model,attribute){
 const attrs=attribute||"data-apartment-id";
 const realTenants=(model.tenants||[]).filter(Boolean);
 const names=realTenants.length?realTenants.map(name=>'<span class="apartment-occupant-name">'+esc(name)+'</span>').join(""):"Ingen aktiv hyresgäst registrerad";
 const specs=(model.specs||[]).filter(Boolean);
 const statusClass=model.isGuest?"guest":(model.statusClass||"status-vacant");
 const finance='<div class="apartment-finance"><div><span>Grundhyra</span><strong>'+money(model.rent)+'</strong></div>'+
  (Number(model.discount)>0?'<div><span>Rabatt</span><strong class="discount-value">− '+money(model.discount)+'</strong></div>':"")+
  (model.hasParking?'<div><span>Parkering'+(model.parkingLabel?' · '+esc(model.parkingLabel):"")+'</span><strong>'+money(model.parkingFee)+'</strong></div>':"")+'</div>';
 const occupancy=[model.vacancyLabel,...(model.moveOuts||[]).map(x=>'<span class="apartment-moveout-notice">'+esc(x.name)+' flyttar ut '+esc(x.date)+'</span>'),model.occupancyNote,model.upcomingLabel].filter(Boolean).join("");
 return '<article class="apartment-card shared-apartment-card '+(model.isActive===false?"inactive":"")+'" role="button" tabindex="0" '+attrs+'="'+esc(model.id)+'">'+
  '<div class="apartment-card-top"><div class="apartment-number">#'+esc(model.number||"Ej numrerad")+'</div><span class="apartment-type '+statusClass+'">'+esc(model.isGuest?"GÄSTLÄGENHET":(model.status||"LEDIG"))+'</span></div>'+
  '<div class="apartment-address">'+esc(model.address||"Adress ej angiven")+'</div>'+
  (specs.length?'<div class="apartment-specs">'+specs.map(x=>'<span class="apartment-spec-badge">'+esc(x)+'</span>').join("")+'</div>':"")+
  '<div class="apartment-tenant"><div class="apartment-tenant-content">'+(realTenants.length?'<span class="apartment-tenant-label">'+(realTenants.length===1?"HYRESGÄST":"HYRESGÄSTER")+'</span>':"")+'<strong>'+names+'</strong><div class="apartment-occupancy-status">'+occupancy+'</div></div></div>'+
  finance+'<div class="apartment-total"><span>Totalt per månad</span><strong>'+money(model.total)+'</strong></div></article>';
}
global.HyresadminApartmentCard=Object.freeze({render});
})(window);
