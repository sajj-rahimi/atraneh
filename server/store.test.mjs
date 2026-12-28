import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import Fastify from "fastify";
import cookie from "@fastify/cookie";
import pg from "pg";
import { initialize, orderRoutes } from "./orders.mjs";
import { render, publicPaths } from "../build/ssr/render.js";

test("public pages have distinct Persian HTML, canonical paths and crawlable links", () => {
  const origin = "https://example.com";
  const titles = new Set();
  for (const path of publicPaths) {
    const { head, body, status } = render(path, origin);
    assert.equal(status, 200);
    assert.ok(head.includes('rel="canonical" href="' + origin + path + '"'));
    assert.match(head, /name="description"/);
    assert.match(body, /<h1[^>]*>[\s\S]*?[آ-ی]/);
    assert.doesNotMatch(body, /href="#\//);
    titles.add(head.match(/<title>(.*?)<\/title>/)[1]);
  }
  assert.equal(titles.size, publicPaths.length);
  assert.match(render("/product/tea", origin).head, /"@type":"Product"/);
  assert.match(render("/forum/greenley", origin).head, /"@type":"Article"/);
  assert.match(render("/orders", origin).head, /noindex/);
  assert.equal(render("/product/missing", origin).status, 404);
});

test("checkout isolates guests, reprices, and serializes competing orders", async t => {
  const schema = "qa_" + randomUUID().replaceAll("-", "");
  const db = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, options: "-c search_path=" + schema });
  const app = Fastify({ ajv: { customOptions: { removeAdditional: false, coerceTypes: false } } });
  await db.query("CREATE SCHEMA " + schema);
  t.after(async () => {
    await app.close();
    await db.query("DROP SCHEMA " + schema + " CASCADE");
    await db.end();
  });
  await initialize(db);
  await app.register(cookie, { secret: randomUUID() });
  orderRoutes(app, db, false);
  const guest = async () => (await app.inject("/orders")).headers["set-cookie"].split(";")[0];
  const a = await guest();
  const b = await guest();
  const post = (cookie, url, payload) => app.inject({
    url, method: "POST", headers: { cookie, "x-atraneh": "store" }, payload,
  });
  const quote = (cookie, id, qty = 1) => post(cookie, "/quotes", { pickup: false, items: [{id, qty}] });
  const buy = (cookie, quoteId) => post(cookie, "/demo-orders", { quoteId });
  assert.equal((await quote(a, "unknown")).statusCode, 400);
  assert.equal((await quote(a, "tea-2", -1)).statusCode, 400);
  assert.equal((await post(a, "/quotes", { pickup: true, items: [{id: "tea-2", qty: 1, price: 1}] })).statusCode, 400);
  const kit = (await quote(a, "kit-012")).json();
  assert.equal(kit.total, 515000);
  assert.equal((await buy(b, kit.id)).statusCode, 404);
  const repeated = await Promise.all([buy(a, kit.id), buy(a, kit.id)]);
  assert.equal(repeated[0].statusCode, 200);
  assert.deepEqual(repeated[0].json(), repeated[1].json());
  assert.equal((await app.inject({ url: "/orders", headers: {cookie:b} })).json().length, 0);
  const check = (await quote(a, "tea-2")).json();
  await db.query("UPDATE demo_stock SET price_irr=2000000, available=1 WHERE sku='tea-2'");
  assert.equal((await buy(a, check.id)).json().message, "price_changed");
  const first = (await quote(a, "tea-2")).json();
  const second = (await quote(b, "tea-2")).json();
  const race = await Promise.all([buy(a, first.id), buy(b, second.id)]);
  assert.deepEqual(race.map(r => r.statusCode).sort(), [200, 409]);
  assert.equal((await db.query("SELECT available FROM demo_stock WHERE sku='tea-2'")).rows[0].available, 0);
});
