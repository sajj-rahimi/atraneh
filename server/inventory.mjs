import { timingSafeEqual } from "node:crypto";

export async function initializeInventory(db) {
  await db.query(`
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
  `);
}

// Called inside the checkout transaction or a staff adjustment transaction.
export async function moveStock(client, sku, delta, reason, orderCode = null, threshold = null) {
  await client.query(`
    WITH changed AS (
      UPDATE demo_stock
      SET available = available + $2, threshold = COALESCE($3, threshold), revision = revision + 1
      WHERE sku = $1 RETURNING *
    )
    INSERT INTO demo_movements(sku, revision, delta, balance, threshold, reason, order_code)
    SELECT sku, revision, $2, available, threshold, $4, $5 FROM changed
  `, [sku, delta, threshold, reason, orderCode]);
}

function fail(statusCode, message) {
  throw Object.assign(new Error(message), { statusCode });
}

async function snapshot(db) {
  const { rows } = await db.query(`
    SELECT sku, available, threshold, revision, (
      SELECT COALESCE(json_agg(m ORDER BY revision DESC), '[]') FROM (
        SELECT revision, delta, balance, threshold, reason, order_code, created
        FROM demo_movements WHERE sku = s.sku ORDER BY revision DESC LIMIT 10
      ) m
    ) AS history FROM demo_stock s
  `);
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

export function inventoryRoutes(app, db, token) {
  app.addHook("onRequest", async (req, reply) => {
    reply.header("Cache-Control", "private, no-store");
  });
  app.get("/availability", async () => {
    const { rows } = await db.query("SELECT sku, available > 0 AS available FROM demo_stock");
    return Object.fromEntries(rows.map(row => [row.sku, row.available]));
  });

  async function authorize(req) {
    if (!token || token.length < 32) fail(503, "disabled");
    const expected = Buffer.from("Bearer " + token);
    const actual = Buffer.from(req.headers.authorization || "");
    if (actual.length !== expected.length || !timingSafeEqual(expected, actual)) fail(401, "unauthorized");
  }
  app.get("/inventory", { onRequest: authorize }, () => snapshot(db));
  app.post("/inventory", { onRequest: authorize, schema: { body: adjustment } }, async req => {
    const { sku, revision, delta, threshold, reason } = req.body;
    const client = await db.connect();
    try {
      await client.query("BEGIN");
      const { rows: [row] } = await client.query("SELECT * FROM demo_stock WHERE sku=$1 FOR UPDATE", [sku]);
      if (!row) fail(404, "unknown_sku");
      if (row.revision !== revision) fail(409, "stale");
      if (row.available + delta < 0 || row.available + delta > 1000000) fail(400, "invalid_balance");
      if (!delta && row.threshold === threshold) fail(400, "unchanged");
      await moveStock(client, sku, delta, reason.trim(), null, threshold);
      const updated = await snapshot(client);
      await client.query("COMMIT");
      return updated;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  });
}
