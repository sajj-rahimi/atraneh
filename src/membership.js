import { connected } from "./navigation";
import { local } from "./store";
import { ordersApi } from "./orders";
import { normalizeAddress } from "./address";

export async function accountInfo() {
  if (connected) return ordersApi("account");
  return {addresses:JSON.parse(local.getItem("demo-addresses") || "[]")};
}

export async function saveAccount(username,action,value) {
  if (connected) return ordersApi("account/save",{username,action,value});
  const {addresses} = await accountInfo();
  if (action==="address" && addresses.length>=10) throw Error("حداکثر ۱۰ نشانی می‌توانی ذخیره کنی.");
  const next = action==="edit"?addresses.map(a=>a.id===value.id?{...normalizeAddress(value),id:a.id}:a)
    : action==="remove" ? addresses.filter(a=>a.id!==value)
    : [...addresses,{...normalizeAddress(value),id:String(Date.now())}];
  local.setItem("demo-addresses",JSON.stringify(next));
  return {addresses:next};
}
