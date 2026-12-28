import {test} from "node:test";
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createStorage,copyMedia} from "../server/storage.mjs";
import Fastify from "fastify";
import sharp from "sharp";
import {mediaRoutes} from "../server/media.mjs";

test("local upload re-encodes image, survives restart, and copies to S3 and back without overwriting", async t=>{
  const root = await mkdtemp(join(tmpdir(),"atr-media-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const env = {STORAGE_PATH:root};
  const app = Fastify({bodyLimit:16384});
  mediaRoutes(app,createStorage(env),async(req,reply)=>{if(!req.headers.authorization) return reply.code(401).send({});});
  t.after(()=>app.close());
  const headers = {"content-type":"image/png",authorization:"test"};
  const upload = payload=>app.inject({url:"/media",method:"POST",headers,payload});
  assert.equal((await app.inject({url:"/media",method:"POST"})).statusCode,401);
  assert.equal((await upload(Buffer.from("invalid"))).statusCode,400);
  const png=await sharp({create:{width:1800,height:1200,channels:3,background:"green"}}).png().toBuffer();
  const {id}=(await upload(png)).json();
  assert.ok(id);
  const local=createStorage(env);
  for (const [size,width] of [["small",300],["medium",800],["large",1600]]) {
    const key=id+"-"+size+".webp";
    const bytes=await local.get(key);
    assert.ok((await app.inject("/media/"+key)).rawPayload.equals(bytes));
    const meta=await sharp(bytes).metadata();
    assert.equal(meta.width,width);
    assert.equal(meta.format,"webp");
  }
  await assert.rejects(local.get("../env"));
  assert.throws(()=>createStorage({STORAGE_DRIVER:"s3"}),/Missing/);
  const files=new Map();
  const mock=createServer(async(req,res)=>{
    const key=req.url.split("?")[0].slice("/bucket/".length);
    if(req.url.includes("list-type=2")){
      res.setHeader("Content-Type","application/xml");
      return res.end("<ListBucketResult>"+[...files.keys()].map(k=>"<Contents><Key>"+k+"</Key></Contents>").join("")+"</ListBucketResult>");
    }
    if(req.method==="PUT"){
      const chunks=[];
      for await(const chunk of req) chunks.push(chunk);
      files.set(key,Buffer.concat(chunks));
      return res.end();
    }
    if (!files.has(key)) res.statusCode=404;
    res.end(files.get(key));
  });
  await new Promise(resolve=>mock.listen(0,"127.0.0.1",resolve));
  t.after(()=>mock.close());
  const remote=createStorage({STORAGE_DRIVER:"s3",S3_BUCKET:"bucket",S3_ACCESS_KEY:"mock",S3_SECRET_KEY:"mock",
    S3_ENDPOINT:"http://127.0.0.1:"+mock.address().port});
  assert.deepEqual(await copyMedia(local,remote),{copied:3,verified:3});
  assert.equal((await copyMedia(local,remote)).copied,0);
  await rm(join(root,id+"-medium.webp"));
  assert.equal((await copyMedia(remote,local)).copied,1);
  files.set([...files.keys()][0],Buffer.from("different"));
  await assert.rejects(copyMedia(local,remote),/Different content/);
});
