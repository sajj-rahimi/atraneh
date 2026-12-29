import {initializeInfo,readInfo} from "./shopInfo.mjs";
import {initializeService,customerService} from "./service.mjs";
import {initializeForum,discussionRoutes} from "./forum.mjs";
import {initializeLibrary,ownsSelection} from "./formulas.mjs";
import { initializePayments, recipient, customerPayments, logPayment } from "./payments.mjs";
import { shippingFee } from "../src/shipping.js";
import { minuteLimit } from "./limits.mjs";
import { initializeMembers, memberRoutes } from "./members.mjs";
import { sampleRoutes, saveCases } from "./studio.mjs";
import { applyCoupon } from "./campaigns.mjs";
import { readCatalog } from "./catalog.mjs";
import { randomUUID } from "node:crypto";
import { products } from "../src/products.js";

import { stockItems, variants } from "../src/stock.js";
import { initializeInventory, moveStock } from "./inventory.mjs";

const families = products.map(p => p.name);
const catalog = new Map(stockItems.map(item => [item.sku, item]));

export async function initialize(db,mode="demo") {
  // A demo server must never write simulated orders into the manual store.
  await db.query(`CREATE TABLE IF NOT EXISTS store_mode (
    singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
    mode text NOT NULL CHECK(mode IN ('demo','manual'))
  )`);
  const {rows:[existing]}=await db.query("SELECT to_regclass('demo_stock') IS NOT NULL AS legacy");
  await db.query("INSERT INTO store_mode(mode) VALUES ($1) ON CONFLICT DO NOTHING",[existing.legacy?"demo":mode]);
  if ((await db.query("SELECT mode FROM store_mode")).rows[0].mode!==mode)
    throw Error("Checkout mode mismatch. Use a dedicated database for each store.");
  await db.query(`
    CREATE TABLE IF NOT EXISTS staff_activity (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      created timestamptz NOT NULL DEFAULT now(),
      actor text NOT NULL, role text NOT NULL, action text NOT NULL
    );
    ALTER TABLE staff_activity ADD COLUMN IF NOT EXISTS status integer NOT NULL DEFAULT 200;
    ALTER TABLE staff_activity ADD COLUMN IF NOT EXISTS target text;
    CREATE TABLE IF NOT EXISTS demo_stock (
      sku text PRIMARY KEY,
      price_irr integer NOT NULL CHECK (price_irr > 0),
      available integer NOT NULL CHECK (available >= 0)
    );
    CREATE TABLE IF NOT EXISTS demo_quotes (
      id uuid PRIMARY KEY,
      guest uuid NOT NULL,
      expires timestamptz NOT NULL DEFAULT now() + interval '15 minutes',
      details jsonb NOT NULL
    );
    CREATE TABLE IF NOT EXISTS demo_orders (
      code integer GENERATED ALWAYS AS IDENTITY (START WITH 1001) PRIMARY KEY,
      guest uuid NOT NULL,
      quote_id uuid UNIQUE NOT NULL REFERENCES demo_quotes(id),
      created timestamptz NOT NULL DEFAULT now(),
      total_irr bigint NOT NULL,
      receipt jsonb NOT NULL
    );
    CREATE TABLE IF NOT EXISTS demo_studio (
      code integer REFERENCES demo_orders(code), item text NOT NULL, details jsonb NOT NULL,
      PRIMARY KEY(code,item)
    );
    CREATE INDEX IF NOT EXISTS demo_guest_orders ON demo_orders (guest, code DESC);
  `);
  await initializeInventory(db);
  await initializeMembers(db);
  await initializeForum(db);
  await initializePayments(db);
  await initializeService(db);
  await initializeInfo(db);
  await initializeLibrary(db);
  for (const [sku, item] of catalog) {
    await db.query("INSERT INTO demo_stock(sku,price_irr,available) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING", [sku, item.price * 10,mode==="manual"?0:25]);
  }
}

function reject(statusCode, message) {
  throw Object.assign(new Error(message), { statusCode });
}

