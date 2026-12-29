import {ShopEditor} from "./ShopInfo";
import Service from "./Service";
import {Moderation} from "./Forum";
import {explain} from './api';
import Dashboard from "./Dashboard";
import Finance from "./Finance";
import {Ledger} from "./Payments";
import WorkshopNav, { tabs } from "./WorkshopNav";
import Studio from "./Studio";
import Insights from "./Insights";
import Campaigns from "./Campaigns";
import CatalogEditor from "./CatalogEditor";
import Pricing from "./Pricing";
import Dispatch from "./Dispatch";
import React, { useRef, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Check, History, KeyRound, LogOut, RefreshCw, Search, X } from "lucide-react";
import { art } from "./art";
import { connected, navigate } from "./navigation";
import Reports from "./Reports";
import { suppliesFor } from "./materials";
import { Purchases, Production } from "./Production";
import { number, digits, practice, staffSession, workshop } from "./workshop";
import { variants, stockStatus, statusLabels } from "./stock";
import "./inventory.css";

const normalize = text => digits(text.trim().toLowerCase())
  .replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/[ ‌-]/g, "");

function Status({ item }) {
  const state = stockStatus(item);
  return <span className={"stock-status " + state}>{statusLabels[state]}</span>;
}

function Editor({ item, save, busy, error, close, suppliers }) {
  const [operation, setOperation] = useState("in");
  const [quantity, setQuantity] = useState("");
  const [threshold, setThreshold] = useState(String(item.threshold));
  const [reason, setReason] = useState("");
  const [supplier, setSupplier] = useState("");
  const [price, setPrice] = useState("");
  const buying = operation === "purchase";
  const delta = (operation === "out" ? -1 : 1) * Number(quantity);
  const balance = item.available + delta;
  const valid = Number(quantity) <= 1000000 && /^\d{0,7}$/.test(quantity) && /^\d{1,7}$/.test(threshold) &&
    Number(threshold) <= 1000000 && balance >= 0 && balance <= 1000000;
  const purchaseValid = !buying || (delta > 0 && supplier.trim() && /^\d+$/.test(price) && Number(price) > 0 && Number(price) <= 100000000);
  const changed = delta !== 0 || item.threshold !== Number(threshold);

  function submit(event) {
    event.preventDefault();
    if (!purchaseValid || !valid || !reason.trim() || !changed || busy) return;
    const purchase = buying ? { supplier: supplier.trim(), unit_cost: Number(price) } : undefined;
    save({ sku: item.sku, purchase, delta, threshold: Number(threshold), revision: item.revision, reason: reason.trim() });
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
          {item.unit && <button type="button" aria-pressed={buying} onClick={() => setOperation("purchase")}>خرید</button>}
          <button type="button" aria-pressed={operation === "in"} onClick={() => setOperation("in")}><ArrowDownLeft size={17}/> ورود</button>
          <button type="button" aria-pressed={operation === "out"} onClick={() => setOperation("out")}><ArrowUpRight size={17}/> خروج</button>
        </div>
        <div className="stock-inputs">
          <label>{item.unit ? "مقدار (" + item.unit + ")" : "تعداد"}<input inputMode="numeric" placeholder="۰" value={quantity} onChange={e => setQuantity(digits(e.target.value))} /></label>
          <label>حد هشدار<input inputMode="numeric" required value={threshold} onChange={e => setThreshold(digits(e.target.value))} /></label>
        </div>
        {buying && <>
          <label>تأمین‌کننده<input list="stock-suppliers" maxLength={100} required value={supplier} onChange={e => setSupplier(e.target.value)} /></label>
          <datalist id="stock-suppliers">{suppliers.map(name => <option key={name} value={name}/>)}</datalist>
          <label>قیمت هر {item.unit} به تومان<input inputMode="numeric" required value={price} onChange={e => setPrice(digits(e.target.value))} /></label>
          {purchaseValid && valid && <small>جمع خرید {number(delta * Number(price))} تومان</small>}
        </>}
        <label>دلیل تغییر<input maxLength={160} required placeholder="مثلاً تحویل از کارگاه" value={reason} onChange={e => setReason(e.target.value)} /></label>
        <div className="stock-preview" aria-live="polite">
          <span>موجودی فعلی <b>{number(item.available)}</b></span>
          {valid ? <span>پس از ثبت <b>{number(balance)}</b></span> :
            <span role="alert">{balance < 0 ? "موجودی کافی نیست" : "عدد صحیح تا یک میلیون وارد کنید"}</span>}
        </div>
        {error && <p role="alert">{error}</p>}
        <button className="btn" disabled={busy || !purchaseValid || !valid || !changed || !reason.trim()}><Check size={17}/> ثبت تغییر</button>
      </fieldset>
    </form>
    <h3><History size={18}/> آخرین تغییرات</h3>
    {!item.history.length && <small>هنوز تغییری برای این مورد ثبت نشده است.</small>}
    {item.history.map(entry => <div className="stock-event" key={entry.revision}>
      <div>{entry.supplier && entry.supplier + " · "}{entry.reason} {entry.order_code && number(entry.order_code)}
        <small>{new Date(entry.created).toLocaleString("fa-IR", {dateStyle:"short", timeStyle:"short"})} · حد هشدار {number(entry.threshold)}</small>
      </div>
      <div><bdi>{entry.delta > 0 && "+"}{number(entry.delta)}</bdi><small>مانده {number(entry.balance)}</small></div>
    </div>)}
  </aside>;
}

const filters = { all: "همه", low: "رو به اتمام", empty: "ناموجود", capacity: "ظرفیت کارگاه" };
const messages = {
  invalid_formula:"مقادیر یا شماره نسخه معتبر نیست. اطلاعات را تازه‌سازی کن.",
  duplicate_formula:"این سری ماده یا نسخه قبلاً ثبت شده است.",
  stale_payment:"وضعیت پرداخت تغییر کرده است. فهرست را تازه‌سازی کن.",
  invalid_reference:"کد پیگیری با گزارش واریز تطابق ندارد.",
  duplicate_reference:"این کد قبلاً برای تراکنش دیگری ثبت شده است.",
  invalid_transition: "مرحله یا کد رهگیری معتبر نیست. فهرست را تازه‌سازی کن.",
  duplicate_campaign: "این کد قبلاً ثبت شده است.",
  duplicate_product: "این کد قبلاً ثبت شده است. کد دیگری انتخاب کن.",
  invalid_product: "مشخصات و مقدارهای وارد شده را بررسی کن.",
  invalid_finance:"مبلغ یا مانده معتبر نیست. داده‌ها را تازه‌سازی و دوباره بررسی کن.",
  stale_production:"موجودی یا وضعیت سفارش تغییر کرده است. تازه‌سازی کن و دوباره بررسی کن.",
  insufficient: "مواد کافی نیست. فهرست را تازه‌سازی کن.",
  rate_limited: "تعداد درخواست‌ها زیاد است. یک دقیقه دیگر دوباره تلاش کن.",
  expired: "زمان ورود تمام شد. دوباره وارد شو.",
  unauthorized: "کلید دسترسی صحیح نیست.",
  disabled: "دسترسی انبار روی سرور فعال نشده است.",
  stale: "موجودی تغییر کرده است. فهرست را تازه‌سازی کن و دوباره بررسی کن.",
};

export default function Inventory({ section,info,onSave }) {
  const [data, setData] = useState(() => connected ? null : practice());
  const restricted = data?.staff && data.staff.role!=="owner" ? data.staff.role : null;
  const tab = restricted || (Object.hasOwn(tabs, section) ? section : "inventory");
  const stockItems = variants(data?.catalog);
  const materials = suppliesFor(data?.catalog);
  const supplies = tab === "materials";
  const target=useRef(null);
  const [orderCode, viewOrder] = useState(null);
  const [key, setKey] = useState("");
  const [session, setSession] = useState(null);
  const token = session?.token;
  const generation = useRef(0);
  function lock(message = "") {
    generation.current++;
    setData(null);
    setSession(null);
    setKey("");
    viewOrder(null);
    setNotice("");
    setError(message);
  }
  React.useEffect(() => {
    if (!session) return;
    const timeout = setTimeout(() => lock(messages.expired), session.expires - Date.now());
    return () => clearTimeout(timeout);
  }, [session]);
  const [selected, select] = useState(stockItems[0].sku);
  const [filter, setFilter] = useState("all");
  const [query, search] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const editor = useRef(null);
  React.useEffect(() => {
    setFilter("all");
    search("");
    select(target.current?.sku || (tab === "materials" ? materials[0].sku : stockItems[0].sku));
    const focus=target.current;
    target.current=null;
    if(focus && matchMedia("(max-width: 860px)").matches) {
      const selector=focus.sku?".stock-side":focus.code?".dispatch-detail":focus.caseKey?".studio-case":null;
      if(selector) requestAnimationFrame(()=>document.querySelector(".workshop-content "+selector)?.scrollIntoView({block:"start"}));
    }
    setNotice("");
    if (data) setError("");
    if (connected && session && ["dashboard","finance"].includes(tab)) load();
  }, [tab]);

  async function logout() {
    lock();
    setBusy(true);
    try { await staffSession(token,true); }
    catch { setError("خروج از این صفحه انجام شد. پایان نشست روی سرور تأیید نشد."); }
    finally { setBusy(false); }
  }

  async function load(change) {
    const attempt = generation.current;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      let current = session;
      if (connected && !current) {
        const start = Date.now();
        current = await staffSession(key);
        current.expires = start + current.lifetime;
        setKey("");
      }
      const result = await workshop(current?.token, tab, change);
      if (attempt !== generation.current) return false;
      if (connected && !session) setSession(current);
      setData(previous => ({ ...previous, ...result }));
      if (change && !change.refreshProduction) setNotice({
        finance:"سند مالی ثبت شد.",
        perfumer:change.movement?"تغییرات کارگاه ثبت شد.":change.libraryEntry?"در کتابخانه ثبت شد.":"پرونده عطر به‌روز شد.",
        campaigns: "تغییرات تخفیف ثبت شد.",
        catalog: "عطر در فروشگاه ثبت شد.",
        pricing: "تغییرات فروش ثبت شد.",
        fulfillment: "سفارش به‌روز شد.",
        batches: "سری تولید ثبت شد و موجودی به‌روز شد.",
      }[tab] || "تغییر موجودی ثبت شد.");
      return true;
    } catch (err) {
      if (err.message === "unauthorized" && session) return lock(messages.expired);
      setError(explain(err,messages,"دریافت اطلاعات انجام نشد. دوباره تلاش کن."));
    } finally {
      setBusy(false);
    }
  }

  if (!data) return <section className="wrap stock-page">
    <form className="stock-pane stock-login" onSubmit={e => { e.preventDefault(); load(); }}>
      <KeyRound/><h1>ورود به مدیریت کارگاه</h1>
      <label>کلید دسترسی کارگاه<input type="password" dir="ltr" required autoComplete="off" value={key} onChange={e => setKey(e.target.value.trim())}/></label>
      <small>برای امنیت کارگاه، پس از ۳۰ دقیقه باید دوباره وارد شوی.</small>
      {error && <p role="alert">{error}</p>}
      <button className="btn" disabled={busy}>ورود</button>
    </form>
  </section>;

  const rows = supplies ? data.materials : data.stock;
  const catalog = supplies ? materials.map(item => ({...item, size: item.unit})) : stockItems;
  const items = catalog.map(item => ({...item, ...rows.find(row => row.sku === item.sku)}));
  const active = items.find(item => item.sku === selected);
  function switchTab(key) {
    if (key !== tab) navigate(key === "inventory" ? "/inventory" : "/inventory/" + key);
  }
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

  return <section className="wrap stock-page workshop-layout">
    <WorkshopNav {...{tab, restricted, busy, switchTab, data}}/>
    <div className="workshop-content">
    <div className="stock-head">
      <div><h1>{tabs[tab]}</h1>
        <p>{connected ? data.staff.name+" · "+({owner:"مدیر",perfumer:"عطرساز",fulfillment:"ارسال سفارش"})[data.staff.role] : "نسخه تمرینی · تغییرات فقط در همین مرورگر ذخیره می‌شوند."}</p>
      </div>
      <button disabled={busy} onClick={() => load()} aria-label="تازه‌سازی"><RefreshCw size={18}/> تازه‌سازی</button>
      {connected && <button disabled={busy} onClick={logout}><LogOut size={17}/> خروج</button>}
    </div>
    {["settings", "service", "moderation", "batches", "purchases", "reports", "fulfillment", "pricing", "catalog", "campaigns", "customers", "sales", "dashboard", "finance", "perfumer"].includes(tab) ? <>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
      {tab === "dashboard" && (!connected || data.finance) && <Dashboard data={data} busy={busy} open={(key,options)=>{
        target.current=options;
        viewOrder(options?.code??null);
        switchTab(key);
      }}/>}
      {tab === "finance" && (!connected || data.finance) && <Finance data={data} busy={busy} save={load}/>}
      {tab === "purchases" ? <Purchases materials={materials} purchases={data.purchases}/> : null}
      {["customers","sales"].includes(tab) && <Insights orders={data.orders} customers={tab==="customers"}
        openOrder={code=>{viewOrder(code);switchTab("fulfillment");}}/>}
      {tab === "perfumer" && <Studio initial={target.current} data={data} library={data.library} cases={data.cases} busy={busy} save={load}/>}
      {tab === "campaigns" && <Campaigns campaigns={data.campaigns} busy={busy} save={load}/>}
      {tab === "catalog" && <CatalogEditor token={token} catalog={data.catalog} busy={busy} save={load}/>}
      {tab === "pricing" && <Pricing stockItems={stockItems} stock={data.stock} busy={busy} save={load}/>}
      {tab === "fulfillment" && data.payments && <Ledger payments={data.payments} busy={busy} save={load}/>}
      {tab === "fulfillment" && <Dispatch initialCode={orderCode} orders={data.orders} busy={busy} save={load}/>}
      {tab === "reports" && <Reports token={token} data={data} busy={busy}/>}
      {tab === "settings" && <ShopEditor {...{info,token,onSave}}/>}
      {tab === "service" && <Service staff token={token} catalog={data.catalog}/>}
      {tab === "moderation" && <Moderation token={token} catalog={data.catalog}/>}
      {tab === "batches" && <Production data={data} busy={busy} save={load}/>}
    </> : <div className="stock-columns">
      <div className="stock-pane stock-list">
        <label className="stock-search"><Search size={19}/><input aria-label="جستجوی موجودی" type="search" placeholder={supplies ? "نام ماده یا کد کالا" : "نام عطر، حجم یا کد کالا"} value={query} onChange={e => search(e.target.value)} /></label>
        <div className="stock-filters">
          {Object.entries(filters).filter(([key]) => !supplies || key !== "capacity").map(([key,label]) => <button key={key} aria-pressed={filter === key}
            onClick={() => setFilter(key)}>{label} <b>{number(items.filter(item => matches(item, key)).length)}</b></button>)}
        </div>
        <div className="stock-row stock-labels"><span>{supplies ? "ماده" : "محصول"}</span><span>مقدار</span><span>وضعیت</span></div>
        {visible.map(item => <button key={item.sku} disabled={busy} className="stock-row" aria-pressed={selected === item.sku} onClick={() => open(item.sku)}>
          <span className="stock-title"><img src={art(item.image)} alt=""/><span>{item.name}<small>{item.size}</small></span></span>
          <b>{number(item.available)}</b><Status item={item}/>
        </button>)}
        {!visible.length && <p>موردی پیدا نشد.</p>}
      </div>
      <div ref={editor} className="stock-side">
        {notice && <p role="status">{notice}</p>}
        {active ? <Editor suppliers={[...new Set(data.purchases.map(row => row.supplier))]} key={active.sku + ":" + active.revision} item={active} busy={busy} save={load} error={error} close={() => open(null)}/> :
          <p className="stock-pane">{error || "برای ثبت تغییر، محصولی را از فهرست انتخاب کن."}</p>}
      </div>
    </div>}
    </div>
  </section>;
}
