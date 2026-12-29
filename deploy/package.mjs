import {cpSync, mkdirSync, readFileSync, rmSync, writeFileSync} from "node:fs";
import {fileURLToPath} from "node:url";

process.chdir(fileURLToPath(new URL("../",import.meta.url)));
const dir = "build/liara";
rmSync(dir,{recursive:true,force:true});
mkdirSync(dir,{recursive:true});
for (const path of ["package.json","package-lock.json","index.html","storefront.html","vite.config.js","public","src","server",".dockerignore"])
  cpSync(path,dir+"/"+path,{recursive:true,filter:src=>!/(^|\/)\.env|\.test\.mjs$/.test(src)});
const dockerfile = readFileSync("Dockerfile.store","utf8");
if (!dockerfile.includes("ARG VITE_CHECKOUT_MODE=demo")) throw Error("Check checkout build settings");
writeFileSync(dir+"/Dockerfile",dockerfile.replace("ARG VITE_CHECKOUT_MODE=demo","ARG VITE_CHECKOUT_MODE=manual\nENV CHECKOUT_MODE=manual"));
writeFileSync(dir+"/liara.json",JSON.stringify({
  platform:"docker",port:3000,disks:[{name:"uploads",mountTo:"/data/uploads"}]
},null,2)+"\n");
