import {requestJson,explain} from "./api";
import Operations from "./Operations";
import React, { useState } from "react";
import { History, ChartNoAxesCombined, PackageOpen } from "lucide-react";
import { inventoryReport, reportSheets } from "./reports";
import { number, digits } from "./workshop";
import ExcelDownload from "./ExcelDownload";

const actions = {
  "shop-info":"تنظیمات فروشگاه",
  service:"پاسخ به درخواست",moderation:"بررسی انجمن",
  finance:"ثبت سند مالی", payments:"بررسی پرداخت", session:"ورود", logout:"خروج", inventory:"تغییر موجودی", materials:"تغییر مواد اولیه",
  batches:"ثبت تولید", pricing:"تغییر قیمت و فروش", catalog:"ثبت تغییرات کاتالوگ",
  campaigns:"تغییر تخفیف", fulfillment:"تغییر وضعیت سفارش", formulas:"ثبت در کتابخانه", perfumer:"ویرایش پرونده عطر", media:"بارگذاری تصویر",
};
const roles = {owner:"مدیر",perfumer:"عطرساز",fulfillment:"ارسال سفارش"};

function money(value) {
  return value == null ? "قیمت ناقص" : number(value) + " تومان";
}

export default function Reports({ data, busy,token }) {
  const [extra, setExtra] = useState("");
  const valid = /^\d{0,9}$/.test(extra);
  const report = inventoryReport(data, valid ? Number(extra) : 0);
  const { variants, reorder, budget, value } = report;
  return <div className="inventory-report">
    {"operations" in data && <Operations initial={data.operations} token={token}/>}
    <section className="stock-pane">
      <div className="stock-preview">
        <div>
          <h2><ChartNoAxesCombined/> گزارش انبار</h2>
          <p>ارزش فروش عطرهای آماده با قیمت فعلی</p>
          <strong className="report-value">{money(value)}</strong>
        </div>
        <ExcelDownload filename="inventory" sheets={reportSheets(report, data.purchases)} disabled={busy || !valid}>دانلود گزارش اکسل</ExcelDownload>
      </div>
    </section>
    <div className="stock-columns">
      <section className="stock-pane">
        <h2>حاشیه برآوردی هر شیشه</h2>
        <p>قیمت فروش منهای هزینه مواد، بسته‌بندی و سربار واردشده، بر اساس آخرین قیمت خرید.</p>
        <label className="report-overhead">سربار هر واحد به تومان
          <input inputMode="numeric" value={extra} placeholder="۰" onChange={e => setExtra(digits(e.target.value))}/>
        </label>
        {!valid ? <p role="alert">عدد صحیح تا ۹ رقم وارد کن.</p> : <>
          <div className="margin-row"><span>عطر</span><span>فروش</span><span>مواد</span><span>مانده</span><span>حاشیه</span></div>
          {variants.map(item => <div className="margin-row" key={item.sku}>
            <span>{item.name}<small>{item.size}</small></span>
            <span>{number(item.price)}</span>
            {item.cost == null ? <small className="missing-cost">قیمت خرید ناقص است</small> : <>
              <span>{number(item.cost)}</span>
              <span>{number(item.profit)}</span>
              <b className={item.profit < 0 ? "loss" : ""}>{item.margin.toLocaleString("fa-IR", { style: "percent", maximumFractionDigits: 1 })}</b>
            </>}
          </div>)}
        </>}
      </section>
      <aside className="stock-pane">
        <h2><PackageOpen/> فهرست تأمین</h2>
        <p>حداقل خرید برای رساندن موجودی هر ماده به یک واحد بالاتر از حد هشدار.</p>
        {!reorder.length && <h3>موجودی مواد و بسته‌بندی کافی است.</h3>}
        {reorder.map(item => <div className="stock-event" key={item.sku}>
          <div>{item.name}<small>موجودی {number(item.available)} · حد هشدار {number(item.threshold)}</small></div>
          <strong>{number(item.shortage)} {item.unit}</strong>
        </div>)}
        {reorder.length > 0 && <div className="stock-event">هزینه برآوردی خرید <b>{money(budget)}</b></div>}
      </aside>
    </div>
    {"activity" in data && <Audit token={token} initial={data.activity}/>}
  </div>;
}

function Audit({token,initial}) {
  const [more,setMore]=useState(false);
  const [rows,setRows]=useState([]),[actor,setActor]=useState(""),[action,setAction]=useState("");
  const [error,setError]=useState(""),[busy,setBusy]=useState(false);
  async function load(before="") {
    setBusy(true);setError("");
    try {
      const query=new URLSearchParams({all:"1",actor:actor.trim(),action,before});
      const result=await requestJson("/api/activity?"+query,{headers:{Authorization:"Session "+token}});
      setMore(result.length===50);
      setRows(old=>before?[...old,...result]:result);
    } catch(e){setError(explain(e));}
    finally {setBusy(false);}
  }
  React.useEffect(()=>{load();},[initial]);
  return <section className="stock-pane service">
    <h2><History/> فعالیت همکاران</h2>
    <form className="member-fields" onSubmit={e=>{e.preventDefault();load();}}>
      <label>نام دقیق همکار<input value={actor} onChange={e=>{setActor(e.target.value);setRows([]);}}/></label>
      <label>فعالیت<select value={action} onChange={e=>{setAction(e.target.value);setRows([]);}}>
        <option value="">همه</option>{Object.entries(actions).map(([v,n])=><option key={v} value={v}>{n}</option>)}
      </select></label><button className="btn" disabled={busy}>جست‌وجو</button>
    </form>
    {error&&<p role="alert">{error}</p>}
    {!busy&&!rows.length&&<p>فعالیتی پیدا نشد.</p>}
    {rows.map(r=><div key={r.id} className="stock-event">
      <div>{actions[r.action]||r.action} · {r.target} <small>{r.actor} · {roles[r.role]} · {r.status<300?"موفق":"ناموفق"} ({r.status})</small></div>
      <time dateTime={r.created}>{new Date(r.created).toLocaleString("fa-IR")}</time>
    </div>)}
    {rows.length>0&&more&&<button disabled={busy} onClick={()=>load(rows.at(-1).id)}>قدیمی‌تر</button>}
    {!!rows.length&&<ExcelDownload filename="activity" sheets={[{name:"فعالیت",headings:["تاریخ","همکار","نقش","فعالیت","شناسه","نتیجه"],rows:rows.map(r=>[r.created,r.actor,r.role,r.action,r.target||"",r.status])}]}>دانلود موارد نمایش داده شده</ExcelDownload>}
  </section>;
}
