import { stageLabel } from "./fulfillment.js";

const tehran = new Intl.DateTimeFormat("sv-SE", { timeZone:"Asia/Tehran", dateStyle:"short" });
const dayMs = 86400000;
const dayOf = time => Date.parse(tehran.format(time)) / dayMs;
export const dateLabel = time => new Date(time).toLocaleDateString("fa-IR", {timeZone:"Asia/Tehran"});
const merchandise = order => order.total - (order.fee || 0);
const sum = (orders, fn) => orders.reduce((value, order) => value + fn(order), 0);

function popular(orders) {
  const products = new Map();
  for (const order of orders) {
    for (const {id,name,size,qty,price} of order.items) {
      const product = products.get(id) || { id,name,size,units:0,gross:0 };
      product.units += qty;
      product.gross += price * qty;
      products.set(id, product);
    }
  }
  return [...products.values()].sort((a,b) => b.units-a.units || b.gross-a.gross);
}

export function profilesFor(orders) {
  const groups = new Map();
  for (const order of orders) {
    // The static checkout only has one browser-local guest.
    const guest = order.customer ?? 1;
    if (!groups.has(guest)) groups.set(guest, []);
    groups.get(guest).push(order);
  }
  return [...groups].map(([id,history]) => {
    history.sort((a,b) => b.created-a.created || b.code-a.code);
    const purchases = history.filter(order => order.stage !== -1);
    return { id, history, count:purchases.length, net:sum(purchases,merchandise),
      products:popular(purchases), latest:history[0].created };
  }).sort((a,b) => b.latest-a.latest);
}

export function salesReport(orders, days = 30, now = Date.now()) {
  const end = dayOf(now);
  const start = days ? end-days+1 : -Infinity;
  const period = orders.filter(order => order.created <= now && dayOf(order.created) >= start);
  const active = period.filter(order => order.stage !== -1);
  const net = sum(active,merchandise);
  const discounts = sum(active,o => o.discount || 0);
  const shipping = sum(active,o => o.fee || 0);
  const customers = profilesFor(active);
  const first = days ? start : active.reduce((min,o) => Math.min(min,dayOf(o.created)),end);
  const interval = Math.ceil((end-first+1)/10);
  const trend = [];
  for (let day = first; day <= end; day+=interval) {
    const last = Math.min(end,day+interval-1);
    const label = n => dateLabel(n*dayMs).split("/").slice(1).join("/");
    trend.push({ label:day===last ? label(day) : label(day)+" – "+label(last), net:0, count:0 });
  }
  for (const order of active) {
    const group = trend[Math.floor((dayOf(order.created)-first)/interval)];
    group.net += merchandise(order);
    group.count++;
  }
  return {
    period, trend, customers, products:popular(active), net, discounts, gross:net+discounts, shipping,
    count:active.length, cancelled:period.length-active.length,
    delivered:active.filter(o=>o.stage===3).length,
    repeat:customers.filter(c=>c.count>1).length,
    average:active.length ? Math.round(net/active.length) : 0,
  };
}

export function salesSheets(report) {
  return [
    { name:"فروش", headings:["سفارش","تاریخ","مهمان","وضعیت","کد تخفیف","تخفیف","ارسال","فروش خالص","جمع با ارسال"],
      rows:report.period.map(o=>[o.code,dateLabel(o.created),o.customer??1,stageLabel(o),o.coupon||"—",
        ...(o.stage===-1 ? [0,0,0,0] : [o.discount||0,o.fee||0,merchandise(o),o.total])]) },
    { name:"محصولات", headings:["نام","حجم","کد","تعداد","فروش پیش از تخفیف"],
      rows:report.products.map(p=>[p.name,p.size,p.id,p.units,p.gross]) },
    { name:"مشتریان", headings:["مهمان","تعداد خرید","فروش خالص","آخرین خرید در بازه"],
      rows:report.customers.map(c=>[c.id,c.count,c.net,dateLabel(c.latest)]) },
  ];
}
