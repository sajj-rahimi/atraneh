import {financials,financeEntry} from "../src/financials.js";

async function summary(client) {
  const {rows:orders}=await client.query(`SELECT o.code,o.created,o.receipt->'items' AS items,
    o.receipt->'returned' AS returned,o.receipt->'stage' AS stage,o.receipt->>'payment' AS payment,o.receipt->'total' AS total,
    max(e.created) FILTER (WHERE state='paid') AS "paidAt",
    max(e.created) FILTER (WHERE state='refunded') AS "refundedAt"
    FROM demo_orders o LEFT JOIN payment_events e USING(code) GROUP BY o.code`);
  const {rows:purchases}=await client.query("SELECT supplier,unit_cost,delta FROM demo_movements WHERE supplier IS NOT NULL");
  const {rows:batches}=await client.query("SELECT * FROM demo_batches");
  const events=async table=>(await client.query("SELECT details FROM "+table+" ORDER BY id DESC")).rows.map(r=>r.details);
  return financials({orders,purchases,batches,ledger:await events("atelier_movements"),entries:await events("finance_entries")});
}

export function financeRoutes(app,db,authorize) {
  app.route({url:"/finance",method:["GET","POST"],onRequest:authorize,async handler(req,reply){
    const client=await db.connect();
    try {
      const write=req.method==="POST";
      await client.query(write?"BEGIN":"BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
      if(write) {
        await client.query("LOCK TABLE finance_entries IN SHARE ROW EXCLUSIVE MODE");
        const entry=financeEntry(await summary(client),req.body,req.staff.name);
        if(!entry) {
          await client.query("ROLLBACK");
          return reply.code(409).send({message:"invalid_finance"});
        }
        await client.query("INSERT INTO finance_entries(details) VALUES($1)",[entry]);
      }
      const finance=await summary(client);
      await client.query("COMMIT");
      return {finance};
    } catch(error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {client.release();}
  }});
}
