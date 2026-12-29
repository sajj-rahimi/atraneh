import React,{useState} from "react";
import {Truck,ClipboardList,Users} from "lucide-react";
import {Confirm} from "./UI";
import {productionView,scale} from "./atelierLedger";
import {lotCost} from "./procurement";
import {connected} from "./navigation";
import {digits,number} from "./workshop";
import ExcelDownload from "./ExcelDownload";

const ml=n=>(n/scale).toLocaleString("fa-IR",{maximumFractionDigits:4})+" میل";
const money=n=>number(n)+" تومان";
const name=l=>l.name+" · "+l.lot;
const date=t=>new Date(t).toLocaleDateString("fa-IR");
function parse(value) {
  const raw=digits(value).replace("٫",".");
  return /^\d{1,7}(\.\d{1,4})?$/.test(raw) && Number(raw)<=1e6?Math.round(Number(raw)*scale):null;
}

function Suppliers({suppliers,post,busy}) {
  const [edit,choose]=useState(null);
  async function submit(e) {
    e.preventDefault();
    const form=e.currentTarget;
    const fields=Object.fromEntries(new FormData(form));
    if(await post({kind:"supplier",id:edit?.id,...fields})) {
      choose(null);
      form.reset();
    }
  }
  return <section className="stock-pane vendors">
    <h2><Users/> تأمین‌کنندگان</h2>
    <form key={edit?.id||"new"} onSubmit={submit}>
      <label>نام تأمین‌کننده<input required name="name" defaultValue={edit?.name} maxLength={72}/></label>
      <label>راه ارتباطی (اختیاری)<input name="contact" defaultValue={edit?.contact} maxLength={100}/></label>
      <button className="btn" disabled={busy}>{edit?"ذخیره تغییرات":"افزودن تأمین‌کننده"}</button>
      {edit && <button type="button" onClick={()=>choose(null)}>انصراف</button>}
    </form>
    {suppliers.map(s=><div key={s.id} className="stock-event"><span>{s.name}<small dir="auto">{s.contact}</small></span>
      <button disabled={busy} onClick={()=>choose(s)}>ویرایش</button></div>)}
  </section>;
}

