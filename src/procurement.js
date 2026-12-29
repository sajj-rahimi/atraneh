const quantity=n=>Number.isSafeInteger(n) && n>=0 && n<=1e10;
const text=(s,max)=>typeof s==="string" && s.length<=max && !s.includes("\0");
export const lotCost=(units,price)=>Number((BigInt(units)*BigInt(price)+5000n)/10000n);

export function purchasing(lots,jobs,events) {
  const suppliers=new Map(),orders=new Map(),reserves=new Map();
  for(const e of [...events].reverse()) {
    if(e.kind==="supplier") suppliers.set(e.id,e);
    if(e.kind==="reserve") reserves.set(e.id,e.units);
    if(e.kind==="purchase") orders.set(e.po,{...e,received:0,closed:false,updates:[]});
    if(e.kind==="delivery" || e.kind==="cancelPurchase") {
      const order=orders.get(e.po);
      if(e.kind==="delivery") order.received+=e.units;
      else order.closed=true;
      order.updates.unshift(e);
    }
  }
  const plan=new Map(lots.map(l=>[l.id,{...l,reserve:reserves.get(l.id)||0,demand:0,incoming:0}]));
  for(const job of jobs) for(const part of job.parts) plan.get(part.id).demand-=part.units;
  for(const order of orders.values()) {
    order.remaining=order.closed?0:order.units-order.received;
    plan.get(order.id).incoming+=order.remaining;
  }
  for(const lot of plan.values()) {
    lot.needed=Math.max(0,lot.demand+lot.reserve-lot.units-lot.incoming);
    lot.budget=lotCost(lot.needed,lot.price);
    lot.low=lot.units-lot.demand<=lot.reserve;
  }
  return {suppliers:[...suppliers.values()],purchases:[...orders.values()].reverse(),
    plan:[...plan.values()].sort((a,b)=>b.needed-a.needed)};
}

export function purchaseEvent(view,input,base) {
  const {kind,id,units,po}=input;
  const next=view.revision+1;
  if(kind==="supplier") {
    const {name,contact}=input;
    if(!text(name,72) || !name.trim() || !text(contact,100) ||
      (id!==undefined && !view.suppliers.some(s=>s.id===id)) ||
      view.suppliers.some(s=>s.id!==id && s.name===name.trim())) return null;
    return {...base,kind,id:id??next,name:name.trim(),contact:contact.trim()};
  }
  if(kind==="purchase" || kind==="reserve") {
    const lot=view.lots.find(l=>l.id===id);
    if(!lot || !quantity(units)) return null;
    if(kind==="reserve") return {...base,kind,id,units};
    const supplier=view.suppliers.find(s=>s.id===input.supplier);
    if(!supplier || !units) return null;
    return {...base,kind,id,units,po:next,supplier:supplier.id,name:supplier.name,price:lot.price};
  }
  const order=view.purchases.find(o=>o.po===po);
  if(!order?.remaining) return null;
  if(kind==="cancelPurchase") return {...base,kind,po};
  if(kind==="delivery" && quantity(units) && units && units<=order.remaining)
    return {...base,kind,po,units,parts:[{id:order.id,units}]};
  return null;
}
