import test from "node:test";
import assert from "node:assert/strict";
import {products} from "../src/products.js";
import {rankReadyProducts} from "../src/recommend.js";

test("recommendations respect exclusions, live availability and explicit preferences",()=>{
  const rank=opts=>rankReadyProducts(products,{family:"citrus",temperature:"cool"},opts);
  assert.equal(rank()[0].product.id,"citrus");
  assert.ok(!rank({avoid:["ترنج"]}).some(r=>r.product.id==="citrus"));
  assert.equal(rank({offers:{"tea-2":{available:true}}})[0].product.id,"tea");
  assert.equal(rankReadyProducts(products,{}, {prefer:"چرم"})[0].product.id,"leather");
  assert.equal(rank({hidden:products.map(p=>p.id)}).length,0);
});

import {newTicket,updateTicket} from "../src/service.js";
test("support complaints can be answered, closed and reopened without stale writes",()=>{
  const original=newTicket({kind:"complaint",text:"test"},products);
  const act=(t,action,staff=false)=>updateTicket(t,{action,text:"reply",revision:t.revision},staff);
  const reply=act(original,"reply",true);
  assert.equal(reply.state,"answered");
  assert.equal(updateTicket(reply,{action:"close",revision:0,text:"old"},true),null);
  const closed=act(reply,"close");
  assert.equal(act(closed,"reply"),null);
  assert.equal(act(closed,"reopen").state,"open");
});
