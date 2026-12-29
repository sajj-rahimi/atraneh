import {cleanInfo,standardInfo} from "../src/shopInfo.js";

export async function initializeInfo(db) {
  await db.query("CREATE TABLE IF NOT EXISTS shop_info(singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton), details jsonb)");
  await db.query("INSERT INTO shop_info DEFAULT VALUES ON CONFLICT DO NOTHING");
}
export async function readInfo(db,config,lock=false) {
  const {rows:[row]}=await db.query("SELECT details FROM shop_info"+(lock?" FOR SHARE":""));
  return row.details||{...standardInfo,rates:config?.rates||standardInfo.rates};
}
export function infoRoutes(app,db,authorize,config) {
  app.get("/shop-info",()=>readInfo(db,config));
  app.post("/shop-info",{onRequest:authorize},async(req,reply)=>{
    const info=cleanInfo(req.body);
    if(!info) return reply.code(400).send({message:"invalid_info"});
    const result=await db.query(`UPDATE shop_info SET details=$1
      WHERE COALESCE((details->>'revision')::int,0)=$2 RETURNING details`,
      [{...info,revision:info.revision+1},info.revision]);
    if(!result.rowCount) return reply.code(409).send({message:"info_changed"});
    return result.rows[0].details;
  });
}
