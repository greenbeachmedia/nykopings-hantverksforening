// Cloudflare Pages Function: serve the canonical HYRESADMIN application
// under the association site's own origin. Source files remain canonical at
// hyresadmin.se; this is a same-origin reverse proxy, not a fork or iframe.
const UPSTREAM_ORIGIN = "https://hyresadmin.se";
const PREFIX = "/hyresadmin";

function rewriteAppRoutes(source) {
  let output = source;
  const pageFromLocation = `function pageFromLocation() {
  const pathname = window.location.pathname;
  const route = pathname === "/styrelse" ? "/" : pathname.startsWith("/styrelse/") ? pathname.slice("/styrelse".length) : pathname === "/hyresadmin" ? "/" : pathname.startsWith("/hyresadmin/") ? pathname.slice("/hyresadmin".length) : "/";
  const path = route.startsWith("/") ? route : "/" + route;
  if (pagesByPath[path]) return pagesByPath[path];
  const parts = path.split("/").filter(Boolean);
  if(parts[0]==="register"&&parts[1]==="lagenheter")return "apartments";
  if(parts[0]==="register"&&parts[1]==="hyresgaster")return "tenants";
  if(parts[0]==="register"&&parts[1]==="losa-kort")return "loose";
  const slug = (parts[0] || "").toLocaleLowerCase("sv-SE");
  return pagesBySlug[slug] || "overview";
}`;
  const apartmentIdFromLocation = `function apartmentIdFromLocation() {
  const pathname = window.location.pathname;
  const route = pathname === "/styrelse" ? "/" : pathname.startsWith("/styrelse/") ? pathname.slice("/styrelse".length) : pathname === "/hyresadmin" ? "/" : pathname.startsWith("/hyresadmin/") ? pathname.slice("/hyresadmin".length) : "/";
  const parts = route.split("/").filter(Boolean);
  if(parts[0]==="register"&&parts[1]==="lagenheter"&&parts.length>2)return decodeURIComponent(parts[2]);
  return parts[0] === pageSlugs.apartments ? decodeURIComponent(parts[1] || "") || null : null;
}`;
  const tenantIdFromLocation = `function tenantIdFromLocation() {
  const pathname = window.location.pathname;
  const route = pathname === "/styrelse" ? "/" : pathname.startsWith("/styrelse/") ? pathname.slice("/styrelse".length) : pathname === "/hyresadmin" ? "/" : pathname.startsWith("/hyresadmin/") ? pathname.slice("/hyresadmin".length) : (window.location.hash.startsWith("#hyresadmin") ? window.location.hash.slice("#hyresadmin".length) : "/");
  const parts=route.split("/").filter(Boolean);
  if(parts[0]==="register"&&["hyresgaster","losa-kort"].includes(parts[1])&&parts.length>2)return decodeURIComponent(parts[2]);
  return ["hyresgaster","losa-kort"].includes(parts[0])?decodeURIComponent(parts[1] || "") || null:null;
}`;
  const updatePageUrl = `function updatePageUrl(page, replace = false) {
  let path = pagePaths[page] || pagePaths.overview;
  if (page === "apartments" && selectedApartmentId) path += "/" + encodeURIComponent(selectedApartmentId);
  else if (["tenants", "loose"].includes(page) && selectedTenantDetailId) path += "/" + encodeURIComponent(selectedTenantDetailId);
  if (window.__HYRESADMIN_EMBEDDED__) {
    // Keep the portal document mounted; canonical app navigation lives in its hash.
    const slug = pageSlugs[page] || "oversikt";
    let next = "/styrelse/" + slug;
    if (page === "apartments" && selectedApartmentId) next += "/" + encodeURIComponent(selectedApartmentId);
    else if (["tenants", "loose"].includes(page) && selectedTenantDetailId) next += "/" + encodeURIComponent(selectedTenantDetailId);
    if (window.location.pathname === next && !window.location.hash) return;
    window.history[replace ? "replaceState" : "pushState"]({ page }, "", next + window.location.search);
    return;
  }
  if (window.location.pathname === path) return;
  window.history[replace ? "replaceState" : "pushState"]({ page }, "", path);
}`;
  output = output.replace(/function pageFromLocation\(\) \{[\s\S]*?\n\}/, pageFromLocation);
  output = output.replace(/function apartmentIdFromLocation\(\) \{[\s\S]*?\n\}/, apartmentIdFromLocation);
  output = output.replace(/function tenantIdFromLocation\(\) \{[\s\S]*?\n\}/, tenantIdFromLocation);
  output = output.replace(/function updatePageUrl\(page, replace = false\) \{[\s\S]*?\n\}/, updatePageUrl);
  output = output.replace("  refreshLucideIcons();\n  lockRolePreviewContent();", "  window.__HYRESADMIN_PORTAL_SYNC__?.();\n  refreshLucideIcons();\n  lockRolePreviewContent();");

  // Bound the nine parallel apartment-register reads so one stalled request cannot leave the page in an infinite loading state.
  const apartmentTimeoutHelper = 'function withApartmentReadTimeout(query, table) { return Promise.race([Promise.resolve(query).catch(error => ({ data: null, error: { message: String(error?.message || error) } })), new Promise(resolve => setTimeout(() => resolve({ data: null, error: { message: "Tidsgräns vid hämtning av " + table + " (15 sekunder)." } }), 15000))]); }\n';
  output = output.replace("async function loadApartments() {", apartmentTimeoutHelper + "async function loadApartments() {");
  const apartmentQueries = [
    ['supabase.from("apartments").select("id,apartment_number,apartment_type,street_address,postal_code,city,area_sqm,rooms,notes,is_active,website_published,website_description,available_from,floor,entrance_board_enabled")', "apartments"],
    ['supabase.from("rent_terms").select("apartment_id,ordinary_rent,discount_amount,valid_from,valid_to")', "rent_terms"],
    ['supabase.from("tenancies").select("id,apartment_id,start_date,end_date")', "tenancies"],
    ['supabase.from("tenancy_tenants").select("tenancy_id,tenant_id,is_primary_contact,move_in_date,move_out_date")', "tenancy_tenants"],
    ['supabase.from("tenants").select("id,full_name,email,phone")', "tenants"],
    ['supabase.from("memberships").select("tenant_id,start_date,end_date")', "memberships"],
    ['supabase.from("parking_assignments").select("id,tenant_id,parking_space_id,monthly_fee,valid_from,valid_to").not("tenant_id","is",null)', "parking_assignments"],
    ['supabase.from("parking_spaces").select("id,parking_number,space_type,location_description,is_active")', "parking_spaces"],
    ['supabase.from("apartment_storage_units").select("id,apartment_id,storage_type,storage_number,notes,building_address")', "apartment_storage_units"]
  ];
  for (const [query, table] of apartmentQueries) {
    output = output.replace(query, 'withApartmentReadTimeout(' + query + ', "' + table + '")');
  }
  output = output.replace("Kontrollera databasbehörigheten och försök igen.", "En registerförfrågan misslyckades eller tog för lång tid. Försök igen.");

  // Keep the canonical breadcrumb label in standalone HYRESADMIN, but brand the same app as the association portal when proxied.
  output = output.replace('<div class="breadcrumb">HYRESADMIN <span>/</span>', '<div class="breadcrumb">Styrelseportal <span>/</span>');

  // In the integrated board workspace, association board roles are admitted to
  // the canonical app. They receive the union of their association permissions
  // and any explicitly assigned HYRESADMIN permissions; RLS remains authoritative.
  output = output.replace(
    '  const hasHyresAdminRole = Boolean(data && data.is_active && ["master","cashier","viewer","accounting"].includes(data.role));',
    '  const hasHyresAdminRole = Boolean((data && data.is_active && ["master","cashier","viewer","accounting"].includes(data.role)) || currentAssociationBoard || currentAssociationAdmin);'
  );
  output = output.replace(
    '  currentRole = data.role;',
    '  currentRole = data?.role || (currentAssociationAdmin ? "association_admin" : currentAssociationBoard ? "viewer" : null);'
  );
  output = output
    .replaceAll("./HYRESADMIN%20LOGOS/", "/hyresadmin/HYRESADMIN%20LOGOS/")
    .replaceAll('"/"+pageSlugs.', '"/styrelse/"+pageSlugs.')
    .replaceAll('"/"+base', '"/styrelse/"+base')
    .replaceAll('"/register/"+base', '"/styrelse/"+base');
  return output;
}

