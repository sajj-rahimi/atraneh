import {Offers} from "./availability";
import {rankReadyProducts,profileFor,questions,undecided,answerLabel} from "./recommend";
export {rankReadyProducts} from "./recommend";
import { href } from "./navigation";
import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Compass, RotateCcw } from "lucide-react";
import "./ready.css";

function ReadyResults({ products, answers, restart, edit }) {
  const offers=React.useContext(Offers);
  const [avoid,exclude]=useState([]),[prefer,like]=useState(""),[hidden,hide]=useState([]);
  const notes=[...new Set(products.flatMap(p=>p.notes.map(([name])=>name)))];
  const ranked = rankReadyProducts(products, answers,{offers,avoid,prefer,hidden});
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
      <details className="ready-refine">
        <summary>انتخاب نت دلخواه و حذف رایحه‌های ناخوشایند</summary>
        <label>نت مورد علاقه<select value={prefer} onChange={e=>like(e.target.value)}>
          <option value="">فرقی ندارد</option>{notes.filter(n=>!avoid.includes(n)).map(n=><option key={n}>{n}</option>)}
        </select></label>
        <fieldset><legend>نت‌هایی که نمی‌خواهم</legend>
          {notes.map(n=><label key={n}><input type="checkbox" checked={avoid.includes(n)} onChange={e=>{
            if(n===prefer)like("");
            exclude(e.target.checked?[...avoid,n]:avoid.filter(v=>v!==n));
          }}/>{n}</label>)}
        </fieldset>
        <small>فقط نت‌های اعلام‌شده بررسی می‌شوند. این فیلتر تضمین ایمنی برای حساسیت نیست.</small>
      </details>
      <p className="ready-note" role="status">{results.length?"بین گزینه‌های نزدیک، عطرهای موجود اول نمایش داده می‌شوند.":"با این فیلترها عطری پیدا نشد."}</p>
      {(avoid.length>0||prefer||hidden.length>0)&&<button className="ready-secondary" onClick={()=>{hide([]);exclude([]);like("");}}>پاک کردن فیلترها و نمایش دوباره</button>}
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
        {results.map(({ product, matches, season, available }) => (
          <article key={product.id} className="ready-card">
            <a href={href("/product/" + product.id)}>
              <img src={product.image} alt="" />
              <div className="ready-card-copy">
                <h2>{product.name}</h2>
                {!available&&<strong>فعلاً ناموجود</strong>}
                <p>{product.family} · {product.mood}</p>
                <p>{matches.length ? "هم‌خوان با انتخابت: " + matches.join("، ") : "برای آشنایی با مجموعه"}</p>
                {season && <p>فصل پیشنهادی: {season}</p>}
                <span className="ready-detail">جزئیات و نمونه <ArrowLeft size={16} /></span>
              </div>
            </a>
            <button className="ready-dismiss" onClick={()=>hide([...hidden,product.id])} aria-label={"حذف از پیشنهادها · "+product.name}>حذف از پیشنهادها</button>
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
