import { stockItems } from "./stock.js";

export function skuOf(id) {
  return id.startsWith("kit-") ? "kit" : id.startsWith("custom-") ? "custom" : id;
}

export function publicOffers(stock) {
  const bySku = new Map(stock.map(row => [row.sku, row]));
  const items = new Map(stockItems.map(item => [item.sku, item]));
  for (const row of stock) if (!row.material && row.price_irr != null) items.set(row.sku, row);
  return Object.fromEntries([...items.values()].map(item => {
    const row = bySku.get(item.sku);
    return [item.sku, {
      price: row?.price_irr == null ? item.price : row.price_irr / 10,
      available: !row?.paused && (row?.available ?? 1) > 0,
    }];
  }));
}

export function priceReason(previous, change) {
  const before = previous.toLocaleString("fa-IR");
  const after = change.price.toLocaleString("fa-IR");
  return "قیمت از " + before + " به " + after + " تومان · " +
    (change.paused ? "فروش متوقف" : "فروش فعال") + " · " + change.reason;
}
