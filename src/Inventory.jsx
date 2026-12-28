import React, { useRef, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Check, History, KeyRound, LogOut, RefreshCw, Search, Warehouse, X } from "lucide-react";
import { art } from "./art";
import { connected } from "./navigation";
import { local } from "./store";
import { stockItems, stockStatus, statusLabels } from "./stock";
import "./inventory.css";

const number = n => n.toLocaleString("fa-IR");
const demoKey = "atraneh:inventory-preview";
const normalize = text => digits(text.trim().toLowerCase())
  .replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/[ ‌-]/g, "");

function demoRows() {
  const saved = local.getItem(demoKey);
  if (saved) return JSON.parse(saved);
  return stockItems.map(({ sku }, index) => ({
    sku, available: [18, 4, 0, 12, 21, 7, 15, 8, 13, 2, 9, 14, 6, 10][index] ?? 25,
    threshold: 5, revision: 0, history: [],
  }));
}

async function inventory(token, change) {
  if (!connected) {
    const rows = demoRows();
    if (change) {
      const row = rows.find(item => item.sku === change.sku);
      if (row.revision !== change.revision) throw new Error("stale");
      row.available += change.delta;
      row.threshold = change.threshold;
      row.revision++;
      row.history = [{ ...change, balance: row.available, created: Date.now() }, ...row.history].slice(0, 10);
      local.setItem(demoKey, JSON.stringify(rows));
    }
    return rows;
  }
  const response = await fetch("/api/inventory", {
    method: change ? "POST" : "GET",
    headers: { Authorization: "Bearer " + token, ...(change && { "Content-Type": "application/json" }) },
    body: JSON.stringify(change),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.message);
  return result;
}

function Status({ item }) {
  const state = stockStatus(item);
  return <span className={"stock-status " + state}>{statusLabels[state]}</span>;
}

function digits(value) {
  return value.replace(/[۰-۹٠-٩]/g, d => String(d.charCodeAt(0) % 16));
}

function Editor({ item, save, busy, error, close }) {
  const [operation, setOperation] = useState("in");
  const [quantity, setQuantity] = useState("");
  const [threshold, setThreshold] = useState(String(item.threshold));
  const [reason, setReason] = useState("");
  const delta = (operation === "out" ? -1 : 1) * Number(quantity);
  const balance = item.available + delta;
  const valid = Number(quantity) <= 1000000 && /^\d{0,7}$/.test(quantity) && /^\d{1,7}$/.test(threshold) &&
    Number(threshold) <= 1000000 && balance >= 0 && balance <= 1000000;
  const changed = delta !== 0 || item.threshold !== Number(threshold);

  function submit(event) {
    event.preventDefault();
    if (!valid || !reason.trim() || !changed || busy) return;
    save({ sku: item.sku, delta, threshold: Number(threshold), revision: item.revision, reason: reason.trim() });
  }
  return <aside className="stock-pane stock-editor">
    <div className="stock-title">
      <img src={art(item.image)} alt="" />
      <div><h2>{item.name}</h2><small>{item.size} · <bdi>{item.sku}</bdi></small></div>
      <button disabled={busy} onClick={close} aria-label="بستن ویرایش"><X size={20}/></button>
    </div>
    <form onSubmit={submit}>
      <fieldset disabled={busy}>
        <div className="stock-toggle">
          <button type="button" aria-pressed={operation === "in"} onClick={() => setOperation("in")}><ArrowDownLeft size={17}/> ورود</button>
          <button type="button" aria-pressed={operation === "out"} onClick={() => setOperation("out")}><ArrowUpRight size={17}/> خروج</button>
        </div>
        <div className="stock-inputs">
          <label>تعداد<input inputMode="numeric" placeholder="۰" value={quantity} onChange={e => setQuantity(digits(e.target.value))} /></label>
          <label>حد هشدار<input inputMode="numeric" required value={threshold} onChange={e => setThreshold(digits(e.target.value))} /></label>
        </div>
        <label>دلیل تغییر<input maxLength={160} required placeholder="مثلاً تحویل از کارگاه" value={reason} onChange={e => setReason(e.target.value)} /></label>
        <div className="stock-preview" aria-live="polite">
          <span>موجودی فعلی <b>{number(item.available)}</b></span>
          {valid ? <span>پس از ثبت <b>{number(balance)}</b></span> :
            <span role="alert">{balance < 0 ? "موجودی کافی نیست" : "عدد صحیح تا یک میلیون وارد کنید"}</span>}
        </div>
        {error && <p role="alert">{error}</p>}
        <button className="btn" disabled={busy || !valid || !changed || !reason.trim()}><Check size={17}/> ثبت تغییر</button>
      </fieldset>
    </form>
    <h3><History size={18}/> آخرین تغییرات</h3>
    {!item.history.length && <small>هنوز تغییری برای این مورد ثبت نشده است.</small>}
    {item.history.map(entry => <div className="stock-event" key={entry.revision}>
      <div>{entry.reason} {entry.order_code && number(entry.order_code)}
        <small>{new Date(entry.created).toLocaleString("fa-IR", {dateStyle:"short", timeStyle:"short"})} · حد هشدار {number(entry.threshold)}</small>
      </div>
      <div><bdi>{entry.delta > 0 && "+"}{number(entry.delta)}</bdi><small>مانده {number(entry.balance)}</small></div>
    </div>)}
  </aside>;
}

const filters = { all: "همه", low: "رو به اتمام", empty: "ناموجود", capacity: "ظرفیت کارگاه" };
const messages = {
  unauthorized: "کلید دسترسی صحیح نیست.",
  disabled: "دسترسی انبار روی سرور فعال نشده است.",
  stale: "موجودی تغییر کرده است. فهرست را تازه‌سازی کن و دوباره بررسی کن.",
};

export default function Inventory() {
  const [rows, setRows] = useState(() => connected ? null : demoRows());
  const [token, setToken] = useState("");
  const [selected, select] = useState(stockItems[0].sku);
  const [filter, setFilter] = useState("all");
  const [query, search] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const editor = useRef(null);

  async function load(change) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await inventory(token, change);
      setRows(result);
      if (change) setNotice("تغییر موجودی ثبت شد.");
    } catch (err) {
      if (err.message === "unauthorized") setRows(null);
      setError(messages[err.message] || "دریافت اطلاعات انجام نشد. دوباره تلاش کن.");
    } finally {
      setBusy(false);
    }
  }

  if (!rows) return <section className="wrap stock-page">
    <form className="stock-pane stock-login" onSubmit={e => { e.preventDefault(); load(); }}>
      <KeyRound/><h1>ورود به انبار</h1>
      <label>کلید دسترسی کارگاه<input type="password" dir="ltr" required value={token} onChange={e => setToken(e.target.value.trim())}/></label>
      {error && <p role="alert">{error}</p>}
      <button className="btn" disabled={busy}>ورود</button>
    </form>
  </section>;

  const items = stockItems.map(item => ({...item, ...rows.find(row => row.sku === item.sku)}));
  const active = items.find(item => item.sku === selected);
  function matches(item, key) {
    if (key === "capacity") return ["kit", "custom"].includes(item.sku);
    return key === "all" || stockStatus(item) === key;
  }
  const visible = items.filter(item => matches(item, filter) &&
    normalize([item.name, item.size, item.sku].join(" ")).includes(normalize(query)));
  function open(sku) {
    setError("");
    setNotice("");
    select(sku);
    if (sku && matchMedia("(max-width: 860px)").matches) {
      requestAnimationFrame(() => editor.current?.scrollIntoView({ block: "start" }));
    }
  }

  return <section className="wrap stock-page">
    <div className="stock-head">
      <div><h1><Warehouse/> مدیریت موجودی</h1>
        <p>{connected ? "انبار عطرانه و ظرفیت کارگاه" : "نسخه تمرینی · تغییرات فقط در همین مرورگر ذخیره می‌شوند و از خرید جدا هستند."}</p>
      </div>
      <button disabled={busy} onClick={() => load()} aria-label="تازه‌سازی"><RefreshCw size={18}/> تازه‌سازی</button>
      {connected && <button disabled={busy} onClick={() => { setRows(null); setToken(""); setError(""); setNotice(""); }}><LogOut size={17}/> خروج</button>}
    </div>
    <div className="stock-columns">
      <div className="stock-pane stock-list">
        <label className="stock-search"><Search size={19}/><input aria-label="جستجوی موجودی" type="search" placeholder="نام عطر، حجم یا کد کالا" value={query} onChange={e => search(e.target.value)} /></label>
        <div className="stock-filters">
          {Object.entries(filters).map(([key,label]) => <button key={key} aria-pressed={filter === key}
            onClick={() => setFilter(key)}>{label} <b>{number(items.filter(item => matches(item, key)).length)}</b></button>)}
        </div>
        <div className="stock-row stock-labels"><span>محصول</span><span>تعداد</span><span>وضعیت</span></div>
        {visible.map(item => <button key={item.sku} disabled={busy} className="stock-row" aria-pressed={selected === item.sku} onClick={() => open(item.sku)}>
          <span className="stock-title"><img src={art(item.image)} alt=""/><span>{item.name}<small>{item.size}</small></span></span>
          <b>{number(item.available)}</b><Status item={item}/>
        </button>)}
        {!visible.length && <p>موردی پیدا نشد.</p>}
      </div>
      <div ref={editor} className="stock-side">
        {notice && <p role="status">{notice}</p>}
        {active ? <Editor key={active.sku + active.revision} item={active} busy={busy} save={load} error={error} close={() => open(null)}/> :
          <p className="stock-pane">{error || "برای ثبت تغییر، محصولی را از فهرست انتخاب کن."}</p>}
      </div>
    </div>
  </section>;
}
