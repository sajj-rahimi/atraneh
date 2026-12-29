import {chromium} from "playwright";
import assert from "node:assert/strict";
import {preview} from "vite";
const server=await preview({preview:{host:"127.0.0.1",port:4291,open:false}});
const browser=await chromium.launch({executablePath:process.env.CHROME||"/usr/bin/chromium",args:["--no-sandbox"]});
try {
  const page=await browser.newPage({viewport:{width:320,height:680}});
  page.setDefaultTimeout(7500);
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  const go=route=>page.goto(server.resolvedUrls.local[0]+"#/"+route);
  await go("requests");
  await page.fill(".case-layout textarea","پیام مشتری");
  await page.click(".case-layout form .btn");
  await page.getByText("پیام مشتری",{exact:true}).waitFor();
  await go("inventory/service");
  await page.click(".case-list button");
  await page.fill(".case-layout textarea","پاسخ آزمایشی");
  await page.click(".case-layout form .btn");
  await page.getByText("پاسخ آزمایشی",{exact:true}).waitFor();
  await go("requests");
  await page.reload();
  await page.click(".case-list button");
  await page.getByText("پاسخ آزمایشی",{exact:true}).waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  console.log("Static customer and workshop conversation persisted across reload");
} finally {
  await browser.close();
  await server.close();
}
