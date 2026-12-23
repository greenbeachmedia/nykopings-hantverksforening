// Exact /styrelse route. The optional catch-all under functions/styrelse/
// only matches paths below /styrelse/, not the bare /styrelse URL.
export async function onRequest(context) {
  const url = new URL(context.request.url);
  url.pathname = "/styrelse.html";
  const shellRequest = new Request(url.toString(), context.request);
  shellRequest.headers.set("Accept", "text/html");
  return context.env.ASSETS.fetch(shellRequest);
}
