export function stageLabel(order) {
  if (order.payment && order.payment!=="paid") return ({
    waiting:"در انتظار واریز",review:"بررسی واریز",expired:"رزرو منقضی شد",
    cancelled:"لغو شد",refunded:"بازپرداخت شد",rejected:"رد واریز"
  })[order.payment];
  if (order.payment==="paid" && !order.stage) return "پرداخت تأیید شد";
  return ({
    [-1]: "لغو شد", 0: "رزرو شد", 1: "در حال آماده‌سازی",
    2: order.pickup ? "آماده دریافت از کارگاه" : "تحویل به پست", 3: "تحویل شد",
  })[order.stage ?? 0];
}

export function transition(order, { expected, stage, tracking = "" }) {
  if (!order || expected !== (order.stage ?? 0) || expected < 0 || expected >= 3) return null;
  if (stage === -1 ? expected >= 2 : stage !== expected + 1) return null;
  const shipping = stage === 2 && !order.pickup;
  if (shipping ? !/^[A-Za-z0-9-]{5,40}$/.test(tracking) : tracking !== "") return null;
  const event = { stage, at: Date.now() };
  return { ...order, stage, ...(shipping && { tracking }), events: [...(order.events || []), event] };
}

export function quantities(items) {
  const demand = new Map();
  for (const { id, qty } of items) {
    const sku = id.startsWith("kit-") ? "kit" : id.startsWith("custom-") ? "custom" : id;
    demand.set(sku, (demand.get(sku) || 0) + qty);
  }
  return [...demand].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
}
