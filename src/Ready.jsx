import {products as originalProducts} from "./products";
import { href } from "./navigation";
import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Compass, RotateCcw } from "lucide-react";
import "./ready.css";

const undecided = ["any", "مطمئن نیستم"];

const questions = [
  {
    id: "temperature",
    label: "طبع عطر",
    title: "رایحهٔ خنک دوست داری یا گرم؟",
    options: [["cool", "خنک"], ["warm", "گرم"]],
  },
  {
    id: "taste",
    label: "حس رایحه",
    title: "رایحه چه حسی داشته باشد؟",
    hint: "منظور حس بوی عطر است.",
    options: [["sweet", "شیرین"], ["bitter", "تلخ"], ["salty", "شور"], ["tart", "ترش"]],
  },
  {
    id: "family",
    label: "خانوادهٔ بویایی",
    title: "بیشتر به سمت کدام بو می‌روی؟",
    options: [
      ["fruit", "میوه‌ای"], ["citrus", "مرکباتی"], ["green", "جنگلی و سبز"],
      ["marine", "دریایی"], ["aromatic", "آروماتیک و گیاهی"],
      ["spicy", "ادویه‌ای"], ["industrial", "صنعتی و فلزی"],
      ["mineral", "معدنی"], ["floral", "گلی"], ["leather", "چرمی"],
      ["amber", "عنبری"], ["wood", "چوبی"],
    ],
  },
  {
    id: "use",
    label: "موقعیت استفاده",
    title: "عطر را بیشتر کجا استفاده می‌کنی؟",
    options: [["formal", "رسمی"], ["gym", "باشگاه"], ["daily", "روزمره"], ["date", "قرار ملاقات"], ["evening", "مهمانی شب"]],
  },
  {
    id: "presentation",
    label: "استایل رایحه",
    title: "کدام استایل را بیشتر می‌پسندی؟",
    hint: "سلیقهٔ بویایی را انتخاب کن. هر رایحه را هر کسی می‌تواند بپوشد.",
    options: [["masculine", "مردانه"], ["feminine", "زنانه"], ["unisex", "اسپرت / مشترک"]],
  },
];

const catalogProfiles = {
  citrus: { temperature: ["cool"], taste: ["tart"], family: ["citrus", "floral", "wood"], use: ["daily", "gym"], season: "بهار و تابستان" },
  leather: { temperature: ["warm"], taste: ["bitter"], family: ["leather", "spicy", "amber"], use: ["formal", "evening"], season: "پاییز و زمستان" },
  orbit: { temperature: ["cool"], taste: [], family: ["industrial", "mineral", "spicy"], use: ["formal", "date"], season: "بهار و تابستان" },
  iris: { temperature: [], taste: [], family: ["floral", "green"], use: ["date", "daily"], season: "بهار و پاییز" },
  tea: { temperature: ["cool"], taste: ["bitter", "sweet"], family: ["green", "aromatic", "fruit"], use: ["daily", "gym"], season: "بهار و تابستان" },
  amber: { temperature: ["warm"], taste: ["sweet"], family: ["amber", "floral", "spicy"], use: ["date", "evening", "formal"], season: "پاییز و زمستان" },
};

const weights = { temperature: 3, taste: 2, family: 5, use: 2 };

function answerLabel(question, value) {
  return question.options.find(([key]) => key === value)?.[1] || undecided[1];
}

// New listings only match descriptors the workshop actually entered.
function profileFor(product) {
  const base = catalogProfiles[product.id];
  if (base && (!product.revision || originalProducts.some(p =>
    p.id === product.id && p.mood === product.mood && p.family === product.family))) return base;
  const terms = product.mood.split(/[،\s]+/);
  const matches = key => questions.find(q => q.id === key).options
    .filter(([, label]) => key === "family"
      ? label === product.family || label.split(" و ").includes(product.family)
      : terms.includes(label))
    .map(([value]) => value);
  return { temperature:matches("temperature"), taste:matches("taste"), family:matches("family"), use:[] };
}

export function rankReadyProducts(products, answers) {
  return products.flatMap(product => {
    const profile = profileFor(product);
    let score = 0;
    const matches = [];
    for (const question of questions) {
      const value = answers[question.id];
      const values = profile[question.id];
      if (!value || value === undecided[0] || !values?.includes(value)) continue;
      const isPrimaryFamily = question.id !== "family" || values[0] === value;
      score += isPrimaryFamily ? weights[question.id] : 3;
      matches.push(answerLabel(question, value));
    }
    return [{ product, score, matches, season: profile.season }];
  }).sort((a, b) => b.score - a.score);
}

