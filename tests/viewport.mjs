// Run after npm run offline with node tests/viewport.mjs.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { readFile } from "node:fs/promises";

const body = await readFile("Atraneh.html");
const browser = await chromium.launch({executablePath:process.env.CHROME || "/usr/bin/chromium",args:["--no-sandbox"]});
try {
  const page = await browser.newPage();
  await page.route("http://store.test/",route=>route.fulfill({body,contentType:"text/html"}));
  for (const [width,height] of [[1366,820],[1280,720],[1024,768],[390,844],[320,650],[1440,900]]) {
    await page.setViewportSize({width,height});
    await page.goto("http://store.test/#/quiz");
    await page.reload();
    await page.waitForSelector(".brief-actions");
    await page.evaluate(()=>document.fonts.ready);
    for(let step=1;step<=4;step++) {
      assert.equal(await page.locator(".brief-rail li").nth(step-1).getAttribute("aria-current"),"step");
      const box = await page.locator(".brief-layout").boundingBox();
      const next = page.locator(".brief-actions .btn");
      const button = await next.boundingBox();
      const label = width+"×"+height+" step "+step;
      assert(button.y>=0 && button.y+button.height<=height+1,label+" navigation");
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label+" overflow");
      if(width>=1024) assert(box.y+box.height<=height+1,label+" form");
      for(const field of await page.locator(".brief-field:has(input[type=radio])").all())
        await field.locator("label").first().click();
      if(step<4) await next.click();
    }
    console.log("Questionnaire passed",width,height);
  }
} finally {await browser.close();}
