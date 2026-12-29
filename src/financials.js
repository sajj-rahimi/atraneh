import {lotCost} from "./procurement.js";

const calendar=new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn",{timeZone:"Asia/Tehran",year:"numeric",month:"2-digit"});
export function monthOf(at) {
  const parts=calendar.formatToParts(new Date(at));
  return ["year","month"].map(k=>parts.find(p=>p.type===k).value).join("-");
}
export const categories=["اجاره","ارسال","تبلیغات","حقوق و خدمات","قبوض","سایر"];
const blank=month=>({month,sales:0,refunds:0,direct:0,expenses:0,settled:0,productionPaid:0,missing:[]});

export function financials({orders=[],ledger=[],purchases=[],batches=[],entries=[]},now=Date.now()) {
  const periods=new Map(),suppliers=new Map(),activity=[];
  function period(at) {
    const key=monthOf(at);
    if(!periods.has(key)) periods.set(key,blank(key));
    return periods.get(key);
  }
  period(now);
  function bill(id,name,amount) {
    if(!suppliers.has(id)) suppliers.set(id,{id,name,billed:0,paid:0});
    suppliers.get(id).billed+=amount;
  }
  for(const p of purchases) bill("catalog:"+p.supplier,p.supplier,p.delta*p.unit_cost);
  const ordersByPO=new Map(),produced=new Set();
  for(const e of [...ledger].reverse()) {
    if(e.kind==="purchase") ordersByPO.set(e.po,{...e,received:0});
    if(e.kind==="delivery") {
      const p=ordersByPO.get(e.po);
      p.received+=e.units;
    }
    if(e.job) {
      produced.add(e.key);
      period(e.at).direct+=e.cost;
    }
  }
  for(const p of ordersByPO.values()) if(p.received)
    bill("atelier:"+p.supplier,p.name,lotCost(p.received,p.price));
  for(const e of [...ledger].reverse()) {
    const supplier=suppliers.get("atelier:"+e.id);
    if(e.kind==="supplier" && supplier) supplier.name=e.name;
  }
  const unbatched=new Map();
  const costs=entries.filter(e=>e.kind==="unitCost");
  const latest=new Map([...costs].reverse().map(e=>[e.key,e.amount]));
  const sorted=[...batches].sort((a,b)=>new Date(b.created)-new Date(a.created));
  for(const o of orders) {
    if(o.payment ? !["paid","refunded"].includes(o.payment) : o.stage===-1) continue;
    const paid=o.paidAt||o.created;
    const m=period(paid);
    m.sales+=o.total;
    activity.push({at:paid,label:"دریافت سفارش "+o.code,amount:o.total});
    if(o.payment==="refunded") {
      const at=o.refundedAt||paid;
      period(at).refunds+=o.total;
      activity.push({at,label:"بازپرداخت سفارش "+o.code,amount:-o.total});
    }
    for(const item of o.items) {
      if(/^(kit|custom)-/.test(item.id)) {
        if(!produced.has(o.code+":"+item.id) && (o.payment!=="refunded"||o.returned)) m.missing.push(o.code);
        continue;
      }
      const batch=sorted.find(b=>b.sku===item.id && new Date(b.created)<=new Date(paid));
      const key=o.code+":"+item.id;
      if(batch?.cost_toman==null) {
        const unit=latest.get(key);
        unbatched.set(key,{key,unit,month:m.month,code:o.code,sku:item.id,qty:(unbatched.get(key)?.qty||0)+item.qty});
        if(unit==null) {
          const refund=o.payment==="refunded"&&!o.returned?period(o.refundedAt||paid):null;
          if(refund!==m) {
            m.missing.push(o.code);
            refund?.missing.push(o.code);
          }
          continue;
        }
      }
      const cost=batch?.cost_toman==null?latest.get(key)*item.qty:Math.round(Number(batch.cost_toman)*item.qty/batch.quantity);
      m.direct+=cost;
      if(o.payment==="refunded"&&!o.returned) period(o.refundedAt||paid).direct-=cost;
    }
  }
  const reversed=new Set(entries.map(e=>e.reverse));
  for(const e of entries) {
    if(e.kind==="unitCost") continue;
    const m=period(e.at);
    if(e.kind==="supplier") {
      suppliers.get(e.supplier).paid+=e.amount;
      m.settled+=e.amount;
    } else if(e.kind==="production") m.productionPaid+=e.amount;
    else m.expenses+=e.amount;
    activity.push({...e,amount:-e.amount,canReverse:!e.reverse && !reversed.has(e.id)});
  }
  const months=[...periods.values()].sort((a,b)=>b.month.localeCompare(a.month));
  for(const m of months) {
    m.missing=[...new Set(m.missing)];
    m.net=m.sales-m.refunds;
    m.profit=m.missing.length?null:m.net-m.direct-m.expenses;
    m.flow=m.net-m.expenses-m.settled-m.productionPaid;
  }
  return {months,costs,unbatched:[...unbatched.values()],balances:[...suppliers.values()].map(s=>({...s,due:s.billed-s.paid})),
    activity:activity.sort((a,b)=>new Date(b.at)-new Date(a.at)),revision:entries.length};
}

export function financeEntry(report,input,by) {
  if(!input || input.revision!==report.revision) return null;
  const base={id:report.revision+1,at:Date.now(),by};
  if(input.kind==="unitCost") {
    const {key,amount}=input;
    const item=report.unbatched.find(i=>i.key===key);
    if(!item || !Number.isSafeInteger(amount) || amount<=0 || amount>1e10 || item.unit===amount) return null;
    return {...base,kind:"unitCost",key,amount};
  }
  if(input.kind==="reverse") {
    const original=report.activity.find(e=>e.id===input.id && e.canReverse);
    if(!original) return null;
    return {...base,kind:original.kind,reverse:original.id,amount:original.amount,
      supplier:original.supplier,label:"برگشت · "+original.label};
  }
  const {kind,amount,note,supplier,category}=input;
  if(!Number.isSafeInteger(amount) || amount<=0 || amount>1e14 ||
    typeof note!=="string" || note.length>120 || note.includes("\0")) return null;
  const suffix=note.trim()?" · "+note.trim():"";
  if(kind==="expense" && categories.includes(category)) return {...base,kind,amount,label:category+suffix};
  if(kind==="production") return {...base,kind,amount,label:"پرداخت هزینه تولید"+suffix};
  const vendor=report.balances.find(s=>s.id===supplier);
  if(kind!=="supplier" || !vendor || vendor.due<amount) return null;
  return {...base,kind,amount,supplier,label:"تسویه "+vendor.name+suffix};
}