export async function onRequest({ request }) {
  const incoming = new URL(request.url);
  if (incoming.pathname === PREFIX) {
    return Response.redirect(incoming.origin + PREFIX + "/" + incoming.search, 308);
  }

  const upstreamPath = incoming.pathname.slice(PREFIX.length) || "/";
  // Browser navigations to legacy HYRESADMIN page URLs must return to the
  // association portal shell. Asset/API requests remain on the canonical proxy.
  const acceptsHtml = (request.headers.get("Accept") || "").includes("text/html");
    const isClientRoute = acceptsHtml && upstreamPath !== "/" && !/\.[a-z0-9]+$/i.test(upstreamPath);
  if (isClientRoute) {
    return Response.redirect(incoming.origin + "/styrelse" + upstreamPath + incoming.search, 302);
  }
  // HYRESADMIN is a client-routed app: clean deep links under /hyresadmin/
  // must receive the canonical app shell, while assets and API requests keep
  // their original upstream paths.
  const fetchPath = upstreamPath;
  const upstreamUrl = new URL(fetchPath + incoming.search, UPSTREAM_ORIGIN);
  const upstreamRequest = new Request(upstreamUrl.toString(), request);
  const upstreamResponse = await fetch(upstreamRequest, { redirect: "manual" });
  const headers = new Headers(upstreamResponse.headers);

  const location = headers.get("Location");
  if (location) {
    try {
      const redirectUrl = new URL(location, UPSTREAM_ORIGIN);
      if (redirectUrl.origin === UPSTREAM_ORIGIN) {
        headers.set("Location", PREFIX + (redirectUrl.pathname === "/" ? "/" : redirectUrl.pathname) + redirectUrl.search + redirectUrl.hash);
      }
    } catch {
      // Preserve non-URL Location values unchanged.
    }
  }

  const contentType = headers.get("Content-Type") || "";
  if (contentType.includes("text/html")) {
    const html = await upstreamResponse.text();
    const rewritten = html
      .replace(/<base\s+href=["']\/["']\s*\/?\s*>/i, '<base href="/hyresadmin/">')
      // Load canonical shared HYRESADMIN card assets through this same-origin proxy.
      // The old jsDelivr URLs pointed to the association repo, where these files do not exist.
      .replace(/https:\/\/cdn\.jsdelivr\.net\/gh\/greenbeachmedia\/nykopings-hantverksforening@main\/shared-apartment-card\.js(?:\?[^"']*)?/g, '/hyresadmin/shared-apartment-card.js?v=20261223-card-proxy-fix1')
      .replace(/https:\/\/cdn\.jsdelivr\.net\/gh\/greenbeachmedia\/nykopings-hantverksforening@main\/shared-apartment-card\.css(?:\?[^"']*)?/g, '/hyresadmin/shared-apartment-card.css?v=20261223-card-proxy-fix1')
      .replace(/(?:\.\/|)app\.js(?:\?[^"']*)?(?=["'])/g, '/hyresadmin/app.js?v=20261223-card-proxy-fix1');
    headers.delete("Content-Length");
    headers.delete("Content-Encoding");
    headers.delete("ETag");
    headers.set("Cache-Control", "private, no-store");
    return new Response(rewritten, { status: upstreamResponse.status, statusText: upstreamResponse.statusText, headers });
  }

  if (contentType.includes("javascript") && /\/app\.js(?:\?|$)/.test(upstreamPath)) {
    const source = await upstreamResponse.text();
    const rewritten = rewriteAppRoutes(source);
    headers.delete("Content-Length");
    headers.delete("Content-Encoding");
    headers.delete("ETag");
    headers.set("Cache-Control", "no-store");
    return new Response(rewritten, { status: upstreamResponse.status, statusText: upstreamResponse.statusText, headers });
  }

  if (contentType.includes("manifest+json")) {
    const manifest = await upstreamResponse.json();
    manifest.id = PREFIX + "/";
    manifest.start_url = PREFIX + "/";
    manifest.scope = PREFIX + "/";
    manifest.icons = (manifest.icons || []).map(icon => ({ ...icon, src: icon.src.startsWith("/") ? PREFIX + icon.src : icon.src }));
    headers.delete("Content-Length");
    headers.delete("Content-Encoding");
    headers.delete("ETag");
    return new Response(JSON.stringify(manifest), { status: upstreamResponse.status, statusText: upstreamResponse.statusText, headers });
  }

  return new Response(upstreamResponse.body, { status: upstreamResponse.status, statusText: upstreamResponse.statusText, headers });
}
