// Cloudflare Pages Function: serve the canonical HYRESADMIN application
// under the association site's own origin. Source files remain canonical at
// hyresadmin.se; this is a same-origin reverse proxy, not a fork or iframe.
const UPSTREAM_ORIGIN = "https://hyresadmin.se";
const PREFIX = "/hyresadmin";

function rewriteAppRoutes(source) {
  let output = source;
  const pageFromLocation = `function pageFromLocation() {
  const route = window.__HYRESADMIN_EMBEDDED__
    ? (window.location.hash.startsWith("#hyresadmin") ? window.location.hash.slice("#hyresadmin".length) || "/" : "/")
    : "/" + window.location.pathname.split("/").filter(Boolean).map(part=>decodeURIComponent(part)).join("/");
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
  const route = window.__HYRESADMIN_EMBEDDED__ ? (window.location.hash.startsWith("#hyresadmin") ? window.location.hash.slice("#hyresadmin".length) : "/") : window.location.pathname;
  const parts = route.split("/").filter(Boolean);
  if(parts[0]==="register"&&parts[1]==="lagenheter"&&parts.length>2)return decodeURIComponent(parts[2]);
  return parts[0] === pageSlugs.apartments ? decodeURIComponent(parts[1] || "") || null : null;
}`;
  const tenantIdFromLocation = `function tenantIdFromLocation() {
  const route = window.__HYRESADMIN_EMBEDDED__ ? (window.location.hash.startsWith("#hyresadmin") ? window.location.hash.slice("#hyresadmin".length) : "/") : window.location.pathname;
  const parts=route.split("/").filter(Boolean);
  if(parts[0]==="register"&&["hyresgaster","losa-kort"].includes(parts[1])&&parts.length>2)return decodeURIComponent(parts[2]);
  return ["hyresgaster","losa-kort"].includes(parts[0])?decodeURIComponent(parts[1] || "") || null:null;
}`;
  const updatePageUrl = `function updatePageUrl(page, replace = false) {
  let path = pagePaths[page] || pagePaths.overview;
  if (page === "apartments" && selectedApartmentId) path += "/" + encodeURIComponent(selectedApartmentId);
  else if (["tenants", "loose"].includes(page) && selectedTenantDetailId) path += "/" + encodeURIComponent(selectedTenantDetailId);
  if (window.__HYRESADMIN_EMBEDDED__) {
    const next = "#hyresadmin" + path;
    if (window.location.hash === next) return;
    window.history[replace ? "replaceState" : "pushState"]({ page }, "", window.location.pathname + window.location.search + next);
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
  // Keep the canonical breadcrumb label in standalone HYRESADMIN, but brand the same app as the association portal when proxied.
  output = output.replace('<div class="breadcrumb">HYRESADMIN <span>/</span>', '<div class="breadcrumb">${window.__HYRESADMIN_EMBEDDED__ ? "Styrelseportal" : "HYRESADMIN"} <span>/</span>');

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
    .replaceAll('"/"+pageSlugs.', '"#hyresadmin/"+pageSlugs.')
    .replaceAll('"/"+base', '"#hyresadmin/"+base')
    .replaceAll('"/register/"+base', '"#hyresadmin/register/"+base');
  return output;
}

export async function onRequest({ request }) {
  const incoming = new URL(request.url);
  if (incoming.pathname === PREFIX) {
    return Response.redirect(incoming.origin + PREFIX + "/" + incoming.search, 308);
  }

  const upstreamPath = incoming.pathname.slice(PREFIX.length) || "/";
  const upstreamUrl = new URL(upstreamPath + incoming.search, UPSTREAM_ORIGIN);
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
    const rewritten = html.replace(/<base\s+href=["']\/["']\s*\/?\s*>/i, '<base href="/hyresadmin/">');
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
