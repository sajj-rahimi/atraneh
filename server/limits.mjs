// Fixed one-minute windows, bounded per process even for many distinct addresses.
export function minuteLimit(max, now = Date.now) {
  const counts = new Map();
  let end = 0;
  return (ip, reply, increment = true) => {
    const time = now();
    if (time >= end) {
      counts.clear();
      end = time + 60000;
    }
    const key = counts.size < 10000 || counts.has(ip) ? ip : "overflow";
    const count = (counts.get(key) || 0) + 1;
    if (increment) counts.set(key,count);
    if (count <= max) return true;
    reply.header("Retry-After", Math.ceil((end-time)/1000))
      .header("Cache-Control","no-store").code(429).send({message:"rate_limited"});
    return false;
  };
}

export function apiLimits(app) {
  const reads = minuteLimit(300), writes = minuteLimit(60);
  app.addHook("onRequest", async (req,reply) => {
    if (!req.routeOptions.url?.startsWith("/api/")) return;
    const allow = ["GET","HEAD"].includes(req.method) ? reads : writes;
    if (!allow(req.ip,reply)) return reply;
  });
}
