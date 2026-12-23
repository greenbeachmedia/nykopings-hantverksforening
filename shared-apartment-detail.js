(function(global){
"use strict";
const esc=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const money=value=>new Intl.NumberFormat("sv-SE",{style:"currency",currency:"SEK",maximumFractionDigits:0}).format(Number(value||0));
function render(model){
 const names=(model.tenants||[]).filter(Boolean);
 const specs=(model.specs||[]).filter(Boolean);
 const status=model.status||"LEDIG",statusClass=model.statusClass||"status-vacant";
 const resident=names.length?'<span class="shared-detail-residents">'+names.map(x=>'<span>'+esc(x)+'</span>').join("")+'</span>':esc(model.emptyOccupancyLabel||status);
 const stats='<div><span>Grundhyra</span><strong>'+money(model.rent)+'</strong></div>'+
  (Number(model.discount)>0?'<div><span>Rabatt</span><strong class="discount-value">− '+money(model.discount)+'</strong></div>':"")+
  (model.hasParking?'<div><span>Parkering'+(model.parkingLabel?' · '+esc(model.parkingLabel):"")+'</span><strong>'+money(model.parkingFee)+'</strong></div>':"")+
  '<div class="shared-detail-total"><span>Totalt per månad</span><strong>'+money(model.total)+'</strong></div>';
 return '<section class="shared-apartment-detail-summary"><div class="detail-hero '+statusClass+'"><div><span class="eyebrow">LÄGENHETSREGISTER · #'+esc(model.number||"—")+'</span><h2>'+esc(model.address||"Adress ej angiven")+'</h2>'+(specs.length?'<div class="apartment-specs detail-property-meta">'+specs.map(x=>'<span class="apartment-spec-badge">'+esc(x)+'</span>').join("")+'</div>':"")+'<div class="detail-hero-occupancy"><strong>'+resident+'</strong></div></div><span class="apartment-type '+statusClass+'">'+esc(status)+'</span></div>'+(model.occupancyNotes||"")+'<div class="detail-stat-grid shared-apartment-detail-finance">'+stats+'</div></section>';
}
global.HyresadminApartmentDetail=Object.freeze({render});
})(window);
