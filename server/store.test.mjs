import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import Fastify from "fastify";
import cookie from "@fastify/cookie";
import pg from "pg";
import { inventoryRoutes } from "./inventory.mjs";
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
  assert.match(render("/", origin).body, /href="\/inventory\/dashboard"/);
  assert.match(render("/inventory/dashboard", origin).head, /noindex/);
  assert.match(render("/inventory/campaigns", origin).head, /noindex/);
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
  const token = randomUUID();
  const perfumer=randomUUID(), shipper=randomUUID();
  await app.register(async api => inventoryRoutes(api, db, token,[
    {name:"perfume",role:"perfumer",token:perfumer},
    {name:"delivery",role:"fulfillment",token:shipper},
  ]));
  await app.register(async api => orderRoutes(api, db, false));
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

  await t.test("staff stock movements are protected, atomic and visible to checkout", async () => {
    const headers = { authorization: "Bearer " + token };
    const read = async () => (await app.inject({ url: "/inventory", headers })).json();
    const change = payload => app.inject({ method: "POST", url: "/inventory", headers, payload });
    assert.equal((await app.inject("/inventory")).statusCode, 401);
    assert.equal((await app.inject({ method: "POST", url: "/inventory", payload: {} })).statusCode, 401);
    assert.equal((await app.inject("/availability")).json()["tea-2"], false);
    const stock = await read();
    assert.equal(stock.length, 14);
    const kitRow = stock.find(row => row.sku === "kit");
    assert.equal(kitRow.history.length, 1);
    assert.equal(kitRow.history[0].order_code, repeated[0].json().code);
    const row = stock.find(row => row.sku === "tea-2");
    const adjustment = { sku: row.sku, delta: 3, revision: row.revision, threshold: 4, reason: "restock" };
    assert.equal((await change({...adjustment, delta: -1})).statusCode, 400);
    const concurrent = await Promise.all([change(adjustment), change(adjustment)]);
    assert.deepEqual(concurrent.map(r => r.statusCode).sort(), [200, 409]);
    const history = (await app.inject({url:"/activity",headers})).json();
    assert.deepEqual(history.map(event=>event.action),["inventory"]);
    assert.equal(history[0].role,"owner");
    assert.ok(!JSON.stringify(history).includes(adjustment.reason));
    const updated = (await read()).find(item => item.sku === row.sku);
    assert.equal(updated.available, 3);
    assert.equal(updated.threshold, 4);
    assert.equal(updated.history[0].balance, 3);
    assert.equal((await app.inject("/availability")).json()["tea-2"], true);
    assert.equal((await quote(a, "tea-2", 4)).statusCode, 409);
    assert.equal((await quote(a, "tea-2", 3)).statusCode, 200);
  });

  await t.test("material purchases and completed batches update stock exactly once", async () => {
    const headers = { authorization: "Bearer " + token };
    const read = async url => (await app.inject({url, headers})).json();
    const change = (url, payload) => app.inject({ method: "POST", url, headers, payload });
    for (const url of ["/materials", "/purchases"]) {
      assert.equal((await app.inject(url)).statusCode, 401);
    }
    assert.equal((await read("/availability")).vial, undefined);
    for (const [sku, delta] of [["liquid-iris", 20], ["vial", 10], ["label-2", 9]]) {
      const result = await change("/materials", {
        sku, delta, threshold: 2, revision: 0, reason: "invoice",
        purchase: { supplier: "shop", unit_cost: 100 },
      });
      assert.equal(result.statusCode, 200);
    }
    assert.equal((await read("/purchases")).length, 3);
    const order = {
      sku: "iris-2", requested: 35,
      revisions: { "iris-2": 0, "liquid-iris": 1, vial: 1, "label-2": 1 },
    };
    assert.equal((await change("/batches", order)).statusCode, 409);
    assert.equal((await read("/materials")).find(row => row.sku === "vial").available, 10);
    order.requested = 34;
    const results = await Promise.all([change("/batches", order), change("/batches", order)]);
    assert.deepEqual(results.map(result => result.statusCode).sort(), [200,409]);
    const result = results.find(item => item.statusCode === 200).json();
    assert.equal(result.stock.find(row => row.sku === "iris-2").available, 34);
    assert.equal(result.materials.find(row => row.sku === "liquid-iris").available, 2);
    assert.equal(result.materials.find(row => row.sku === "label-2").available, 0);
    assert.equal((await db.query("SELECT cost_toman FROM demo_batches")).rows[0].cost_toman, "3600");
  });

  await t.test("only staff can release a reservation and simultaneous cancellations only restore it once", async () => {
    const code = repeated[0].json().code;
    const headers = {authorization: "Bearer " + token};
    const cancel = () => app.inject({method:"POST", url:"/fulfillment", headers, payload:{code, expected:0, stage:-1}});
    assert.equal((await app.inject("/fulfillment")).statusCode, 401);
    assert.equal((await post(a, "/fulfillment", {code, expected:0, stage:-1})).statusCode, 401);
    const results = await Promise.all([cancel(), cancel()]);
    assert.deepEqual(results.map(r => r.statusCode).sort(), [200,409]);
    const stock = results.find(r => r.statusCode === 200).json().stock.find(row => row.sku === "kit");
    assert.equal(stock.available, 25);
    assert.equal(stock.history[0].order_code, code);
    assert.equal((await buy(a, kit.id)).json().stage, -1);
  });

  await t.test("shipment requires tracking, cannot be cancelled, and guest receives tracking without another deduction", async () => {
    const q = (await quote(a, "tea-2", 2)).json();
    const {code} = (await buy(a, q.id)).json();
    const headers = {authorization: "Bearer " + token};
    const update = async (expected, stage, tracking) => (await app.inject({
      url:"/fulfillment", method:"POST", headers, payload:{code, expected, stage, tracking},
    })).statusCode;
    assert.equal(await update(0, 3), 409);
    assert.equal(await update(0, 1), 200);
    assert.equal(await update(1, 2), 409);
    assert.equal(await update(1, 2, "12345678"), 200);
    assert.equal(await update(2, -1), 409);
    assert.equal(await update(2, 3), 200);
    const mine = (await app.inject({url:"/orders", headers:{cookie:a}})).json()[0];
    assert.equal(mine.tracking, "12345678");
    assert.deepEqual(mine.events.map(e => e.stage), [1,2,3]);
    assert.equal((await db.query("SELECT available FROM demo_stock WHERE sku='tea-2'")).rows[0].available, 1);
  });

  await t.test("price edits update public offers and SSR, invalidate quotes and preserve receipts", async () => {
    const sku = "citrus-2";
    const headers = { authorization: "Bearer " + token };
    const edit = payload => app.inject({url:"/pricing", method:"POST", headers, payload});
    const read = async () => (await app.inject("/offers")).json();
    const previous = (await buy(a, (await quote(a, sku)).json().id)).json();
    const pending = (await quote(a, sku)).json();
    const change = {sku, price: 189000, revision: 1, paused: false, reason:"packaging"};
    assert.equal((await post(a, "/pricing", change)).statusCode, 401);
    assert.equal((await edit({...change,price:0})).statusCode, 400);
    const race = await Promise.all([edit(change),edit(change)]);
    assert.deepEqual(race.map(r => r.statusCode).sort(), [200,409]);
    const row = race.find(r => r.statusCode === 200).json().stock.find(item => item.sku === sku);
    assert.equal(row.price_irr, 1890000);
    assert.equal(row.available, 24);
    assert.match(row.history[0].reason, /packaging/);
    const offers = await read();
    assert.deepEqual(offers[sku], {price:189000, available:true});
    const html = render("/product/citrus","https://example.com",offers);
    assert.match(html.head, /"priceCurrency":"IRR","price":1890000/);
    assert.match(html.body, /۱۸۹٬۰۰۰/);
    assert.equal((await buy(a, pending.id)).json().message, "price_changed");
    const revised = (await quote(a, sku)).json();
    assert.equal(revised.total, 254000);
    assert.equal((await edit({...change, paused:true, revision:2})).statusCode, 200);
    assert.equal((await read())[sku].available,false);
    assert.equal((await app.inject("/availability")).json()[sku],false);
    assert.equal((await quote(a, sku)).statusCode,409);
    assert.equal((await buy(a, revised.id)).json().message,"out_of_stock");
    const history = (await app.inject({url:"/orders", headers:{cookie:a}})).json();
    assert.deepEqual(history.find(item => item.code === previous.code),previous);
    assert.equal((await edit({...change, revision:3})).statusCode,200);
    assert.equal((await read())[sku].available,true);
  });

  await t.test("staff publish both sizes once, edit details and preserve historical receipts", async () => {
    const headers = {authorization:"Bearer "+token};
    const save = payload => app.inject({method:"POST",url:"/catalog",headers,payload});
    const entry = {id:"neroli", name:"بهار", family:"گلی", mood:"خنک", description:"گل و ترنج",
      notes:[["ترنج",90,"#ff8800"],["گل",70,"#ffdddd"],["چوب",40,"#885522"]], photo:"citrus", revision:0};
    const opening = {2:{quantity:3,price:182000},30:{quantity:0,price:1600000}};
    assert.equal((await post(a,"/catalog",{entry,opening})).statusCode,401);
    assert.equal((await save({entry:{...entry,id:"kit"},opening})).statusCode,400);
    assert.equal((await save({entry,opening:{}})).statusCode,400);
    const race = await Promise.all([save({entry,opening}),save({entry,opening})]);
    assert.deepEqual(race.map(r=>r.statusCode).sort(),[200,409]);
    const data = race.find(r=>r.statusCode===200).json();
    assert.equal(data.stock.find(row=>row.sku==="neroli-2").available,3);
    assert.equal(data.materials.find(row=>row.sku==="liquid-neroli").available,0);
    assert.equal((await quote(a,"neroli-30")).statusCode,409);
    const q = (await quote(a,"neroli-2")).json();
    assert.equal(q.total,247000);
    const receipt = (await buy(a,q.id)).json();
    assert.equal(receipt.items[0].name,entry.name);
    assert.equal((await save({entry})).statusCode,409);
    const edit = await save({entry:{...entry,revision:1,name:"بهار شیراز",description:"</script><script>1</script>"}});
    assert.equal(edit.statusCode,200);
    assert.equal(edit.json().stock.find(row=>row.sku==="neroli-2").available,2);
    const catalog = (await app.inject("/catalog")).json();
    const offers = (await app.inject("/offers")).json();
    const page = render("/product/neroli","https://example.com",offers,catalog);
    assert.equal(page.status,200);
    assert.match(page.body,/بهار شیراز/);
    assert.doesNotMatch(page.head,/<script>1/);
    assert.equal(render("/forum/neroli","https://example.com",offers,catalog).status,200);
    assert.equal((await buy(a,q.id)).json().items[0].name,entry.name);
  });

  await t.test("discounts apply to goods only and the last redemption is atomic", async () => {
    const headers = {authorization:"Bearer "+token};
    const save = payload => app.inject({method:"POST",url:"/campaigns",headers,payload});
    const campaign = {code:"SPRING10",kind:"percent",amount:10,minimum:150000,days:2,quota:1};
    const preview = (cookie,id,coupon=campaign.code) =>
      post(cookie,"/quotes",{items:[{id,qty:1}],pickup:false,coupon});
    assert.equal((await app.inject("/campaigns")).statusCode,401);
    assert.equal((await post(a,"/campaigns",campaign)).statusCode,401);
    assert.equal((await save({...campaign,amount:110})).statusCode,400);
    assert.equal((await save(campaign)).statusCode,200);
    assert.equal((await save(campaign)).statusCode,409);
    const qa = (await preview(a,"amber-2")).json();
    const qb = (await preview(b,"orbit-2")).json();
    assert.equal(qa.total,200000);
    assert.equal(qa.discount,15000);
    await save({code:campaign.code, active:false});
    assert.equal((await buy(a,qa.id)).json().message,"invalid_coupon");
    await save({code:campaign.code, active:true});
    const results = await Promise.all([buy(a,qa.id),buy(b,qb.id)]);
    assert.deepEqual(results.map(r=>r.statusCode).sort(),[200,409]);
    const winner = results.findIndex(r=>r.statusCode===200);
    const receipt = results[winner].json();
    assert.equal(receipt.total,200000);
    assert.equal(receipt.coupon,campaign.code);
    assert.deepEqual((await buy([a,b][winner],[qa,qb][winner].id)).json(),receipt);
    assert.equal((await app.inject({url:"/campaigns",headers})).json()[0].used,1);
    assert.equal((await preview(a,"amber-2")).statusCode,409);
    const fixed = {...campaign,code:"FIXED",kind:"fixed",amount:500000,minimum:160000};
    await save(fixed);
    assert.equal((await preview(a,"amber-2","FIXED")).statusCode,409);
    assert.equal((await preview(a,"kit-012","FIXED")).json().total,65000);
    await db.query("UPDATE demo_campaigns SET expires=0 WHERE code='FIXED'");
    assert.equal((await preview(a,"kit-012","FIXED")).statusCode,409);
  });

  await t.test("guest grouping is stable and restricted to staff", async () => {
    const headers = {authorization:"Bearer "+token};
    const staff = (await app.inject({url:"/fulfillment",headers})).json();
    assert.ok(staff.every(row=>!Object.hasOwn(row,"guest")));
    for (const cookie of [a,b]) {
      const guestQuote = (await quote(cookie,"amber-30")).json();
      assert.equal((await buy(cookie,guestQuote.id)).statusCode,200);
    }
    const updated = (await app.inject({url:"/fulfillment",headers})).json();
    const groups = [];
    for (const cookie of [a,b]) {
      const own = (await app.inject({url:"/orders",headers:{cookie}})).json();
      assert.ok(own.every(row=>!Object.hasOwn(row,"customer")));
      assert.ok(own.length);
      const first = Math.min(...own.map(row=>row.code));
      groups.push(first);
      for (const row of own) assert.equal(updated.find(o=>o.code===row.code).customer,first);
    }
    assert.equal(new Set(groups).size,2);
  });

  await t.test("briefs, feedback and formula notes stay scoped to the correct guest and staff roles", async()=>{
    const staff = (key,url,payload) => app.inject({url,method:payload?"POST":"GET",headers:{authorization:"Bearer "+key},payload});
    const read = (cookie,url) => app.inject({url,headers:{cookie}});
    assert.equal((await staff(perfumer,"/staff")).json().role,"perfumer");
    assert.equal((await staff(shipper,"/staff")).json().role,"fulfillment");
    assert.equal((await staff(shipper,"/perfumer")).statusCode,403);
    assert.equal((await staff(perfumer,"/inventory")).statusCode,403);
    assert.equal((await staff(perfumer,"/fulfillment")).statusCode,403);
    assert.equal((await staff(shipper,"/media",{})).statusCode,403);
    const id="kit-100";
    const q=(await quote(a,id)).json();
    const answers={temperature:"گرم",taste:"تلخ",family:"چرمی",occasion:"رسمی",presentation:"فرقی ندارد",projection:"هاله ملایم",extra:"private-brief"};
    const submit = briefs=>post(a,"/demo-orders",{quoteId:q.id,briefs});
    assert.equal((await submit({"kit-200":answers})).statusCode,400);
    const receipt=(await submit({[id]:answers})).json();
    assert.ok(receipt.code);
    assert.doesNotMatch(JSON.stringify(receipt),/private-brief/);
    const code=receipt.code;
    const cases = async()=> (await staff(perfumer,"/perfumer")).json().filter(row=>row.code===code);
    assert.equal((await cases())[0].answers.extra,"private-brief");
    assert.equal((await submit({[id]:answers})).json().code,code);
    assert.equal((await cases()).length,1);
    assert.equal((await staff(shipper,"/formulas")).statusCode,403);
    const add=payload=>staff(perfumer,"/formulas",payload);
    const lot={kind:"ingredient",name:"private-lot",lot:"A",price:3000};
    const first=(await add(lot)).json().library.ingredients[0];
    assert.equal((await add(lot)).statusCode,409);
    const second=(await add({...lot,lot:"B"})).json().library.ingredients[0];
    const formula={kind:"formula",name:"private-formula",ml:30,version:1};
    const lines=points=>[{ingredient:first.id,points},{ingredient:second.id,points:10000-points}];
    assert.equal((await add({...formula,lines:lines(5000).slice(1)})).statusCode,400);
    const formulas=[];
    for(const version of [1,2,3]){
      const result=(await add({...formula,version,lines:lines(version*2000)})).json().library;
      formulas.push(result.formulas[0].id);
      assert.equal(result.formulas.at(-1).lines[0].points,2000);
    }
    const design = (revision,ids=formulas)=>staff(perfumer,"/perfumer",{code,id,revision,stage:2,notes:"private-formula",formulas:ids});
    assert.equal((await design(0,formulas.slice(1))).statusCode,409);
    assert.equal((await design(0,Array(3).fill(formulas[0]))).statusCode,409);
    assert.equal((await design(0)).statusCode,200);
    const dispatch = await staff(shipper,"/fulfillment",{code,expected:0,stage:1});
    assert.equal(dispatch.statusCode,200);
    assert.doesNotMatch(dispatch.body,/private-formula|private-brief|unit_cost/);
    const feedback = {code,id,revision:1,sample:"B",score:4,message:"more citrus",revise:true};
    assert.equal((await post(b,"/my-samples",feedback)).statusCode,409);
    assert.equal((await post(a,"/my-samples",feedback)).statusCode,200);
    assert.equal((await post(a,"/my-samples",feedback)).statusCode,409);
    assert.equal((await cases())[0].stage,3);
    assert.equal((await design(2)).statusCode,200);
    const final=(await post(a,"/my-samples",{...feedback,revision:3,revise:false})).json();
    assert.equal(final.stage,4);
    assert.match(final.finalCode,/^AT-211-B-[A-F0-9]{12}$/);
    assert.notEqual(final.feedback[0].code,final.finalCode);
    assert.doesNotMatch(JSON.stringify(final),/private-|formulas|runs/);
    const bottle="custom-"+final.finalCode;
    assert.equal((await quote(b,bottle)).statusCode,409);
    assert.equal((await quote(a,"custom-"+final.feedback[0].code)).statusCode,409);
    const reorder=(await quote(a,bottle)).json();
    const order=(await post(a,"/demo-orders",{quoteId:reorder.id})).json();
    assert.ok(order.code);
    assert.equal((await cases())[0].reorders[0].code,order.code);
    const view=async()=> (await staff(perfumer,"/formulas?view=production")).json().production;
    const move=movement=>staff(perfumer,"/formulas",{movement});
    const initial=await view();
    assert.equal(initial.jobs.length,3);
    assert.equal(initial.jobs[1].revenue,0);
    const job=initial.jobs[2].job;
    const make={kind:"produce",job,labor:500,packaging:1000};
    assert.equal((await move({...make,revision:0})).statusCode,409);
    for(const [revision,lot] of [first,second].entries()) {
      const result=await move({kind:"receive",id:lot.id,units:500000,revision});
      assert.equal(result.statusCode,200,result.body);
    }
    const confirm=()=>move({...make,revision:2});
    const simultaneous=await Promise.all([confirm(),confirm()]);
    assert.deepEqual(simultaneous.map(r=>r.statusCode).sort(),[200,409]);
    const after=await view();
    assert.equal(after.history[0].cost,91500);
    assert.equal(after.lots.find(l=>l.id===first.id).units,380000);
    assert.equal(after.jobs.length,2);
    const vendor={kind:"supplier",revision:3,name:"private-supplier",contact:"123"};
    assert.equal((await staff(shipper,"/formulas",{movement:vendor})).statusCode,403);
    assert.equal((await move(vendor)).statusCode,200);
    assert.equal((await move({kind:"purchase",revision:4,id:first.id,units:10000,supplier:4})).statusCode,200);
    const deliver=()=>move({kind:"delivery",revision:5,po:5,units:10000});
    const receipts=await Promise.all([deliver(),deliver()]);
    assert.deepEqual(receipts.map(r=>r.statusCode).sort(),[200,409]);
    assert.equal((await view()).lots.find(l=>l.id===first.id).units,390000);
    assert.equal((await view()).purchases[0].remaining,0);
    assert.doesNotMatch((await read(a,"/my-samples")).body,/private-supplier/);
    assert.equal((await move({...make,revision:3})).statusCode,409);
    assert.equal((await staff(perfumer,"/finance")).statusCode,403);
    assert.equal((await staff(shipper,"/finance")).statusCode,403);
    const finance=async()=> (await staff(token,"/finance")).json().finance;
    const supplier=(await finance()).balances.find(v=>v.name==="private-supplier");
    assert.equal(supplier.due,3000);
    const pay=amount=>staff(token,"/finance",{kind:"supplier",supplier:supplier.id,amount,note:"test",revision:0});
    assert.equal((await pay(3001)).statusCode,409);
    const paid=await Promise.all([pay(2000),pay(2000)]);
    assert.deepEqual(paid.map(r=>r.statusCode).sort(),[200,409]);
    assert.equal((await finance()).balances.find(v=>v.id===supplier.id).due,1000);
    assert.equal((await staff(token,"/finance",{kind:"reverse",id:1,revision:1})).statusCode,200);
    assert.equal((await finance()).balances.find(v=>v.id===supplier.id).due,3000);
    assert.equal((await design(4)).statusCode,409);
    assert.equal((await cases())[0].feedback.length,2);
    assert.doesNotMatch((await read(a,"/my-samples")).body,/private-formula|private-brief/);
    assert.doesNotMatch((await read(b,"/my-samples")).body,/more citrus/);
  });
});

