import {minuteLimit} from "./limits.mjs";
import {tones} from "../src/tones.js";

export async function initializeForum(db) {
  await db.query(`
    CREATE TABLE IF NOT EXISTS scent_posts (
      id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      author uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      fragrance text NOT NULL, name text NOT NULL, tone text NOT NULL, body text NOT NULL,
      created timestamptz NOT NULL DEFAULT now(),
      state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','published','hidden')),
      revision integer NOT NULL DEFAULT 0, reviewer text, reviewed timestamptz
    );
    ALTER TABLE scent_posts ADD COLUMN IF NOT EXISTS flagged boolean NOT NULL DEFAULT false;
    CREATE INDEX IF NOT EXISTS scent_thread ON scent_posts(fragrance,state,id DESC);
    CREATE INDEX IF NOT EXISTS scent_queue ON scent_posts(state,id);
    CREATE INDEX IF NOT EXISTS scent_author ON scent_posts(author,id DESC);
  `);
}

export async function published(db,fragrance,before=null) {
  const {rows}=await db.query(`SELECT id,fragrance,name,tone,body,created FROM scent_posts
    WHERE fragrance=$1 AND state='published' AND ($2::integer IS NULL OR id<$2)
    ORDER BY id DESC LIMIT 20`,[fragrance,before]);
  return rows;
}

export function discussionRoutes(app,db) {
  const allow=minuteLimit(5);
  app.get("/discussion/:fragrance",async(req,reply)=>{
    const before=Number(req.query.before);
    if(!Number.isInteger(before)||before<1||before>2147483647) return reply.code(400).send({message:"invalid_post"});
    return published(db,req.params.fragrance,before);
  });
  app.get("/my-discussions",async req=>{
    if(!req.member) return {guest:true};
    const {rows}=await db.query(`SELECT id,fragrance,CASE WHEN state<>'published' THEN body END AS body,state,created FROM scent_posts
      WHERE author=$1 AND ($2::text IS NULL OR fragrance=$2) ORDER BY id DESC`,[req.member,req.query.fragrance||null]);
    return {posts:rows};
  });
  app.post("/discussion/action",async(req,reply)=>{
    if(!req.member) return reply.code(401).send({message:"account_changed"});
    if(!allow(req.ip,reply)) return reply;
    const {id,action}=req.body||{};
    if(!Number.isInteger(id)||id<1||id>2147483647||!["remove","report"].includes(action))
      return reply.code(400).send({message:"invalid_post"});
    const result=await db.query(action==="remove"?
      "DELETE FROM scent_posts WHERE id=$1 AND author=$2":
      "UPDATE scent_posts SET flagged=true,revision=revision+1 WHERE id=$1 AND author<>$2 AND state='published' AND NOT flagged",
      [id,req.member]);
    if(action==="remove"&&!result.rowCount) return reply.code(404).send({message:"invalid_post"});
    return {ok:true};
  });
  app.post("/discussion",async(req,reply)=>{
    if(!req.member) return reply.code(401).send({message:"account_changed"});
    if(!allow(req.ip,reply)) return reply;
    const {fragrance,name,tone,body}=req.body||{};
    if (![fragrance,name,tone,body].every(v=>typeof v==="string"&&!v.includes("\0")) ||
      !body.trim() || body.length>1200 || name.length>40 || (tone&&!tones.includes(tone)) ||
      (fragrance!=="greenley" && !(await db.query("SELECT 1 FROM demo_products WHERE id=$1",[fragrance])).rowCount))
      return reply.code(400).send({message:"invalid_post"});
    const {rows}=await db.query(`INSERT INTO scent_posts(author,fragrance,name,tone,body)
      VALUES($1,$2,$3,$4,$5) RETURNING id,fragrance,body,state,created`,
      [req.member,fragrance,name.trim()||"ناشناس",tone,body.trim()]);
    return rows[0];
  });
}

export function moderationRoutes(app,db,authorize) {
  const states=["pending","published","hidden","reported"];
  app.get("/moderation",{onRequest:authorize},async(req,reply)=>{
    const {state="pending",after="0"}=req.query;
    if(!states.includes(state)||!/^\d{1,9}$/.test(after)) return reply.code(400).send({message:"invalid_post"});
    const {rows}=await db.query(`SELECT id,fragrance,name,tone,body,created,state,revision,reviewer,reviewed,flagged
      FROM scent_posts WHERE (state=$1 OR ($1='reported' AND flagged)) AND id>$2 ORDER BY id LIMIT 30`,[state,after]);
    return rows;
  });
  app.post("/moderation",{onRequest:authorize},async(req,reply)=>{
    const {id,revision,state}=req.body||{};
    if(!Number.isInteger(id)||id<1||id>2147483647||!Number.isInteger(revision)||revision<0||revision>2147483647||!["published","hidden"].includes(state))
      return reply.code(400).send({message:"invalid_post"});
    const result=await db.query(`UPDATE scent_posts SET state=$1,flagged=false,reviewer=$2,reviewed=now(),revision=revision+1
      WHERE id=$3 AND revision=$4 AND (state<>$1 OR flagged)`,[state,req.staff.name,id,revision]);
    if(!result.rowCount) return reply.code(409).send({message:"stale_review"});
    return {ok:true};
  });
}
