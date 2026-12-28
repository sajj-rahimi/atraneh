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

export async function initialize(db) {
  await db.query(`
    CREATE TABLE IF NOT EXISTS staff_activity (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      created timestamptz NOT NULL DEFAULT now(),
      actor text NOT NULL, role text NOT NULL, action text NOT NULL
    );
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
  for (const [sku, item] of catalog) {
    await db.query("INSERT INTO demo_stock(sku,price_irr,available) VALUES ($1,$2,25) ON CONFLICT DO NOTHING", [sku, item.price * 10]);
  }
}

function reject(statusCode, message) {
  throw Object.assign(new Error(message), { statusCode });
}

function variant(id, catalog) {
  const item = catalog.get(id);
  if (item && id !== "kit" && id !== "custom") return item;
  const kit = /^kit-([0-5][0-2][0-2])(?:-(AT-[1-6][1-3][1-3]-[ABC]))?$/.exec(id);
  if (kit) {
    const profile = [...kit[1]].map(Number);
    const family = families[profile[0]];
    const name = kit[2] ? "پک بازطراحی " + family + " · " + kit[2] : "سه نمونه اختصاصی " + family;
    return { sku: "kit", profile, name, image: "kit", size: "۳ × ۲ میل" };
  }
  const bottle = /^custom-AT-([1-6])[1-3][1-3]-([ABC])$/.exec(id);
  if (!bottle) reject(400, "invalid_product");
  const family = products[Number(bottle[1]) - 1];
  return { sku: "custom", name: family.name + " · نسخه " + bottle[2], image: family.id, size: "۳۰ میل" };
}

async function calculate(db, items, pickup, lock = false) {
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
  const fee = pickup ? 0 : 65000;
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

async function commit(db, guest, id, briefs = {}) {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const { rows: [quote] } = await client.query(
      "SELECT details, expires <= now() AS expired FROM demo_quotes WHERE guest=$1 AND id=$2 FOR UPDATE",
      [guest, id],
    );
    if (!quote) reject(404, "unknown_quote");
    const previous = await client.query("SELECT * FROM demo_orders WHERE quote_id=$1", [id]);
    if (previous.rowCount) {
      await client.query("COMMIT");
      return receiptFor(previous.rows[0]);
    }
    if (quote.expired) reject(409, "expired");
    const { items, pickup } = quote.details;
    const { receipt, demand } = await calculate(client, items, pickup, true);
    await applyCoupon(client,receipt,quote.details.coupon,true);
    if (receipt.items.some((item, index) => item.price !== items[index].price) ||
        receipt.total !== quote.details.total) reject(409, "price_changed");
    receipt.reference = "DEMO-" + id.slice(0, 8).toUpperCase();
    const result = await client.query(
      "INSERT INTO demo_orders(guest, quote_id, total_irr, receipt) VALUES ($1,$2,$3,$4) RETURNING *",
      [guest, id, receipt.total * 10, receipt],
    );
    await saveCases(client,receiptFor(result.rows[0]),briefs);
    for (const [sku, qty] of demand) {
      await moveStock(client, sku, -qty, "سفارش آزمایشی", result.rows[0].code);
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

export function orderRoutes(app, db, secure) {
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
  sampleRoutes(app,db);
  app.get("/orders", async req => {
    const { rows } = await db.query("SELECT * FROM demo_orders WHERE guest=$1 ORDER BY code DESC", [req.guest]);
    return rows.map(receiptFor);
  });
  app.post("/quotes", {
    schema: { body: {
      type: "object", required: ["items", "pickup"], additionalProperties: false,
      properties: { coupon: { type:"string", pattern:"^[A-Z0-9][A-Z0-9_-]{2,23}$" }, items: { type: "array", minItems: 1, maxItems: 50, items: line }, pickup: { type: "boolean" } },
    } },
  }, async req => {
    const { receipt } = await calculate(db, req.body.items, req.body.pickup);
    await applyCoupon(db,receipt,req.body.coupon);
    const id = randomUUID();
    await db.query("INSERT INTO demo_quotes(id,guest,details) VALUES ($1,$2,$3)", [id, req.guest, receipt]);
    return { ...receipt, id };
  });
  app.post("/demo-orders", {
    schema: { body: {
      type: "object", required: ["quoteId"], additionalProperties: false,
      properties: { briefs:{type:"object"}, quoteId: { type: "string", format: "uuid" } },
    } },
  }, req => commit(db, req.guest, req.body.quoteId, req.body.briefs));
}
