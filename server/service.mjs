import {newTicket,updateTicket,estimate} from "../src/service.js";
import {readCatalog} from "./catalog.mjs";
import {logPayment,transact} from "./payments.mjs";
import {minuteLimit} from "./limits.mjs";

export async function initializeService(db) {
  await db.query(`
    CREATE TABLE IF NOT EXISTS service_cases(
      id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, customer uuid NOT NULL,
      details jsonb NOT NULL, changed timestamptz NOT NULL DEFAULT now());
    CREATE INDEX IF NOT EXISTS customer_cases ON service_cases(customer,changed DESC);
    CREATE UNIQUE INDEX IF NOT EXISTS one_return ON service_cases((details->>'code'))
      WHERE details->>'kind'='return' AND details->>'state' NOT IN ('closed','declined');
    CREATE TABLE IF NOT EXISTS notices(
      id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, customer uuid NOT NULL, created timestamptz DEFAULT now(),
      message text NOT NULL, seen boolean NOT NULL DEFAULT false);
    CREATE INDEX IF NOT EXISTS customer_notices ON notices(customer,id DESC);
    CREATE OR REPLACE FUNCTION notify_order() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF TG_OP='INSERT' OR OLD.receipt IS DISTINCT FROM NEW.receipt THEN
        INSERT INTO notices(customer,message) VALUES (NEW.guest,'سفارش '||NEW.code||' · '||
          CASE WHEN TG_OP='INSERT' THEN 'سفارش ثبت شد'
            WHEN NEW.receipt->>'payment'='refunded' THEN 'بازپرداخت ثبت شد'
            WHEN NEW.receipt->>'stage'='-1' THEN 'سفارش لغو شد'
            WHEN NEW.receipt->>'stage'='3' THEN 'تحویل شد'
            WHEN NEW.receipt->>'stage'='2' THEN 'ارسال یا آماده دریافت'
            WHEN NEW.receipt->>'stage'='1' THEN 'در حال آماده‌سازی'
            WHEN NEW.receipt->>'payment'='paid' THEN 'پرداخت تأیید شد'
            ELSE 'وضعیت پرداخت تغییر کرد' END);
      END IF;
      RETURN NEW;
    END $$;
    CREATE OR REPLACE TRIGGER order_notice AFTER INSERT OR UPDATE OF receipt ON demo_orders
      FOR EACH ROW EXECUTE FUNCTION notify_order();
  `);
}
const fail=(message="invalid_ticket")=>{throw Object.assign(Error(message),{statusCode:409});};
async function list(db,customer) {
  const {rows}=await db.query("SELECT id,details FROM service_cases WHERE ($1::uuid IS NULL OR customer=$1) ORDER BY changed DESC",[customer]);
  const catalog=customer?null:await readCatalog(db);
  const stock=customer?null:(await db.query("SELECT sku,available,paused FROM demo_stock")).rows;
  return rows.map(({id,details})=>({id,...details,...(!customer&&details.kind==="bulk"&&{plan:estimate(details,catalog,stock)})}));
}

function write(db,req,staff) {
  return transact(db,async client=>{
    const input=req.body||{};
    if(!staff && req.member && !(await client.query("SELECT id FROM members WHERE id=$1 FOR SHARE",[req.member])).rowCount) fail();
    if(!staff && input.action==="create") {
      let order;
      if(input.kind==="return") {
        if(!Number.isInteger(input.code)||input.code<1||input.code>2147483647) fail();
        const {rows:[row]}=await client.query("SELECT code,receipt FROM demo_orders WHERE code=$1 AND guest=$2 FOR UPDATE",[input.code,req.guest]);
        if(row) order={...row.receipt,code:row.code};
      }
      const ticket=newTicket(input,await readCatalog(client),order);
      if(!ticket) fail();
      const result=await client.query("INSERT INTO service_cases(customer,details) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING id",[req.guest,ticket]);
      if(!result.rowCount) fail("return_exists");
      return result.rows[0];
    }
    if(!Number.isInteger(input.id)||input.id<1||input.id>2147483647) fail();
    const {rows:[row]}=await client.query("SELECT * FROM service_cases WHERE id=$1 AND ($2::uuid IS NULL OR customer=$2) FOR UPDATE",[input.id,staff?null:req.guest]);
    const next=updateTicket(row?.details,input,staff);
    if(!next) fail("stale_ticket");
    if(input.action==="refund") {
      const {rows:[order]}=await client.query("SELECT receipt,total_irr FROM demo_orders WHERE code=$1 AND guest=$2 FOR UPDATE",[next.code,row.customer]);
      if(!order||![2,3].includes(order.receipt.stage)||(order.receipt.payment&&order.receipt.payment!=="paid")||
        input.amount!==next.total||Number(order.total_irr)!==input.amount*10||typeof input.reference!=="string"||!/^[a-zA-Z0-9-]{5,40}$/.test(input.reference)) fail();
      // Returned perfume is quarantined. Never put it back in saleable inventory.
      await client.query("UPDATE demo_orders SET receipt=$1 WHERE code=$2",[{...order.receipt,payment:"refunded",stage:-1,returned:true},next.code]);
      await logPayment(client,next.code,"refunded",req.staff.name,input.reference.toUpperCase());
    }
    await client.query("UPDATE service_cases SET details=$1,changed=now() WHERE id=$2",[next,row.id]);
    if(staff) await client.query("INSERT INTO notices(customer,message) VALUES($1,$2)",[row.customer,"پاسخ کارگاه به درخواست "+row.id]);
    return {id:row.id};
  });
}
export function customerService(app,db) {
  const allow=minuteLimit(12);
  app.get("/requests",req=>list(db,req.guest));
  app.post("/requests",async(req,reply)=>allow(req.ip,reply)?write(db,req,false):reply);
  app.get("/notices",async req=>(await db.query("SELECT id,created,message,seen FROM notices WHERE customer=$1 ORDER BY id DESC LIMIT 100",[req.guest])).rows);
  app.post("/notices",async req=>{
    const id=req.body?.id;
    if(!Number.isInteger(id)||id<1||id>2147483647) fail();
    await db.query("UPDATE notices SET seen=true WHERE customer=$1 AND id<=$2",[req.guest,id]);
    return {ok:true};
  });
}
export function staffService(app,db,authorize) {
  app.get("/service",{onRequest:authorize},()=>list(db,null));
  app.post("/service",{onRequest:authorize},req=>write(db,req,true));
}
