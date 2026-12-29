import test from "node:test";
import assert from "node:assert/strict";
import {financials,financeEntry,monthOf} from "../src/financials.js";

test("Tehran months separate sales, production costs, paid expenses and supplier settlements",()=>{
  const at=Date.parse("2025-03-20T20:30:00Z");
  assert.equal(monthOf(at),"1404-01");
  assert.equal(monthOf(at-1),"1403-12");
  const data={orders:[{code:1,created:at-1,paidAt:at,total:1000,payment:"paid",items:[{id:"kit-001",qty:1}]}],
    ledger:[{job:"one",key:"1:kit-001",cost:350,at}],
    purchases:[{supplier:"shop",delta:5,unit_cost:100}],entries:[]};
  const report=()=>financials(data,at);
  function post(input){
    const entry=financeEntry(report(),{revision:data.entries.length,note:"",...input},"owner");
    assert.ok(entry);
    data.entries.unshift({...entry,at});
  }
  post({kind:"supplier",supplier:"catalog:shop",amount:400});
  post({kind:"expense",category:"اجاره",amount:100});
  post({kind:"production",amount:50});
  assert.equal(report().months[0].flow,450);
  assert.equal(report().months[0].profit,550);
  assert.equal(report().balances[0].due,100);
  post({kind:"reverse",id:2});
  assert.equal(report().months[0].profit,650);
  assert.equal(financeEntry(report(),{revision:4,kind:"reverse",id:2},"owner"),null);
});
test("refunds remain in the refund month and unpriced sales suppress profit",()=>{
  const at=Date.parse("2025-03-20T20:30:00Z");
  const sale={code:1,total:600,items:[{id:"tea-2",qty:2}],created:at-1};
  const data={orders:[{...sale,payment:"refunded",refundedAt:at},{...sale,payment:"waiting"}],
    batches:[{sku:"tea-2",quantity:4,cost_toman:400,created:at-2}]};
  assert.deepEqual(financials(data,at).months.map(m=>m.profit),[-400,400]);
  assert.equal(financials({orders:[sale]},at-1).months[0].profit,null);
});
test("historical cost corrections are noncash and only accepted for missing batch records",()=>{
  const data={orders:[{code:12,created:Date.now(),total:700,items:[{id:"tea-2",qty:2}]}],entries:[]};
  const post=(amount,key="12:tea-2")=>financeEntry(financials(data),{kind:"unitCost",key,amount,revision:data.entries.length},"owner");
  assert.equal(post(90,"12:tea-30"),null);
  data.entries.unshift(post(90));
  assert.equal(financials(data).months[0].profit,520);
  data.entries.unshift(post(100));
  const report=financials(data);
  assert.equal(report.months[0].profit,500);
  assert.equal(report.months[0].flow,700);
  assert.equal(report.activity.length,1);
  assert.equal(report.costs.length,2);
});
test("an inspected return reverses revenue while retaining the cost of unsaleable bottles",()=>{
  const at=Date.now();
  const data={orders:[{code:1,total:600,items:[{id:"tea-2",qty:2}],created:at,payment:"refunded",returned:true,refundedAt:at}],
    batches:[{sku:"tea-2",quantity:4,cost_toman:400,created:at-1}]};
  assert.equal(financials(data,at).months[0].profit,-200);
});
