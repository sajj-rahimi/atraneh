import { validCampaign, validCode, discountFor } from "../src/discounts.js";

export async function initializeCampaigns(db) {
  await db.query(`CREATE TABLE IF NOT EXISTS demo_campaigns (
    code text PRIMARY KEY, kind text NOT NULL, amount integer NOT NULL,
    minimum integer NOT NULL, quota integer NOT NULL, used integer NOT NULL DEFAULT 0,
    expires bigint NOT NULL, active boolean NOT NULL DEFAULT true,
    CHECK (used >= 0 AND used <= quota)
  )`);
}

export function campaignRoutes(app, db, authorize) {
  const list = async () => (await db.query("SELECT * FROM demo_campaigns ORDER BY expires DESC, code")).rows;
  app.get("/campaigns", {onRequest:authorize}, list);
  app.post("/campaigns", {onRequest:authorize}, async (req,reply) => {
    const change = req.body || {};
    const {code,kind,amount,minimum,days,quota,active} = change;
    if (typeof code === "string" && validCode.test(code) && typeof active === "boolean") {
      const result = await db.query("UPDATE demo_campaigns SET active=$2 WHERE code=$1 AND active<>$2",[code,active]);
      if (!result.rowCount) return reply.code(409).send({message:"stale"});
    } else {
      if (!validCampaign(change)) return reply.code(400).send({message:"invalid_campaign"});
      const result = await db.query(`INSERT INTO demo_campaigns(code,kind,amount,minimum,quota,expires)
        VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING`,[code,kind,amount,minimum,quota,Date.now()+days*86400000]);
      if (!result.rowCount) return reply.code(409).send({message:"duplicate_campaign"});
    }
    return {campaigns:await list()};
  });
}

export async function applyCoupon(db, receipt, code, redeem = false) {
  if (!code) return;
  const {rows:[campaign]} = await db.query("SELECT * FROM demo_campaigns WHERE code=$1" + (redeem ? " FOR UPDATE" : ""),[code]);
  const discount = discountFor(campaign, receipt.total - receipt.fee);
  if (!discount) throw Object.assign(new Error("invalid_coupon"), {statusCode:409});
  if (redeem) await db.query("UPDATE demo_campaigns SET used=used+1 WHERE code=$1",[code]);
  Object.assign(receipt,{coupon:code,discount,total:receipt.total-discount});
}
