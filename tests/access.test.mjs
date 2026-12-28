import test from "node:test";
import assert from "node:assert/strict";
import Fastify from "fastify";
import { staffAuth } from "../server/staff.mjs";
import { apiLimits } from "../server/limits.mjs";

test("staff sessions preserve roles, expire, and cannot be renewed with a session",async t=>{
  const app = Fastify();
  t.after(()=>app.close());
  let time = 0;
  const key = "x".repeat(32);
  const events = [];
  const authorize = staffAuth(app,{query:async (_,params)=>events.push(params)},null,
    [{role:"perfumer",name:"Test",token:key}],()=>time);
  app.get("/staff",{onRequest:authorize},async req=>req.staff);
  const send = (url,authorization,method="POST")=>app.inject({method,url,headers:{authorization}});
  const login = async ()=>"Session "+(await send("/session","Bearer "+key)).json().token;
  const first = await login();
  assert.equal((await send("/staff",first,"GET")).json().role,"perfumer");
  assert.equal((await send("/activity",first,"GET")).statusCode,403);
  assert.equal((await send("/session",first)).statusCode,401);
  assert.equal((await send("/logout",first)).statusCode,200);
  assert.equal((await send("/staff",first,"GET")).statusCode,401);
  const second = await login();
  time += 1800000;
  assert.equal((await send("/staff",second,"GET")).statusCode,401);
  assert.deepEqual(events.map(e=>e[2]),["session","logout","session"]);
  for(let i=0;i<7;i++) assert.equal((await send("/session","Bearer wrong")).statusCode,401);
  const limited = await send("/session","Bearer "+key);
  assert.equal(limited.statusCode,429);
  assert.equal(limited.headers["retry-after"],"60");
  time += 60000;
  assert.equal((await send("/session","Bearer "+key)).statusCode,200);
});

test("API writes are limited independently of reads, other clients and probes",async t=>{
  const app = Fastify();
  t.after(()=>app.close());
  apiLimits(app);
  app.post("/api/example",async ()=>true);
  app.get("/api/example",async ()=>true);
  app.get("/health/live",async ()=>true);
  const post = remoteAddress=>app.inject({method:"POST",url:"/api/example",remoteAddress});
  for(let i=0;i<60;i++) assert.equal((await post("192.0.2.1")).statusCode,200);
  assert.equal((await post("192.0.2.1")).statusCode,429);
  assert.equal((await post("192.0.2.2")).statusCode,200);
  for (const url of ["/api/example","/health/live"])
    assert.equal((await app.inject({url,remoteAddress:"192.0.2.1"})).statusCode,200);
});
