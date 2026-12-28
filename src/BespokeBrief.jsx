import { useOffer } from "./availability";
import { href } from "./navigation";
import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { art } from "./art";
import { kit } from "./Bespoke";
import "./brief.css";

const choice = (id, label, options, optional = false) => ({ id, label, options, optional });
const text = (id, label) => ({ id, label, optional: true });

const sections = [
  {
    title: "از چه بویی شروع کنیم؟",
    description: "برای هر سؤال یک گزینه انتخاب کن. اگر شک داری، «مطمئن نیستم» را بزن.",
    fields: [
      choice("temperature", "طبع عطر", ["خنک", "گرم", "متعادل", "مطمئن نیستم"]),
      choice("taste", "حس رایحه", ["شیرین", "تلخ", "شور", "ترش", "مطمئن نیستم"]),
      choice("family", "خانواده بویایی", ["میوه‌ای", "مرکباتی", "جنگلی و سبز", "دریایی", "آروماتیک", "ادویه‌ای", "صنعتی", "معدنی", "گلی", "چرمی", "مطمئن نیستم"]),
      choice("occasion", "بیشتر کجا از عطر استفاده می‌کنی؟", ["رسمی", "باشگاه", "روزمره", "قرار ملاقات", "چند موقعیت"]),
      choice("presentation", "سبک رایحه را چطور دوست داری؟", ["زنانه", "مردانه", "مشترک و اسپرت", "فرقی ندارد"]),
    ],
  },
  {
    title: "عطرهایی که قبلاً دوست داشتی",
    description: "اگر نام دقیق یا نسخه را یادت هست، بنویس. می‌توانی این بخش را رد کنی.",
    fields: [
      text("favorite1", "عطر محبوب اول"),
      text("favorite2", "عطر محبوب دوم"),
      text("favorite3", "عطر محبوب سوم"),
      text("liked", "کدام بو را دوست داری توی عطرت حس کنی؟"),
      text("avoided", "کدام بو را نمی‌خواهی توی عطرت حس کنی؟"),
    ],
  },
  {
    title: "عطر چقدر حضور داشته باشد؟",
    description: "به موقعیتی فکر کن که بیشترین استفاده را از عطرت داری.",
    fields: [
      choice("projection", "پخش بو", ["پوستی و نزدیک", "هاله ملایم", "محسوس در جمع", "مطمئن نیستم"]),
      choice("wearTime", "معمولاً چه زمانی عطر می‌زنی؟", ["صبح", "عصر", "شب", "در طول روز"], true),
      choice("setting", "بیشتر در چه فضایی هستی؟", ["فضای بسته", "فضای باز", "هر دو"], true),
      choice("duration", "برای چه مدتی می‌خواهی رایحه را حس کنی؟", ["چند ساعت", "نیم‌روز", "بیشتر روز", "فرقی ندارد"], true),
      choice("effect", "دوست داری عطرت چه حسی بدهد؟", ["آرام", "پرانرژی", "آراسته", "جسور", "فرقی ندارد"], true),
    ],
  },
  {
    title: "چند ترجیح آخر",
    description: "فصل مناسب از ویژگی‌های رایحه و کاربرد آن پیشنهاد می‌شود.",
    fields: [
      choice("complexity", "رایحه ساده یا چندلایه؟", ["ساده و واضح", "چندلایه و متغیر", "فرقی ندارد"], true),
      choice("novelty", "چقدر دوست داری با انتخاب‌های قبلی‌ات فرق داشته باشد؟", ["نزدیک به عطرهای آشنا", "کمی متفاوت", "کاملاً تازه"], true),
      choice("opening", "بوی اول چطور باشد؟", ["تازه و روشن", "نرم و ملایم", "گرم و پررنگ", "فرقی ندارد"], true),
      choice("dryDown", "دوست داری چه حسی از عطر باقی بماند؟", ["تمیز و سبک", "چوبی و خشک", "گرم و نرم", "فرقی ندارد"], true),
      text("extra", "نکته دیگری درباره رایحه یا کاربردش هست؟"),
    ],
  },
];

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
      <div className="brief-options">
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

    // Approximate the nearest demo kit. Free text stays in this form.
    const families = {
      "میوه‌ای": 0, "مرکباتی": 0, "چرمی": 1, "صنعتی": 2, "معدنی": 2,
      "دریایی": 2, "گلی": 3, "جنگلی و سبز": 4, "آروماتیک": 4, "ادویه‌ای": 5,
    };
    const base = families[answers.family] ?? (answers.temperature === "گرم" ? 5 : 0);
    const note = { "تازه و روشن": 0, "نرم و ملایم": 1, "گرم و پررنگ": 2 }[answers.opening] ?? 0;
    const strength = { "پوستی و نزدیک": 0, "محسوس در جمع": 2 }[answers.projection] ?? 1;
    add(kit([base, note, strength]));
  }

  return (
    <section className="wrap brief-layout">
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
          {isLast && <p className="brief-note">سه نمونه ۲ میلی‌لیتری · {offer.available ? offer.price.toLocaleString("fa-IR") + " تومان" : "ناموجود"}. در پیش‌نمایش، نزدیک‌ترین پک با توجه به خانواده، شروع رایحه و پخش بو انتخاب می‌شود. متن پاسخ‌ها ذخیره یا ارسال نمی‌شود.</p>}
          <div className="brief-actions">
            {step > 0 && <button type="button" onClick={() => { setStep(step - 1); window.scrollTo(0, 0); }}><ArrowRight size={18}/> مرحله قبل</button>}
            <button type="submit" className="btn" disabled={!canContinue || (isLast && !offer.available)}>{isLast ? "افزودن پک به سبد" : "ادامه"} <ArrowLeft size={18}/></button>
          </div>
        </form>
        {step === 0 && <a className="brief-link" href={href("/discover")}>دنبال عطر آماده‌ای؟ پیشنهاد عطر را ببین</a>}
      </div>
      <img className="brief-photo" src={art("kit")} alt="سه ویال نمونه عطر" />
    </section>
  );
}
