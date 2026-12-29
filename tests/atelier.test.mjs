import assert from "node:assert/strict";
import test from "node:test";
import {productionView,movement} from "../src/atelierLedger.js";

test("multi-kit discounts, revisions and refunds keep actual costs",()=>{
  const library={ingredients:[{id:"x",price:100}],formulas:["a","b","c"].map(id=>({id,lines:[{ingredient:"x",points:10000}]}))};
  const cases=[{code:1,id:"kit-012",runs:["one","two"].map(batch=>({batch,formulas:["a","b","c"]}))}];
  const orders=[{code:1,items:[{id:"kit-012",qty:2,price:5000},{id:"other",qty:1,price:10000}],discount:1000}];
  const events=[];
  const view=()=>productionView(library,cases,orders,events);
  events.push(movement(view(),{kind:"receive",revision:0,id:"x",units:240000},"test"));
  for(const revision of [1,2]) {
    const job=view().jobs[0];
    assert.equal(job.revenue,revision===1?9500:0);
    events.push(movement(view(),{kind:"produce",revision,job:job.job,labor:50,packaging:100},"test"));
  }
  assert.equal(view().lots[0].units,0);
  assert.equal(view().jobs.length,0);
  orders[0].payment="refunded";
  assert.equal(view().history[1].revenue,0);
  assert.equal(view().history[1].cost,1350);
  assert.equal(view().lots[0].units,0);
});
