import {planBatch,suppliesFor} from "./materials.js";

export const kinds={help:"پشتیبانی",complaint:"شکایت",bulk:"خرید عمده",return:"مرجوعی کل سفارش"};
export const labels={open:"در انتظار بررسی",answered:"پاسخ کارگاه",closed:"بسته",quoted:"پیشنهاد قیمت",accepted:"تأیید مشتری",approved:"منتظر دریافت مرسوله",received:"دریافت و بررسی شد",refunded:"بازپرداخت شد",declined:"رد شد"};
export const actions={reply:"ارسال پاسخ",close:"بستن درخواست",reopen:"بازگشایی",quote:"ارسال پیشنهاد قیمت",accept:"پذیرش پیشنهاد",approve:"تأیید بازگشت",receive:"ثبت دریافت و بررسی",refund:"ثبت بازپرداخت انجام‌شده",decline:"رد درخواست"};
export const terminal=s=>["closed","refunded","declined"].includes(s);
export const eligible=o=>o && (!o.payment||o.payment==="paid") && [2,3].includes(o.stage);
export function estimate(ticket,catalog,stock) {
  const product=catalog.find(p=>p.id===ticket.product);
  if(!product) return null;
  const sku=product.id+"-"+ticket.size;
  const row=stock.find(r=>r.sku===sku);
  if(!row) return null;
  const plan=planBatch(sku,ticket.qty,row.available,stock,suppliesFor(catalog));
  return {ready:row.available,paused:row.paused,capacity:plan.capacity,produce:plan.produce,
    shortages:plan.lines.filter(l=>l.shortage).map(({name,shortage,unit})=>({name,shortage,unit}))};
}
const validText=v=>typeof v==="string"&&v.trim()&&v.length<=1500&&!v.includes("\0");
const validDate=v=>typeof v==="string"&&/^\d{4}-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().startsWith(v)&&v>=new Date().toISOString().slice(0,10);
export function newTicket(input,catalog,order) {
  const {kind,text,product,size,qty,date,code}=input;
  if(!Object.hasOwn(kinds,kind)||!validText(text)) return null;
  const ticket={kind,state:"open",revision:0,created:Date.now(),messages:[{text:text.trim(),staff:false,at:Date.now()}]};
  if(kind==="bulk") {
    if(!(product==="other"||catalog.some(p=>p.id===product))||![2,30].includes(size)||!Number.isInteger(qty)||qty<1||qty>1000000||!validDate(date)) return null;
    Object.assign(ticket,{product,size,qty,date});
  }
  if(kind==="return") {
    if(!eligible(order)||order.code!==code) return null;
    Object.assign(ticket,{code,total:order.total});
  }
  return ticket;
}
export function choices({kind,state},staff) {
  if(state==="closed" && ["help","complaint"].includes(kind)) return ["reopen"];
  if(terminal(state)) return [];
  const options=["reply"];
  if(kind==="return") {
    if(staff) options.push(({open:"approve",approved:"receive",received:"refund"})[state],"decline");
    else if(state==="open") options.push("close");
  } else {
    if(kind==="bulk" && state!=="accepted") {
      if(staff) options.push("quote");
      else if(state==="quoted") options.push("accept");
    }
    options.push("close");
  }
  return options;
}
export function updateTicket(ticket,input,staff) {
  const {action,text,revision,price,date}=input;
  if(!ticket||revision!==ticket.revision||!choices(ticket,staff).includes(action)||!validText(text)) return null;
  const next={...ticket,revision:revision+1};
  if(action==="quote") {
    if(!Number.isSafeInteger(price)||price<1||price>1e12||!validDate(date)) return null;
    next.quote={price,date};
  }
  const transitions={close:"closed",reopen:"open",quote:"quoted",accept:"accepted",approve:"approved",receive:"received",refund:"refunded",decline:"declined"};
  next.state=action==="reply"?(["open","answered"].includes(ticket.state)&&ticket.kind!=="return"?(staff?"answered":"open"):ticket.state):transitions[action];
  next.messages=[...ticket.messages,{text:text.trim(),staff,at:Date.now(),action,...(action==="quote"&&{quote:next.quote})}];
  return next;
}
