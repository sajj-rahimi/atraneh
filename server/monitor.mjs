import {randomUUID} from "node:crypto";

const safeCodes=new Set([
  "invalid_ticket","stale_ticket","return_exists","active_records","account_changed",
  "duplicate_reference","expired","forbidden","insufficient","invalid_balance","invalid_brief",
  "invalid_coupon","invalid_product","invalid_purchase","invalid_recipient","invalid_reference",
  "invalid_transition","out_of_stock","price_changed","stale","stale_payment","too_many_holds",
  "unchanged","unknown_quote","unknown_sample","unknown_sku"
]);

export function monitor(app,{now=Date.now,log=record=>console.error(JSON.stringify(record))}={}) {
  let requests=0,errors=0;
  const incidents=[],minutes=new Map(),latencies=[];
  const minute=()=>Math.floor(now()/60000);
  function prune() {
    const cutoff=minute()-14;
    for(const m of minutes.keys()) if(m<cutoff) minutes.delete(m);
    while(latencies.length && latencies[0].minute<cutoff) latencies.shift();
  }
  app.decorateRequest("reference",null);
  app.addHook("onRequest",async(req,reply)=>{
    req.reference=randomUUID();
    reply.header("X-Request-Id",req.reference);
  });
  app.setErrorHandler((error,req,reply)=>{
    const status=error.statusCode;
    if(Number.isInteger(status) && status>=400 && status<500) {
      return reply.code(status).send({message:safeCodes.has(error.message)?error.message:"invalid_input"});
    }
    const unavailable=["ECONNREFUSED","ETIMEDOUT","57P01","57P03","53300"].includes(error.code);
    reply.code(unavailable?503:500).header("Cache-Control","no-store");
    if(unavailable) reply.header("Retry-After","30");
    if(req.method==="GET" && req.routeOptions.url==="/*" && req.headers.accept?.includes("text/html")) {
      return reply.type("text/html").send(`<!doctype html><html dir="rtl" lang="fa"><meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1"><title>اختلال موقت | عطرانه</title>
        <body style="background:#e9f3ef;color:#164237;font:18px/2 system-ui;padding:10vh 7vw">
        <main style="margin:auto;max-width:34rem;background:#ffffffb0;padding:2rem;border-radius:12px">
        <b>ATRANEH</b><h1 style="font-size:1.4em">فروشگاه موقتاً در دسترس نیست</h1>
        <p>کمی بعد دوباره تلاش کن. اگر مشکل ادامه داشت این کد را به پشتیبانی بده.</p>
        <p dir="ltr" style="overflow-wrap:anywhere">${req.reference}</p>
        <a href="" style="color:inherit">تلاش دوباره</a></main></body></html>`);
    }
    return reply.send({message:unavailable?"unavailable":"internal_error",reference:req.reference});
  });
  app.addHook("onResponse",async(req,reply)=>{
    const route=req.routeOptions.url||"unmatched";
    if(route.startsWith("/health/")) return;
    prune();
    const key=minute(),status=reply.statusCode;
    const bucket=minutes.get(key)||{requests:0,errors:0,limited:0,slow:0};
    requests++;
    bucket.requests++;
    const ms=Math.round(reply.elapsedTime);
    if(ms>=1000) bucket.slow++;
    if(status===429) bucket.limited++;
    if(status>=500) {
      errors++;
      bucket.errors++;
      const record={at:now(),reference:req.reference,route,method:req.method,status,ms};
      incidents.unshift(record);
      if(incidents.length>20) incidents.pop();
      log({event:"request_failed",...record});
    }
    minutes.set(key,bucket);
    latencies.push({minute:key,ms});
    if(latencies.length>512) latencies.shift();
  });
  return ()=>{
    prune();
    const recent={requests:0,errors:0,limited:0,slow:0};
    for(const b of minutes.values()) for(const field of Object.keys(recent)) recent[field]+=b[field];
    const times=latencies.map(l=>l.ms).sort((a,b)=>a-b);
    recent.p95=times.length?times[Math.ceil(times.length*.95)-1]:null;
    recent.samples=times.length;
    return {requests,errors,recent,incidents:[...incidents]};
  };
}
