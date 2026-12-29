import {purchasing,purchaseEvent} from "./procurement.js";
import {samples} from "./formulas.js";

// One unit is 0.0001 ml, matching the resolution of the formula percentages.
export const scale=10000;
const active=o=>o.stage!==-1 && (!o.payment || o.payment==="paid");
function sales(orders) {
  const lines=new Map();
  for(const order of orders.filter(active)) {
    const subtotal=order.items.reduce((s,i)=>s+i.price*i.qty,0);
    let gross=0,previous=0;
    for(const item of order.items) {
      gross+=item.qty*item.price;
      // Round cumulative shares so the allocated discount adds up exactly.
      const net=gross-(subtotal?Math.round(gross/subtotal*(order.discount||0)):0);
      const key=order.code+":"+item.id;
      const old=lines.get(key);
      lines.set(key,{key,code:order.code,id:item.id,qty:(old?.qty||0)+item.qty,revenue:(old?.revenue||0)+net-previous});
      previous=net;
    }
  }
  return lines;
}

export function productionView(library,cases,orders,events=[]) {
  const lines=sales(orders);
  const stock=new Map(library.ingredients.map(i=>[i.id,{...i,units:0}]));
  const done=new Set();
  const history=events.filter(e=>e.parts).map(e=>{
    for(const part of e.parts) stock.get(part.id).units+=part.units;
    if(e.job) done.add(e.job);
    return {...e,revenue:e.job && lines.has(e.key)?e.revenue:0};
  });
  const formulas=new Map(library.formulas.map(f=>[f.id,f]));
  const jobs=[];
  function plan(line,ids,ml,batch,revision) {
    const job=line.key+":"+batch;
    if(done.has(job)) return;
    const amounts=new Map();
    for(const id of ids) {
      const formula=formulas.get(id);
      if(!formula) return;
      for(const {ingredient,points} of formula.lines)
        amounts.set(ingredient,(amounts.get(ingredient)||0)+ml*line.qty*points);
    }
    let cost=0;
    const parts=Array.from(amounts,([id,units])=>{
      cost+=stock.get(id).price*units;
      return {id,units:-units};
    });
    jobs.push({...line,job,batch,revision,revenue:revision>1?0:line.revenue,parts,materials:Math.round(cost/scale),
      shortage:parts.some(p=>stock.get(p.id).units+p.units<0)});
  }
  const selections=new Map();
  for(const row of cases) {
    const line=lines.get(row.code+":"+row.id);
    if(!line || !row.runs?.length) continue;
    row.runs.forEach((run,i)=>plan(line,run.formulas,2,run.batch,i+1));
    if(row.finalCode) {
      const run=row.runs.at(-1);
      selections.set("custom-"+row.finalCode,{id:run.formulas[samples.indexOf(row.finalCode.split("-")[2])],batch:run.batch});
    }
  }
  for(const line of lines.values()) {
    const selection=selections.get(line.id);
    if(selection) plan(line,[selection.id],30,selection.batch,0);
  }
  const lots=[...stock.values()];
  return {lots,jobs,history,revision:events.length,...purchasing(lots,jobs,events)};
}

export function movement(view,input,by) {
  if(!input || input.revision!==view.revision) return null;
  const base={by,at:Date.now()};
  if(input.kind==="receive") {
    const {id,units}=input;
    if(!view.lots.some(l=>l.id===id) || !Number.isSafeInteger(units) || units<=0 || units>1000000*scale) return null;
    return {...base,parts:[{id,units}]};
  }
  if(input.kind!=="produce") return purchaseEvent(view,input,base);
  const job=view.jobs.find(j=>j.job===input.job);
  const {labor,packaging}=input;
  if(input.kind!=="produce" || !job || job.shortage ||
    ![labor,packaging].every(v=>Number.isSafeInteger(v) && v>=0 && v<=1e9)) return null;
  return {...base,...job,labor,packaging,cost:job.materials+labor+packaging};
}
