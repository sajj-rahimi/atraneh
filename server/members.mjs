import {transact} from "./payments.mjs";
import {ownsSelection} from "./formulas.mjs";
import {sampleCode,batchPattern,samples} from "../src/formulas.js";
import { randomBytes, randomUUID, scrypt, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";
import { minuteLimit } from "./limits.mjs";
import { normalizeAddress } from "../src/address.js";

const derive = promisify(scrypt);
const hash = token => createHash("sha256").update(token).digest("hex");
const options = {N:32768,r:8,p:3,maxmem:64*1024*1024};
const lifetime = 7*86400;

export async function initializeMembers(db) {
  await db.query(`
    CREATE TABLE IF NOT EXISTS members (
      id uuid PRIMARY KEY, username text UNIQUE NOT NULL, salt bytea NOT NULL,
      verifier bytea NOT NULL, passport jsonb
    );
    CREATE TABLE IF NOT EXISTS member_sessions (
      digest text PRIMARY KEY, member uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      expires timestamptz NOT NULL
    );
    ALTER TABLE members ADD COLUMN IF NOT EXISTS recovery text;
    ALTER TABLE member_sessions ADD COLUMN IF NOT EXISTS device uuid DEFAULT gen_random_uuid();
    CREATE INDEX IF NOT EXISTS session_expiry ON member_sessions(expires);
    CREATE TABLE IF NOT EXISTS member_addresses (
      id uuid PRIMARY KEY, member uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      details jsonb NOT NULL
    );
    CREATE INDEX IF NOT EXISTS address_owner ON member_addresses(member);
  `);
}

async function view(db,id) {
  const {rows:[member]} = await db.query("SELECT username,passport FROM members WHERE id=$1",[id]);
  const {rows} = await db.query("SELECT id,details FROM member_addresses WHERE member=$1 ORDER BY id",[id]);
  return {...member,addresses:rows.map(row=>({...row.details,id:row.id}))};
}

// Authentication providers must resolve a verified member ID before issuing a session.
async function issueSession(client,id) {
  const token = randomBytes(32).toString("hex");
  await client.query("DELETE FROM member_sessions WHERE expires<=now()");
  await client.query("INSERT INTO member_sessions(digest,member,expires) VALUES($1,$2,now()+$3 * interval '1 second')",[hash(token),id,lifetime]);
  return token;
}

export function memberRoutes(app,db,secure) {
  const allow = minuteLimit(8), privacyLimit=minuteLimit(8);
  const cookie = {httpOnly:true,sameSite:"lax",secure,path:"/api"};
  app.decorateRequest("member",null);
  app.addHook("onRequest",async req=>{
    const token = req.cookies.atr_member;
    if (!token) return;
    const {rows:[session]} = await db.query(
      "SELECT member FROM member_sessions WHERE digest=$1 AND expires>now()",[hash(token)]);
    if (session) req.member = req.guest = session.member;
  });

  app.get("/account",async req=>req.member ? view(db,req.member) : {guest:true});
  app.post("/account/logout",async (req,reply)=>{
    if (req.cookies.atr_member) await db.query("DELETE FROM member_sessions WHERE digest=$1",[hash(req.cookies.atr_member)]);
    reply.clearCookie("atr_member",cookie);
    return {guest:true};
  });

  app.post("/account/login",async (req,reply)=>{
    if (!allow(req.ip,reply)) return reply;
    if (req.member) return reply.code(409).send({message:"account_changed"});
    const {username,password,register,importOrders} = req.body || {};
    if (typeof username!=="string" || !/^[a-z0-9_]{4,32}$/.test(username) ||
        typeof password!=="string" || password.length<10 || password.length>128 || typeof register!=="boolean")
      return reply.code(400).send({message:"credentials"});
    const {rows:[existing]} = await db.query("SELECT id,salt,verifier FROM members WHERE username=$1",[username]);
    const salt = existing?.salt || randomBytes(16);
    const verifier = await derive(password,salt,64,options);
    if (!register && (!existing || !timingSafeEqual(existing.verifier,verifier)))
      return reply.code(401).send({message:"credentials"});
    let token;
    const id = register ? randomUUID() : existing.id;
    const client = await db.connect();
    try {
      await client.query("BEGIN");
      if (register) {
        const created = await client.query("INSERT INTO members(id,username,salt,verifier) VALUES($1,$2,$3,$4) ON CONFLICT(username) DO NOTHING",
          [id,username,salt,verifier]);
        if (!created.rowCount) {
          await client.query("ROLLBACK");
          return reply.code(409).send({message:"username_taken"});
        }
      }
      if (!register && !(await client.query("SELECT 1 FROM members WHERE id=$1 AND verifier=$2 FOR UPDATE",[id,verifier])).rowCount) {
        await client.query("ROLLBACK");
        return reply.code(401).send({message:"credentials"});
      }
      if (importOrders===true) {
        await client.query("UPDATE service_cases SET customer=$1 WHERE customer=$2",[id,req.guest]);
        await client.query("UPDATE notices SET customer=$1 WHERE customer=$2",[id,req.guest]);
        // Move only completed guest purchases and their quotes, never reuse the guest cookie as a member ID.
        await client.query(`WITH moved AS (
          UPDATE demo_orders SET guest=$1 WHERE guest=$2 RETURNING quote_id
        ) UPDATE demo_quotes SET guest=$1 WHERE id IN (SELECT quote_id FROM moved)`,[id,req.guest]);
      }
      token = await issueSession(client,id);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally { client.release(); }
    reply.setCookie("atr_member",token,{...cookie,maxAge:lifetime});
    return view(db,id);
  });

  app.post("/account/recover",async(req,reply)=>{
    if(!allow(req.ip,reply)) return reply;
    const {username,code,password}=req.body||{};
    const invalid=()=>reply.code(400).send({message:"bad_recovery"});
    if(req.member||typeof username!=="string"||!/^[a-z0-9_]{4,32}$/.test(username)||
      typeof code!=="string"||!/^[a-f0-9]{48}$/.test(code)||typeof password!=="string"||password.length<10||password.length>128) return invalid();
    const salt=randomBytes(16),verifier=await derive(password,salt,64,options);
    const changed=await transact(db,async client=>{
      const {rows:[row]}=await client.query("UPDATE members SET salt=$1,verifier=$2,recovery=NULL WHERE username=$3 AND recovery=$4 RETURNING id",[salt,verifier,username,hash(code)]);
      if(!row) return false;
      await client.query("DELETE FROM member_sessions WHERE member=$1",[row.id]);
      return true;
    });
    return changed?{ok:true}:invalid();
  });

  app.get("/account/devices",async(req,reply)=>{
    if(!req.member) return reply.code(401).send({message:"account_changed"});
    return (await db.query("SELECT device,expires,digest=$2 AS current FROM member_sessions WHERE member=$1 AND expires>now() ORDER BY expires DESC",[req.member,hash(req.cookies.atr_member)])).rows;
  });
  app.post("/account/privacy",async(req,reply)=>{
    if(!req.member) return reply.code(401).send({message:"account_changed"});
    if(!privacyLimit(req.ip,reply)) return reply;
    const {current,action,device}=req.body||{};
    if(typeof current!=="string"||current.length>128||!["recovery","delete","revoke"].includes(action)) return reply.code(400).send({message:"credentials"});
    const {rows:[row]}=await db.query("SELECT salt,verifier FROM members WHERE id=$1",[req.member]);
    if(!row||!timingSafeEqual(row.verifier,await derive(current,row.salt,64,options))) return reply.code(400).send({message:"credentials"});
    const result=await transact(db,async client=>{
      const id=req.member;
      if(!(await client.query("SELECT id FROM members WHERE id=$1 AND verifier=$2 FOR UPDATE",[id,row.verifier])).rowCount)
        throw Object.assign(Error("account_changed"),{statusCode:409});
      if(action==="recovery") {
        const code=randomBytes(24).toString("hex");
        await client.query("UPDATE members SET recovery=$1 WHERE id=$2",[hash(code),id]);
        return {code};
      }
      if(action==="revoke") {
        await client.query("DELETE FROM member_sessions WHERE member=$1 AND device::text=$2 AND digest<>$3",[id,String(device),hash(req.cookies.atr_member)]);
        return {ok:true};
      }
      await client.query("SELECT code FROM demo_orders WHERE guest=$1 FOR UPDATE",[id]);
      if((await client.query(`SELECT 1 FROM demo_orders WHERE guest=$1 AND coalesce(receipt->>'stage','0') NOT IN ('3','-1')
        UNION ALL SELECT 1 FROM service_cases WHERE customer=$1 AND details->>'state' NOT IN ('closed','declined','refunded') LIMIT 1`,[id])).rowCount)
        throw Object.assign(Error("active_records"),{statusCode:409});
      const detached=randomUUID();
      await client.query("DELETE FROM service_cases WHERE customer=$1",[id]);
      await client.query("DELETE FROM notices WHERE customer=$1",[id]);
      await client.query(`UPDATE demo_studio SET details=(details-'answers'-'notes'-'feedback')||'{"answers":{},"notes":"","feedback":[]}'::jsonb WHERE code IN (SELECT code FROM demo_orders WHERE guest=$1)`,[id]);
      await client.query("UPDATE demo_orders SET guest=$2,destination=NULL WHERE guest=$1",[id,detached]);
      await client.query("UPDATE demo_quotes SET guest=$2 WHERE guest=$1",[id,detached]);
      await client.query("DELETE FROM members WHERE id=$1",[id]);
      return {deleted:true};
    });
    if(result.deleted) reply.clearCookie("atr_member",cookie);
    return result;
  });
  app.post("/account/password",async(req,reply)=>{
    if(!req.member) return reply.code(401).send({message:"account_changed"});
    if(!allow(req.ip,reply)) return reply;
    const {current,password}=req.body||{};
    const invalid=()=>reply.code(400).send({message:"password_invalid"});
    if(current===password||![current,password].every(v=>typeof v==="string"&&v.length>=10&&v.length<=128)) return invalid();
    const {rows:[row]}=await db.query("SELECT salt,verifier FROM members WHERE id=$1",[req.member]);
    if(!row||!timingSafeEqual(row.verifier,await derive(current,row.salt,64,options))) return invalid();
    const salt=randomBytes(16), verifier=await derive(password,salt,64,options);
    const client=await db.connect();
    try {
      await client.query("BEGIN");
      const changed=await client.query("UPDATE members SET salt=$1,verifier=$2,recovery=NULL WHERE id=$3 AND verifier=$4",[salt,verifier,req.member,row.verifier]);
      if(!changed.rowCount) {
        await client.query("ROLLBACK");
        return invalid();
      }
      await client.query("DELETE FROM member_sessions WHERE member=$1",[req.member]);
      const token=await issueSession(client,req.member);
      await client.query("COMMIT");
      reply.setCookie("atr_member",token,{...cookie,maxAge:lifetime});
    } catch(error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {client.release();}
    return view(db,req.member);
  });

  app.post("/account/save",async (req,reply)=>{
    const {username,action,value} = req.body || {};
    if (!req.member) return reply.code(401).send({message:"account_changed"});
    const {rowCount} = await db.query("SELECT 1 FROM members WHERE id=$1 AND username=$2",[req.member,username]);
    if (!rowCount) return reply.code(409).send({message:"account_changed"});
    const invalid = ()=>reply.code(400).send({message:"invalid_save"});
    if(action==="edit") {
      const address=normalizeAddress(value);
      if(!address||typeof value.id!=="string"||value.id.length!==36) return invalid();
      const changed=await db.query("UPDATE member_addresses SET details=$1 WHERE member=$2 AND id::text=$3",[address,req.member,value.id]);
      if(!changed.rowCount) return invalid();
    } else if (action==="address") {
      const address = normalizeAddress(value);
      if (!address) return invalid();
      const client = await db.connect();
      try {
        await client.query("BEGIN");
        await client.query("SELECT id FROM members WHERE id=$1 FOR UPDATE",[req.member]);
        const result = await client.query(`INSERT INTO member_addresses(id,member,details)
          SELECT $1,$2,$3 WHERE (SELECT count(*) FROM member_addresses WHERE member=$2)<10`,
          [randomUUID(),req.member,address]);
        await client.query("COMMIT");
        if (!result.rowCount) return reply.code(409).send({message:"address_limit"});
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally { client.release(); }
    } else if (action==="remove") {
      if (typeof value!=="string" || value.length!==36) return invalid();
      await db.query("DELETE FROM member_addresses WHERE member=$1 AND id::text=$2",[req.member,value]);
    } else if (action==="passport") {
      const {profile,sample,batch} = value || {};
      if (value!==null && (!Array.isArray(profile) || profile.length!==3 ||
          ![...profile,sample].every((v,i)=>Number.isInteger(v) && v>=0 && v<(i===0?6:3)))) return invalid();
      if(batch!==undefined && (typeof batch!=="string" || !batchPattern.test(batch) ||
        !await ownsSelection(db,req.member,sampleCode(profile,samples[sample],batch)))) return invalid();
      await db.query("UPDATE members SET passport=$1 WHERE id=$2",[value===null?null:{profile,sample,batch},req.member]);
    } else return invalid();
    return view(db,req.member);
  });
}
