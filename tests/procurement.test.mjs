import test from "node:test";
import assert from "node:assert/strict";
import {movement,productionView} from "../src/atelierLedger.js";

test("combined demand, pending supply, partial delivery and cancellation reconcile by lot",()=>{
  const library={ingredients:[{id:"x",price:3000},{id:"y",price:1000}],formulas:["a","b","c"].map(id=>({id,lines:[{ingredient:"x",points:10000}]}))};
  const cases=[{code:1,id:"kit-012",runs:["one","two"].map(batch=>({batch,formulas:["a","b","c"]}))}];
  const orders=[{code:1,items:[{id:"kit-012",qty:1,price:5000}]}];
  const events=[];
  const view=()=>productionView(library,cases,orders,events);
  const lot=()=>view().plan.find(l=>l.id==="x");
  const move=input=>movement(view(),{revision:events.length,...input},"test");
  function apply(input) {
    const e=move(input);
    assert.ok(e);
    events.unshift(e);
  }
  assert.equal(lot().demand,120000);
  apply({kind:"reserve",id:"x",units:20000});
  assert.equal(lot().budget,42000);
  apply({kind:"supplier",name:"Supplier",contact:"123"});
  assert.equal(move({kind:"supplier",name:"Supplier",contact:""}),null);
  const order={kind:"purchase",supplier:2,id:"x",units:140000,price:1};
  assert.equal(move({...order,supplier:123}),null);
  apply(order);
  assert.equal(view().purchases[0].price,3000);
  assert.equal(lot().needed,0);
  assert.equal(lot().units,0);
  assert.equal(view().jobs[0].shortage,true);
  assert.equal(view().history.length,0);
  apply({kind:"delivery",po:3,units:50000});
  assert.equal(lot().units,50000);
  assert.equal(lot().incoming,90000);
  assert.equal(lot().needed,0);
  assert.equal(move({kind:"delivery",po:3,units:90001}),null);
  apply({kind:"cancelPurchase",po:3});
  assert.equal(lot().needed,90000);
  assert.equal(lot().units,50000);
  assert.equal(move({kind:"delivery",po:3,units:50000}),null);
  assert.equal(view().history.length,1);
  assert.equal(view().lots[1].units,0);
});
