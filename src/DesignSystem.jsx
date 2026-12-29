import {Confirm, Loading} from "./UI";
import { href } from "./navigation";
import React, { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { BriefField } from "./BespokeBrief";
import "./catalog.css";

const colors = { ink: "متن اصلی", muted: "متن راهنما", accent: "انتخاب", gold: "تأکید" };
const corners = { control: "کنترل", card: "کارت", panel: "پنل" };
const sizes = ["xs", "sm", "md", "lg", "xl"];
const fields = [
  { id: "temperature", label: "طبع عطر", options: ["خنک", "گرم", "متعادل", "مطمئن نیستم"] },
  { id: "favorite", label: "عطر محبوبت", optional: true },
];

function token(name) {
  return getComputedStyle(document.documentElement).getPropertyValue("--" + name).trim();
}

export default function DesignSystem() {
  const [values, setValues] = useState({ temperature: "خنک" });
  return (
    <section className="wrap catalog">
      <h1 className="catalog-title">راهنمای طراحی عطرانه</h1>
      <p className="form-description">تیترها با قلم المسیری (El Messiri) و متن‌ها با قلم وزیرمتن</p>
      <div className="catalog-grid">
        <article className="brief-panel">
          <h2>رنگ‌ها</h2>
          <div className="catalog-strip">
            {Object.entries(colors).map(([name, label]) => (
              <div key={name}>
                <div className="catalog-swatch" style={{ background: token(name) }} />
                {label}<code>{token(name)}</code>
              </div>
            ))}
          </div>
          <h2>شعاع گوشه‌ها</h2>
          <div className="catalog-strip">
            {Object.entries(corners).map(([name, label]) => (
              <div key={name}>
                <div className="catalog-swatch" style={{ borderRadius: token("radius-" + name) }} />
                {label}<code>{token("radius-" + name)}</code>
              </div>
            ))}
          </div>
          <h2>فاصله‌ها</h2>
          <div className="catalog-strip">
            {sizes.map(size => (
              <div key={size}>
                <div className="catalog-space" style={{ width: token("space-" + size) }} />
                <code>{token("space-" + size)}</code>
              </div>
            ))}
          </div>
          <h2>تایپوگرافی</h2>
          <div className="catalog-type">
            <div className="catalog-title">عطری برای خودت <code>24–32px</code></div>
            <div className="catalog-label">عنوان سؤال <code>17px</code></div>
            <div className="form-description">توضیحات و متن <code>16px</code></div>
            <div className="catalog-option">گزینه‌ها و دکمه‌ها <code>15px</code></div>
            <div className="brief-kicker">اطلاعات تکمیلی <code>13px</code></div>
          </div>
        </article>
        <article className="brief-panel">
          <h2>نمونه تعاملی فرم</h2>
          <p className="brief-kicker">عطر دست‌ساز · مرحله ۱ از ۴</p>
          <progress className="ready-progress" value={1} max={4} aria-label="پیشرفت" />
          <div className="catalog-title">از چه بویی شروع کنیم؟</div>
          <p className="form-description">برای هر سؤال یک گزینه انتخاب کن.</p>
          <form onSubmit={event => event.preventDefault()}>
            {fields.map(field => (
              <BriefField key={field.id} field={field} value={values[field.id]}
                update={(id, value) => setValues({ ...values, [id]: value })} />
            ))}
            <div className="brief-actions">
              <button type="button" onClick={() => setValues({})}>پاک کردن</button>
              <button type="button" className="btn" disabled>غیرفعال</button>
              <a href={href("/quiz")} className="btn">فرم اصلی <ArrowLeft size={17} /></a>
            </div>
          </form>
        </article>
        <article className="brief-panel">
          <h2>انتخاب و بازخورد</h2>
          <label>حجم عطر <select><option>نمونه ۲ میل</option><option>شیشه ۳۰ میل</option></select></label>
          <Loading label="در حال بارگذاری…"/>
          <p role="status">تغییرات ذخیره شد.</p>
          <p role="alert">اطلاعات واردشده را بررسی کن.</p>
          <Confirm label="بازنشانی فرم" onConfirm={()=>setValues({})}>انتخاب‌ها پاک شوند؟</Confirm>
        </article>
      </div>
    </section>
  );
}
