import {test} from "node:test";
import assert from "node:assert/strict";
import Fastify from "fastify";
import {secureRequests,siteOrigin} from "../server/security.mjs";
import {retention,backupHealth,writeStatus} from "../server/backup-policy.mjs";
import {mkdtemp,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";

test("browser protections apply before staff and customer writes",async t=>{
  const app=Fastify();
  t.after(()=>app.close());
  const site=siteOrigin("https://shop.example/",true);
  secureRequests(app,site);
  let writes=0;
  app.post("/api/save",async()=>({writes:++writes}));
  app.get("/inventory/dashboard",async()=>"owner");
  const page=await app.inject("/inventory/dashboard");
  assert.match(page.headers["cache-control"],/no-store/);
  assert.match(page.headers["strict-transport-security"],/max-age=/);
  assert.match(page.headers["content-security-policy"],/script-src 'self';/);
  assert.match(page.headers["content-security-policy"],/frame-ancestors 'none'/);
  const post=headers=>app.inject({method:"POST",url:"/api/save",headers});
  for(const headers of [{origin:"https://other.example"},{origin:"null"},{"sec-fetch-site":"cross-site"}])
    assert.equal((await post(headers)).statusCode,403);
  assert.equal(writes,0);
  assert.equal((await post({origin:site.origin})).statusCode,200);
  assert.equal((await post({})).statusCode,200);
});
test("manual public origins require HTTPS while loopback development remains available",()=>{
  assert.throws(()=>siteOrigin("http://shop.example",true));
  assert.throws(()=>siteOrigin("https://shop.example/cart"));
  assert.throws(()=>siteOrigin("https://user@shop.example"));
  assert.equal(siteOrigin("http://127.0.0.1:3000",true).protocol,"http:");
});
test("scheduled status distinguishes missing, old and failed backups without disclosing paths",async t=>{
  const root=await mkdtemp(join(tmpdir(),"atr-status-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const path=join(root,"status");
  assert.equal(retention(),14);
  for(const n of ["", "0", "-1", "1.5", "3651"]) assert.throws(()=>retention(n));
  assert.deepEqual(await backupHealth(),{state:"unconfigured"});
  assert.deepEqual(await backupHealth(path),{state:"unknown"});
  await writeStatus(path,true);
  const {verified,state}=await backupHealth(path);
  assert.equal(state,"verified");
  assert.equal((await backupHealth(path,verified+37*3600000)).state,"stale");
  await writeStatus(path,false);
  assert.deepEqual(await backupHealth(path),{state:"failed",verified});
  await writeFile(path,"broken");
  assert.deepEqual(await backupHealth(path),{state:"unknown"});
});
