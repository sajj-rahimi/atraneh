import React,{useEffect,useState} from "react";
import {Inbox,MessagesSquare,PackageCheck} from "lucide-react";
import {requestJson,explain} from "./api";
import {connected,href} from "./navigation";
import {local,session} from "./store";
import {practice,readOrders,digits} from "./workshop";
import {actions,kinds,labels,choices,newTicket,updateTicket,estimate,eligible,terminal} from "./service";
import "./service.css";

const fmt=n=>Number(n).toLocaleString("fa-IR");
const money=n=>fmt(n)+" تومان";
const date=v=>new Date(v).toLocaleDateString("fa-IR");
const errors={invalid_ticket:"جزئیات درخواست، تاریخ یا مبلغ را بررسی کن.",return_exists:"برای این سفارش قبلاً درخواست ثبت شده.",stale_ticket:"درخواست تغییر کرده. فهرست را تازه کن.",duplicate_reference:"این شناسه بانکی قبلاً ثبت شده است."};
const read=key=>JSON.parse(local.getItem(key)||"[]");
const save=(key,value)=>local.setItem(key,JSON.stringify(value));
const ticketsKey="atr-service",inboxKey="atr-notices";
export function draft(data) {session.setItem("service-draft",JSON.stringify(data));}
function preview(staff,input,catalog) {
  const tickets=read(ticketsKey),orders=readOrders();
  if(!input) {
    const data=practice();
    return tickets.map(t=>staff&&t.kind==="bulk"?{...t,plan:estimate(t,catalog,[...data.stock,...data.materials])}:t);
  }
  if(input.action==="create") {
    const ticket=newTicket(input,catalog,orders.find(o=>o.code===input.code));
    if(!ticket||ticket.code&&tickets.some(t=>t.code===ticket.code&&!["closed","declined"].includes(t.state))) throw Error(ticket?"return_exists":"invalid_ticket");
    ticket.id=(tickets.reduce((max,t)=>Math.max(max,t.id),0))+1;
    save(ticketsKey,[ticket,...tickets]);
    return ticket;
  }
  const next=updateTicket(tickets.find(t=>t.id===input.id),input,staff);
  if(!next) throw Error("stale_ticket");
  if(input.action==="refund"){
    const order=orders.find(o=>o.code===next.code);
    if(!eligible(order)||input.amount!==next.total) throw Error("invalid_ticket");
    Object.assign(order,{stage:-1,payment:"refunded",returned:true,refundedAt:Date.now()});
    save("atraneh:orders",orders);
  }
  if(staff) save(inboxKey,[{id:Date.now(),created:Date.now(),message:"پاسخ کارگاه به درخواست "+next.id},...read(inboxKey)]);
  save(ticketsKey,[next,...tickets.filter(t=>t.id!==next.id)]);
  return next;
}
function Form({catalog,orders,send,busy,initial}) {
  const [kind,setKind]=useState(initial.kind||"help");
  return <form onSubmit={e=>{
    e.preventDefault();
    const d=Object.fromEntries(new FormData(e.currentTarget));
    send({action:"create",kind,...d,qty:Number(d.qty),size:Number(d.size),code:Number(d.code)});
  }}>
    <h2><MessagesSquare/> درخواست تازه</h2>
    <label>نوع درخواست<select value={kind} onChange={e=>setKind(e.target.value)}>
      {Object.entries(kinds).map(([v,n])=><option key={v} value={v}>{n}</option>)}
    </select></label>
    {kind==="bulk"&&<>
      <label>عطر<select name="product" defaultValue={initial.product}>{catalog.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}<option value="other">سفارشی</option></select></label>
      <label>حجم<select name="size" defaultValue={initial.size||30}><option value="30">۳۰ میل</option><option value="2">۲ میل</option></select></label>
      <label>تعداد<input required name="qty" type="number" min="1" max="1000000" defaultValue={initial.qty}/></label>
      <label>تحویل دلخواه<input type="date" name="date" required min={new Date().toISOString().slice(0,10)} defaultValue={initial.date}/></label>
      <p>بررسی ظرفیت و پیشنهاد قیمت به معنی رزرو موجودی یا ثبت سفارش نیست.</p>
    </>}
    {kind==="return"&&<label>سفارش ارسال یا تحویل شده<select required name="code" defaultValue={initial.code||""}><option value="">انتخاب سفارش</option>
      {orders.filter(eligible).map(o=><option key={o.code} value={o.code}>{fmt(o.code)} · {money(o.total)}</option>)}
    </select>تا تأیید کارگاه، کالا را برنگردان.</label>}
    <label>شرح درخواست<textarea name="text" required maxLength={1500} placeholder="شماره کارت، رمز یا اطلاعات حساس ننویس."/></label>
    <button className="btn" disabled={busy}>ثبت درخواست</button>
  </form>;
}
function Conversation({ticket:t,staff,send,busy,catalog}) {
  const options=choices(t,staff);
  const [action,choose]=useState(options[0]);
  const plan=t.plan;
  return <article>
    <h2>{kinds[t.kind]} · {fmt(t.id)}</h2><strong>{labels[t.state]}</strong>
    {t.code&&<p>سفارش {fmt(t.code)} · {money(t.total)}</p>}
    {t.kind==="bulk"&&<p>{catalog.find(p=>p.id===t.product)?.name||"سفارشی"} · {fmt(t.qty)} عدد {fmt(t.size)} میل · {date(t.date)}</p>}
    {staff&&t.kind==="bulk"&&<section className="case-plan"><h3>برآورد لحظه‌ای کارگاه</h3>
      {plan?<><p>آماده {fmt(plan.ready)} · نیاز به تولید {fmt(plan.produce)} · ظرفیت مواد و بسته‌بندی {fmt(plan.capacity)} عدد</p>
        {plan.paused&&<strong>فروش متوقف است.</strong>}
        {plan.shortages.map(l=><p key={l.name}>کسری {l.name} · {fmt(l.shortage)} {l.unit}</p>)}
        <small>زمان تولید، تعهدهای دیگر و تاریخ تحویل را جداگانه بررسی کن.</small></>:<p>رایحه سفارشی نیاز به بررسی عطرساز دارد.</p>}
    </section>}
    {t.messages.map((m,i)=><div className="case-message" key={i} data-staff={m.staff}>
      <small>{m.staff?"کارگاه":"مشتری"} · {date(m.at)} · {actions[m.action]||"درخواست"}</small>
      <p dir="auto">{m.text}</p>{m.quote&&<strong>قیمت کل {money(m.quote.price)} · تحویل {date(m.quote.date)}</strong>}
    </div>)}
    {!!options.length&&<form onSubmit={e=>{
      e.preventDefault();
      const d=Object.fromEntries(new FormData(e.currentTarget));
      send({...d,price:Number(d.price),amount:Number(digits(d.amount||"")),id:t.id,revision:t.revision,action});
    }}>
      <label>اقدام<select value={action} onChange={e=>choose(e.target.value)}>{options.map(a=><option value={a} key={a}>{actions[a]}</option>)}</select></label>
      {action==="quote"&&<><label>قیمت کل به تومان<input name="price" type="number" min="1" max="1000000000000" required/></label><label>تاریخ تحویل<input type="date" name="date" required/></label></>}
      {action==="receive"&&<p>فقط بعد از دریافت کل سفارش و بررسی کالا ثبت کن. نتیجه بررسی را در پیام بنویس.</p>}
      {action==="refund"&&<>
        <p>ابتدا بازپرداخت را در بانک انجام بده. این فرم فقط سند را ثبت می‌کند. کالا به موجودی فروش برنمی‌گردد.</p>
        <label>تأیید مبلغ کل به تومان<input inputMode="numeric" name="amount" required/></label>
        <label>شناسه بانکی بازپرداخت<input name="reference" dir="ltr" required pattern="[A-Za-z0-9\-]{5,40}"/></label>
      </>}
      <label>پیام برای {staff?"مشتری":"کارگاه"}<textarea name="text" required maxLength={1500}/></label>
      <button className="btn" disabled={busy}>{actions[action]}</button>
    </form>}
  </article>;
}
export default function Service({catalog,token,staff=false}) {
  const [rows,setRows]=useState([]),[orders,setOrders]=useState([]),[notes,setNotes]=useState([]);
  const [busy,wait]=useState(true),[error,fail]=useState(""),[selected,select]=useState(null),[filter,setFilter]=useState("");
  const [initial,setInitial]=useState(()=>staff?{}:JSON.parse(session.getItem("service-draft")||"{}"));
  const [notice,setNotice]=useState("");
  const url=staff?"service":"requests";
  const api=(path,data)=>requestJson("/api/"+path,{method:data?"POST":"GET",headers:{"X-Atraneh":"store",...(staff&&{Authorization:"Session "+token}),...(data&&{"Content-Type":"application/json"})},body:JSON.stringify(data)});
  async function load(input) {
    wait(true);fail("");setNotice("");
    try {
      if(input?.read) {
        if(connected) await api("notices",{id:notes[0].id});
        else save(inboxKey,notes.map(n=>({...n,seen:true})));
      } else if(input) {
        const result=connected?await api(url,input):preview(staff,input,catalog);
        select(result.id);setInitial({});setFilter("");setNotice("ثبت شد.");
      }
      setRows(connected?await api(url):preview(staff,null,catalog));
      if(!staff) {
        setOrders(connected?await api("orders"):readOrders());
        setNotes(connected?await api("notices"):read(inboxKey));
      }
    } catch(e) {fail(explain(e,errors));}
    finally {wait(false);}
  }
  useEffect(()=>{if(!staff) session.setItem("service-draft","");load();},[token,catalog]);
  const ticket=rows.find(t=>t.id===selected);
  const unread=notes.filter(n=>!n.seen).length;
  return <section className={staff?"service":"service wrap guide-page"}>
    {!staff&&<h1>پیام‌ها و درخواست‌های من</h1>}
    {!connected&&<p>تمرینی · فقط در این مرورگر. اطلاعات واقعی وارد نکن.</p>}
    {!staff&&connected&&<p>پیام‌ها برای حساب فعلی یا مرورگر مهمان است. <a href={href("/account")}>مدیریت حساب</a></p>}
    {!staff&&<details className="panel"><summary><Inbox size={18}/> اعلان‌ها · {fmt(unread)} خوانده‌نشده</summary>
      {!!unread&&<button onClick={()=>load({read:true})} disabled={busy}>علامت‌گذاری به‌عنوان خوانده‌شده</button>}
      {notes.slice(0,100).map(n=><p key={n.id}>{!n.seen&&"● "}{n.message} · {date(n.created)}</p>)}
      {!notes.length&&<p>اعلانی نداری.</p>}
    </details>}
    <div className="case-layout">
      <section className="panel">
        {!staff&&<button className="btn" onClick={()=>select(null)}><PackageCheck size={18}/> درخواست تازه</button>}
        <button disabled={busy} onClick={()=>load()}>تازه‌سازی</button>
        <label>نمایش<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="">همه درخواست‌ها</option><option value="active">در جریان</option>
          {Object.entries(kinds).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>
        <div className="case-list">{rows.filter(t=>!filter||(filter==="active"?!terminal(t.state):filter===t.kind)).map(t=>
          <button key={t.id} aria-pressed={t.id===selected} onClick={()=>select(t.id)}>{kinds[t.kind]} · {fmt(t.id)}<small>{labels[t.state]}</small></button>)}</div>
      </section>
      <div className="panel">
        {error&&<p role="alert">{error}</p>}<span role="status">{busy?"در حال دریافت…":notice}</span>
        {ticket?<Conversation key={ticket.id+"-"+ticket.revision} {...{ticket,staff,catalog,busy,send:load}}/>:
          staff?<p>درخواستی را برای بررسی انتخاب کن.</p>:<Form {...{catalog,orders,busy,initial,send:load}}/>}
      </div>
    </div>
  </section>;
}
