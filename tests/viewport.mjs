// Run after npm run offline with node tests/viewport.mjs.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { readFile } from "node:fs/promises";

const body = await readFile("Atraneh.html");
const browser = await chromium.launch({executablePath:process.env.CHROME || "/usr/bin/chromium",args:["--no-sandbox"]});
try {
  const page = await browser.newPage();
  await page.route("http://store.test/",route=>route.fulfill({body,contentType:"text/html"}));
  for (const [width,height] of [[1500,828],[844,390],[1366,820],[1280,720],[1024,768],[390,844],[320,650],[1440,900]]) {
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
      const vertical=await page.locator(".brief-rail ol").isVisible();
      const horizontal=await page.locator(".brief-progress").isVisible();
      assert.notEqual(vertical,horizontal,label+" one progress indicator");
      assert(button.y>=0 && button.y+button.height<=height+1,label+" navigation");
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label+" overflow");
      assert(box.y+box.height<=height+1,label+" form");
      const pane = page.locator(".brief-scroll");
      const track = page.locator(".brief-track");
      assert.equal(await pane.evaluate(el=>el.scrollTop),0,label+" starts at top");
      if(step===1) {
        await track.waitFor({state:"visible",timeout:2000});
        const rail=await track.boundingBox();
        await page.mouse.move(rail.x+rail.width/2,rail.y+5);
        await page.mouse.down();
        await page.mouse.move(rail.x+rail.width/2,rail.y+rail.height);
        await page.mouse.up();
        assert(await pane.evaluate(el=>el.scrollTop>0),label+" draggable scrollbar");
      }
      await pane.evaluate(el=>el.scrollTop=el.scrollHeight);
      const end=await page.locator(".brief-content > :last-child").boundingBox();
      const footer=await page.locator(".brief-actions").boundingBox();
      assert(end.y+end.height<=footer.y+1,label+" last field visible");
      assert.equal((await next.boundingBox()).y,button.y,label+" fixed footer");
      await pane.evaluate(el=>el.scrollTop=0);
      for(const field of await page.locator(".brief-field:has(input[type=radio])").all())
        await field.locator("label").first().click();
      if(step<4) await next.click();
    }
    console.log("Questionnaire passed",width,height);
  }
} finally {await browser.close();}