function ReadyResults({ products, answers, restart, edit }) {
  const ranked = rankReadyProducts(products, answers);
  const best = ranked.filter(item => item.score > 0);
  const results = (best.length ? best : ranked).slice(0, 3);
  const family = questions.find(question => question.id === "family");
  const familyChosen = answers.family && answers.family !== "any";
  const hasFamilyMatches = ranked.some(item => profileFor(item.product).family.includes(answers.family));
  const taste = questions.find(question => question.id === "taste");
  const tasteChosen = answers.taste && answers.taste !== "any";
  const hasTasteMatches = ranked.some(item => profileFor(item.product).taste.includes(answers.taste));
  const presentation = questions.find(question => question.id === "presentation");

  return (
    <div className="ready-results">
      <p className="ready-label"><Compass size={17} /> کشف عطر آماده</p>
      <h1 tabIndex={-1} data-ready-focus>{best.length ? "نزدیک‌ترین رایحه‌ها به سلیقهٔ تو" : "چند عطر برای شروع"}</h1>
      <p className="ready-intro">
        {best.length
          ? "پیشنهادها بر اساس پاسخ‌ها و مشخصات همین مجموعه‌اند. فصل پیشنهادی از مشخصات هر عطر می‌آید."
          : "تطابق مشخصی بین پاسخ‌ها و این مجموعه پیدا نشد. می‌توانی از این گزینه‌ها شروع کنی یا پاسخ‌ها را تغییر بدهی."}
      </p>
      {familyChosen && !hasFamilyMatches && (
        <p className="ready-note">فعلاً در مجموعه برای خانوادهٔ «{answerLabel(family, answers.family)}» گزینه‌ای نداریم.</p>
      )}
      {tasteChosen && !hasTasteMatches && (
        <p className="ready-note">حس «{answerLabel(taste, answers.taste)}» در مشخصات عطرهای فعلی ثبت نشده است.</p>
      )}
      {answers.presentation !== "any" && (
        <p className="ready-note">استایل انتخابی تو «{answerLabel(presentation, answers.presentation)}» است. این مجموعه دسته‌بندی جنسیتی ندارد و پیشنهادها بر اساس ویژگی‌های بویایی‌اند.</p>
      )}
      <div className="ready-result-grid">
        {results.map(({ product, matches, season }) => (
          <article key={product.id} className="ready-card">
            <a href={href("/product/" + product.id)}>
              <img src={product.image} alt="" />
              <div className="ready-card-copy">
                <h2>{product.name}</h2>
                <p>{product.family} · {product.mood}</p>
                <p>{matches.length ? "هم‌خوان با انتخابت: " + matches.join("، ") : "برای آشنایی با مجموعه"}</p>
                {season && <p>فصل پیشنهادی: {season}</p>}
                <span className="ready-detail">جزئیات و نمونه <ArrowLeft size={16} /></span>
              </div>
            </a>
          </article>
        ))}
      </div>
      <div className="ready-actions">
        <button className="ready-secondary" type="button" onClick={edit}>ویرایش پاسخ‌ها</button>
        <button className="ready-secondary" type="button" onClick={restart}><RotateCcw size={16} /> شروع دوباره</button>
        <a className="btn" href={href("/shop")}>مشاهدهٔ همهٔ عطرها <ArrowLeft size={16} /></a>
      </div>
    </div>
  );
}

export default function Ready({ products = [] }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState({});
  const [finished, setFinished] = useState(false);
  const root = useRef(null);
  const focusOnNextRender = useRef(false);
  const question = questions[step];

  useEffect(() => {
    if (!focusOnNextRender.current) return;
    focusOnNextRender.current = false;
    root.current?.querySelector("[data-ready-focus]")?.focus();
  }, [step, finished]);

  function move(nextStep) {
    focusOnNextRender.current = true;
    setStep(nextStep);
  }

  function proceed(event) {
    event.preventDefault();
    if (!answers[question.id]) return;
    if (step + 1 < questions.length) {
      move(step + 1);
      return;
    }
    focusOnNextRender.current = true;
    setFinished(true);
  }

  function returnToQuestions(restart) {
    focusOnNextRender.current = true;
    if (restart) setAnswers({});
    setStep(0);
    setFinished(false);
  }

  return (
    <section className="ready wrap" dir="rtl" ref={root}>
      {finished ? (
        <ReadyResults products={products} answers={answers}
          restart={() => returnToQuestions(true)} edit={() => returnToQuestions(false)} />
      ) : (
        <div className="ready-panel">
          <p className="ready-label"><Compass size={17} /> کشف عطر آماده</p>
          <h1>راهنمای انتخاب عطر</h1>
          <p className="ready-intro">به پنج سؤال کوتاه جواب بده و چند عطر از مجموعهٔ عطرانه را برای امتحان پیدا کن.</p>
          <div className="ready-progress-label">
            <span>{question.label}</span>
            <span>{(step + 1).toLocaleString("fa-IR")} از {questions.length.toLocaleString("fa-IR")}</span>
          </div>
          <progress className="ready-progress" max={questions.length} value={step + 1} aria-label="پیشرفت سؤال‌ها" />
          <form onSubmit={proceed}>
            <fieldset className="ready-fieldset">
              <legend tabIndex={-1} data-ready-focus>{question.title}</legend>
              {question.hint && <p className="ready-hint">{question.hint}</p>}
              <div className="ready-options">
                {[...question.options, undecided].map(([value, label]) => (
                  <label key={value} className="ready-option">
                    <input
                      type="radio" name={question.id} value={value}
                      checked={answers[question.id] === value}
                      onChange={() => setAnswers(current => ({ ...current, [question.id]: value }))}
                    />
                    <span>{label}</span>
                    <Check size={17} aria-hidden="true" />
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="ready-actions">
              {step > 0 && <button className="ready-secondary" type="button" onClick={() => move(step - 1)}><ArrowRight size={16} /> سؤال قبلی</button>}
              <button type="submit" className="btn" disabled={!answers[question.id]}>
                {step + 1 < questions.length ? "سؤال بعدی" : "دیدن پیشنهادها"} <ArrowLeft size={17} />
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
