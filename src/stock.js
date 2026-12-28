import { products } from "./products.js";

export const stockItems = products.flatMap(p => [2, 30].map(size => ({
  sku: p.id + "-" + size,
  name: p.name,
  image: p.id,
  size: size === 2 ? "۲ میل" : "۳۰ میل",
  price: size === 2 ? 150000 : p.price,
})));
stockItems.push(
  { sku: "kit", name: "پک نمونه اختصاصی", image: "kit", size: "ظرفیت کارگاه", price: 450000 },
  { sku: "custom", name: "شیشه اختصاصی", image: "atelier", size: "ظرفیت کارگاه", price: 1500000 },
);

export function stockStatus({ available, threshold }) {
  if (available === 0) return "empty";
  return available <= threshold ? "low" : "ok";
}

export const statusLabels = { empty: "ناموجود", low: "رو به اتمام", ok: "موجود" };
