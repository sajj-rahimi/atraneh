import {readInfo} from "./shopInfo.mjs";
import { quantities } from "../src/fulfillment.js";
import { normalizeAddress, fields, latinDigits } from "../src/address.js";
import { minuteLimit } from "./limits.mjs";

function fail(message,statusCode=409) {
  throw Object.assign(new Error(message),{statusCode});
}

export function manualConfig(env) {
  const rates = JSON.parse(env.SHIPPING_TOMAN || "{}");
  const instructions = env.TRANSFER_INSTRUCTIONS?.trim();
  if (!rates || !Object.hasOwn(rates,"*") || Object.values(rates).some(v=>!Number.isInteger(v)||v<0||v>100000000))
    throw Error("Set SHIPPING_TOMAN with a default * rate in toman");
  if (!instructions || instructions.length>600) throw Error("Set public TRANSFER_INSTRUCTIONS");
  return {rates,instructions};
}

export function recipient(value,pickup) {
  if (!value || typeof value!=="object") fail("invalid_recipient",400);
  if (!pickup) {
    const result = normalizeAddress(value);
    if (!result) fail("invalid_recipient",400);
    return result;
  }
  const result = {};
  for (const f of fields.slice(0,2)) {
    const raw = value[f.name];
    if (typeof raw!=="string" || raw.length>70) fail("invalid_recipient",400);
    const text = f.numeric ? latinDigits(raw.trim()).replace(/[ –-]/g,"") : raw.trim();
    if (!f.valid(text)) fail("invalid_recipient",400);
    result[f.name]=text;
  }
  return result;
}

export async function initializePayments(db) {
  await db.query(`
    ALTER TABLE demo_orders ADD COLUMN IF NOT EXISTS destination jsonb;
    ALTER TABLE demo_orders ADD COLUMN IF NOT EXISTS hold_until timestamptz;
    CREATE INDEX IF NOT EXISTS open_holds ON demo_orders(hold_until) WHERE hold_until IS NOT NULL;
    CREATE TABLE IF NOT EXISTS payment_events (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      code integer NOT NULL REFERENCES demo_orders(code),
      created timestamptz NOT NULL DEFAULT now(),
      state text NOT NULL, amount_irr bigint NOT NULL, reference text, actor text NOT NULL
    );
    CREATE INDEX IF NOT EXISTS payment_history ON payment_events(code,id);
    CREATE UNIQUE INDEX IF NOT EXISTS settled_reference ON payment_events(reference)
      WHERE state IN ('paid','refunded');
  `);
}

export async function logPayment(db,code,state,actor,reference=null) {
  await db.query(`INSERT INTO payment_events(code,state,actor,reference,amount_irr)
    SELECT code,$2,$3,$4,total_irr FROM demo_orders WHERE code=$1`,[code,state,actor,reference]);
}

export async function transact(db,fn) {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const value = await fn(client);
    await client.query("COMMIT");
    return value;
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.constraint==="settled_reference") fail("duplicate_reference");
    throw error;
  } finally {client.release();}
}

async function release(client,row,moveStock) {
  for (const [sku,qty] of quantities(row.receipt.items))
    await moveStock(client,sku,qty,"آزادسازی رزرو",row.code);
  if (row.receipt.coupon)
    await client.query("UPDATE demo_campaigns SET used=used-1 WHERE code=$1",[row.receipt.coupon]);
  row.receipt.stage=-1;
}

async function change(client,row,state,actor,ref,moveStock) {
  if (["expired","cancelled","refunded","rejected"].includes(state)) await release(client,row,moveStock);
  row.receipt.payment=state;
  delete row.receipt.expires;
  await client.query("UPDATE demo_orders SET receipt=$1,hold_until=NULL WHERE code=$2",[row.receipt,row.code]);
  await logPayment(client,row.code,state,actor,ref);
  return {state};
}

