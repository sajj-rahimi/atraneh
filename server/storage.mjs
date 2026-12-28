import { mkdir, readFile, readdir, writeFile, link, unlink } from "node:fs/promises";
import { join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { S3Client, GetObjectCommand, PutObjectCommand, ListObjectsV2Command } from "@aws-sdk/client-s3";

export const mediaKey = /^photo-[0-9a-f]{32}-(small|medium|large)\.webp$/;
function checked(key) {
  if (!mediaKey.test(key)) throw new Error("Invalid product image key");
  return key;
}

export function createStorage(env = process.env) {
  const driver = env.STORAGE_DRIVER || "local";
  if (driver === "local") {
    const root = resolve(env.STORAGE_PATH || "data/uploads");
    return {
      driver,
      async list() { return (await readdir(root)).filter(key => mediaKey.test(key)); },
      async get(key) {
        try { return await readFile(join(root,checked(key))); }
        catch (error) { if (error.code !== "ENOENT") throw error; return null; }
      },
      async put(key,bytes) {
        const destination = join(root,checked(key));
        await mkdir(root,{recursive:true});
        const temp = join(root,"."+randomUUID());
        await writeFile(temp,bytes,{flag:"wx"});
        try { await link(temp,destination); } finally { await unlink(temp); }
      },
    };
  }
  if (driver !== "s3") throw new Error("STORAGE_DRIVER must be local or s3");
  for (const name of ["S3_BUCKET","S3_ACCESS_KEY","S3_SECRET_KEY"])
    if (!env[name]) throw new Error("Missing "+name);
  const Bucket = env.S3_BUCKET;
  const prefix = "atraneh/products/";
  const client = new S3Client({
    region:env.S3_REGION || "us-east-1", endpoint:env.S3_ENDPOINT || undefined,
    forcePathStyle:env.S3_PATH_STYLE !== "false", requestChecksumCalculation:"WHEN_REQUIRED",
    credentials:{accessKeyId:env.S3_ACCESS_KEY,secretAccessKey:env.S3_SECRET_KEY},
  });
  return {
    driver,
    async list() {
      const keys = [];
      let token;
      do {
        const page = await client.send(new ListObjectsV2Command({Bucket,Prefix:prefix,ContinuationToken:token}));
        for (const item of page.Contents || []) {
          const key = item.Key.slice(prefix.length);
          if (mediaKey.test(key)) keys.push(key);
        }
        token = page.NextContinuationToken;
      } while (token);
      return keys;
    },
    async get(key) {
      try {
        const response = await client.send(new GetObjectCommand({Bucket,Key:prefix+checked(key)}));
        return Buffer.from(await response.Body.transformToByteArray());
      } catch (error) { if (error.name !== "NoSuchKey") throw error; return null; }
    },
    async put(key,bytes) {
      await client.send(new PutObjectCommand({Bucket,Key:prefix+checked(key),Body:bytes,
        ContentType:"image/webp",IfNoneMatch:"*"}));
    },
  };
}

export async function copyMedia(source,target) {
  const keys = await source.list();
  const existing = new Set(await target.list());
  let copied = 0;
  for (const key of keys) {
    const bytes = await source.get(key);
    if (!bytes) throw new Error("Source missing: "+key);
    if (!existing.has(key)) {
      await target.put(key,bytes);
      copied++;
    }
    const saved = await target.get(key);
    if (!saved?.equals(bytes)) throw new Error("Different content at destination: "+key);
  }
  return {copied,verified:keys.length};
}
