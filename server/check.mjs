import {setTimeout as delay} from "node:timers/promises";
import {siteOrigin} from "./security.mjs";

if(!process.env.SITE_URL) throw Error("Set SITE_URL to the connected store origin");
const target=new URL("/health/ready",siteOrigin(process.env.SITE_URL));
for(let attempt=1;attempt<=3;attempt++) {
  let ok=false;
  const started=Date.now();
  try {
    const response=await fetch(target,{redirect:"error",signal:AbortSignal.timeout(6000),cache:"no-store"});
    ok=response.status===200 && (await response.json())?.ok===true;
  } catch { /* Keep transport errors and response bodies out of the log. */ }
  console.log(JSON.stringify({event:"readiness",at:Date.now(),attempt,ok,ms:Date.now()-started}));
  if(ok) break;
  if(attempt===3) process.exitCode=1;
  else await delay(5000);
}