test("member accounts isolate addresses, passports and transferred purchases across sessions",async t=>{
  const schema = "member_"+randomUUID().replaceAll("-","");
  const db = new pg.Pool({connectionString:process.env.TEST_DATABASE_URL,options:"-c search_path="+schema});
  const app = Fastify();
  await db.query("CREATE SCHEMA "+schema);
  t.after(async ()=>{
    await app.close();
    await db.query("DROP SCHEMA "+schema+" CASCADE");
    await db.end();
  });
  await initialize(db);
  await app.register(cookie,{secret:randomUUID()});
  await app.register(async api=>orderRoutes(api,db,true));
  const read = (cookie,url="/account")=>app.inject({url,headers:{cookie}});
  const post = (cookie,url,payload)=>app.inject({method:"POST",url,headers:{cookie,"x-atraneh":"store"},payload});
  const getCookie = (res,key)=>[res.headers["set-cookie"]].flat().find(c=>c.startsWith(key+"=")).split(";")[0];
  const guest = getCookie(await read(""),"atr_guest");
  const quote = (await post(guest,"/quotes",{items:[{id:"kit-012",qty:1}],pickup:true})).json();
  const purchase = await post(guest,"/demo-orders",{quoteId:quote.id});
  assert.equal(purchase.statusCode,200);
  const credentials = {username:"first",password:randomUUID(),register:true,importOrders:true};
  const login = (data,cookie=guest)=>post(cookie,"/account/login",data);
  const initial = await login(credentials);
  assert.equal(initial.statusCode,200,initial.body);
  assert.match(initial.headers["set-cookie"],/HttpOnly.*Secure/);
  const first = getCookie(initial,"atr_member");
  assert.deepEqual((await read(guest,"/orders")).json(),[]);
  assert.equal((await post(guest,"/demo-orders",{quoteId:quote.id})).statusCode,404);
  assert.equal((await read(first,"/my-samples")).json().length,1);
  assert.equal((await login(credentials)).statusCode,409);
  assert.equal((await login({...credentials,register:false,password:randomUUID()})).statusCode,401);
  const save = (cookie,action,value,username="first")=>post(cookie,"/account/save",{username,action,value});
  const address = {recipient:"مینا نمونه",city:"شیراز",phone:"۰۹۱۲۰۰۰۰۰۰۰",postcode:"۷۱۳۴۵۶۷۸۹۰",address:"خیابان نمونه پلاک ۱۲"};
  assert.equal((await save(guest,"address",address)).statusCode,401);
  assert.equal((await save(first,"address",{...address,phone:"bad"})).statusCode,400);
  const saved = (await save(first,"address",address)).json().addresses[0];
  assert.equal(saved.phone,"09120000000");
  const passport = {profile:[1,2,0],sample:2};
  assert.equal((await save(first,"passport",{...passport,sample:9})).statusCode,400);
  assert.equal((await save(first,"passport",passport)).statusCode,200);
  const other = getCookie(await login({...credentials,username:"second"}),"atr_member");
  assert.deepEqual((await read(other,"/orders")).json(),[]);
  assert.equal((await read(other)).json().passport,null);
  const edited={...saved,city:"یزد"};
  assert.equal((await save(other,"edit",edited,"second")).statusCode,400);
  assert.deepEqual((await save(first,"edit",edited)).json().addresses,[edited]);
  assert.deepEqual((await save(first,"edit",saved)).json().addresses,[saved]);
  assert.equal((await save(other,"remove",saved.id)).statusCode,409);
  assert.deepEqual((await save(other,"remove",saved.id,"second")).json().addresses,[]);
  await post(first,"/account/logout",{});
  assert.deepEqual((await read(first)).json(),{guest:true});
  const second = getCookie(await login({...credentials,register:false,importOrders:false},""),"atr_member");
  const profile = (await read(second)).json();
  assert.deepEqual(profile,{username:"first",passport,addresses:[saved]});
  assert.equal((await read(second,"/orders")).json()[0].code,purchase.json().code);
  assert.deepEqual((await save(second,"remove",saved.id)).json().addresses,[]);
  assert.equal((await save(second,"passport",null)).json().passport,null);
  await db.query("UPDATE member_sessions SET expires=now()");
  assert.deepEqual((await read(second)).json(),{guest:true});
});

