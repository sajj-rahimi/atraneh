import {financeEntry,financials} from "./financials";
import {movement,productionView} from "./atelierLedger";
import { libraryEntry } from "./formulas";
import { newCase, updateCase, validBriefs } from "./briefs";
import { discountFor, validCampaign } from "./discounts";
import { initialCatalog, validProduct } from "./catalog";
import { skuOf, publicOffers, priceReason } from "./pricing";
import { transition, quantities } from "./fulfillment";
import { materials, planBatch } from "./materials";
import { variants, stockItems } from "./stock";
import { local } from "./store";
import { connected, manualCheckout } from "./navigation";

const key = "atraneh:workshop-preview";
export const number = n => n.toLocaleString("fa-IR");
export const digits = value => value.replace(/[۰-۹٠-٩]/g, d => String(d.charCodeAt(0) % 16));

const ordersKey = "atraneh:orders";
export function readOrders() {
  try {
    const receipts = JSON.parse(local.getItem(ordersKey));
    return Array.isArray(receipts) ? receipts : [];
  } catch {
    return [];
  }
}

function inventoryData() {
  const saved = local.getItem(key);
  if (saved) return JSON.parse(saved);
  const previous = local.getItem("atraneh:inventory-preview");
  const stock = previous ? JSON.parse(previous) : stockItems.map(({ sku }, index) => ({
    sku, available: [18, 4, 0, 12, 21, 7, 15, 8, 13, 2, 9, 14, 6, 10][index] ?? 25,
    threshold: 5, revision: 0, history: [],
  }));
  const supplies = materials.map(({ sku, unit }) => ({
    sku, available: unit === "میل" ? 4800 : 230,
    unit_cost: unit === "میل" ? 8500 : 12000, threshold: 20, revision: 0, history: [],
  }));
  return { stock, materials: supplies, purchases: [], batch: 0 };
}

function apply(row, delta, reason, threshold = row.threshold, purchase) {
  row.available += delta;
  row.threshold = threshold;
  row.revision++;
  if (purchase) row.unit_cost = purchase.unit_cost;
  const event = { sku: row.sku, delta, balance: row.available, threshold, reason,
    revision: row.revision, created: Date.now(), ...purchase };
  row.history = [event, ...row.history].slice(0, 10);
  return event;
}

export function practice() {
  const library={
    ingredients:["ترنج","چوب"].map((name,i)=>({id:String(i),name,lot:"DEMO",price:8000+i*2000})),
    formulas:[7000,6000,5000].map((points,i)=>({id:"demo"+i,name:"باغ تمرینی",version:i+1,ml:30,
      lines:[{ingredient:"0",points},{ingredient:"1",points:10000-points}]}))
  };
  return { library,cases:[], campaigns:[], catalog:initialCatalog, ...inventoryData(), orders: readOrders() };
}

function persist(data) {
  const { orders, ...inventory } = data;
  local.setItem(key, JSON.stringify(inventory));
  local.setItem(ordersKey, JSON.stringify(orders));
  return data;
}

export function reserve(receipt, briefs={}) {
  const data = practice();
  const offers = publicOffers(data.stock);
  for (const item of receipt.items) {
    const offer = offers[skuOf(item.id)];
    if (!offer?.available) throw new Error("فروش این کالا در حال حاضر امکان‌پذیر نیست.");
    if (item.price !== offer.price) throw new Error("قیمت تغییر کرده است. سبد خرید را دوباره بررسی کن.");
  }
  for (const [sku, qty] of quantities(receipt.items)) {
    const row = data.stock.find(item => item.sku === sku);
    if (!row || row.available < qty) throw new Error("موجودی کافی نیست. تعداد یا حجم کالا را در سبد تغییر بده.");
    apply(row, -qty, "رزرو سفارش " + number(receipt.code));
  }
  if (receipt.coupon) {
    const campaign = data.campaigns.find(c => c.code === receipt.coupon);
    const subtotal = receipt.items.reduce((sum,item) => sum + item.qty * item.price,0);
    const discount = discountFor(campaign,subtotal);
    if (!discount || discount !== receipt.discount || subtotal+receipt.fee-discount !== receipt.total)
      throw new Error("کد تخفیف دیگر معتبر نیست. به مرحله تحویل برگرد.");
    campaign.used++;
  }
  if (!validBriefs(briefs,receipt.items)) throw new Error("پاسخ‌ها معتبر نیستند.");
  for (const item of receipt.items.filter(i=>i.profile)) data.cases.unshift(newCase(receipt,item,briefs[item.id]));
  for(const item of receipt.items) {
    const row=data.cases.find(c=>c.finalCode && "custom-"+c.finalCode===item.id);
    if(row) row.reorders=[...(row.reorders||[]),{code:receipt.code,qty:item.qty}];
  }
  data.orders.unshift({ ...receipt, reserved: true });
  return persist(data);
}

