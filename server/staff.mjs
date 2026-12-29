import { minuteLimit } from "./limits.mjs";
import { timingSafeEqual, randomBytes } from "node:crypto";

export function staffAuth(app, db, token, accounts = [], now = Date.now) {
  if (!Array.isArray(accounts)) throw new Error("STAFF_ACCOUNTS must be an array");
  const users = [...accounts];
  if (token?.length>=32) users.push({name:"مدیر",role:"owner",token});
  if (users.some(u=>!u || !["owner","perfumer","fulfillment"].includes(u.role) ||
    typeof u.name!=="string" || !u.name.trim() || typeof u.token!=="string" || !/^[!-~]{32,256}$/.test(u.token)) ||
    new Set(users.map(u=>u.token)).size!==users.length) throw new Error("Invalid staff configuration");
  const sessions = new Map();
  const lifetime = 30 * 60 * 1000;
  const attempts = minuteLimit(8, now);
  const cleanup = setInterval(() => {
    for (const [key,session] of sessions) if (session.until <= now()) sessions.delete(key);
  },60000).unref();
  app.addHook("onClose", async () => clearInterval(cleanup));

  function byKey(req) {
    const actual = Buffer.from(req.headers.authorization || "");
    return users.find(u=>{
      const expected = Buffer.from("Bearer "+u.token);
      return actual.length===expected.length && timingSafeEqual(actual,expected);
    });
  }
  async function authorize(req,reply) {
    if (!users.length) return reply.code(503).send({message:"disabled"});
    const route = req.routeOptions.url.split("/").pop();
    const header = req.headers.authorization || "";
    if (!header.startsWith("Bearer ") && !header.startsWith("Session ")) return reply.code(401).send({message:"unauthorized"});
    const session = sessions.get(header);
    let user;
    if (session && session.until > now() && route!=="session") {
      user = session.staff;
    } else {
      if (!attempts(req.ip,reply,false)) return reply;
      user = byKey(req);
      if ((!user || route==="session") && !attempts(req.ip,reply)) return reply;
    }
    if (!user) return reply.code(401).send({message:"unauthorized"});
    if (user.role!=="owner" && !(user.role==="perfumer" && route==="formulas") && !["staff","session","logout",user.role].includes(route))
      return reply.code(403).send({message:"forbidden"});
    req.staff = {name:user.name,role:user.role};
  }

  app.post("/session",{onRequest:authorize},async (req,reply)=>{
    if (sessions.size >= 4096) return reply.code(503).send({message:"busy"});
    const token = randomBytes(32).toString("hex");
    sessions.set("Session "+token,{staff:req.staff,until:now()+lifetime});
    return {token,lifetime};
  });
  app.post("/logout",{onRequest:authorize},async req=>{
    sessions.delete(req.headers.authorization);
    return {ok:true};
  });
  app.get("/activity",{onRequest:authorize},async ()=>
    (await db.query("SELECT id, created, actor, role, action FROM staff_activity ORDER BY id DESC LIMIT 50")).rows
  );
  app.addHook("onSend",async (req,reply,payload)=>{
    if (req.staff && req.method==="POST" && reply.statusCode<300) {
      // Only record the route and staff identity. Never persist bodies or credentials.
      const action = req.routeOptions.url.split("/").pop();
      try {
        await db.query("INSERT INTO staff_activity(actor,role,action) VALUES ($1,$2,$3)",
          [req.staff.name,req.staff.role,action]);
      } catch {
        // The business transaction has already committed. Don't invite a duplicate retry.
        console.error("Could not record staff activity");
      }
    }
    return payload;
  });
  return authorize;
}
