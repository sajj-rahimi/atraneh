import sharp from "sharp";
import { randomUUID } from "node:crypto";
import { mediaKey } from "./storage.mjs";

export function mediaRoutes(app,store,authorize) {
  const limit = 10 * 1024 * 1024;
  app.addContentTypeParser(["image/jpeg","image/png","image/webp"],{parseAs:"buffer",bodyLimit:limit},(_,body,done)=>done(null,body));
  app.post("/media",{onRequest:authorize,bodyLimit:limit},async(req,reply)=>{
    if (!Buffer.isBuffer(req.body)) return reply.code(415).send({message:"invalid_image"});
    const id = "photo-"+randomUUID().replaceAll("-","");
    const versions = [];
    try {
      const input = sharp(req.body,{limitInputPixels:32000000,failOn:"error"});
      const meta = await input.metadata();
      if (!["jpeg","png","webp"].includes(meta.format) || meta.pages>1) throw new Error("Invalid image");
      for (const [size,width] of [["small",300],["medium",800],["large",1600]]) {
        const bytes = await input.clone().rotate().resize(width,width,{fit:"inside",withoutEnlargement:true})
          .webp({quality:84}).toBuffer();
        versions.push([id+"-"+size+".webp",bytes]);
      }
    } catch { return reply.code(400).send({message:"invalid_image"}); }
    for (const [key,bytes] of versions) await store.put(key,bytes);
    return {id};
  });
  app.get("/media/:key",async(req,reply)=>{
    const key = req.params.key;
    const bytes = mediaKey.test(key) && await store.get(key);
    if (!bytes) return reply.code(404).send({message:"missing_image"});
    return reply.header("Cache-Control","public, max-age=31536000, immutable")
      .header("X-Content-Type-Options","nosniff").type("image/webp").send(bytes);
  });
}
