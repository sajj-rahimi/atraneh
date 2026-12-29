import test from "node:test";
import assert from "node:assert/strict";
import {overview} from "../src/overview.js";

test("overview prioritizes open orders and redesigns, with Tehran receipts independent of expenses",()=>{
  const now=Date.parse("2026-06-03T20:31:00Z");
  const order={created:now,total:100,items:[]};
  const data={orders:[{...order,code:1,stage:2},{...order,code:2,stage:3},{...order,code:3,stage:-1},
    {...order,code:4,created:now-120000},{...order,code:5,payment:"review"}],
    payments:[{state:"waiting"},{state:"review"}],cases:[{stage:0},{stage:3},{stage:4},{stage:2}],
    entries:[{id:1,at:now,amount:30,kind:"expense"}],
    stock:[{sku:"kit",available:0,threshold:1}],materials:[{sku:"box",available:2,threshold:2}],
    library:{ingredients:[],formulas:[]}};
  const result=overview(data,now);
  assert.deepEqual(result.open.map(o=>o.code),[4,1]);
  assert.deepEqual(result.cases.map(c=>c.stage),[3,0]);
  assert.equal(result.month.net,300);
  assert.equal(result.month.flow,270);
  assert.equal(result.days[6].receipts,200);
  assert.equal(result.days[5].receipts,100);
  assert.equal(result.review,1);
  assert.deepEqual(result.alerts.map(l=>l.tab),["inventory","materials"]);
});
