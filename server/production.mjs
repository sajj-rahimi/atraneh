import {productionView,movement} from "../src/atelierLedger.js";

export async function production(db,library) {
  const {rows:events}=await db.query("SELECT details FROM atelier_movements ORDER BY id DESC");
  const {rows:cases}=await db.query("SELECT details FROM demo_studio WHERE details ? 'runs'");
  const {rows:orders}=await db.query(`SELECT code,receipt->'items' AS items,receipt->'discount' AS discount
    FROM demo_orders WHERE COALESCE(receipt->>'stage','0')<>'-1' AND COALESCE(receipt->>'payment','paid')='paid'
    AND EXISTS (SELECT 1 FROM jsonb_array_elements(receipt->'items') i WHERE i->>'id' LIKE 'kit-%' OR i->>'id' LIKE 'custom-%')`);
  return productionView(library,cases.map(c=>c.details),orders,events.map(e=>e.details));
}

export async function record(db,library,input,by,reply) {
  const client=await db.connect();
  try {
    await client.query("BEGIN");
    // Serialize ledger writes and hold the relevant receipt against cancellation.
    await client.query("LOCK TABLE atelier_movements IN SHARE ROW EXCLUSIVE MODE");
    if(input.kind==="produce") {
      const code=Number(String(input.job).split(":")[0]);
      if(Number.isInteger(code) && code>0 && code<=2147483647)
        await client.query("SELECT code FROM demo_orders WHERE code=$1 FOR UPDATE",[code]);
    }
    const data=await library(client);
    const event=movement(await production(client,data),input,by);
    if(!event) {
      await client.query("ROLLBACK");
      return reply.code(409).send({message:"stale_production"});
    }
    await client.query("INSERT INTO atelier_movements(details) VALUES($1)",[event]);
    const view=await production(client,data);
    await client.query("COMMIT");
    return {library:data,production:view};
  } catch(error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {client.release();}
}
