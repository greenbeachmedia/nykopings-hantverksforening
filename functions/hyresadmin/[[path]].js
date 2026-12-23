// Cloudflare Pages Function: serve the canonical HYRESADMIN app under the
// association website's own origin. The application remains hosted at
// hyresadmin.se; this is a same-origin reverse proxy, not an iframe or fork.
const UPSTREAM_ORIGIN = "https://hyresadmin.se";
const PREFIX = "/hyresadmin";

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

  // Keep redirects inside the association site's HYRESADMIN path.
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
    return new Response(rewritten, {
      status: upstreamResponse.status,
      statusText: upstreamResponse.statusText,
      headers
    });
  }

  return new Response(upstreamResponse.body, {
    status: upstreamResponse.status,
    statusText: upstreamResponse.statusText,
    headers
  });
}
