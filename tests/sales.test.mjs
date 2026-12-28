import test from "node:test";
import assert from "node:assert/strict";
import { profilesFor, salesReport, salesSheets } from "../src/sales.js";

const now = Date.parse("2026-06-20T10:00:00Z");
const order = (code, fields = {}) => ({
  code, created:now-code, customer:1, total:200000, discount:15000, fee:65000, coupon:"SAVE10",
  items:[{id:"tea-2",name:"چای",size:"۲ میل",qty:1,price:150000}], ...fields,
});

test("net excludes shipping and cancellations, includes active reservations and respects historical prices", () => {
  const orders = [order(1),order(2,{stage:3}),order(3,{customer:2,stage:-1})];
  const report = salesReport(orders,30,now);
  assert.deepEqual([report.count,report.delivered,report.cancelled,report.repeat],[2,1,1,1]);
  assert.deepEqual([report.gross,report.net,report.discounts,report.shipping,report.average],[300000,270000,30000,130000,135000]);
  assert.equal(report.products[0].units,2);
  assert.equal(report.trend.reduce((n,t)=>n+t.net,0),report.net);
  assert.equal(report.customers.length,1);
  assert.equal(profilesFor(orders)[1].net,0);
  const sheets = salesSheets(report);
  assert.equal(sheets.length,3);
  assert.deepEqual(sheets[0].rows[2].slice(-4),[0,0,0,0]);
});

test("seven Tehran dates include midnight at the start and exclude future orders", () => {
  const first = Date.parse("2026-06-13T20:30:00Z");
  const orders = [order(1,{created:first-1}),order(2,{created:first}),order(3,{created:now+1})];
  const report = salesReport(orders,7,now);
  assert.deepEqual(report.period.map(o=>o.code),[2]);
  assert.equal(report.trend[0].count,1);
  assert.equal(salesReport(orders,0,now).count,2);
  assert.equal(salesReport([],0,now).average,0);
});

test("browser-local history is one guest and sorted without altering receipts", () => {
  const orders = [order(1,{customer:undefined,created:now-50}),order(2,{customer:undefined})];
  const [profile] = profilesFor(orders);
  assert.equal(profile.count,2);
  assert.equal(profile.history[0].code,2);
  assert.equal(orders[0].code,1);
});
