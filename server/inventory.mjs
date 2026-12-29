import {infoRoutes} from "./shopInfo.mjs";
import {staffService} from "./service.mjs";
import {moderationRoutes} from "./forum.mjs";
import {financeRoutes} from "./finance.mjs";
import { paymentAdmin } from "./payments.mjs";
import { createStorage } from "./storage.mjs";
import { mediaRoutes } from "./media.mjs";
import { campaignRoutes, initializeCampaigns } from "./campaigns.mjs";
import { catalogRoutes, initializeCatalog } from "./catalog.mjs";
import { publicOffers, priceReason } from "../src/pricing.js";
import { transition, quantities } from "../src/fulfillment.js";
import { staffAuth } from "./staff.mjs";
import { perfumerRoutes } from "./studio.mjs";
import { materials, planBatch } from "../src/materials.js";


export async function initializeInventory(db) {
  await initializeCatalog(db);
  await initializeCampaigns(db);
  await db.query(`
    CREATE TABLE IF NOT EXISTS finance_entries (id bigserial PRIMARY KEY,details jsonb NOT NULL);
    ALTER TABLE demo_stock ADD COLUMN IF NOT EXISTS paused boolean NOT NULL DEFAULT false;
    ALTER TABLE demo_stock ADD COLUMN IF NOT EXISTS threshold integer NOT NULL DEFAULT 5 CHECK (threshold >= 0);
    ALTER TABLE demo_stock ADD COLUMN IF NOT EXISTS revision integer NOT NULL DEFAULT 0;
    CREATE TABLE IF NOT EXISTS demo_movements (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      sku text NOT NULL REFERENCES demo_stock(sku),
      revision integer NOT NULL,
      delta integer NOT NULL,
      balance integer NOT NULL CHECK (balance >= 0),
      threshold integer NOT NULL,
      reason text NOT NULL,
      order_code integer REFERENCES demo_orders(code),
      created timestamptz NOT NULL DEFAULT now(),
      UNIQUE (sku, revision)
    );
    ALTER TABLE demo_stock ADD COLUMN IF NOT EXISTS material boolean NOT NULL DEFAULT false;
    ALTER TABLE demo_stock ALTER COLUMN price_irr DROP NOT NULL;
    ALTER TABLE demo_stock ADD COLUMN IF NOT EXISTS unit_cost integer CHECK (unit_cost > 0);
    ALTER TABLE demo_movements ADD COLUMN IF NOT EXISTS supplier text;
    ALTER TABLE demo_movements ADD COLUMN IF NOT EXISTS unit_cost integer CHECK (unit_cost > 0);
    CREATE TABLE IF NOT EXISTS demo_batches (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      sku text NOT NULL REFERENCES demo_stock(sku),
      quantity integer NOT NULL CHECK (quantity > 0),
      cost_toman bigint,
      created timestamptz NOT NULL DEFAULT now()
    );
  `);
  await db.query(`
    INSERT INTO demo_stock(sku, price_irr, available, material)
    SELECT sku, NULL, 0, true FROM unnest($1::text[]) AS sku
    ON CONFLICT DO NOTHING
  `, [materials.map(item => item.sku)]);
}

// Called inside the checkout transaction or a staff adjustment transaction.
export async function moveStock(client, sku, delta, reason, orderCode = null, threshold = null, purchase = null) {
  await client.query(`
    WITH changed AS (
      UPDATE demo_stock
      SET available = available + $2, threshold = COALESCE($3, threshold), unit_cost = COALESCE($7, unit_cost), revision = revision + 1
      WHERE sku = $1 RETURNING *
    )
    INSERT INTO demo_movements(sku, revision, delta, balance, threshold, reason, order_code, supplier, unit_cost)
    SELECT sku, revision, $2, available, threshold, $4, $5, $6, $7 FROM changed
  `, [sku, delta, threshold, reason, orderCode, purchase?.supplier, purchase?.unit_cost]);
}

function fail(statusCode, message) {
  throw Object.assign(new Error(message), { statusCode });
}

async function snapshot(db, material = false) {
  const { rows } = await db.query(`
    SELECT sku, available, threshold, revision, unit_cost, price_irr, paused, (
      SELECT COALESCE(json_agg(m ORDER BY revision DESC), '[]') FROM (
        SELECT revision, delta, balance, threshold, reason, order_code, created, supplier, unit_cost
        FROM demo_movements WHERE sku = s.sku ORDER BY revision DESC LIMIT 10
      ) m
    ) AS history FROM demo_stock s WHERE material = $1
  `, [material]);
  return rows;
}

