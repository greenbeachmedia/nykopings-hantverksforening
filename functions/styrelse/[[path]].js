// Serve the association portal shell for clean /styrelse/* module URLs.
// Static assets and the canonical HYRESADMIN proxy keep their own routes.
export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  url.pathname = "/styrelse.html";
  url.search = "";
  const shellRequest = new Request(url.toString(), request);
  shellRequest.headers.set("Accept", "text/html");
  return env.ASSETS.fetch(shellRequest);
}
