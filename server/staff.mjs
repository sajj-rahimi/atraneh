import { timingSafeEqual } from "node:crypto";

export function staffAuth(token, accounts = []) {
  if (!Array.isArray(accounts)) throw new Error("STAFF_ACCOUNTS must be an array");
  const users = [...accounts];
  if (token?.length>=32) users.push({name:"مدیر",role:"owner",token});
  if (users.some(u=>!u || !["owner","perfumer","fulfillment"].includes(u.role) ||
    typeof u.name!=="string" || !u.name.trim() || typeof u.token!=="string" || !/^[!-~]{32,256}$/.test(u.token)) ||
    new Set(users.map(u=>u.token)).size!==users.length) throw new Error("Invalid staff configuration");
  return async function authorize(req,reply) {
    if (!users.length) return reply.code(503).send({message:"disabled"});
    const actual = Buffer.from(req.headers.authorization || "");
    const user = users.find(u=>{
      const expected = Buffer.from("Bearer "+u.token);
      return actual.length===expected.length && timingSafeEqual(actual,expected);
    });
    if (!user) return reply.code(401).send({message:"unauthorized"});
    const route = req.routeOptions.url.split("/").pop();
    if (user.role!=="owner" && route!=="staff" && route!==user.role)
      return reply.code(403).send({message:"forbidden"});
    req.staff = {name:user.name,role:user.role};
  };
}
