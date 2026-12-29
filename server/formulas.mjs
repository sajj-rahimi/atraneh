import {production,record} from "./production.mjs";
import {randomUUID} from "node:crypto";
import {libraryEntry} from "../src/formulas.js";

export async function initializeLibrary(db) {
  await db.query(`
    CREATE TABLE IF NOT EXISTS atelier_movements(id bigserial PRIMARY KEY,details jsonb NOT NULL);
    CREATE UNIQUE INDEX IF NOT EXISTS atelier_job ON atelier_movements ((details->>'job'));
    CREATE TABLE IF NOT EXISTS atelier_library(
      id uuid PRIMARY KEY, kind text NOT NULL CHECK(kind IN ('ingredient','formula')),
      created timestamptz NOT NULL DEFAULT now(), details jsonb NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS atelier_lot ON atelier_library
      ((details->>'name'),(details->>'lot')) WHERE kind='ingredient';
    CREATE UNIQUE INDEX IF NOT EXISTS atelier_version ON atelier_library
      ((details->>'name'),(details->>'version')) WHERE kind='formula';
    CREATE UNIQUE INDEX IF NOT EXISTS studio_final_code ON demo_studio
      ((details->>'finalCode')) WHERE details ? 'finalCode';
  `);
}
export async function library(db) {
  const {rows}=await db.query("SELECT * FROM atelier_library ORDER BY created DESC,id");
  const result={ingredients:[],formulas:[]};
  for(const {id,kind,created,details} of rows)
    result[kind+"s"].push({...details,id,created:created.getTime()});
  return result;
}

export function libraryRoutes(app,db,authorize) {
  app.get("/formulas",{onRequest:authorize},async req=>{
    if(req.query.view!=="production") return library(db);
    const client=await db.connect();
    try {
      await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
      const data=await library(client);
      const view=await production(client,data);
      await client.query("COMMIT");
      return {library:data,production:view};
    } catch(error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {client.release();}
  });
  app.post("/formulas",{onRequest:authorize},async(req,reply)=>{
    if(req.body?.movement) return record(db,library,req.body.movement,req.staff.name,reply);
    const entry=libraryEntry(await library(db),req.body,req.staff.name);
    if(!entry) return reply.code(400).send({message:"invalid_formula"});
    const result=await db.query("INSERT INTO atelier_library(id,kind,details) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",
      [randomUUID(),req.body.kind,entry]);
    if(!result.rowCount) return reply.code(409).send({message:"duplicate_formula"});
    return {library:await library(db)};
  });
}

export async function ownsSelection(db,guest,code) {
  const result=await db.query(`SELECT 1 FROM demo_studio s JOIN demo_orders o USING(code)
    WHERE s.details->>'finalCode'=$1 AND o.guest=$2 AND COALESCE(o.receipt->>'stage','0')<>'-1'
      AND COALESCE(o.receipt->>'payment','paid')='paid'`,[code,guest]);
  return result.rowCount===1;
}
