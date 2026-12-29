import {PrintOrder} from "./Payments";
import React, { useState } from "react";
import { PackageCheck, Truck, Search, Store } from "lucide-react";
import { connected } from "./navigation";
import { digits, number } from "./workshop";
import { stageLabel } from "./fulfillment";
import { art } from "./art";

const date = time => new Date(time).toLocaleString("fa-IR", {dateStyle:"short", timeStyle:"short", timeZone:"Asia/Tehran"});

function Detail({ order, busy, save }) {
  const [cancel, setCancel] = useState(false);
  const stage = order.stage ?? 0;
  const shipping = stage === 1 && !order.pickup;
  const action = ["شروع آماده‌سازی", shipping ? "ثبت ارسال" : "آماده تحویل", "تأیید تحویل به مشتری"][stage];
  function submit(e) {
    e.preventDefault();
    const tracking = digits(new FormData(e.currentTarget).get("tracking") || "");
    save({ code: order.code, expected: stage, stage: cancel ? -1 : stage + 1, tracking });
  }
  return <article className="stock-pane dispatch-detail">
    <div className="stock-preview"><h2>سفارش {number(order.code)}</h2><span className="stock-status">{stageLabel(order)}</span></div>
    <p>مهمان {number(order.customer ?? 1)} · {order.delivery} · {date(order.created)}</p>
    {order.destination && <p>{order.destination.recipient} · <bdi>{order.destination.phone}</bdi><br/>{order.destination.city} {order.destination.address} {order.destination.postcode}</p>}
    <PrintOrder order={order}/><PrintOrder order={order} packing/>
    {order.items.map((item,i) => <div className="stock-event" key={i}>
      <span className="stock-title"><img src={art(item.image)} alt=""/><span>{item.name}<small>{item.size}</small></span></span>
      <b>{number(item.qty)} عدد</b>
    </div>)}
    {order.coupon && <div className="stock-event"><span>تخفیف <bdi>{order.coupon}</bdi></span><b>{number(order.discount)} تومان</b></div>}
    <div className="stock-event"><span>جمع با هزینه تحویل</span><b>{number(order.total)} تومان</b></div>
    {order.tracking && <p>کد رهگیری پستی <bdi dir="ltr">{order.tracking}</bdi></p>}
    {action && <form onSubmit={submit}>
      {cancel ? <p>{connected || order.reserved ? "با لغو سفارش، کالاها به موجودی قابل فروش برمی‌گردند." : "این سفارش قدیمی بدون تغییر موجودی لغو می‌شود."}</p> :
        shipping && <label>کد رهگیری پستی<input name="tracking" dir="ltr" required pattern="[A-Za-z0-9۰-۹٠-٩\-]{5,40}" title="۵ تا ۴۰ حرف انگلیسی، عدد یا خط تیره" /></label>}
      <button className="btn" disabled={busy}><PackageCheck size={18}/>{cancel ? "تأیید لغو سفارش" : action}</button>
      {!order.payment && stage < 2 && <button className="dispatch-cancel" type="button" disabled={busy} onClick={() => setCancel(!cancel)}>{cancel ? "بازگشت" : "لغو سفارش"}</button>}
    </form>}
    <h3>روند سفارش</h3>
    {[{stage:0, at:order.created}, ...(order.events || [])].map(event => <div className="stock-event" key={event.stage}>
      {stageLabel({...order, stage:event.stage})}<small>{date(event.at)}</small>
    </div>)}
  </article>;
}

export default function Dispatch({ orders, busy, save, initialCode }) {
  const [query, search] = useState("");
  const [filter, setFilter] = useState("all");
  const [code, select] = useState(initialCode);
  const visible = orders.filter(order => {
    const stage = order.stage ?? 0;
    return (filter === "all" || (filter === "open" ? stage >= 0 && stage < 3 : stage === -1 || stage === 3))
      && [order.code, order.tracking, ...order.items.map(item => item.name)].join(" ").toLowerCase().includes(digits(query.trim()).toLowerCase());
  });
  const order = visible.find(item => item.code === code) || visible[0];
  return <div className="stock-columns dispatch">
    <div className="stock-pane stock-list">
      <div className="stock-preview"><h2>سفارش‌ها · {number(visible.length)}</h2>
        {!connected && <button className="btn" disabled={busy} onClick={() => {select(null); search(""); setFilter("all"); save({sample:true});}}>ساخت سفارش نمونه</button>}
      </div>
      <label className="stock-search"><Search size={18}/><input type="search" aria-label="جستجوی سفارش" placeholder="شماره سفارش، کد رهگیری یا نام عطر" value={query} onChange={e => search(e.target.value)}/></label>
      <div className="stock-filters">{Object.entries({all:"همه",open:"در جریان",closed:"پایان‌یافته"}).map(([key,label]) =>
        <button key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>{label}</button>)}</div>
      {!visible.length && <p>{orders.length ? "سفارشی پیدا نشد." : "هنوز سفارشی ثبت نشده است."}</p>}
      {visible.map(item => <button className="stock-row" disabled={busy} key={item.code} aria-pressed={item === order} onClick={() => select(item.code)}>
        <span className="stock-title">{item.pickup ? <Store size={19}/> : <Truck size={19}/>}<span>سفارش {number(item.code)}<small>{date(item.created)}</small></span></span>
        <span>{number(item.count)} عدد</span><span>{stageLabel(item)}</span>
      </button>)}
    </div>
    {order && <Detail key={order.code + ":" + order.stage} {...{order, busy, save}}/>}
  </div>;
}
