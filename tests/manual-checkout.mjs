// Run after VITE_CHECKOUT_MODE=manual npm run build:store against a disposable test DB.
import pg from "pg";
import {fields} from "../src/address.js";
import {chromium} from "playwright";
import {spawn} from "node:child_process";
import {randomUUID} from "node:crypto";
import {setTimeout as delay} from "node:timers/promises";
import assert from "node:assert/strict";
import {createServer} from "node:net";

assert(process.env.TEST_DATABASE_URL);
const socket=createServer();
await new Promise(resolve=>socket.listen(0,"127.0.0.1",resolve));
const port=socket.address().port;
await new Promise(resolve=>socket.close(resolve));
const site="http://127.0.0.1:"+port;
const owner=randomUUID();
const browser=await chromium.launch({executablePath:process.env.CHROME||"/usr/bin/chromium",args:["--no-sandbox"]});
const schema="manual_"+randomUUID().replaceAll("-","");
const url=new URL(process.env.TEST_DATABASE_URL);
const db=new pg.Pool({connectionString:url.href});
await db.query("CREATE SCHEMA "+schema);
url.searchParams.set("options","-c search_path="+schema);
const server=spawn(process.execPath,["server/index.mjs"],{stdio:"inherit",env:{...process.env,
  HOST:"127.0.0.1",PORT:String(port),SITE_URL:site,DATABASE_URL:url.href,
  COOKIE_SECRET:randomUUID(),INVENTORY_TOKEN:owner,CHECKOUT_MODE:"manual",
  TRANSFER_INSTRUCTIONS:"Local test only",SHIPPING_TOMAN:'{"*":65000,"شیراز":25000}' ,STORAGE_DRIVER:"local"}});
try {
  for(let i=0;i<60;i++){
    if(await fetch(site+"/health/ready").then(r=>r.ok).catch(()=>false)) break;
    await delay(200);
  }
  const page=await browser.newPage({viewport:{width:320,height:680},bypassCSP:true});
  page.setDefaultTimeout(7500);
  const errors=[];
  page.on("pageerror",err=>errors.push(err.message));
  async function staff(path,data) {
    const res=await page.request.post(site+"/api/"+path,{headers:{authorization:"Bearer "+owner},data});
    assert.ok(res.ok(),await res.text());
  }
  await staff("inventory",{sku:"tea-2",revision:0,delta:5,threshold:2,reason:"browser test"});
  await page.goto(site+"/product/tea?size=2");
  await page.click(".buy button");
  await page.click(".cart-summary .btn");
  for(const field of fields) await page.fill("#cart-"+field.name,field.example);
  await page.click(".cart-summary .btn");
  await page.locator(".payment .order-review").first().waitFor();
  const review=await page.innerText(".payment");
  assert.match(review,/شیراز/);
  assert.match(review,/۲۵٬۰۰۰/);
  await page.click(".payment .btn");
  const reference="TEST12345";
  await page.fill(".transfer input",reference);
  await page.click(".transfer .btn");
  await page.getByText(/کد پیگیری ثبت شد/).first().waitFor();
  const [order]=await (await page.request.get(site+"/api/orders")).json();
  assert.equal(order.payment,"review");
  assert.equal(order.fee,25000);
  await staff("payments",{action:"approve",code:order.code,reference,amountIrr:order.total*10});
  await page.reload();
  await page.locator(".order-path").first().waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  console.log("Manual checkout, regional postage, payment review and receipt passed");
} finally {
  server.kill();
  await browser.close();
  await db.query("DROP SCHEMA "+schema+" CASCADE");
  await db.end();
}