function previewId(bytes) {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)),n=>n.toString(16).padStart(2,"0")).join("").toUpperCase();
}

function simulate(route, change) {
  const data = practice();
  if (!change) return data;
  if(route==="finance") {
    const entry=financeEntry(financials(data),change,"مدیر");
    if(!entry) throw new Error("invalid_finance");
    data.entries=[entry,...(data.entries||[])];
    return persist(data);
  }
  if(route==="perfumer" && change.movement) {
    const event=movement(productionView(data.library,data.cases,data.orders,data.ledger),change.movement,"عطرساز");
    if(!event) throw new Error("stale_production");
    data.ledger=[event,...(data.ledger||[])];
    return persist(data);
  }
  if(route==="perfumer" && change.libraryEntry) {
    const input=change.libraryEntry;
    const entry=libraryEntry(data.library,input,"عطرساز");
    if(!entry) throw new Error("invalid_formula");
    if(entry.lot && data.library.ingredients.some(i=>i.name===entry.name && i.lot===entry.lot)) throw new Error("duplicate_formula");
    data.library[input.kind+"s"].unshift({...entry,id:previewId(16),created:Date.now()});
    return persist(data);
  }
  if(route==="perfumer" && change.demoCase) {
    const price=publicOffers(data.stock).kit.price;
    return reserve({code:(data.orders[0]?.code||1000)+1,created:Date.now(),pickup:true,delivery:"تحویل حضوری",
      reference:"DEMO-"+Date.now(),fee:0,count:1,total:price,
      items:[{id:"kit-012",profile:[0,1,2],image:"kit",name:"پک تمرینی",size:"۳ × ۲ میل",price,qty:1}]});
  }
  if (route === "fulfillment") {
    if (change.sample) {
      const item = variants(data.catalog).find(item => item.sku.includes("-") && data.stock.some(row => row.sku === item.sku && !row.paused && row.available > 0));
      if (!item) throw new Error("insufficient");
      const price = publicOffers(data.stock)[item.sku].price;
      return reserve({ code: (data.orders[0]?.code || 1000) + 1, created: Date.now(),
        pickup: false, delivery: "ارسال با پست", reference: "DEMO-" + Date.now(), fee: 65000,
        items: [{ ...item, price, id: item.sku, qty: 1 }], total: price + 65000, count: 1 });
    }
    const index = data.orders.findIndex(item => item.code === change.code);
    const next = transition(data.orders[index], change);
    if (!next) throw new Error("invalid_transition");
    if (next.stage === -1 && next.reserved) {
      for (const [sku, qty] of quantities(next.items)) {
        apply(data.stock.find(row => row.sku === sku), qty, "لغو سفارش " + number(next.code));
      }
    }
    if(next.stage===-1) for(const c of data.cases) if(c.reorders) c.reorders=c.reorders.filter(o=>o.code!==next.code);
    data.orders[index] = next;
    if (next.stage===-1) data.cases = data.cases.filter(c=>c.code!==next.code);
    return persist(data);
  }
  if (route==="perfumer" || route==="my-samples") {
    const i = data.cases.findIndex(c=>c.code===change.code && c.id===change.id);
    const next = updateCase(data.cases[i],change,route==="perfumer" ? {name:"عطرساز"} : null,data.library.formulas,previewId(6));
    if (!next) throw new Error("stale");
    data.cases[i] = next;
  } else if (route === "campaigns") {
    const existing = data.campaigns.find(c=>c.code === change.code);
    if (typeof change.active === "boolean") {
      if (!existing || existing.active === change.active) throw new Error("stale");
      existing.active = change.active;
    } else {
      if (existing) throw new Error("duplicate_campaign");
      if (!validCampaign(change)) throw new Error("invalid_campaign");
      data.campaigns.unshift({...change, active:true, used:0, expires:Date.now()+change.days*86400000});
    }
  } else if (route === "catalog") {
    const { entry, opening } = change;
    if (!validProduct(entry,opening)) throw new Error("invalid_product");
    const existing = data.catalog.find(p => p.id === entry.id);
    if (opening && existing) throw new Error("duplicate_product");
    if (!opening && existing?.revision !== entry.revision) throw new Error("stale");
    const details = {...entry, revision:entry.revision+1};
    if (opening) {
      data.catalog = [...data.catalog, details];
      for (const size of [2,30]) {
        const {price,quantity} = opening[size];
        const row = {sku:entry.id+"-"+size, price_irr:price*10, available:0, revision:0, threshold:5, history:[]};
        if (quantity) apply(row, quantity, "موجودی اولیه");
        data.stock.push(row);
      }
      data.materials.push({sku:"liquid-"+entry.id, available:0, threshold:5, revision:0, history:[]});
    } else data.catalog = data.catalog.map(p => p.id === entry.id ? details : p);
  } else if (route === "pricing") {
    const row = data.stock.find(item => item.sku === change.sku);
    if (row.revision !== change.revision) throw new Error("stale");
    const previous = publicOffers(data.stock)[row.sku].price;
    row.price_irr = change.price * 10;
    row.paused = change.paused;
    apply(row, 0, priceReason(previous, change));
  } else if (route === "batches") {
    const finished = data.stock.find(row => row.sku === change.sku);
    const plan = planBatch(change.sku, change.requested, finished.available, data.materials);
    if ([finished, ...plan.lines].some(row => row.revision !== change.revisions[row.sku])) throw new Error("stale");
    if (!plan.produce || plan.capacity < plan.produce) throw new Error("insufficient");
    const reason = "تولید سری " + (++data.batch) + " · " + change.sku;
    for (const line of plan.lines) apply(data.materials.find(row => row.sku === line.sku), -line.needed, reason);
    apply(finished, plan.produce, reason);
    data.batches=[{sku:change.sku,quantity:plan.produce,cost_toman:plan.cost,created:Date.now()},...(data.batches||[])];
  } else {
    const rows = route === "materials" ? data.materials : data.stock;
    const row = rows.find(item => item.sku === change.sku);
    if (row.revision !== change.revision) throw new Error("stale");
    const event = apply(row, change.delta, change.reason, change.threshold, change.purchase);
    if (change.purchase) data.purchases.unshift(event);
  }
  const { orders, ...inventory } = data;
  local.setItem(key, JSON.stringify(inventory));
  return data;
}

