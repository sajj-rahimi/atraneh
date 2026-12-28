import React, { useState } from "react";
import { Factory, ShoppingBasket } from "lucide-react";
import ExcelDownload from "./ExcelDownload";
import { purchaseList, totalCost } from "./reports";
import { variants } from "./stock";
import { suppliesFor, planBatch } from "./materials";
import { number, digits } from "./workshop";

export function Purchases({ purchases, materials }) {
  const [supplier, setSupplier] = useState("");
  const names = [...new Set(purchases.map(entry => entry.supplier))];
  const rows = purchases.filter(row => !supplier || supplier === row.supplier);
  return <section className="stock-pane">
    <h2><ShoppingBasket/> دفتر خرید</h2>
    <div className="stock-preview">
      <select aria-label="تأمین‌کننده" value={supplier} onChange={e => setSupplier(e.target.value)}>
        <option value="">همه تأمین‌کنندگان</option>
        {names.map(name => <option key={name}>{name}</option>)}
      </select>
      <strong>مجموع خرید {number(rows.reduce((sum, row) => sum + row.delta * row.unit_cost, 0))} تومان</strong>
    </div>
    {!rows.length && <p>برای ثبت خرید، ماده یا بسته‌بندی را در بخش مواد انتخاب کن و «خرید» را بزن.</p>}
    {rows.map((row, i) => <div className="stock-event" key={i}>
      <div><b>{materials.find(item => item.sku === row.sku)?.name}</b> · {row.supplier}
        <small>{new Date(row.created).toLocaleDateString("fa-IR")} · {row.reason}</small></div>
      <div>{number(row.delta * row.unit_cost)} تومان<small>{number(row.delta)} × {number(row.unit_cost)} تومان</small></div>
    </div>)}
  </section>;
}

export function Production({ data, busy, save }) {
  const choices = variants(data.catalog).filter(item => item.sku.includes("-"));
  const [sku, select] = useState("citrus-30");
  const [quantity, setQuantity] = useState("2000");
  const [confirming, confirm] = useState(false);
  const finished = data.stock.find(item => item.sku === sku);
  const requested = Number(quantity);
  const valid = /^\d+$/.test(quantity) && requested > 0 && requested <= 1000000;
  const { lines, capacity, produce, cost } = planBatch(sku, valid ? requested : 0, finished.available, data.materials, suppliesFor(data.catalog));
  const short = Math.max(0, produce - capacity);

  function record() {
    const revisions = Object.fromEntries([finished, ...lines].map(row => [row.sku, row.revision]));
    save({ sku, requested, revisions });
    confirm(false);
  }

  return <div className="stock-columns production">
    <section className="stock-pane">
      <h2><Factory/> بررسی سفارش عمده</h2>
      <div className="stock-inputs">
        <label>محصول<select value={sku} disabled={busy} onChange={e => { select(e.target.value); confirm(false); }}>
          {choices.map(item => <option key={item.sku} value={item.sku}>{item.name} · {item.size}</option>)}
        </select></label>
        <label>تعداد سفارش<input inputMode="numeric" disabled={busy} value={quantity}
          onChange={e => { setQuantity(digits(e.target.value)); confirm(false); }}/></label>
      </div>
      {valid ? <>
        <div className="production-line"><span>مواد و بسته‌بندی</span><span>موجودی</span><span>نیاز</span><span>کسری</span></div>
        {lines.map(line => <div key={line.sku} className="production-line">
          <span>{line.name}<small>{line.unit}</small></span>
          <span>{number(line.available)}</span><span>{number(line.needed)}</span>
          <strong className={line.shortage ? "short" : ""}>{number(line.shortage)}</strong>
        </div>)}
      </> : <p role="alert">تعداد را از ۱ تا ۱٬۰۰۰٬۰۰۰ وارد کن.</p>}
    </section>
    {valid && <aside className="stock-pane">
      <h2>برآورد تولید</h2>
      <div className="stock-event">محصول آماده <b>{number(finished.available)}</b></div>
      <div className="stock-event">نیاز به تولید <b>{number(produce)}</b></div>
      <div className="stock-event">قابل تولید با مواد فعلی <b>{number(capacity)}</b></div>
      <div className="stock-event">هزینه مواد برای تولید مورد نیاز
        <b>{!produce ? "۰ تومان" : cost == null ? "قیمت خرید ناقص است" : number(cost) + " تومان"}</b>
      </div>
      <p>بر اساس آخرین قیمت خرید و عطر آماده پرکنی، بدون دستمزد، پرت مواد و زمان تحویل.</p>
      <h3 className={short ? "short" : ""} aria-live="polite">{short ? "کسری برای " + number(short) + " شیشه" : produce ? "مواد کافی است" : "موجودی آماده کافی است"}</h3>
      {short > 0 && <div className="batch-export">
        <p>هزینه خرید کسری مواد</p>
        <strong>{totalCost(lines, "shortage") == null ? "قیمت خرید ناقص است" : number(totalCost(lines, "shortage")) + " تومان"}</strong>
        <ExcelDownload filename={sku + "-" + requested} sheets={[purchaseList(lines)]} disabled={busy}>اکسل کسری سفارش</ExcelDownload>
      </div>}
      {produce > 0 && !short && (confirming ? <>
        <p>تولید {number(produce)} شیشه انجام شده؟ با ثبت، مواد مصرف می‌شوند و محصول به انبار اضافه می‌شود.</p>
        <div className="stock-filters">
          <button className="btn" disabled={busy} onClick={record}>تأیید تولید</button>
          <button onClick={() => confirm(false)}>انصراف</button>
        </div>
      </> : <button className="btn" disabled={busy} onClick={() => confirm(true)}>ثبت تولید انجام‌شده</button>)}
    </aside>}
  </div>;
}
