import { guestView, newCase, updateCase, validBriefs } from "../src/briefs.js";

export async function saveCases(client,order,briefs) {
  if (!validBriefs(briefs,order.items)) throw Object.assign(new Error("invalid_brief"),{statusCode:400});
  for (const item of order.items.filter(i=>i.profile)) {
    await client.query("INSERT INTO demo_studio(code,item,details) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING",
      [order.code,item.id,newCase(order,item,briefs[item.id])]);
  }
}

async function list(db,guest) {
  const {rows} = await db.query(`SELECT s.details FROM demo_studio s JOIN demo_orders o USING(code)
    WHERE COALESCE(o.receipt->>'payment','paid')='paid' AND COALESCE(o.receipt->>'stage','0') <> '-1' AND ($1::uuid IS NULL OR o.guest=$1)
    ORDER BY s.code DESC,s.item`,[guest||null]);
  return rows.map(r=>guest ? guestView(r.details) : r.details);
}

async function change(req,reply,db,staff) {
  const input = req.body || {};
  if (!Number.isSafeInteger(input.code) || input.code<1 || input.code>2147483647 ||
      typeof input.id!=="string" || input.id.includes("\0")) return reply.code(400).send({message:"invalid_input"});
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const {rows:[row]} = await client.query(`SELECT s.details FROM demo_studio s JOIN demo_orders o USING(code)
      WHERE s.code=$1 AND s.item=$2 AND COALESCE(o.receipt->>'payment','paid')='paid' AND COALESCE(o.receipt->>'stage','0') <> '-1'
      AND ($3::uuid IS NULL OR o.guest=$3) FOR UPDATE`,[input.code,input.id,staff?null:req.guest]);
    const updated = updateCase(row?.details,input,staff);
    if (!updated) {
      await client.query("ROLLBACK");
      return reply.code(409).send({message:"stale"});
    }
    await client.query("UPDATE demo_studio SET details=$3 WHERE code=$1 AND item=$2",[input.code,input.id,updated]);
    await client.query("COMMIT");
    return staff ? {cases:await list(client)} : guestView(updated);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally { client.release(); }
}

export function perfumerRoutes(app,db,authorize) {
  app.get("/perfumer",{onRequest:authorize},()=>list(db));
  app.post("/perfumer",{onRequest:authorize},(req,reply)=>change(req,reply,db,req.staff));
}
export function sampleRoutes(app,db) {
  app.get("/my-samples",req=>list(db,req.guest));
  app.post("/my-samples",(req,reply)=>change(req,reply,db,null));
}
