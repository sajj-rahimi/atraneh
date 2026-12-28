import { createStorage, copyMedia } from "./storage.mjs";
import { mkdir } from "node:fs/promises";

const target = process.argv[2];
if (!["s3","local"].includes(target)) throw new Error("Choose destination: npm run media:copy -- s3 | local");
if (target === "local") await mkdir(process.env.STORAGE_PATH || "data/uploads",{recursive:true});
const storage = driver => createStorage({...process.env,STORAGE_DRIVER:driver});
const result = await copyMedia(storage(target==="s3"?"local":"s3"),storage(target));
console.log(result);
