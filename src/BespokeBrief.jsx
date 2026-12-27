import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { art } from "./art";
import "./brief.css";

const choice = (id, label, options, optional = false) => ({ id, label, options, optional });
const text = (id, label) => ({ id, label, optional: true });

const sections = [
  {
    title: "از چه بویی شروع کنیم؟",
    description: "اگر هنوز جواب یکی از سؤال‌ها را نمی‌دانی، همین را انتخاب کن.",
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

export default function BespokeBrief() {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState({});
  const [receipt, setReceipt] = useState("");
  const heading = useRef(null);
  const section = sections[step];
  const isLast = step + 1 === sections.length;
  const canContinue = section.fields.every(field => field.optional || answers[field.id]);

  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [step, receipt]);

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

    const code = "AT-" + crypto.randomUUID().slice(0, 8).toUpperCase();
    // The static preview shows a receipt only. No preferences are sent or retained.
    setAnswers({});
    setReceipt(code);
    window.scrollTo(0, 0);
  }

  return (
    <section className="wrap brief-layout">
      <div className="brief-panel">
        <a className="brief-link" href="#/discover">برای انتخاب عطر آماده از اینجا شروع کن</a>
        {receipt ? (
          <div className="brief-complete">
            <Check size={30} aria-hidden="true" />
            <h1 ref={heading} tabIndex={-1}>درخواست آزمایشی پک نمونه ثبت شد</h1>
            <p>در فروشگاه واقعی، عطرساز درخواست را بررسی می‌کند و سه نمونه برای امتحان می‌فرستد. اینجا پرداخت یا ارسالی انجام نمی‌شود.</p>
            <p>کد درخواست <bdi>{receipt}</bdi></p>
            <a className="btn" href="#/">بازگشت به صفحه اصلی <ArrowLeft size={18}/></a>
          </div>
        ) : (
          <>
            <p className="brief-kicker">عطر دست‌ساز · مرحله {(step + 1).toLocaleString("fa-IR")} از ۴</p>
            <svg className="brief-progress" aria-hidden="true" viewBox="0 0 404 6" preserveAspectRatio="none">
              {[0, 1, 2, 3].map(index => <rect key={index} x={(3-index)*102} width="98" height="6" rx="3" fill="currentColor" opacity={index <= step ? 1 : .18}/>)}
            </svg>
            <h1 ref={heading} tabIndex={-1}>{section.title}</h1>
            <p>{section.description}</p>
            <form onSubmit={submit}>
              {section.fields.map(({ id, label, options, optional }) => options ? (
                <fieldset key={id} className="brief-field">
                  <legend>{label}{optional && <small>اختیاری</small>}</legend>
                  <div className="brief-options">
                    {options.map(value => (
                      <label key={value}>
                        <input type="radio" name={id} checked={answers[id] === value} value={value} onChange={() => update(id, value)} required={!optional}/>
                        <span>{value}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              ) : (
                <label className="brief-field brief-input" key={id}>{label} <small>اختیاری</small>
                  <input maxLength={id === "extra" ? 360 : 120} value={answers[id] || ""} onChange={event => update(id, event.target.value)}/>
                </label>
              ))}
              {isLast && <p className="brief-note">این فرم نمایشی است. پاسخ‌ها ارسال نمی‌شوند و خروجی مشتری فقط تأیید درخواست نمونه است.</p>}
              <div className="brief-actions">
                {step > 0 && <button type="button" onClick={() => { setStep(step - 1); window.scrollTo(0, 0); }}><ArrowRight size={18}/> مرحله قبل</button>}
                <button type="submit" className="btn" disabled={!canContinue}>{isLast ? "ثبت آزمایشی درخواست سه نمونه" : "ادامه"} <ArrowLeft size={18}/></button>
              </div>
            </form>
          </>
        )}
      </div>
      <img className="brief-photo" src={art("kit")} alt="سه ویال نمونه عطر" />
    </section>
  );
}
