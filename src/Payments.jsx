import React, {useState,useEffect} from "react";
import { createPortal } from "react-dom";
import { Printer } from "lucide-react";
import { Confirm } from "./UI";
import { ordersApi } from "./orders";
import { digits,number } from "./workshop";
import "./payments.css";

export const paymentLabels = {
  waiting:"در انتظار واریز", review:"در انتظار بررسی واریز", paid:"پرداخت تأیید شد",
  expired:"مهلت پرداخت تمام شد", cancelled:"سفارش لغو شد", rejected:"واریز تأیید نشد", refunded:"مبلغ بازگردانده شد"
};

export function PrintOrder({order,packing=false}) {
  const [printing,setPrinting]=useState(false);
  const title=packing?"برگه بسته‌بندی":"صورتحساب";
  const address=order.destination;
  useEffect(()=>{
    if(!printing) return;
    const finish=()=>setPrinting(false);
    window.addEventListener("afterprint",finish);
    window.print();
    return ()=>window.removeEventListener("afterprint",finish);
  },[printing]);
  return <>
    <button type="button" className="print-order" onClick={()=>setPrinting(true)}><Printer size={16}/>{title}</button>
    {printing && createPortal(<article id="print-order" dir="rtl">
      <h1>عطرانه · {title} {number(order.code)}</h1>
      <p>{new Date(order.created).toLocaleDateString("fa-IR")} · {order.delivery} · {paymentLabels[order.payment] || "آزمایشی"}</p>
      {packing && address && <p>{address.recipient} · <bdi>{address.phone}</bdi><br/>{address.city} {address.address} {address.postcode}</p>}
      {order.items.map((item,i)=><p key={i}>{item.name} · {item.size} × {number(item.qty)}
        {!packing && " — "+number(item.price*item.qty)+" تومان"}</p>)}
      {!packing && <><p>هزینه تحویل {number(order.fee)} · تخفیف {number(order.discount||0)} تومان</p>
        <strong>جمع کل {number(order.total)} تومان</strong></>}
    </article>,document.body)}
  </>;
}

export function Transfer({order}) {
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    if(!order.expires) return;
    const timer=setInterval(()=>setNow(Date.now()),1000);
    return ()=>clearInterval(timer);
  },[order.expires]);
  const left=Math.max(0,Math.ceil((order.expires-now)/1000));
  async function report(action,reference) {
    setBusy(true);
    try {
      await ordersApi("payment-report",{action,code:order.code,reference});
      location.reload();
    } catch(err){setError(err.message);setBusy(false);}
  }
  if(order.payment==="review") return <p>کد پیگیری ثبت شد. تا تأیید کارگاه دوباره واریز نکن.</p>;
  if(order.payment!=="waiting") return null;
  if(!left) return <p role="alert">مهلت رزرو تمام شده است. واریز نکن. اگر مبلغ را پرداخت کرده‌ای با کارگاه تماس بگیر.</p>;
  return <div className="transfer">
    <p>مهلت ثبت واریز · <bdi>{number(Math.floor(left/60))}:{String(left%60).padStart(2,"0")}</bdi></p>
    <strong>{number(order.total)} تومان</strong>
    <p>{order.instructions}</p>
    <form onSubmit={e=>{e.preventDefault();report("report",digits(new FormData(e.currentTarget).get("reference").trim()));}}>
      <label>کد پیگیری واریز<input required name="reference" dir="ltr" minLength={5} maxLength={40}/></label>
      <small>اطلاعات کارت یا رمز بانکی را وارد نکن.</small>
      <button className="btn" disabled={busy}>ثبت برای بررسی</button>
    </form>
    <Confirm busy={busy} label="لغو رزرو" onConfirm={()=>report("cancel")}>اگر واریز نکرده‌ای، رزرو را لغو کن.</Confirm>
    {error && <p role="alert">{error}</p>}
  </div>;
}

function Review({payment,save,busy}) {
  const [ref,setRef]=useState("");
  const {code,state,events,stage}=payment;
  const amountIrr=Number(payment.total_irr);
  function submit(action) {
    save({payment:{action,code,amountIrr,...(["approve","refund"].includes(action) && {reference:digits(ref.trim())})}});
  }
  const refund=state==="paid" && Number(stage)<2 && amountIrr>0;
  return <details className="payment-review">
    <summary>سفارش {number(code)} · {number(amountIrr/10)} تومان · {paymentLabels[state]}</summary>
    {events.map((e,i)=><div className="stock-event" key={i}>
      <span>{paymentLabels[e.state]} <bdi>{e.reference}</bdi></span>
      <small>{e.actor} · {new Date(e.at).toLocaleString("fa-IR")}</small>
    </div>)}
    {(state==="review" || refund) && <>
      <label>{refund?"کد پیگیری بازپرداخت انجام‌شده":"کد پیگیری مطابق گردش حساب"}
        <input dir="ltr" value={ref} maxLength={40} onChange={e=>setRef(e.target.value)}/>
      </label>
      <Confirm busy={busy||ref.trim().length<5} label={refund?"ثبت بازپرداخت کامل":"تأیید واریز"} onConfirm={()=>submit(refund?"refund":"approve")}>
        {refund?"فقط پس از بازگرداندن وجه در بانک تأیید کن. سفارش لغو و موجودی آزاد می‌شود.":"واریز را در حساب بانکی بررسی کن."} مبلغ {number(amountIrr)} ریال. این دکمه پولی جابه‌جا نمی‌کند.
      </Confirm>
    </>}
    {["review","waiting"].includes(state) && <Confirm busy={busy} label={state==="review"?"رد واریز":"لغو رزرو"} onConfirm={()=>submit(state==="review"?"reject":"cancel")}>
      پس از اطمینان از دریافت نشدن وجه، سفارش لغو و موجودی آزاد شود؟
    </Confirm>}
  </details>;
}

export function Ledger({payments,busy,save}) {
  const [all,showAll]=useState(false);
  const pending=payments.filter(p=>["waiting","review"].includes(p.state));
  return <section className="stock-pane ledger">
    <div className="stock-preview"><h2>بررسی پرداخت‌ها · {number(pending.length)}</h2>
      <button onClick={()=>showAll(!all)}>{all?"فقط در انتظار":"تاریخچه و بازپرداخت"}</button></div>
    {(all?payments:pending).map(p=><Review key={p.code+p.state} payment={p} busy={busy} save={save}/>)}
  </section>;
}
