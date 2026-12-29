import React, { useState } from "react";
import { Activity, History, ChartNoAxesCombined, PackageOpen } from "lucide-react";
import { inventoryReport, reportSheets } from "./reports";
import { number, digits } from "./workshop";
import ExcelDownload from "./ExcelDownload";

const actions = {
  finance:"ثبت سند مالی", payments:"بررسی پرداخت", session:"ورود", logout:"خروج", inventory:"تغییر موجودی", materials:"تغییر مواد اولیه",
  batches:"ثبت تولید", pricing:"تغییر قیمت و فروش", catalog:"ثبت تغییرات کاتالوگ",
  campaigns:"تغییر تخفیف", fulfillment:"تغییر وضعیت سفارش", formulas:"ثبت در کتابخانه", perfumer:"ویرایش پرونده عطر", media:"بارگذاری تصویر",
};
const backupStates={unconfigured:"تنظیم نشده",verified:"تأیید شده",failed:"اجرای ناموفق",stale:"بیش از ۳۶ ساعت گذشته",unknown:"وضعیت نامشخص"};
const roles = {owner:"مدیر",perfumer:"عطرساز",fulfillment:"ارسال سفارش"};

function money(value) {
  return value == null ? "قیمت ناقص" : number(value) + " تومان";
}

export default function Reports({ data, busy }) {
  const ops = data.operations;
  const [extra, setExtra] = useState("");
  const valid = /^\d{0,9}$/.test(extra);
  const report = inventoryReport(data, valid ? Number(extra) : 0);
  const { variants, reorder, budget, value } = report;
  return <div className="inventory-report">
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
    {"activity" in data && <section className="stock-pane">
      <h2><History/> فعالیت همکاران</h2>
      <p>۵۰ فعالیت اخیر · برای مشاهده تغییرات جدید، گزارش را تازه‌سازی کن.</p>
      {!data.activity ? <p>دریافت تاریخچه ممکن نشد.</p> : !data.activity.length ?
        <p>هنوز فعالیتی ثبت نشده است.</p> :
        <div style={{maxHeight:"22rem",overflowY:"auto"}} tabIndex={0} aria-label="تاریخچه فعالیت">
          {data.activity.map(event => <div key={event.id} className="stock-event">
            <div>{actions[event.action] || "تغییرات کارگاه"}<small>{event.actor} · {roles[event.role]}</small></div>
            <time dateTime={event.created}>{new Date(event.created).toLocaleString("fa-IR",{dateStyle:"short",timeStyle:"short"})}</time>
          </div>)}
        </div>}
    </section>}
    {"operations" in data && <section className="stock-pane">
      <h2><Activity/> وضعیت فروشگاه</h2>
      {!ops ? <p>دریافت وضعیت سرور ممکن نشد.</p> : <>
        <div className="stock-event">پایگاه داده<strong>{ops.database ? "متصل" : "قطع"}</strong></div>
        <div className="stock-event">فضای تصاویر<strong>{ops.uploads === "local" ? "محلی · در دسترس" : ops.uploads === "s3-unchecked" ? "ابری · بررسی نشده" : "خارج از دسترس"}</strong></div>
        {ops.backup && <div className="stock-event">
          <span>پشتیبان‌گیری خودکار{ops.backup.verified && <small>آخرین تأیید · {new Date(ops.backup.verified).toLocaleString("fa-IR",{timeZone:"Asia/Tehran"})}</small>}</span>
          <strong>{backupStates[ops.backup.state]}</strong>
        </div>}
        <p>از آخرین راه‌اندازی این سرور · {number(Math.floor(ops.uptime/60))} دقیقه</p>
        <div className="stock-event">درخواست‌ها<strong>{number(ops.requests)}</strong></div>
        <div className="stock-event">خطاهای سرور<strong>{number(ops.errors)}</strong></div>
      </>}
    </section>}
  </div>;
}
