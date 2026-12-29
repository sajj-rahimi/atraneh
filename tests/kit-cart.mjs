import assert from "node:assert/strict";
import { chromium } from "playwright";
import { readFile } from "node:fs/promises";

const body=await readFile("Atraneh.html");
const browser=await chromium.launch({executablePath:process.env.CHROME||"/usr/bin/chromium",args:["--no-sandbox"]});
try {
  for(const width of [320,1440]) {
    const page=await browser.newPage({viewport:{width,height:800}});
    page.setDefaultTimeout(5000);
    await page.route("http://store.test/",r=>r.fulfill({body,contentType:"text/html"}));
    async function design(strength=0) {
      await page.goto("http://store.test/#/quiz");
      await page.waitForSelector(".brief-field");
      const next=()=>page.click(".brief-actions .btn");
      for(const field of await page.locator(".brief-field").all()) await field.locator("label").first().click();
      await next();
      await next();
      await page.locator("input[name=projection]").nth(strength).check();
      await next();
      await page.check(".brief-consent input");
      await next();
    }
    async function cart(count) {
      await page.waitForSelector(".cart-line");
      assert.equal(await page.locator(".cart-line").count(),count);
      assert.equal(await page.locator(".cart-qty span").first().innerText(),"۱");
      assert.match(await page.innerText(".cart-summary"),count===1?/۴۵۰٬۰۰۰/:/۹۰۰٬۰۰۰/);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    await design();
    await cart(1);
    await page.reload();
    await design();
    await page.click(".kit-choice .btn");
    await cart(1);
    await design(1);
    await page.click(".kit-replace");
    await cart(1);
    assert.equal(await page.evaluate(()=>sessionStorage.getItem("brief:kit-000")),"");
    await design(2);
    await page.getByText(/افزودن پک جداگانه/).click();
    await cart(2);
    assert.equal(new Set(await page.locator(".cart-line .kit-detail").allTextContents()).size,2);
    console.log("Kit repeat, replacement and separate purchase passed",width);
    await page.close();
  }
} finally {await browser.close();}