test("moderation protects pending posts and password changes revoke existing sessions",async t=>{
  const schema="forum_"+randomUUID().replaceAll("-","");
  const db=new pg.Pool({connectionString:process.env.TEST_DATABASE_URL,options:"-c search_path="+schema});
  const app=Fastify();
  await db.query("CREATE SCHEMA "+schema);
  t.after(async()=>{
    await app.close();
    await db.query("DROP SCHEMA "+schema+" CASCADE");
    await db.end();
  });
  await initialize(db);
  await app.register(cookie,{secret:randomUUID()});
  const owner=randomUUID(),staff=randomUUID();
  await app.register(async api=>inventoryRoutes(api,db,owner,[{name:"ship",role:"fulfillment",token:staff}]));
  await app.register(async api=>orderRoutes(api,db,false));
  const send=(url,payload,session="",key="")=>app.inject({url,method:payload?"POST":"GET",payload,
    headers:{"x-atraneh":"store",cookie:session,authorization:"Bearer "+key}});
  const session=res=>res.cookies.find(c=>c.name==="atr_member").value;
  const login=async(register,password)=>send("/account/login",{username:"nima",register,password});
  const pass=randomUUID(),next=randomUUID();
  const first="atr_member="+session(await login(true,pass));
  const second="atr_member="+session(await login(false,pass));
  const post={fragrance:"greenley",body:"ترنج </script><script>test</script>",tone:"گلی",name:""};
  assert.equal((await send("/discussion",post)).statusCode,401);
  assert.equal((await send("/discussion",{...post,fragrance:"unknown"},first)).statusCode,400);
  const pending=(await send("/discussion",post,first)).json();
  assert.equal(pending.state,"pending");
  assert.equal((await send("/my-discussions",null,second)).json().posts.length,1);
  assert.deepEqual((await send("/my-discussions")).json(),{guest:true});
  const queue=(payload,key=owner)=>send("/moderation",payload,"",key);
  assert.equal((await queue(null,staff)).statusCode,403);
  const {published}=await import("./forum.mjs");
  const thread=()=>published(db,"greenley");
  assert.deepEqual(await thread(),[]);
  const decision={id:pending.id,revision:0,state:"published"};
  assert.equal((await queue(decision,staff)).statusCode,403);
  assert.equal((await queue(decision)).statusCode,200);
  assert.equal((await queue(decision)).statusCode,409);
  const posts=await thread();
  assert.equal(posts[0].body,post.body);
  assert.equal(posts[0].author,undefined);
  const html=render("/forum/greenley","https://example.com",undefined,undefined,posts);
  assert.match(html.body,/ترنج &lt;\/script/);
  assert.doesNotMatch(html.head,/<script>test/);
  const reader="atr_member="+session(await send("/account/login",{username:"reader",password:randomUUID(),register:true}));
  const act=(action,cookie)=>send("/discussion/action",{id:pending.id,action},cookie);
  assert.equal((await act("remove",reader)).statusCode,404);
  assert.equal((await act("report",reader)).statusCode,200);
  assert.equal((await send("/moderation?state=reported",null,"",owner)).json().length,1);
  assert.equal((await queue({...decision,revision:2,state:"hidden"})).statusCode,200);
  assert.equal((await act("remove",first)).statusCode,200);
  assert.deepEqual(await thread(),[]);
  const change=current=>send("/account/password",{current,password:next},first);
  assert.equal((await change(randomUUID())).statusCode,400);
  const changed=await change(pass);
  assert.equal(changed.statusCode,200);
  for(const old of [first,second]) assert.equal((await send("/account",null,old)).json().guest,true);
  assert.equal((await send("/account",null,"atr_member="+session(changed))).json().username,"nima");
  assert.equal((await login(false,pass)).statusCode,401);
  assert.equal((await login(false,next)).statusCode,200);
});

