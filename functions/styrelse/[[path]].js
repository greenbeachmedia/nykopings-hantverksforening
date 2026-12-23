// Serve the association portal shell for clean /styrelse/* module URLs.
// In Cloudflare Pages Functions, context.next() forwards the rewritten request
// to the static asset layer; do not rely on a Workers-only ASSETS binding.
export async function onRequest(context) {
  const url = new URL(context.request.url);
  url.pathname = "/styrelse.html";
  url.search = "";
  const shellRequest = new Request(url.toString(), context.request);
  shellRequest.headers.set("Accept", "text/html");
  return context.next(shellRequest);
}
