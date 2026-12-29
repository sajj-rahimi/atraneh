import test from "node:test";
import assert from "node:assert/strict";
import {calculateBlend} from "../src/formulas.js";
import {updateCase,guestView} from "../src/briefs.js";

test("blend scaling preserves hundredths and computes whole toman costs",()=>{
  const lots=[{id:"a",price:1000},{id:"b",price:2000}];
  const lines=[{ingredient:"a",points:7025},{ingredient:"b",points:2975}];
  assert.equal(calculateBlend(lines,lots,30).cost,38925);
  assert.equal(calculateBlend(lines,lots,2).parts[0].ml,1.405);
  assert.equal(calculateBlend([lines[1],lines[1]],lots,30),null);
});

test("drafts stay private and preparation freezes the chosen versions",()=>{
  const staff={name:"perfumer"};
  const formulas=["x","y","z"].map(id=>({id}));
  const row={id:"kit-012",stage:0,revision:0,feedback:[]};
  const draft=updateCase(row,{revision:0,stage:1,notes:"",formulas:["x","",""]},staff,formulas);
  assert.equal(draft.draft[0],"x");
  assert.equal(guestView(draft).draft,undefined);
  const ready=updateCase(draft,{revision:1,stage:2,notes:"",formulas:["x","y","z"]},staff,formulas,"ABCDEF123456",true);
  assert.equal(ready.draft,undefined);
  assert.equal(guestView(ready).batch,"ABCDEF123456");
  assert.equal(updateCase(ready,{revision:2,stage:1,notes:""},staff),null);
});
