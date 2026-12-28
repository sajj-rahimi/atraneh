import { photoId } from "../src/media.js";
import { initialCatalog, validProduct } from "../src/catalog.js";

export async function initializeCatalog(db) {
  await db.query(`CREATE TABLE IF NOT EXISTS demo_products (
    id text PRIMARY KEY, position bigint GENERATED ALWAYS AS IDENTITY, details jsonb NOT NULL
  )`);
  for (const entry of initialCatalog) {
    await db.query("INSERT INTO demo_products(id,details) VALUES ($1,$2) ON CONFLICT DO NOTHING", [entry.id, entry]);
  }
}

export async function readCatalog(db) {
  const { rows } = await db.query("SELECT details FROM demo_products ORDER BY position");
  return rows.map(row => row.details);
}

export function catalogRoutes(app, db, authorize, snapshot, moveStock, store) {
  app.get("/catalog", () => readCatalog(db));
  app.post("/catalog", { onRequest: authorize }, async (req,reply) => {
    const { entry, opening } = req.body || {};
    if (!validProduct(entry,opening)) return reply.code(400).send({message:"invalid_product"});
    const { id, name, family, mood, description, notes, photo, revision } = entry;
    const gallery = entry.gallery ?? [photo];
    for (const key of gallery) {
      if (photoId.test(key) && !await store.get(key+"-small.webp"))
        return reply.code(400).send({message:"invalid_product"});
    }
    const details = { gallery, id, name, family, mood, description, notes, photo, revision: revision+1 };
    const client = await db.connect();
    try {
      await client.query("BEGIN");
      const result = opening
        ? await client.query("INSERT INTO demo_products(id,details) VALUES ($1,$2) ON CONFLICT DO NOTHING",[id,details])
        : await client.query("UPDATE demo_products SET details=$2 WHERE id=$1 AND (details->>'revision')::int=$3",[id,details,revision]);
      if (!result.rowCount) {
        await client.query("ROLLBACK");
        return reply.code(409).send({message: opening ? "duplicate_product" : "stale"});
      }
      if (opening) {
        for (const size of [2,30]) {
          const sku = id + "-" + size;
          const { price, quantity } = opening[size];
          await client.query("INSERT INTO demo_stock(sku,price_irr,available) VALUES ($1,$2,0)",[sku,price*10]);
          if (quantity) await moveStock(client,sku,quantity,"موجودی اولیه");
        }
        await client.query("INSERT INTO demo_stock(sku,available,material) VALUES ($1,0,true)",["liquid-"+id]);
      }
      const data = {catalog:await readCatalog(client), stock:await snapshot(client), materials:await snapshot(client,true)};
      await client.query("COMMIT");
      return data;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  });
}
