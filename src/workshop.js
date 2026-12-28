import { materials, planBatch } from "./materials";
import { stockItems } from "./stock";
import { local } from "./store";
import { connected } from "./navigation";

const key = "atraneh:workshop-preview";
export const number = n => n.toLocaleString("fa-IR");
export const digits = value => value.replace(/[۰-۹٠-٩]/g, d => String(d.charCodeAt(0) % 16));

export function practice() {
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

function simulate(route, change) {
  const data = practice();
  if (!change) return data;
  if (route === "batches") {
    const finished = data.stock.find(row => row.sku === change.sku);
    const plan = planBatch(change.sku, change.requested, finished.available, data.materials);
    if ([finished, ...plan.lines].some(row => row.revision !== change.revisions[row.sku])) throw new Error("stale");
    if (!plan.produce || plan.capacity < plan.produce) throw new Error("insufficient");
    const reason = "تولید سری " + (++data.batch) + " · " + change.sku;
    for (const line of plan.lines) apply(data.materials.find(row => row.sku === line.sku), -line.needed, reason);
    apply(finished, plan.produce, reason);
  } else {
    const rows = route === "materials" ? data.materials : data.stock;
    const row = rows.find(item => item.sku === change.sku);
    if (row.revision !== change.revision) throw new Error("stale");
    const event = apply(row, change.delta, change.reason, change.threshold, change.purchase);
    if (change.purchase) data.purchases.unshift(event);
  }
  local.setItem(key, JSON.stringify(data));
  return data;
}

export async function workshop(token, route, change) {
  if (!connected) return simulate(route, change);
  async function request(path, body) {
    const response = await fetch("/api/" + path, {
      method: body ? "POST" : "GET",
      headers: { Authorization: "Bearer " + token, ...(body && { "Content-Type": "application/json" }) },
      body: JSON.stringify(body),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message);
    return result;
  }
  if (change) {
    const result = await request(route, change);
    return route === "inventory" ? { stock: result } : result;
  }
  const [stock, supplies, purchases] = await Promise.all([request("inventory"), request("materials"), request("purchases")]);
  return { stock, materials: supplies, purchases };
}
