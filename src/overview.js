import {financials,monthOf} from "./financials.js";
import {productionView} from "./atelierLedger.js";
import {stockStatus,variants} from "./stock.js";
import {suppliesFor} from "./materials.js";

const day=new Intl.DateTimeFormat("fa-IR",{timeZone:"Asia/Tehran",day:"numeric",month:"short"});
export function overview(data,now=Date.now()) {
  const finance=data.finance||financials(data,now);
  const production=data.production||productionView(data.library,data.cases,data.orders,data.ledger);
  const month=finance.months.find(m=>m.month===monthOf(now))||finance.months[0];
  const days=Array.from({length:7},(_,i)=>({label:day.format(now-(6-i)*86400000),receipts:0,count:0}));
  for(const e of finance.activity) {
    const time=new Date(e.at).getTime();
    if(e.kind || e.amount<=0 || time>now || time<now-8*86400000) continue;
    const entry=days.find(d=>d.label===day.format(new Date(e.at)));
    if(entry) {entry.receipts+=e.amount;entry.count++;}
  }
  const open=data.orders.filter(o=>(!o.payment||o.payment==="paid") && (o.stage??0)>=0 && (o.stage??0)<3)
    .sort((a,b)=>Number(a.stage===2)-Number(b.stage===2)||a.created-b.created);
  const cases=data.cases.filter(c=>[0,1,3].includes(c.stage))
    .sort((a,b)=>Number(b.stage===3)-Number(a.stage===3)||a.created-b.created);
  const alerts=[];
  for(const [tab,rows,list] of [["inventory",data.stock,variants(data.catalog)],["materials",data.materials,suppliesFor(data.catalog)]]) {
    for(const row of rows) {
      const item=list.find(i=>i.sku===row.sku);
      if(item && stockStatus(row)!=="ok") alerts.push({...item,...row,tab});
    }
  }
  alerts.sort((a,b)=>a.available-b.available);
  return {month,days,open,cases,alerts,production,
    review:data.payments?.filter(p=>p.state==="review").length||0,
    due:finance.balances.reduce((sum,v)=>sum+v.due,0),
    low:production.plan.filter(l=>l.low).length,
    missing:production.jobs.filter(j=>j.shortage).length};
}
