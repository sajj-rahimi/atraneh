import { useOffer } from "./availability";
import { connected, href } from "./navigation";
import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, ChevronLeft } from "lucide-react";
import { art } from "./art";
import { kit } from "./Bespoke";
import "./brief.css";

import { sections } from "./briefs";
import { session } from "./store";

export function BriefField({ field, value, update }) {
  const { id, label, options, optional } = field;
  const title = <>{label}{optional && <small>اختیاری</small>}</>;
  if (!options) {
    return (
      <label className="brief-field brief-input">
        {title}
        <input maxLength={id === "extra" ? 360 : 120} value={value || ""}
          onChange={event => update(id, event.target.value)} />
      </label>
    );
  }
  return (
    <fieldset className="brief-field">
      <legend>{title}</legend>
      <div className="brief-options" data-count={options.length}>
        {options.map(option => (
          <label key={option}>
            <input type="radio" name={id} checked={value === option}
              value={option} onChange={() => update(id, option)} required={!optional} />
            <span>{option}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default function BespokeBrief({ add }) {
  const offer = useOffer("kit");
  const [step, setStep] = useState(0);
  const [share, allow] = useState(false);
  const [answers, setAnswers] = useState({});
  const heading = useRef(null);
  const section = sections[step];
  const isLast = step + 1 === sections.length;
  const canContinue = section.fields.every(field => field.optional || answers[field.id]);

  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [step]);

  function update(id, value) {
    setAnswers(previous => ({ ...previous, [id]: value }));
  }

  function submit(event) {
    event.preventDefault();
    if (!canContinue) return;
    if (!isLast) {
      setStep(step + 1);
      window.scrollTo(0, 0);
      return;
    }


    const families = {
      "میوه‌ای": 0, "مرکباتی": 0, "چرمی": 1, "صنعتی": 2, "معدنی": 2,
      "دریایی": 2, "گلی": 3, "جنگلی و سبز": 4, "آروماتیک": 4, "ادویه‌ای": 5,
    };
    const base = families[answers.family] ?? (answers.temperature === "گرم" ? 5 : 0);
    const note = { "تازه و روشن": 0, "نرم و ملایم": 1, "گرم و پررنگ": 2 }[answers.opening] ?? 0;
    const strength = { "پوستی و نزدیک": 0, "محسوس در جمع": 2 }[answers.projection] ?? 1;
    const item = kit([base, note, strength]);
    session.setItem("brief:"+item.id, share ? JSON.stringify(answers) : "");
    add(item);
  }

  return (
    <section className="wrap brief-layout">
      <aside className="brief-rail">
        <div className="brief-visual">
          <img src={art("kit")} alt="سه ویال نمونه عطر" />
          <div><strong>سه نمونه، یک انتخاب</strong><span>هر نمونه ۲ میلی‌لیتر</span></div>
        </div>
        <ol aria-label="مراحل طراحی عطر">
          {["سلیقه بویایی","عطرهای محبوب","پخش بو و کاربرد","جزئیات رایحه"].map((name,index)=>
            <li key={name} aria-current={index===step?"step":undefined} className={index<step?"complete":""}>
              <span>{index<step?<Check size={15}/>: (index+1).toLocaleString("fa-IR")}</span>{name}
            </li>)}
        </ol>
      </aside>
      <div className="brief-panel">
        <p className="brief-kicker">عطر دست‌ساز · مرحله {(step + 1).toLocaleString("fa-IR")} از ۴</p>
        <svg className="brief-progress" aria-hidden="true" viewBox="0 0 404 6" preserveAspectRatio="none">
          {[0, 1, 2, 3].map(index => <rect key={index} x={(3-index)*102} width="98" height="6" rx="3" fill="currentColor" opacity={index <= step ? 1 : .18}/>)}
        </svg>
        <h1 ref={heading} tabIndex={-1}>{section.title}</h1>
        <p className="form-description">{section.description}</p>
        <form onSubmit={submit}>
          {section.fields.map(field => (
            <BriefField key={field.id} field={field} value={answers[field.id]} update={update} />
          ))}
          {isLast && <p className="brief-note">سه نمونه ۲ میلی‌لیتری · {offer.available ? offer.price.toLocaleString("fa-IR") + " تومان" : "ناموجود"}. در پیش‌نمایش، نزدیک‌ترین پک با توجه به خانواده، شروع رایحه و پخش بو انتخاب می‌شود. ارسال پاسخ‌ها اختیاری است.</p>}
          {isLast && <label className="brief-consent"><input type="checkbox" checked={share} onChange={e=>allow(e.target.checked)}/>
            {connected?"پاسخ‌هایم در این تب بماند و با ثبت نهایی سفارش برای عطرساز و مدیر ذخیره شود.":"با ثبت سفارش، پاسخ‌هایم در پنل تمرینی همین مرورگر ذخیره شود."} اطلاعات شخصی ننویس.
          </label>}
          <div className="brief-actions">
            {step === 0 && <a className="brief-link" href={href("/discover")}>پیشنهاد عطر آماده <ChevronLeft size={16}/></a>}
            {step > 0 && <button type="button" onClick={() => { setStep(step - 1); window.scrollTo(0, 0); }}><ArrowRight size={18}/> مرحله قبل</button>}
            <button type="submit" className="btn" disabled={!canContinue || (isLast && !offer.available)}>{isLast ? "افزودن پک به سبد" : "ادامه"} <ArrowLeft size={18}/></button>
          </div>
        </form>
      </div>
    </section>
  );
}
