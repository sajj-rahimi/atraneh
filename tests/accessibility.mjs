import {chromium} from "playwright";
import {readFile} from "node:fs/promises";
import assert from "node:assert/strict";
const browser=await chromium.launch({executablePath:process.env.CHROME||"/usr/bin/chromium",args:["--no-sandbox"]});
const body=await readFile("Atraneh.html");
const findings=[];
try {
  const page=await browser.newPage({reducedMotion:"reduce"});
  await page.route("http://store.test/",r=>r.fulfill({body,contentType:"text/html"}));
  await page.goto("http://store.test/");
  await page.addScriptTag({path:"node_modules/axe-core/axe.min.js"});
  await page.waitForSelector(".skip-main",{state:"attached"});
  await page.keyboard.press("Tab");
  assert(await page.locator(".skip-main").evaluate(el=>document.activeElement===el));
  await page.keyboard.press("Enter");
  assert(await page.locator("main").evaluate(el=>document.activeElement===el));
  for(const width of [320,390,768,1440]) {
    await page.setViewportSize({width,height:width===320?640:860});
    for(const route of ["policies","inventory/settings","requests","inventory/service","account","orders","forum","forum/greenley","inventory/moderation","shop","product/tea","quiz","cart","discover","passport","support","inventory/dashboard",""]) {
      await page.goto("http://store.test/#/"+route);
      await page.waitForSelector("main");
      await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});
      if(route==="account" && width===390) {
        await page.locator(".burger").click();
        await page.keyboard.press("Escape");
        await page.waitForSelector("#quick-links",{state:"detached"});
        assert(await page.locator(".burger").evaluate(el=>document.activeElement===el));
      }
      const errors=await page.evaluate(async audit=>{
        const issues=[];
        if(document.documentElement.scrollWidth>innerWidth+1) issues.push("overflow");
        if(audit){
          const result=await window.axe.run({runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"]}});
          for(const rule of result.violations) issues.push(rule.id+" "+rule.nodes.slice(0,3).map(n=>n.target.join(" ")).join(", "));
        }
        return issues;
      },width===390||width===1440);
      if(errors.length) findings.push({width,route,errors});
    }
  }
  assert.deepEqual(findings,[]);
  console.log("Accessibility and layout checks passed");
} finally {await browser.close();}
