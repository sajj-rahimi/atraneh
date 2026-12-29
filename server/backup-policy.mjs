import {chmod,lstat,readFile,readdir,rename,unlink,rmdir,writeFile} from "node:fs/promises";
import {randomUUID} from "node:crypto";
import {join} from "node:path";
import {mediaKey} from "./storage.mjs";

export function retention(value="14") {
  if(!/^[1-9]\d*$/.test(value) || Number(value)>3650) throw Error("Invalid BACKUP_KEEP");
  return Number(value);
}

// Never recurse into unknown directories or remove files absent from the manifest.
export async function rotate(root,latest,keep,database) {
  const candidates=[];
  const prefix=/^\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d\.\d{3}Z-[a-zA-Z0-9]{6}$/;
  for(const dir of await readdir(root,{withFileTypes:true})) {
    const path=join(root,dir.name);
    if(!dir.isDirectory() || !prefix.test(dir.name) || path>=latest) continue;
    const file=join(path,"manifest.json");
    let manifest;
    try {
      if(!(await lstat(file)).isFile()) continue;
      manifest=JSON.parse(await readFile(file,"utf8"));
    } catch(e) {
      if(e.code==="ENOENT" || e instanceof SyntaxError) continue;
      throw e;
    }
    if(manifest.version!==1 || manifest.schedule!==database || !manifest.files?.["database.dump"]) continue;
    const names=Object.keys(manifest.files);
    if(names.some(n=>n!=="database.dump" && !mediaKey.test(n))) continue;
    names.push("manifest.json");
    const actual=await readdir(path,{withFileTypes:true});
    const expected=new Set(names);
    if(actual.length!==expected.size || actual.some(f=>!f.isFile() || !expected.has(f.name))) continue;
    candidates.push({path,names});
  }
  candidates.sort((a,b)=>a.path<b.path?1:-1);
  for(const {path,names} of candidates.slice(keep-1)) {
    for(const name of names) await unlink(join(path,name));
    await rmdir(path);
  }
}

export async function writeStatus(file,ok) {
  if(!file) return;
  let previous;
  try {previous=JSON.parse(await readFile(file,"utf8")).verified;}
  catch(e) {if(e.code!=="ENOENT" && !(e instanceof SyntaxError)) throw e;}
  const at=Date.now();
  const temp=file+"."+randomUUID();
  // This separate directory contains only timestamps, never backup data.
  await writeFile(temp,JSON.stringify({ok,at,verified:ok?at:previous||null}),{flag:"wx"});
  await chmod(temp,0o640);
  await rename(temp,file);
}

export async function backupHealth(file,now=Date.now()) {
  if(!file) return {state:"unconfigured"};
  try {
    const {ok,verified}=JSON.parse(await readFile(file,"utf8"));
    const valid=Number.isSafeInteger(verified) && verified>0 && verified<=now;
    if(ok===false) return {state:"failed",verified:valid?verified:null};
    if(ok!==true || !valid) return {state:"unknown"};
    return {state:now-verified>36*3600000?"stale":"verified",verified};
  } catch {return {state:"unknown"};}
}
