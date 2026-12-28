import React, { useState } from "react";
import { TicketPercent, Plus } from "lucide-react";
import { number, digits } from "./workshop";
import { validCampaign } from "./discounts";

export default function Campaigns({campaigns,busy,save}) {
  const [error, warn] = useState("");
  const [kind, choose] = useState("percent");
  async function create(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const fields = new FormData(form);
    const read = key => Number(digits(fields.get(key)).replace(/[٬, ]/g,""));
    const change = {code:digits(fields.get("code")).trim().toUpperCase(),kind,
      amount:read("amount"),minimum:read("minimum"),days:read("days"),quota:read("quota")};
    if (!validCampaign(change)) {
      warn("کد را با ۳ تا ۲۴ حرف انگلیسی یا عدد وارد کن. درصد تا ۱۰۰، مدت تا ۳۶۵ روز و تعداد مجاز حداقل یک است.");
      return;
    }
    warn("");
    if (await save(change)) form.reset();
  }
  return <div className="stock-columns campaign-panel">
    <form className="stock-pane" onSubmit={create}>
      <h2><TicketPercent size={21}/> ساخت کد تخفیف</h2>
      <label>کد تخفیف<input name="code" required dir="ltr" maxLength={24} placeholder="ATRANEH10" /></label>
      <div className="stock-toggle">
        <button type="button" aria-pressed={kind==="percent"} onClick={()=>choose("percent")}>درصدی</button>
        <button type="button" aria-pressed={kind==="fixed"} onClick={()=>choose("fixed")}>مبلغ ثابت</button>
      </div>
      <label>{kind==="percent" ? "درصد تخفیف" : "تخفیف به تومان"}<input key={kind} required inputMode="numeric" name="amount" placeholder={kind==="percent"?"۱۰":"۵۰٬۰۰۰"}/></label>
      <label>حداقل خرید به تومان<input required inputMode="numeric" name="minimum" defaultValue="0"/></label>
      <div className="stock-inputs">
        <label>اعتبار به روز<input name="days" inputMode="numeric" required defaultValue="30"/></label>
        <label>سقف استفاده<input name="quota" inputMode="numeric" required defaultValue="100"/></label>
      </div>
      <small>اعتبار از زمان ثبت شروع می‌شود. هر سفارش تأییدشده یک بار از سهمیه کم می‌کند، حتی اگر بعداً لغو شود.</small>
      {error && <p role="alert">{error}</p>}
      <button className="btn" disabled={busy}><Plus size={16}/> ثبت کد تخفیف</button>
    </form>
    <section className="stock-pane">
      <h2>کمپین‌ها · {number(campaigns.length)}</h2>
      {!campaigns.length && <p>هنوز کدی ثبت نشده است. کد را پس از ثبت برای مشتری بفرست تا در مرحله تحویل وارد کند.</p>}
      {campaigns.map(c=>{
        const expired = Number(c.expires)<=Date.now();
        const full = c.used>=c.quota;
        return <article key={c.code} className="campaign">
          <div className="stock-preview"><bdi dir="ltr">{c.code}</bdi>
            <span className={"stock-status "+(expired || full || !c.active ? "low" : "")}>{expired?"منقضی":full?"تکمیل ظرفیت":c.active?"فعال":"متوقف"}</span></div>
          <b>{number(c.amount)} {c.kind==="fixed"?"تومان":"درصد"} تخفیف</b>
          <small>حداقل خرید {number(c.minimum)} تومان · استفاده {number(c.used)} از {number(c.quota)}</small>
          <small>پایان اعتبار {new Date(Number(c.expires)).toLocaleString("fa-IR",{timeZone:"Asia/Tehran"})} به وقت تهران</small>
          {!expired && !full && <button disabled={busy} onClick={()=>save({code:c.code,active:!c.active})}>{c.active?"توقف کد":"فعال‌سازی دوباره"}</button>}
        </article>;
      })}
    </section>
  </div>;
}