export async function staffSession(token, logout = false) {
  const response = await fetch(logout ? "/api/logout" : "/api/session", {
    method:"POST", headers:{Authorization:(logout ? "Session " : "Bearer ") + token},
  });
  const result = await response.json();
  if (!response.ok) throw Error(result.message);
  return result;
}

export async function workshop(token, route, change) {
  if (!connected) return simulate(route, change);
  async function request(path, body) {
    const response = await fetch("/api/" + path, {
      method: body ? "POST" : "GET",
      headers: { Authorization: "Session " + token, ...(body && { "Content-Type": "application/json" }) },
      body: JSON.stringify(body),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message);
    return result;
  }
  if(change?.movement) return request("formulas",{movement:change.movement});
  if(change?.refreshProduction) return request("formulas?view=production");
  if(change?.libraryEntry) return request("formulas",change.libraryEntry);
  if (change?.payment && route==="fulfillment") await request("payments",change.payment);
  else if (change) {
    const result = await request(route, change);
    return route === "inventory" ? { stock: result } : result;
  }
  const staff = await request("staff");
  if (staff.role==="perfumer") return {staff,stock:[],...await request("formulas?view=production"),cases:await request("perfumer")};
  if (staff.role==="fulfillment") return {staff,stock:[],orders:await request("fulfillment")};
  const [atelier, stock, supplies, purchases, orders, catalog, campaigns, cases, operations, activity, payments] = await Promise.all([request("formulas?view=production"),request("inventory"), request("materials"), request("purchases"), request("fulfillment"),request("catalog"),request("campaigns"),request("perfumer"),request("operations").catch(()=>null),request("activity").catch(()=>null),manualCheckout?request("payments"):null]);
  const finance=["finance","dashboard"].includes(route)?await request("finance"):{};
  return { staff,...finance,...atelier,operations,activity,payments,stock, materials: supplies, purchases, orders, catalog, campaigns, cases };
}
