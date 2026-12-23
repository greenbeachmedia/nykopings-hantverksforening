// Exact /styrelse route. Match the Pages catch-all handler's asset fallback.
export async function onRequest(context) {
  const url = new URL(context.request.url);
  url.pathname = "/styrelse.html";
  const shellRequest = new Request(url.toString(), context.request);
  shellRequest.headers.set("Accept", "text/html");
  return context.next(shellRequest);
}