export async function expireHolds(db,moveStock) {
  return transact(db,async client=>{
    const {rows}=await client.query(`SELECT code,receipt FROM demo_orders WHERE hold_until<=now()
      AND receipt->>'payment'='waiting' ORDER BY hold_until LIMIT 50 FOR UPDATE SKIP LOCKED`);
    for(const row of rows) await change(client,row,"expired","system",null,moveStock);
    return rows.length;
  });
}

const codeSchema = {type:"integer",minimum:1,maximum:2147483647};
const refSchema = {type:"string",pattern:"^[A-Za-z0-9-]{5,40}$"};
export function customerPayments(app,db,config,moveStock) {
  const check = minuteLimit(10);
  app.get("/shipping",async ()=>(await readInfo(db,config)).rates);
  app.post("/payment-report",{schema:{body:{type:"object",additionalProperties:false,
    required:["code","action"],properties:{code:codeSchema,action:{enum:["report","cancel"]},reference:refSchema}}}},
  async (req,reply)=>{
    if(!check(req.ip,reply)) return reply;
    const {code,reference,action}=req.body;
    return transact(db,async client=>{
      const {rows:[row]}=await client.query("SELECT code,receipt,hold_until<=clock_timestamp() AS expired FROM demo_orders WHERE code=$1 AND guest=$2 FOR UPDATE",[code,req.guest]);
      if(!row || row.receipt.payment!=="waiting") fail("stale_payment");
      if(row.expired) return change(client,row,"expired","system",null,moveStock);
      if(action==="cancel") return change(client,row,"cancelled","customer",null,moveStock);
      if(!reference) fail("invalid_reference",400);
      // A claim requires staff review. Never treat it as proof of settlement.
      return change(client,row,"review","customer",reference.toUpperCase(),moveStock);
    });
  });
}

export function paymentAdmin(app,db,authorize,moveStock) {
  app.get("/payments",{onRequest:authorize},async ()=> (await db.query(`
    SELECT o.code, o.total_irr, o.created, o.receipt->>'payment' AS state, o.receipt->>'stage' AS stage,
      (SELECT json_agg(json_build_object('state',e.state,'actor',e.actor,'reference',e.reference,'at',e.created)
         ORDER BY e.id) FROM payment_events e WHERE e.code=o.code) AS events
    FROM demo_orders o WHERE o.receipt ? 'payment' ORDER BY o.code DESC`)).rows);
  app.post("/payments",{onRequest:authorize,schema:{body:{
    type:"object",additionalProperties:false,required:["code","action","amountIrr"],
    properties:{code:codeSchema,action:{enum:["approve","reject","refund","cancel"]},reference:refSchema,
      amountIrr:{type:"integer",minimum:0,maximum:Number.MAX_SAFE_INTEGER}}
  }}},async req=>transact(db,async client=>{
    const {code,action,reference,amountIrr}=req.body;
    const {rows:[row]}=await client.query("SELECT code,receipt,total_irr FROM demo_orders WHERE code=$1 FOR UPDATE",[code]);
    if(!row || Number(row.total_irr)!==amountIrr) fail("stale_payment");
    const {payment,stage=0}=row.receipt;
    const actor=req.staff.name;
    if(action==="cancel" && payment==="waiting") return change(client,row,"cancelled",actor,null,moveStock);
    if(action==="reject" && payment==="review") return change(client,row,"rejected",actor,null,moveStock);
    const ref=reference?.toUpperCase();
    if(!ref) fail("invalid_reference",400);
    if(action==="approve" && payment==="review") {
      const {rows:[claim]}=await client.query("SELECT reference FROM payment_events WHERE code=$1 AND state='review' ORDER BY id DESC LIMIT 1",[code]);
      if(claim?.reference!==ref) fail("invalid_reference");
      return change(client,row,"paid",actor,ref,moveStock);
    }
    if(action==="refund" && payment==="paid" && stage>=0 && stage<2)
      return change(client,row,"refunded",actor,ref,moveStock);
    fail("stale_payment");
  }));
}
