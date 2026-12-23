// Cloudflare Pages Function: serve the canonical HYRESADMIN application
// under the association site's own origin. Source files remain canonical at
// hyresadmin.se; this is a same-origin reverse proxy, not a fork or iframe.
const UPSTREAM_ORIGIN = "https://hyresadmin.se";
const PREFIX = "/hyresadmin";

function rewriteAppRoutes(source) {
  let output = source;
  const start = output.indexOf("const pagePaths = {");
  if (start !== -1) {
    const end = output.indexOf("\n};", start);
    if (end !== -1) {
      const block = output.slice(start, end + 3).replace(/:\s*"\/(?!\/)([^"]*)"/g, ': "/hyresadmin/$1"');
      output = output.slice(0, start) + block + output.slice(end + 3);
    }
  }

  // Parse the HYRESADMIN route after removing the proxy prefix.
  output = output.replace(
    /window\.location\.pathname\.split\("\/"\)\.filter\(Boolean\)/g,
    'window.location.pathname.replace(/^\\/hyresadmin\\/?/, "/").split("/").filter(Boolean)'
  );

  // Keep history navigation and deep links inside the proxied app.
  output = output
    .replaceAll('"/"+pageSlugs.', '"/hyresadmin/"+pageSlugs.')
    .replaceAll('"/"+base', '"/hyresadmin/"+base')
    .replaceAll('"/register/"+base', '"/hyresadmin/register/"+base');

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
