import { createServer } from "node:http";
import { readFileSync } from "node:fs";
const server = createServer((req, res) => {
  res.setHeader("Content-Type", "text/html");
  res.end(readFileSync("Atraneh.html"));
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  await Promise.all(
    [390, 1440, 320, 768].map(async (width) => {
      let p = await browser.newPage({ viewport: { width, height: 900 } });
      p.setDefaultTimeout(12000);
      p.on("pageerror", (e) => console.error(e));
      const go = async (slug) => {
        await p.goto(
          "http://127.0.0.1:" + server.address().port + "/#/" + slug,
        );
        await p.waitForFunction((u) => location.hash === "#/" + u, slug);
        await p.waitForTimeout(120);
      };
      const click = async (s) => {
        await p.locator(s).first().click();
        await p.waitForTimeout(70);
      };
      const capture = async (n) => {
        await p.evaluate(() => document.fonts.ready);
        await p.evaluate(() =>
          document.getAnimations().forEach((a) => a.finish()),
        );
        if (
          await p.evaluate(
            () =>
              document.documentElement.scrollWidth > innerWidth ||
              [...document.images].some((i) => !i.naturalWidth),
          )
        )
          throw Error(n + width);
        if (width === 1440 || width === 390)
          await p.screenshot({
            path: "/tmp/" + n + width + ".png",
            fullPage: true,
          });
      };
      await go("");
      await capture("glass");
      await click('.hero a[href="#/discover"]');
      for (let step = 0; step < 5; step++) {
        await p.locator("main input[type=radio]").first().check();
        await click("main button[type=submit]");
      }
      await p.locator('main a[href^="#/product/"]').first().waitFor();
      await go("quiz");
      for (const field of await p.locator(".brief-field").all()) {
        await field.locator("input").first().check();
      }
      await click(".brief-panel button[type=submit]");
      await p.locator(".brief-input input").first().fill("نارنجستان خصوصی");
      for (let step = 0; step < 3; step++) {
        if (step === 1) await p.locator('input[name="projection"]').first().check();
        await click(".brief-panel button[type=submit]");
      }
      await p.locator(".cart-line").waitFor();
      assert.equal(await p.locator(".cart-line").count(), 1);
      assert.ok(!JSON.stringify(await p.evaluate(() => ({ ...localStorage }))).includes("نارنجستان خصوصی"));
      for (let n of ["cart", "checkout", "payment", "success"]) {
        await capture(n);
        if (n === "checkout") {
          await click("main .btn");
          assert.equal(await p.locator("[role=alert]").count(), 5);
          await click(".cart-prefill");
        }
        if (n === "payment") {
          await click(".payment-options button:first-child");
          assert.equal(await p.inputValue("#cart-recipient"), "مینا نمونه");
          await click("main .btn");
          await click(".payment-options button:last-child");
          assert.equal(await p.locator("[role=alert]").count(), 1);
          assert.equal(await p.evaluate(() => localStorage.getItem("atraneh:orders")), null);
          await click(".payment .btn");
        }
        await click("main .btn");
      }
      await capture("samples");
      await click('main button:has-text("B")');
      await p.fill("#bp-feedback", "تست بهارنارنج");
      await click("main .btn");
      await capture("passport");
      await p.reload();
      await p.waitForSelector("main .btn");
      assert.match(await p.locator("main").innerText(), /نسخه B/);
      await click("main .btn");
      assert.equal(new URL(p.url()).hash, "#/cart");
      await click(".cart-summary .btn");
      await click(".cart-methods label:last-child");
      await click(".cart-prefill");
      await click(".cart-summary .btn");
      await click(".payment .btn");
      await go("orders");
      const receipts = await p.evaluate(() => JSON.parse(localStorage.getItem("atraneh:orders")));
      assert.deepEqual(receipts.map(order => order.total), [1500000, 515000]);
      await go("forum/greenley");
      await p.fill(".forum-form textarea","رایحه‌ای سبز و خنک");
      await click(".forum-form button");
      await click('.forum-discussion a[href="#/inventory/moderation"]');
      await click(".review-panel article button");
      await p.getByText("برداشت منتشر شد.").waitFor();
      await go("forum/greenley");
      assert.equal(await p.locator(".forum-entry-head").count(),1);
      await go("inventory/catalog");
      if (width < 1040) await click(".workshop-trigger");
      const menu = p.locator(".workshop-nav");
      assert.equal(await menu.locator("a").count(), 17);
      assert.equal(await menu.locator('a[href="#/inventory/moderation"]').count(), 1);
      assert.equal(await menu.locator('a[href="#/inventory/dashboard"]').count(), 1);
      assert.equal(await menu.locator('a[href="#/inventory/finance"]').count(), 1);
      const bounds = await menu.boundingBox();
      assert.ok(bounds.x + bounds.width > width * 0.85);
      await click('.workshop-nav a[href="#/inventory/dashboard"]');
      await p.waitForSelector(".overview");
      assert.match(await p.innerText(".overview"),/۲٬۰۱۵٬۰۰۰/);
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await click('.overview [data-order="1002"]');
      assert.equal(await p.locator(".workshop-drawer[open]").count(), 0);
      await click(".dispatch-detail .btn");
      await click(".dispatch-detail .btn");
      assert.match(await p.locator(".dispatch-detail").innerText(), /آماده دریافت/);
      await click(".dispatch-detail .btn");
      await go("orders");
      await p.reload();
      await p.locator(".fulfillment").first().waitFor();
      assert.match(await p.locator(".fulfillment").first().innerText(), /تحویل شد/);
      await click(".cart-receipt:last-child h2 a");
      assert.equal(new URL(p.url()).hash, "#/success/1001");
      await go("shop");
      await click(".heart");
      await go("saved");
      await click(".product-card a");
      await capture("item");
      await click(".sizes button:last-child");
      await click(".buy button");
      assert.equal(new URL(p.url()).hash, "#/cart");
      await go("search");
      await p.fill(".query", "مدار");
      assert.equal(await p.locator(".product-card").count(), 1);
      await go("story");
      await capture("story");
      await go("orders");
      await capture("orders");
      assert.ok(
        !JSON.stringify(
          await p.evaluate(() => ({ ...localStorage, ...sessionStorage })),
        ).includes("مینا نمونه"),
      );
      await click(".cart-mini a");
      await go("orders");
      await click(".cart-reorder");
      await go("samples");
      assert.equal(await p.inputValue("#bp-feedback"), "تست بهارنارنج");
      for (let slug of ["guide", "help", "account", "shop"]) {
        await go(slug);
        await capture(slug);
      }
      console.log("passed", width);
      await p.close();
    }),
  );
} finally {
  server.close();
  await browser.close();
}
