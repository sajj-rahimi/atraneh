import { access, constants, mkdir } from "node:fs/promises";

export function operations(app, db, env = process.env) {
  let requests = 0, errors = 0;
  app.addHook("onRequest", async (_, reply) => {
    reply.headers({
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    });
  });
  app.addHook("onResponse", async (req, reply) => {
    if (req.routeOptions.url?.startsWith("/health/")) return;
    requests++;
    if (reply.statusCode >= 500) errors++;
  });

  async function storage() {
    // Don't incur object store requests on every platform probe.
    if (env.STORAGE_DRIVER === "s3") return "s3-unchecked";
    const path = env.STORAGE_PATH || "data/uploads";
    await mkdir(path, {recursive:true});
    await access(path, constants.R_OK | constants.W_OK | constants.X_OK);
    return "local";
  }
  async function snapshot() {
    const [database, uploads] = await Promise.all([
      db.query({text:"SELECT 1 FROM demo_products LIMIT 1", query_timeout:2500}).then(()=>true,()=>false),
      storage().catch(()=>"unavailable"),
    ]);
    return {database, uploads, requests, errors, uptime:Math.floor(process.uptime())};
  }
  app.get("/health/live", async (_, reply) => reply.header("Cache-Control","no-store").send({ok:true}));
  app.get("/health/ready", async (_, reply) => {
    const {database, uploads} = await snapshot();
    const ok = database && uploads !== "unavailable";
    return reply.header("Cache-Control","no-store").code(ok ? 200 : 503).send({ok});
  });
  return snapshot;
}