function PlanRow({lot,suppliers,busy,post}) {
  const [reserve,setReserve]=useState(String(lot.reserve/scale));
  const [qty,setQty]=useState(lot.needed?String(lot.needed/scale):"");
  const [vendor,setVendor]=useState("");
  const units=parse(qty);
  const supplier=suppliers.find(s=>s.id===Number(vendor));
  return <details className="plan-row">
    <summary><b>{name(lot)}</b>
      <span className={lot.low?"loss":""}>{lot.needed?"خرید "+ml(lot.needed):lot.incoming?"در راه "+ml(lot.incoming):lot.low?"در حد هشدار":"کافی"}</span>
      <small>موجودی {ml(lot.units)} · نیاز تولید {ml(lot.demand)} · در راه {ml(lot.incoming)} · ذخیره {ml(lot.reserve)}</small>
    </summary>
    <div className="buy-fields">
      <label>حد ذخیره (میل)<input inputMode="decimal" value={reserve} onChange={e=>setReserve(e.target.value)}/></label>
      <button className="btn" disabled={busy || parse(reserve)===null || parse(reserve)===lot.reserve}
        onClick={()=>post({kind:"reserve",id:lot.id,units:parse(reserve)})}>ذخیره حد</button>
    </div>
    {!suppliers.length?<p>برای سفارش ابتدا تأمین‌کننده اضافه کن.</p>:<>
      <div className="buy-fields">
        <label>تأمین‌کننده<select value={vendor} onChange={e=>setVendor(e.target.value)}>
          <option value="">انتخاب کن</option>
          {suppliers.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
        </select></label>
        <label>مقدار خرید (میل)<input inputMode="decimal" value={qty} onChange={e=>setQty(e.target.value)}/></label>
      </div>
      <p>هر میل {money(lot.price)} · جمع {money(lotCost(units||0,lot.price))}</p>
      <Confirm label="ثبت سفارش خرید" busy={busy || !supplier || !units}
        onConfirm={()=>post({kind:"purchase",id:lot.id,supplier:supplier.id,units})}>
        {ml(units)} از {name(lot)} به مبلغ {money(lotCost(units||0,lot.price))} از {supplier?.name} ثبت شود؟ سفارشی برای فروشنده ارسال نمی‌شود.
      </Confirm>
    </>}
  </details>;
}

function Purchase({order:o,lot,post,busy}) {
  const [qty,set]=useState(String(o.remaining/scale));
  const units=parse(qty);
  return <article className="purchase-item">
    <b>خرید {number(o.po)} · {name(lot)}</b>
    <small>{o.name} · {date(o.at)} · {o.by}</small>
    <p>{ml(o.units)} · {money(lotCost(o.units,o.price))} · تحویل {ml(o.received)}</p>
    {o.remaining?<><div className="buy-fields">
      <label>دریافت از {ml(o.remaining)} باقیمانده<input inputMode="decimal" value={qty} onChange={e=>set(e.target.value)}/></label>
      <Confirm label="ثبت تحویل" busy={busy || !units || units>o.remaining}
        onConfirm={()=>post({kind:"delivery",po:o.po,units})}>{ml(units)} از خرید {number(o.po)} به موجودی {name(lot)} اضافه شود؟</Confirm>
    </div>
    <Confirm label="لغو باقیمانده" busy={busy} onConfirm={()=>post({kind:"cancelPurchase",po:o.po})}>
      {ml(o.remaining)} از خرید {number(o.po)} لغو می‌شود. مقدار دریافت‌شده در انبار باقی می‌ماند.
    </Confirm></>:<strong>{o.closed?"باقیمانده لغو شد":"تحویل کامل"}</strong>}
    {o.updates.map((u,i)=><small key={i}>{date(u.at)} · {u.by} · {u.units?"دریافت "+ml(u.units):"لغو"}</small>)}
  </article>;
}

export default function Procurement({data,busy,save}) {
  const {plan,suppliers,purchases,revision}=connected?data.production:productionView(data.library,data.cases,data.orders,data.ledger);
  const [onlyLow,filter]=useState(false);
  const [all,show]=useState(false);
  const post=input=>save({movement:{...input,revision}});
  const open=purchases.filter(o=>o.remaining);
  const lots=new Map(plan.map(l=>[l.id,l]));
  const sheets=[{name:"برنامه خرید",headings:["نام","سری","موجودی (میل)","نیاز تولید","ذخیره","در راه","خرید (میل)","بودجه (تومان)"],
    rows:plan.map(l=>[l.name,l.lot,...[l.units,l.demand,l.reserve,l.incoming,l.needed].map(n=>n/scale),l.budget])},
    {name:"سفارش‌ها",headings:["شماره","تاریخ","تأمین‌کننده","نام","مقدار (میل)","دریافت","مانده","وضعیت","قیمت هر میل"],
      rows:purchases.map(o=>[o.po,date(o.at),o.name,name(lots.get(o.id)),o.units/scale,o.received/scale,o.remaining/scale,o.closed?"لغو مانده":o.remaining?"باز":"کامل",o.price])}];
  return <div className="atelier procurement">
    <section className="stock-pane">
      <h2><ClipboardList/> برنامه خرید مواد</h2>
      <div className="cost-summary">
        <div>هشدار موجودی<strong>{number(plan.filter(l=>l.low).length)} سری</strong></div>
        <div>بودجه خرید پیشنهادی<strong>{money(plan.reduce((sum,l)=>sum+l.budget,0))}</strong></div>
        <div>ارزش خرید در راه<strong>{money(open.reduce((sum,o)=>sum+lotCost(o.remaining,o.price),0))}</strong></div>
      </div>
      <p>پیشنهاد خرید برابر نیاز تولید و ذخیره پس از کسر موجودی و خریدهای در راه است. برای تغییر قیمت یا سری، ماده جدیدی در کتابخانه ثبت کن.</p>
      {!connected && <small>نسخه تمرینی است. فقط اطلاعات ساختگی وارد کن.</small>}
      <ExcelDownload sheets={sheets} filename="atelier-purchases" disabled={!plan.length}>خروجی اکسل</ExcelDownload>
    </section>
    <div className="stock-columns">
      <section className="stock-pane">
        <h2>مواد و حد ذخیره</h2>
        <div className="stock-filters"><button aria-pressed={!onlyLow} onClick={()=>filter(false)}>همه مواد</button>
          <button aria-pressed={onlyLow} onClick={()=>filter(true)}>فقط هشدارها</button></div>
        {!plan.length?<p>ابتدا سری ماده را در کتابخانه فرمول‌ها ثبت کن.</p>:onlyLow && !plan.some(l=>l.low) && <p>موجودی همه مواد کافی است.</p>}
        {plan.filter(l=>!onlyLow || l.low).map(l=><PlanRow key={[l.id,l.reserve,l.needed,l.incoming].join(":")} lot={l} {...{suppliers,busy,post}}/>)}
      </section>
      <Suppliers {...{suppliers,post,busy}}/>
    </div>
    <section className="stock-pane">
      <h2><Truck/> سفارش‌های خرید · {number(open.length)} باز</h2>
      <div className="stock-filters"><button aria-pressed={!all} onClick={()=>show(false)}>در انتظار تحویل</button>
        <button aria-pressed={all} onClick={()=>show(true)}>همه سفارش‌ها</button></div>
      {!(all?purchases:open).length && <p>سفارشی در این بخش نیست.</p>}
      {(all?purchases:open).map(o=><Purchase key={o.po+":"+o.remaining} order={o} lot={lots.get(o.id)} {...{busy,post}}/>)}
    </section>
  </div>;
}