test("one-use recovery, session revocation and account deletion",async t=>{
  const schema="privacy_"+randomUUID().replaceAll("-","");
  const db=new pg.Pool({connectionString:process.env.TEST_DATABASE_URL,options:"-c search_path="+schema});
  const app=Fastify();
  await db.query("CREATE SCHEMA "+schema);
  t.after(async()=>{await app.close();await db.query("DROP SCHEMA "+schema+" CASCADE");await db.end();});
  await initialize(db);
  await app.register(cookie,{secret:randomUUID()});
  await app.register(async api=>orderRoutes(api,db,false));
  const send=(url,payload,cookie="")=>app.inject({url,method:payload?"POST":"GET",payload,headers:{cookie,"x-atraneh":"store"}});
  const username="privacy",password=randomUUID(),next=randomUUID();
  const login=async(register,password)=>{
    const res=await send("/account/login",{username,password,register});
    return "atr_member="+res.cookies.find(c=>c.name==="atr_member").value;
  };
  const first=await login(true,password),second=await login(false,password);
  const devices=(await send("/account/devices",null,first)).json();
  assert.equal(devices.length,2);
  await send("/account/privacy",{action:"revoke",current:password,device:devices.find(d=>!d.current).device},first);
  assert.equal((await send("/account",null,second)).json().guest,true);
  const {code}=(await send("/account/privacy",{action:"recovery",current:password},first)).json();
  assert.equal(code.length,48);
  const recover=()=>send("/account/recover",{username,code,password:next});
  assert.equal((await recover()).statusCode,200);
  assert.equal((await recover()).statusCode,400);
  assert.equal((await send("/account",null,first)).json().guest,true);
  const session=await login(false,next);
  const ticket=(await send("/requests",{action:"create",kind:"help",text:"help"},session)).json();
  const remove=()=>send("/account/privacy",{action:"delete",current:next},session);
  assert.equal((await remove()).statusCode,409);
  await send("/requests",{action:"close",revision:0,id:ticket.id,text:"done"},session);
  assert.equal((await remove()).json().deleted,true);
  for(const table of ["members","member_sessions","service_cases"]) assert.equal((await db.query("SELECT * FROM "+table)).rowCount,0);
});