function variant(id, catalog) {
  const item = catalog.get(id);
  if (item && id !== "kit" && id !== "custom") return item;
  const kit = /^kit-([0-5][0-2][0-2])(?:-(AT-[1-6][1-3][1-3]-[ABC](?:-[A-F0-9]{12})?))?$/.exec(id);
  if (kit) {
    const profile = [...kit[1]].map(Number);
    const family = families[profile[0]];
    const name = kit[2] ? "پک بازطراحی " + family + " · " + kit[2] : "سه نمونه اختصاصی " + family;
    return { sku: "kit", profile, name, image: "kit", size: "۳ × ۲ میل" };
  }
  const bottle = /^custom-AT-([1-6])[1-3][1-3]-([ABC])(?:-([A-F0-9]{12}))?$/.exec(id);
  if (!bottle) reject(400, "invalid_product");
  const family = products[Number(bottle[1]) - 1];
  return { sku: "custom", name: family.name + " · نسخه " + bottle[2] + (bottle[3]?" · "+bottle[3]:""), image: family.id, size: "۳۰ میل" };
}

async function calculate(db, items, pickup, lock = false, postage=65000,guest,manual=false) {
  for (const {id} of items) {
    if(id.startsWith("kit-") && id.length>16 && !await ownsSelection(db,guest,id.slice(8)))
      reject(409,"unknown_sample");
    if(id.startsWith("custom-") && (manual || id.length>15) && !await ownsSelection(db,guest,id.slice(7)))
      reject(409,"unknown_sample");
  }
  const current = new Map(variants(await readCatalog(db)).map(item => [item.sku, item]));
  const demand = new Map();
  const lines = items.map(({ id, qty }) => {
    const item = variant(id, current);
    demand.set(item.sku, (demand.get(item.sku) || 0) + qty);
    return { ...item, id, qty };
  });
  const { rows } = await db.query(
    "SELECT * FROM demo_stock WHERE sku = ANY($1) ORDER BY sku" + (lock ? " FOR UPDATE" : ""),
    [[...demand.keys()]],
  );
  const prices = new Map();
  for (const row of rows) {
    if (row.paused || row.available < demand.get(row.sku)) reject(409, "out_of_stock");
    prices.set(row.sku, row.price_irr / 10);
  }
  if (prices.size !== demand.size) reject(409, "out_of_stock");
  const fee = pickup ? 0 : postage;
  let total = fee;
  let count = 0;
  const receiptItems = lines.map(({ sku, ...item }) => {
    const price = prices.get(sku);
    total += price * item.qty;
    count += item.qty;
    return { ...item, price };
  });
  return {
    demand,
    receipt: {
      pickup, delivery: pickup ? "تحویل حضوری" : "ارسال با پست",
      fee, count, total, kit: demand.has("kit"), items: receiptItems,
    },
  };
}

function receiptFor(row) {
  return { ...row.receipt, code: row.code, created: row.created.getTime() };
}

