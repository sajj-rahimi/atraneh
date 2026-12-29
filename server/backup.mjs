import {retention,rotate,writeStatus} from "./backup-policy.mjs";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { closeSync, createReadStream, openSync } from "node:fs";
import { lstat,rm,mkdir, mkdtemp, readFile, rename, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { createStorage, mediaKey } from "./storage.mjs";
import { photoId } from "../src/media.js";

process.umask(0o077);
const {PG_TOOLS_CONTAINER, PGDATABASE, BACKUP_DIR, RESTORE_DATABASE, RESTORE_STORAGE_PATH} = process.env;
const [, , action, source] = process.argv;
const dump = "database.dump";

function pg(database, command, args, input, output) {
  if (!database || !/^[\w.-]+$/.test(database)) throw Error("Set a simple database name");
  const env = {...process.env, PGDATABASE:database};
  const pass = ["PGDATABASE","PGUSER","PGPASSWORD","PGHOST","PGPORT","PGSSLMODE"]
    .filter(key=>env[key]).flatMap(key=>["-e",key]);
  const argv = PG_TOOLS_CONTAINER ? ["docker","exec","-i",...pass,PG_TOOLS_CONTAINER,command] : [command];
  const result = spawnSync(argv[0], [...argv.slice(1),...args], {
    env, stdio:[input ?? "ignore",output ?? "pipe","inherit"], encoding:"utf8"
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error(command+" failed");
  return result.stdout?.trim();
}
function query(database, sql) {
  return pg(database,"psql",["-XAt","-v","ON_ERROR_STOP=1","-c",sql]);
}
async function digest(path) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest("hex");
}
async function backup(scheduled=false) {
  const root = resolve(BACKUP_DIR || "data/backups");
  const keep=scheduled?retention(process.env.BACKUP_KEEP):null;
  if(scheduled) {
    if(!BACKUP_DIR || !(await lstat(root)).isDirectory()) throw Error("Missing backup directory");
    if(!PGDATABASE) throw Error("Missing PGDATABASE");
  } else await mkdir(root,{recursive:true});
  const dir = await mkdtemp(join(root,".partial-"));
  try {
    const file = openSync(join(dir,dump),"wx");
    try { pg(PGDATABASE,"pg_dump",["-Fc","--no-acl","--no-owner","--exclude-table-data=public.member_sessions"],undefined,file); }
    finally { closeSync(file); }
    const store = createStorage();
    const ids = JSON.parse(query(PGDATABASE,"SELECT coalesce(json_agg(details),'[]') FROM demo_products"))
      .flatMap(item=>[item.photo,...(item.gallery || [])]).filter(id=>photoId.test(id));
    const keys = new Set(await store.list().catch(error=>{
      if (!scheduled && store.driver==="local" && error.code==="ENOENT" && !ids.length) return [];
      throw error;
    }));
    for (const id of ids) for (const size of ["small","medium","large"]) {
      if (!keys.has(id+"-"+size+".webp")) throw Error("Missing photo variant for "+id);
    }
    const files = {[dump]:await digest(join(dir,dump))};
    for (const key of keys) {
      const bytes = await store.get(key);
      if (!bytes?.length) throw Error("Missing image "+key);
      await writeFile(join(dir,key),bytes,{flag:"wx"});
      files[key] = await digest(join(dir,key));
    }
    await writeFile(join(dir,"manifest.json"), JSON.stringify({version:1,files,...(scheduled && {schedule:PGDATABASE})},null,2));
    await verify(dir);
    const destination = join(root,new Date().toISOString().replaceAll(":","-")+"-"+dir.slice(-6));
    await rename(dir,destination);
    if(scheduled) await rotate(root,destination,keep,PGDATABASE);
    console.log(destination);
  } finally { await rm(dir,{recursive:true,force:true}); }
}
async function verify(dir) {
  const {version,files} = JSON.parse(await readFile(join(dir,"manifest.json"),"utf8"));
  if (version !== 1 || !files?.[dump]) throw Error("Invalid backup manifest");
  for (const [key,expected] of Object.entries(files)) {
    if (key !== dump && !mediaKey.test(key)) throw Error("Invalid backup filename");
    if (await digest(join(dir,key)) !== expected) throw Error("Checksum mismatch for "+key);
  }
  const file = openSync(join(dir,dump),"r");
  try { pg("postgres","pg_restore",["--list"],file,"ignore"); }
  finally { closeSync(file); }
  return Object.keys(files).filter(key=>key!==dump);
}
async function restore(dir, keys) {
  if (!RESTORE_STORAGE_PATH || !RESTORE_DATABASE || RESTORE_DATABASE === PGDATABASE)
    throw Error("Choose a separate RESTORE_DATABASE and new RESTORE_STORAGE_PATH");
  const occupied = query(RESTORE_DATABASE,`SELECT EXISTS (
    SELECT FROM pg_class c JOIN pg_namespace n ON c.relnamespace=n.oid
    WHERE n.nspname !~ '^pg_' AND n.nspname <> 'information_schema')`);
  if (occupied !== "f") throw Error("Restore database is not empty");
  await mkdir(RESTORE_STORAGE_PATH);
  for (const key of keys) {
    await writeFile(join(RESTORE_STORAGE_PATH,key),await readFile(join(dir,key)),{flag:"wx"});
  }
  const file = openSync(join(dir,dump),"r");
  try {
    pg(RESTORE_DATABASE,"pg_restore",["--single-transaction","--no-owner","--no-acl","-d",RESTORE_DATABASE],file);
  } finally { closeSync(file); }
  console.log("Restored database and "+keys.length+" images");
}
if(action==="scheduled") {
  try {await backup(true);}
  catch(error) {
    await writeStatus(process.env.BACKUP_STATUS_FILE,false).catch(()=>console.error("Cannot publish backup failure status"));
    throw error;
  }
  await writeStatus(process.env.BACKUP_STATUS_FILE,true);
} else if (action === "backup") await backup();
else if (source && ["verify","restore"].includes(action)) {
  const keys = await verify(source);
  if (action==="restore") await restore(source,keys);
  else console.log("Verified archive and "+keys.length+" images");
} else throw Error("Use backup, verify <directory> or restore <directory>");
