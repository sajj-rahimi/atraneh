import {test} from "node:test";
import assert from "node:assert/strict";
import Fastify from "fastify";
import {monitor} from "../server/monitor.mjs";
import {StoreError,explain} from "../src/api.js";

test("redacted incidents correlate with customers and age out of the recent counters",async t=>{
  let now=60000;
  const logs=[];
  const app=Fastify();
  t.after(()=>app.close());
  const read=monitor(app,{now:()=>now,log:e=>logs.push(e)});
  app.post("/api/order/:id",async()=>{throw Error("private-body");});
  app.get("/health/ready",async(_,r)=>r.code(503).send({ok:false}));
  app.get("/limited",async(_,r)=>r.code(429).send({}));
  app.get("/*",async()=>{throw Object.assign(Error("private-body"),{code:"ECONNREFUSED"});});
  await app.inject("/health/ready");
  await app.inject("/limited");
  const reply=await app.inject({method:"POST",url:"/api/order/private-id?name=private-name",payload:{text:"private-body"},headers:{"x-request-id":"private-input",authorization:"private-token"}});
  assert.equal(reply.statusCode,500);
  assert.equal(reply.json().reference,reply.headers["x-request-id"]);
  assert.equal(logs[0].reference,reply.json().reference);
  assert.equal(read().incidents[0].route,"/api/order/:id");
  assert.equal(read().recent.limited,1);
  assert.equal(read().requests,2);
  const html=await app.inject({url:"/shop",headers:{accept:"text/html"}});
  assert.equal(html.statusCode,503);
  assert.ok(html.body.includes(html.headers["x-request-id"]));
  assert.doesNotMatch(JSON.stringify([read(),logs,html.body,reply.body]),/private-/);
  for(let i=0;i<21;i++) await app.inject("/shop");
  assert.equal(read().incidents.length,20);
  now+=15*60000;
  assert.equal(read().recent.requests,0);
  assert.equal(read().recent.p95,null);
  assert.equal(read().errors,23);
});
test("order failures preserve uncertainty and suppress untrusted response details",()=>{
  const ref="88db3213-c57a-4430-9051-b1f13d781300";
  const message=explain(new StoreError("internal_error",500,ref),{},undefined,true);
  assert.ok(message.includes(ref));
  assert.match(message,/سفارش‌های من/);
  assert.doesNotMatch(explain(new StoreError("private-text",500,"private-input")),/private/);
  assert.equal(explain(new StoreError("expired",409),{expired:"known"}),"known");
});

test("a timed-out checkout is never replayed, and known validation errors keep their guidance", async t=>{
  const {requestJson}=await import("../src/api.js");
  const {ordersApi}=await import("../src/orders.js");
  const ref="88db3213-c57a-4430-9051-b1f13d781300";
  const fake=t.mock.method(globalThis,"fetch",async(_,options)=>new Promise((_,reject)=>{
    options.signal.addEventListener("abort",()=>reject(new Error("timed out")));
  }));
  await assert.rejects(requestJson("/api/orders",{method:"POST"},5),{message:"timeout"});
  assert.equal(fake.mock.callCount(),1);
  fake.mock.mockImplementation(async()=>new Response("not JSON",{status:503,headers:{"x-request-id":ref}}));
  await assert.rejects(ordersApi("orders",{}),error=>error.message.includes(ref) && error.message.includes("سفارش‌های من"));
  assert.equal(fake.mock.callCount(),2);
  fake.mock.mockImplementation(async()=>Response.json({message:"out_of_stock"},{status:409,headers:{"x-request-id":ref}}));
  await assert.rejects(ordersApi("quotes",{}),error=>!error.message.includes(ref) && error.message.includes("موجودی"));
});
