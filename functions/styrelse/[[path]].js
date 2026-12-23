// Serve the association portal shell for clean /styrelse/* module URLs.
// Fetch the pretty asset path through the Pages ASSETS binding. Do not request
// /styrelse.html directly: Pages canonicalizes .html URLs back to /styrelse,
// which creates a 308 loop when this Function handles that route.
export async function onRequest(context) {
  const url = new URL(context.request.url);
  url.pathname = "/styrelse";
  url.search = "";
  const shellRequest = new Request(url.toString(), context.request);
  shellRequest.headers.set("Accept", "text/html");

  return context.env.ASSETS.fetch(shellRequest);
}