async function commit(db, guest, id, briefs = {}, config, contact, member) {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    if(member && !(await client.query("SELECT id FROM members WHERE id=$1 FOR SHARE",[member])).rowCount) reject(409,"account_changed");
    const { rows: [quote] } = await client.query(
      "SELECT details, expires <= now() AS expired FROM demo_quotes WHERE guest=$1 AND id=$2 FOR UPDATE",
      [guest, id],
    );
    if (!quote) reject(404, "unknown_quote");
    const previous = await client.query("SELECT * FROM demo_orders WHERE quote_id=$1 AND guest=$2", [id,guest]);
    if (previous.rowCount) {
      await client.query("COMMIT");
      return receiptFor(previous.rows[0]);
    }
    if (quote.expired) reject(409, "expired");
    if (config) {
      await client.query("SELECT pg_advisory_xact_lock(hashtext($1))",[guest]);
      const holds = await client.query("SELECT code FROM demo_orders WHERE guest=$1 AND receipt->>'payment' IN ('waiting','review') LIMIT 3",[guest]);
      if(holds.rowCount>=3) reject(409,"too_many_holds");
    }
    const { items, pickup } = quote.details;
    if (Boolean(config)!==Boolean(quote.details.manual)) reject(409,"expired");
    const destination = config ? recipient(contact,pickup) : null;
    const fee = shippingFee((await readInfo(client,config,true)).rates,config?destination.city:undefined);
    const { receipt, demand } = await calculate(client, items, pickup, true,fee,guest,!!config);
    await applyCoupon(client,receipt,quote.details.coupon,true);
    if (receipt.items.some((item, index) => item.price !== items[index].price) ||
        receipt.total !== quote.details.total) reject(409, "price_changed");
    if (config) {
      receipt.payment = receipt.total===0 ? "paid" : "waiting";
      if(receipt.total>0) receipt.expires = Date.now()+30*60000;
    } else receipt.reference = "DEMO-" + id.slice(0, 8).toUpperCase();
    const result = await client.query(
      "INSERT INTO demo_orders(guest, quote_id, total_irr, receipt, destination, hold_until) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *",
      [guest, id, receipt.total * 10, receipt, destination, receipt.expires ? new Date(receipt.expires) : null],
    );
    if(config) await logPayment(client,result.rows[0].code,receipt.payment,"system");
    await saveCases(client,receiptFor(result.rows[0]),briefs);
    for (const [sku, qty] of demand) {
      await moveStock(client, sku, -qty, config ? "رزرو سفارش" : "سفارش آزمایشی", result.rows[0].code);
    }
    await client.query("COMMIT");
    return receiptFor(result.rows[0]);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

const line = {
  type: "object", additionalProperties: false, required: ["id", "qty"],
  properties: { id: { type: "string", maxLength: 64 }, qty: { type: "integer", minimum: 1, maximum: 99 } },
};

export function orderRoutes(app, db, secure, config=null) {
  app.decorateRequest("guest", null);
  app.addHook("onRequest", async (req, reply) => {
    reply.header("Cache-Control", "private, no-store");
    if (req.method === "POST" && req.headers["x-atraneh"] !== "store") reject(403, "forbidden");
    const cookie = req.cookies.atr_guest;
    const verified = cookie && req.unsignCookie(cookie);
    if (verified?.valid) req.guest = verified.value;
    else {
      req.guest = randomUUID();
      reply.setCookie("atr_guest", req.guest, {
        signed: true, httpOnly: true, sameSite: "lax", secure, path: "/api", maxAge: 2592000,
      });
    }
  });
  memberRoutes(app,db,secure);
  customerService(app,db);
  discussionRoutes(app,db);
  if(config) customerPayments(app,db,config,moveStock);
  sampleRoutes(app,db);
  app.get("/orders", async req => {
    const { rows } = await db.query("SELECT * FROM demo_orders WHERE guest=$1 ORDER BY code DESC", [req.guest]);
    return rows.map(row=>({
      ...receiptFor(row),
      ...(row.receipt.payment==="waiting" && config ? {instructions:config.instructions}:{}),
    }));
  });
  app.post("/quotes", {
    schema: { body: {
      type: "object", required: ["items", "pickup"], additionalProperties: false,
      properties: { city:{type:"string",maxLength:70}, coupon: { type:"string", pattern:"^[A-Z0-9][A-Z0-9_-]{2,23}$" }, items: { type: "array", minItems: 1, maxItems: 50, items: line }, pickup: { type: "boolean" } },
    } },
  }, async req => {
    const fee = shippingFee((await readInfo(db,config)).rates,config?req.body.city:undefined);
    const { receipt } = await calculate(db, req.body.items, req.body.pickup,false,fee,req.guest,!!config);
    if(config) receipt.manual=true;

    await applyCoupon(db,receipt,req.body.coupon);
    const id = randomUUID();
    await db.query("INSERT INTO demo_quotes(id,guest,details) VALUES ($1,$2,$3)", [id, req.guest, receipt]);
    return { ...receipt, id };
  });
  const reserve = minuteLimit(5);
  app.post(config ? "/orders" : "/demo-orders", {
    onRequest:async (req,reply)=>{if(config && !reserve(req.ip,reply)) return reply;},
    schema: { body: {
      type: "object", required: ["quoteId"], additionalProperties: false,
      properties: { ...(config && {contact:{type:"object"}}), briefs:{type:"object"}, quoteId: { type: "string", format: "uuid" } },
    } },
  }, req => commit(db, req.guest, req.body.quoteId, req.body.briefs,config,req.body.contact,req.member));
}
