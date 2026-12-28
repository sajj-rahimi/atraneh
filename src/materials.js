import { products } from "./products.js";

export function suppliesFor(catalog = products) {
  return [
    ...catalog.map(p => ({
      sku: "liquid-" + p.id, name: "عطر آماده پرکنی " + p.name, image: p.photo || p.id, unit: "میل",
    })),
    { sku: "essence", name: "اسانس ترنج", image: "citrus", unit: "میل" },
    { sku: "base", name: "پایه عطر", image: "atelier", unit: "میل" },
    { sku: "vial", name: "ویال ۲ میل با درپوش" },
    { sku: "bottle", name: "شیشه ۳۰ میل" },
    { sku: "pump", name: "افشانه و درپوش" },
    { sku: "label-2", name: "برچسب نمونه" },
    { sku: "label-30", name: "برچسب شیشه" },
    { sku: "box", name: "جعبه ۳۰ میل" },
  ].map(item => ({ unit: "عدد", image: "kit", ...item }));

}
export const materials = suppliesFor(products);

export function planBatch(sku, requested, finished, supplies, catalogMaterials = materials) {
  const [id, size] = sku.split("-");
  const required = size === "30" ? ["bottle", "pump", "label-30", "box"] : ["vial", "label-2"];
  const produce = Math.max(0, requested - finished);
  const lines = ["liquid-" + id, ...required].map(code => {
    const material = catalogMaterials.find(item => item.sku === code);
    const row = supplies.find(item => item.sku === code);
    const perUnit = code === "liquid-" + id ? Number(size) : 1;
    const needed = produce * perUnit;
    return {
      ...material, ...row, perUnit, needed,
      shortage: Math.max(0, needed - row.available),
    };
  });
  const capacity = Math.min(...lines.map(line => Math.floor(line.available / line.perUnit)));
  const knownCosts = lines.every(line => line.unit_cost != null);
  const cost = knownCosts ? lines.reduce((total, line) => total + line.needed * line.unit_cost, 0) : null;
  return { produce, capacity, lines, cost };
}
