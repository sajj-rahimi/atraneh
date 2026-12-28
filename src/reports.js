import { suppliesFor, planBatch } from "./materials.js";
import { variants as stockFor, stockStatus, statusLabels } from "./stock.js";

export function totalCost(lines, quantity) {
  let sum = 0;
  for (const line of lines) {
    if (!line[quantity]) continue;
    if (line.unit_cost == null) return null;
    sum += line[quantity] * line.unit_cost;
  }
  return sum;
}

export function inventoryReport(data, overhead = 0) {
  const stock = stockFor(data.catalog).map(item => {
    const row = data.stock.find(entry => entry.sku === item.sku);
    return { ...item, ...row, price: row.price_irr == null ? item.price : row.price_irr / 10 };
  });
  const variants = stock.filter(item => item.sku.includes("-")).map(item => {
    const { cost } = planBatch(item.sku, 1, 0, data.materials);
    const profit = cost == null ? null : item.price - cost - overhead;
    const margin = profit == null ? null : profit / item.price;
    return { ...item, cost, overhead, profit, margin };
  });
  const supplies = suppliesFor(data.catalog).map(item => {
    const row = data.materials.find(entry => entry.sku === item.sku);
    return { ...item, ...row, shortage: Math.max(0, row.threshold + 1 - row.available) };
  });
  const reorder = supplies.filter(item => item.shortage > 0);
  const value = variants.reduce((sum, item) => sum + item.price * item.available, 0);
  return { stock, variants, supplies, reorder, value, budget: totalCost(reorder, "shortage") };
}

export function purchaseList(lines) {
  return {
    name: "فهرست تأمین",
    headings: ["ماده یا بسته‌بندی", "واحد", "موجودی", "مقدار خرید", "فی (تومان)", "جمع (تومان)"],
    rows: lines.filter(line => line.shortage > 0).map(line => [
      line.name, line.unit, line.available, line.shortage, line.unit_cost,
      line.unit_cost == null ? null : line.shortage * line.unit_cost,
    ]),
  };
}

export function reportSheets(report, purchases) {
  const { stock, variants, supplies, reorder } = report;
  return [
    {
      name: "موجودی",
      headings: ["نام محصول", "نوع", "کد", "موجودی", "حد هشدار", "وضعیت"],
      rows: stock.map(item => [item.name, item.size, item.sku, item.available, item.threshold, statusLabels[stockStatus(item)]]),
    },
    {
      name: "حاشیه برآوردی",
      headings: ["نام محصول", "حجم", "فروش (تومان)", "مواد (تومان)", "سربار (تومان)", "مانده (تومان)", "حاشیه"],
      rows: variants.map(item => [item.name, item.size, item.price, item.cost, item.overhead, item.profit, item.margin]),
      percent: 6,
    },
    {
      name: "مواد و بسته‌بندی",
      headings: ["نام", "واحد", "موجودی", "حد هشدار", "آخرین فی (تومان)", "وضعیت"],
      rows: supplies.map(item => [item.name, item.unit, item.available, item.threshold, item.unit_cost, statusLabels[stockStatus(item)]]),
    },
    purchaseList(reorder),
    {
      name: "دفتر خرید",
      headings: ["تاریخ شمسی", "تأمین‌کننده", "نام", "واحد", "مقدار", "فی (تومان)", "جمع (تومان)", "شرح"],
      rows: purchases.map(row => {
        const item = supplies.find(m => m.sku === row.sku);
        return [new Date(row.created).toLocaleDateString("fa-IR", { timeZone: "Asia/Tehran" }),
          row.supplier, item.name, item.unit, row.delta, row.unit_cost, row.delta * row.unit_cost, row.reason];
      }),
    },
  ];
}