const adjustment = {
  type: "object", additionalProperties: false,
  required: ["sku", "delta", "threshold", "revision", "reason"],
  properties: {
    sku: { type: "string", minLength: 1, maxLength: 48 },
    delta: { type: "integer", minimum: -1000000, maximum: 1000000 },
    threshold: { type: "integer", minimum: 0, maximum: 1000000 },
    revision: { type: "integer", minimum: 0, maximum: 2147483647 },
    reason: { type: "string", minLength: 1, maxLength: 160, pattern: "\\S" },
  },
};

export async function currentOffers(db) {
  const { rows } = await db.query("SELECT sku, price_irr, available, paused FROM demo_stock WHERE NOT material");
  return publicOffers(rows);
}

export function inventoryRoutes(app, db, token, accounts, statusSnapshot,config) {
  app.addHook("onRequest", async (req, reply) => {
    reply.header("Cache-Control", "private, no-store");
  });
  app.get("/offers", () => currentOffers(db));
  app.get("/availability", async () => {
    const { rows } = await db.query("SELECT sku, available > 0 AND NOT paused AS available FROM demo_stock WHERE NOT material");
    return Object.fromEntries(rows.map(row => [row.sku, row.available]));
  });

  const authorize = staffAuth(app,db,token,accounts);
  moderationRoutes(app,db,authorize);
  infoRoutes(app,db,authorize,config);
  staffService(app,db,authorize);
  if (statusSnapshot) app.get("/operations", {onRequest:authorize}, statusSnapshot);
  app.get("/staff",{onRequest:authorize},async req=>req.staff);
  paymentAdmin(app,db,authorize,moveStock);
  perfumerRoutes(app,db,authorize);
  financeRoutes(app,db,authorize);
  campaignRoutes(app,db,authorize);
  const store = createStorage();
  mediaRoutes(app,store,authorize);
  catalogRoutes(app,db,authorize,snapshot,moveStock,store);
  async function queue(client) {
    const { rows } = await client.query("SELECT code, created, receipt, destination, min(code) OVER (PARTITION BY guest) AS customer FROM demo_orders WHERE coalesce(receipt->>'payment','paid')='paid' ORDER BY code DESC");
    return rows.map(({code, created, receipt, customer,destination}) => ({...receipt, ...(destination && {destination}), code, customer, created: created.getTime()}));
  }
  app.get("/fulfillment", { onRequest: authorize }, () => queue(db));
  app.post("/fulfillment", {
    onRequest: authorize,
    schema: { body: {
      type: "object", additionalProperties: false, required: ["code", "expected", "stage"],
      properties: {
        code: { type: "integer", minimum: 1, maximum: 2147483647 },
        expected: { type: "integer", minimum: 0, maximum: 2 },
        stage: { type: "integer", enum: [-1, 1, 2, 3] },
        tracking: { type: "string", maxLength: 40 },
      },
    } },
  }, async req => {
    const client = await db.connect();
    try {
      await client.query("BEGIN");
      const { code } = req.body;
      const { rows: [row] } = await client.query("SELECT receipt FROM demo_orders WHERE code=$1 FOR UPDATE", [code]);
      if (row?.receipt.payment && (row.receipt.payment!=="paid" || req.body.stage===-1)) fail(409,"invalid_transition");
      const next = transition(row?.receipt, req.body);
      if (!next) fail(409, "invalid_transition");
      if (next.stage === -1) {
        for (const [sku, qty] of quantities(next.items)) {
          await moveStock(client, sku, qty, "لغو سفارش", code);
        }
      }
      await client.query("UPDATE demo_orders SET receipt=$1 WHERE code=$2", [next, code]);
      const result = { orders: await queue(client) };
      if (req.staff.role === "owner") result.stock = await snapshot(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  });
  app.get("/inventory", { onRequest: authorize }, () => snapshot(db));
  app.get("/materials", { onRequest: authorize }, () => snapshot(db, true));
  app.get("/purchases", { onRequest: authorize }, () => purchases(db));
  async function purchases(client) {
    const { rows } = await client.query(`
      SELECT sku, supplier, unit_cost, delta, created, reason
      FROM demo_movements WHERE supplier IS NOT NULL ORDER BY id DESC
    `);
    return rows;
  }

  const purchase = {
    type: "object", additionalProperties: false, required: ["supplier", "unit_cost"],
    properties: {
      supplier: { type: "string", minLength: 1, maxLength: 100, pattern: "\\S" },
      unit_cost: { type: "integer", minimum: 1, maximum: 100000000 },
    },
  };
  const materialChange = { ...adjustment, properties: { ...adjustment.properties, purchase } };
  app.post("/pricing", {
    onRequest: authorize,
    schema: { body: {
      type: "object", additionalProperties: false, required: ["sku","revision","price","paused","reason"],
      properties: {
        sku: adjustment.properties.sku, revision: adjustment.properties.revision,
        price: { type: "integer", minimum: 1, maximum: 100000000 },
        paused: { type: "boolean" }, reason: adjustment.properties.reason,
      },
    } },
  }, async req => {
    const { sku, revision, price, paused } = req.body;
    const client = await db.connect();
    try {
      await client.query("BEGIN");
      const { rows: [row] } = await client.query(
        "SELECT * FROM demo_stock WHERE sku=$1 AND NOT material FOR UPDATE", [sku]);
      if (!row) fail(404, "unknown_sku");
      if (row.revision !== revision) fail(409, "stale");
      if (row.price_irr === price * 10 && row.paused === paused) fail(400, "unchanged");
      await client.query("UPDATE demo_stock SET price_irr=$2, paused=$3 WHERE sku=$1", [sku, price * 10, paused]);
      await moveStock(client, sku, 0, priceReason(row.price_irr / 10, req.body));
      const stock = await snapshot(client);
      await client.query("COMMIT");
      return { stock };
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  });
  app.post("/inventory", { onRequest: authorize, schema: { body: adjustment } }, req => adjust(req, false));
  app.post("/materials", { onRequest: authorize, schema: { body: materialChange } }, req => adjust(req, true));

  async function adjust(req, material) {
    const { sku, revision, delta, threshold, reason } = req.body;
    if (req.body.purchase && delta <= 0) fail(400, "invalid_purchase");
    const client = await db.connect();
    try {
      await client.query("BEGIN");
      const { rows: [row] } = await client.query("SELECT * FROM demo_stock WHERE sku=$1 AND material=$2 FOR UPDATE", [sku, material]);
      if (!row) fail(404, "unknown_sku");
      if (row.revision !== revision) fail(409, "stale");
      if (row.available + delta < 0 || row.available + delta > 1000000) fail(400, "invalid_balance");
      if (!delta && row.threshold === threshold) fail(400, "unchanged");
      await moveStock(client, sku, delta, reason.trim(), null, threshold, req.body.purchase);
      const updated = material
        ? { materials: await snapshot(client, true), purchases: await purchases(client) }
        : await snapshot(client);
      await client.query("COMMIT");
      return updated;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  app.post("/batches", {
    onRequest: authorize,
    schema: { body: {
      type: "object", additionalProperties: false, required: ["sku", "requested", "revisions"],
      properties: {
        sku: { type: "string", pattern: "^[a-z][a-z0-9]{1,23}-(2|30)$" },
        requested: { type: "integer", minimum: 1, maximum: 1000000 },
        revisions: { type: "object", additionalProperties: adjustment.properties.revision },
      },
    } },
  }, async req => {
    const { sku, requested, revisions } = req.body;
    const client = await db.connect();
    try {
      await client.query("BEGIN");
      const { rows } = await client.query(`
        SELECT * FROM demo_stock WHERE sku=$1 OR material ORDER BY sku FOR UPDATE
      `, [sku]);
      const finished = rows.find(row => row.sku === sku && !row.material);
      if (!finished) fail(400,"unknown_sku");
      const plan = planBatch(sku, requested, finished.available, rows);
      for (const item of [finished, ...plan.lines]) {
        if (item.revision !== revisions[item.sku]) fail(409, "stale");
      }
      if (!plan.produce || plan.produce > plan.capacity) fail(409, "insufficient");
      const { rows: [batch] } = await client.query(
        "INSERT INTO demo_batches(sku, quantity, cost_toman) VALUES ($1,$2,$3) RETURNING id",
        [sku, plan.produce, plan.cost],
      );
      const reason = "تولید سری " + batch.id + " · " + sku;
      for (const item of plan.lines) await moveStock(client, item.sku, -item.needed, reason);
      await moveStock(client, sku, plan.produce, reason);
      const result = { id: batch.id, stock: await snapshot(client), materials: await snapshot(client, true) };
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  });
}
