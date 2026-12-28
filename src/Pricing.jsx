import React, { useState, useRef } from "react";
import { Check, Search } from "lucide-react";
import { art } from "./art";
import { stockItems } from "./stock";
import { digits, number } from "./workshop";
import { publicOffers } from "./pricing";

function EditPrice({ item, busy, save }) {
  const [price, setPrice] = useState(String(item.price));
  const [paused, pause] = useState(Boolean(item.paused));
  const [reason, explain] = useState("");
  const valid = /^\d+$/.test(price) && Number(price) > 0 && Number(price) <= 100000000;
  const changed = Number(price) !== item.price || paused !== Boolean(item.paused);
  function submit(e) {
    e.preventDefault();
    if (!valid || !changed || !reason.trim() || busy) return;
    save({ sku:item.sku, revision:item.revision, price:Number(price), paused, reason:reason.trim() });
  }
  return <div className="stock-pane stock-editor">
    <div className="stock-title"><img src={art(item.image)} alt=""/><div>
      <h2>{item.name}</h2><small>{item.size} · موجودی {number(item.available)}</small>
    </div></div>
    <form onSubmit={submit}>
      <label>قیمت فروش به تومان
        <input name="price" inputMode="numeric" dir="ltr" value={price} required
          onChange={e => setPrice(digits(e.target.value).replace(/[٬, ]/g,""))}/>
      </label>
      {valid ? <div className="stock-preview"><span>قیمت فعلی {number(item.price)}</span><b>قیمت جدید {number(Number(price))}</b></div> :
        <small role="alert">مبلغی از ۱ تا ۱۰۰ میلیون تومان وارد کن.</small>}
      <div className="stock-toggle">
        <button type="button" aria-pressed={!paused} onClick={() => pause(false)}>فروش فعال</button>
        <button type="button" aria-pressed={paused} onClick={() => pause(true)}>توقف فروش</button>
      </div>
      <small>{paused ? "محصول در فروشگاه دیده می‌شود، اما امکان خرید ندارد." : item.available ? "با ثبت تغییرات، قیمت جدید برای خریدهای بعدی اعمال می‌شود." : "با شارژ موجودی، خرید دوباره فعال می‌شود."}</small>
      <label>دلیل تغییر<input name="reason" required maxLength={160} value={reason} placeholder="مثلاً تغییر هزینه بسته‌بندی" onChange={e => explain(e.target.value)}/></label>
      <button className="btn" disabled={busy || !changed || !valid || !reason.trim()}><Check size={18}/>ثبت تغییرات</button>
    </form>
    {item.history.filter(event => event.reason.startsWith("قیمت از ")).map(event =>
      <div className="stock-event" key={event.revision}>{event.reason}<small>{new Date(event.created).toLocaleString("fa-IR")}</small></div>)}
  </div>;
}

export default function Pricing({ stock, busy, save }) {
  const [sku, select] = useState(stockItems[0].sku);
  const [query, search] = useState("");
  const editor = useRef(null);
  const offers = publicOffers(stock);
  const items = stockItems.map(item => ({...item, ...stock.find(row => row.sku === item.sku), price:offers[item.sku].price}))
    .filter(item => digits([item.name,item.size,item.sku].join(" ")).includes(digits(query.toLowerCase().trim())));
  const active = items.find(item => item.sku === sku) || items[0];
  function choose(id) {
    select(id);
    if (matchMedia("(max-width:860px)").matches) editor.current?.scrollIntoView({block:"start"});
  }
  return <div className="stock-columns pricing">
    <div className="stock-pane stock-list">
      <h2>قیمت و وضعیت فروش</h2>
      <label className="stock-search"><Search size={18}/><input type="search" aria-label="جستجوی محصول" placeholder="نام، حجم یا کد محصول" value={query} onChange={e => search(e.target.value)}/></label>
      <div className="stock-row stock-labels"><span>محصول</span><span>تومان</span><span>فروش</span></div>
      {!active && <p>محصولی پیدا نشد.</p>}
      {items.map(item => <button className="stock-row" key={item.sku} aria-pressed={active === item} disabled={busy} onClick={() => choose(item.sku)}>
        <span className="stock-title"><img src={art(item.image)} alt=""/><span>{item.name}<small>{item.size}</small></span></span>
        <b>{number(item.price)}</b>
        <span className={"stock-status " + (item.paused ? "empty" : item.available ? "" : "low")}>{item.paused ? "متوقف" : item.available ? "فعال" : "ناموجود"}</span>
      </button>)}
    </div>
    <div ref={editor} className="stock-side">{active && <EditPrice key={active.sku + ":" + active.revision} item={active} busy={busy} save={save}/>}</div>
  </div>;
}
