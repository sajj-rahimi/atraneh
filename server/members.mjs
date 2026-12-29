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
  await client.query("INSERT INTO member_sessions VALUES($1,$2,now()+$3 * interval '1 second')",[hash(token),id,lifetime]);
  return token;
}

export function memberRoutes(app,db,secure) {
  const allow = minuteLimit(8);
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
      const changed=await client.query("UPDATE members SET salt=$1,verifier=$2 WHERE id=$3 AND verifier=$4",[salt,verifier,req.member,row.verifier]);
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
    if (action==="address") {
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
