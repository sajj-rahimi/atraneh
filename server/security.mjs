const policy=[
  "default-src 'self'", "base-uri 'none'", "frame-ancestors 'none'", "object-src 'none'",
  "form-action 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:", "font-src 'self' data:", "connect-src 'self'",
  "worker-src 'self' blob:", "frame-src 'none'"
].join("; ");

export function siteOrigin(value="http://localhost:3000",manual=false) {
  let url;
  try {url=new URL(value);} catch {throw Error("Invalid SITE_URL");}
  if(!["http:","https:"].includes(url.protocol) || url.username || url.password ||
    url.pathname!=="/" || url.search || url.hash) throw Error("SITE_URL must be an HTTP(S) origin");
  if(manual && url.protocol!=="https:" && !["localhost","127.0.0.1","[::1]"].includes(url.hostname))
    throw Error("Manual checkout requires HTTPS outside local development");
  return url;
}

export function secureRequests(app,site) {
  app.addHook("onRequest",async(req,reply)=>{
    reply.headers({
      "Content-Security-Policy":policy,
      "X-Content-Type-Options":"nosniff",
      "X-Frame-Options":"DENY",
      "Cross-Origin-Opener-Policy":"same-origin",
      "Referrer-Policy":"strict-origin-when-cross-origin",
      "Permissions-Policy":"camera=(), microphone=(), geolocation=()"
    });
    if(site.protocol==="https:") reply.header("Strict-Transport-Security","max-age=31536000");
    const path=req.url.split("?")[0];
    if(path==="/inventory" || path.startsWith("/inventory/") || path.startsWith("/api/"))
      reply.header("Cache-Control","private, no-store");
    if(["GET","HEAD","OPTIONS"].includes(req.method)) return;
    const origin=req.headers.origin;
    if((origin!==undefined && origin!==site.origin) || req.headers["sec-fetch-site"]==="cross-site")
      return reply.code(403).send({message:"forbidden"});
  });
}
