// Run with the demo SSR build against the disposable CI database.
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
const server=spawn(process.execPath,["server/index.mjs"],{stdio:"inherit",env:{...process.env,
  HOST:"127.0.0.1",PORT:String(port),SITE_URL:site,DATABASE_URL:process.env.TEST_DATABASE_URL,
  COOKIE_SECRET:randomUUID(),INVENTORY_TOKEN:owner,CHECKOUT_MODE:"demo",STORAGE_DRIVER:"local"}});
try {
  for(let i=0;i<60;i++){
    if(await fetch(site+"/health/ready").then(r=>r.ok).catch(()=>false)) break;
    await delay(200);
  }
  const page=await browser.newPage({viewport:{width:320,height:680},bypassCSP:true});
  page.setDefaultTimeout(7500);
  const errors=[];
  page.on("pageerror",err=>errors.push(err.message));
  async function audit() {
    await page.addScriptTag({path:"node_modules/axe-core/axe.min.js"});
    const issues=await page.evaluate(async()=>{
      await document.fonts.ready;
      const result=await window.axe.run({runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"]}});
      return [document.documentElement.scrollWidth>innerWidth,...result.violations.map(v=>[v.id,v.nodes[0].target])];
    });
    assert.deepEqual(issues,[false]);
  }
  const thread=site+"/forum/greenley";
  await page.goto(thread);
  await page.getByText("ورود برای نوشتن برداشت").click();
  await page.locator(".member-row button").click();
  await page.fill("[name=username]","user"+randomUUID().slice(0,8));
  const password=randomUUID();
  await page.fill("[name=password]",password);
  await page.click(".member-panel .btn");
  await page.waitForURL(thread);
  const body="رایحه سبز و خنک "+randomUUID();
  await page.fill(".forum-form textarea",body);
  await page.click(".forum-form button");
  await page.getByText("برداشت من · در انتظار بررسی").waitFor();
  assert(!(await (await fetch(thread)).text()).includes(body));
  await audit();
  await page.goto(site+"/inventory/moderation");
  await page.fill(".stock-login input",owner);
  await page.click(".stock-login button");
  const post=page.locator(".review-panel article").filter({hasText:body});
  await post.waitFor();
  await audit();
  await post.getByText("انتشار",{exact:true}).click();
  await page.getByText("برداشت منتشر شد.").waitFor();
  assert((await (await fetch(thread)).text()).includes(body));
  await page.click(".workshop-trigger");
  await page.click('.workshop-drawer a[href="/inventory/settings"]');
  const marker="کارگاه "+randomUUID();
  await page.locator(".shop-editor textarea").first().fill(marker);
  await page.click(".shop-editor .confirm-trigger");
  await page.click(".shop-editor .confirm-box .btn");
  await page.getByText("اطلاعات و تعرفه‌ها ذخیره شد.").waitFor();
  assert((await (await fetch(site+"/policies")).text()).includes(marker));
  await page.goto(site+"/account");
  await page.getByText("تغییر رمز و خروج از دستگاه‌های دیگر",{exact:true}).click();
  await page.fill("[name=current]",password);
  const next=randomUUID();
  await page.fill("[name=password]",next);
  await page.fill("[name=repeat]",next);
  await page.click("details .btn");
  await page.getByText(/رمز تغییر کرد/).waitFor();
  await audit();
  const api=async(path,data)=>{
    const res=await page.request.post(site+"/api/"+path,{data,headers:{"X-Atraneh":"store"}});
    assert(res.ok(),await res.text());
    return res.json();
  };
  const quote=await api("quotes",{items:[{id:"tea-2",qty:1}],pickup:true});
  const order=await api("demo-orders",{quoteId:quote.id});
  await page.goto(site+"/orders");
  await page.fill(".history-tools input","999999999");
  assert.equal(await page.locator(".cart-receipt").count(),0);
  await page.fill(".history-tools input",order.code.toLocaleString("fa-IR",{useGrouping:false}));
  await page.locator(".cart-receipt").waitFor();
  await page.selectOption(".history-tools select",{index:1});
  await audit();
  await page.goto(site+"/requests");
  await page.selectOption(".case-layout form label:first-of-type select","bulk");
  await page.fill("input[name=qty]","2000");
  await page.fill("input[name=date]","2099-01-01");
  await page.fill(".case-layout textarea","سفارش عمده");
  await page.click(".case-layout form .btn");
  await page.locator(".case-message").first().waitFor();
  await audit();
  await page.goto(site+"/inventory/service");
  await page.fill(".stock-login input",owner);
  await page.click(".stock-login button");
  await page.locator(".case-list button").first().click();
  await page.locator(".case-plan").waitFor();
  await page.selectOption(".case-layout article select","quote");
  await page.fill("input[name=price]","5000000");
  await page.fill("input[name=date]","2099-01-01");
  await page.fill(".case-layout textarea","پیشنهاد کارگاه");
  await page.click(".case-layout form .btn");
  await page.getByText("پیشنهاد کارگاه",{exact:true}).first().waitFor();
  await audit();
  await page.goto(site+"/requests");
  await page.locator(".case-list button").first().click();
  await page.selectOption(".case-layout article select","accept");
  await page.fill(".case-layout textarea","موافقم");
  await page.click(".case-layout form .btn");
  await page.getByText("موافقم",{exact:true}).waitFor();
  await page.click(".service summary");
  await page.locator(".service details button").click();
  await page.locator(".service details button").waitFor({state:"detached"});
  await page.goto(site+"/account");
  await page.getByText(/امنیت حساب،/).click();
  await page.locator("details").filter({hasText:"نشست‌های فعال"}).locator("input").fill(next);
  await page.getByText("ساخت کد بازیابی",{exact:true}).click();
  await page.getByText(/فقط همین بار/).waitFor();
  const product=await fetch(site+"/product/tea",{headers:{"accept-encoding":"gzip"}});
  assert.equal(product.headers.get("content-encoding"),"gzip");
  assert.match(await product.text(),/BreadcrumbList/);
  assert.deepEqual(errors,[]);
  console.log("Connected registration, moderation, password, orders, requests, wholesale quotes, notices, recovery and compressed SSR passed");
} finally {
  server.kill();
  await browser.close();
}
