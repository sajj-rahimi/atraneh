import { useOffer } from "./availability";
import {sampleCode,batchPattern} from "./formulas";
import { href, navigate,manualCheckout } from "./navigation";
import { local } from "./store";
import { art } from "./art";
import React, { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  Fingerprint,
  RefreshCcw,
  ShoppingBag,
  Star,
  SlidersHorizontal,
} from "lucide-react";
import "./bespoke.css";

const families = [
  {
    name: "نارنجستان",
    label: "مرکباتی",
    image: "citrus",
    mood: "روشن و بهاری",
    notes: ["ترنج", "بهارنارنج", "سدر"],
    colors: ["#9ea867", "#df9c53", "#ae825c"],
  },
  {
    name: "چرم تبریز",
    label: "چرمی",
    image: "leather",
    mood: "گرم و دودی",
    notes: ["چرم", "زعفران", "کهربا"],
    colors: ["#855341", "#c77e58", "#d7ac65"],
  },
  {
    name: "مدار",
    label: "معدنی",
    image: "orbit",
    mood: "خنک و فلزی",
    notes: ["فلز", "فلفل صورتی", "مشک"],
    colors: ["#789195", "#82afa9", "#c7ad96"],
  },
  {
    name: "بنفشه",
    label: "گلی",
    image: "iris",
    mood: "لطیف و پودری",
    notes: ["زنبق", "بنفشه", "مشک"],
    colors: ["#a997bb", "#786687", "#c5ac89"],
  },
  {
    name: "چای باران",
    label: "سبز",
    image: "tea",
    mood: "تازه و باران‌خورده",
    notes: ["چای سبز", "انجیر", "خس‌خس"],
    colors: ["#899469", "#997582", "#796a4f"],
  },
  {
    name: "شب کاشان",
    label: "عنبری",
    image: "amber",
    mood: "گرم و مخملی",
    notes: ["گل محمدی", "زعفران", "عنبر"],
    colors: ["#bc858b", "#d78948", "#97724c"],
  },
];
const projections = ["نزدیک به پوست", "متعادل", "پررنگ و محسوس"];
const variants = ["A", "B", "C"];
const kitImage = art("kit");
const img = (family) => art(family.image);
const number = (n) => n.toLocaleString("fa-IR");
const profileKey = "atraneh:profile";
const passportKey = "atraneh:passport";
const valid = (p) =>
  Array.isArray(p) &&
  p.length === 3 &&
  p.every(
    (x, i) =>
      Number.isInteger(x) && x >= 0 && x < (i === 0 ? families.length : 3),
  );
const historyKey = "atraneh:history";
const codeOf = ({profile,sample,batch}) => sampleCode(profile,variants[sample],batch);
const isVersion = (v) =>
  valid(v?.profile) && Number.isInteger(v.sample) && !!variants[v.sample] && (v.batch===undefined || batchPattern.test(v.batch));
function historyList() {
  const list = read(historyKey);
  return Array.isArray(list) ? list.filter(isVersion) : [];
}
function activate(version) {
  const old = read(passportKey);
  const history = historyList();
  if (isVersion(old)) history.unshift(old);
  write(
    historyKey,
    history.filter((v) => codeOf(v) !== codeOf(version)),
  );
  write(profileKey, version.profile);
  write(passportKey, version);
}
export function activateSample(profile, sample,batch) {
  if (valid(profile) && variants.includes(sample)) activate({profile,sample:variants.indexOf(sample),batch});
}

export function kit(profile) {
  return {
    id: "kit-" + profile.join(""),
    name: "سه نمونه اختصاصی " + families[profile[0]].name,
    size: "۳ × ۲ میل",
    profile,
    image: kitImage,
  };
}
function read(key) {
  try {
    return JSON.parse(local.getItem(key) ?? "null");
  } catch {
    return null;
  }
}
function write(key, value) {
  local.setItem(key, JSON.stringify(value));
}

function Profile({ profile, sample }) {
  const [base, note, strength] = profile;
  const family = families[base];
  return (
    <dl className="bp-details">
      <div>
        <dt>خانواده بویایی</dt>
        <dd>{family.label}</dd>
      </div>
      <div>
        <dt>{sample == null ? "رایحه دلخواه" : "رایحه غالب"}</dt>
        <dd>{family.notes[(note + (sample ?? 0)) % 3]}</dd>
      </div>
      <div>
        <dt>پخش بو</dt>
        <dd>{projections[strength]}</dd>
      </div>
    </dl>
  );
}

function Quiz({ add }) {
  const offer = useOffer("kit");
  const previous = read(profileKey);
  const [choices, setChoices] = useState(valid(previous) ? previous : []);
  const [step, setStep] = useState(0);
  const family = families[choices[0] ?? 0];
  const prompts = [
    [
      "کدام فضا را دوست داری؟",
      "یک خانواده بویایی را برای هر سه نمونه انتخاب کن.",
    ],
    ["کدام رایحه بیشتر حس شود؟", "این نت نقطه شروع طراحی سه نمونه است."],
    ["چقدر پخش بو می‌خواهی؟", "ترجیح می‌دهی عطرت از چه فاصله‌ای حس شود؟"],
    [
      "سه نمونه برای تو",
      "سه نسخه نزدیک به سلیقه‌ات با تأکید متفاوت روی هر نت.",
    ],
  ];
  const options = [families.map((f) => f.label), family.notes, projections][
    step
  ];
  const ready = step === 3;
  const choose = (i) => {
    const next = choices.slice();
    if (step === 0 && i !== next[0]) next.length = 0;
    next[step] = i;
    setChoices(next);
  };
  const order = () => {
    write(profileKey, choices);
    add(kit(choices));
  };
  return (
    <div className="bp-split">
      <section className="bp-body">
        <div className="bp-kicker">
          طراحی عطر اختصاصی{" "}
          <span>
            {ready ? "مرور نهایی" : "گام " + number(step + 1) + " از ۳"}
          </span>
        </div>
        <div className="bp-progress">
          <i style={{ width: Math.min(100, ((step + 1) * 100) / 3) + "%" }} />
        </div>
        <div className="bp-in" key={step}>
          <h1>{prompts[step][0]}</h1>
          <p>{prompts[step][1]}</p>
          {ready ? (
            <>
              <Profile profile={choices} />
              <div className="bp-price">
                ۳ نمونه ۲ میلی‌لیتری <strong>{offer.available ? offer.price.toLocaleString("fa-IR") + " تومان" : "ناموجود"}</strong>
              </div>
            </>
          ) : (
            <div
              className={step === 0 ? "bp-options bp-families" : "bp-options"}
            >
              {options.map((opt, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => choose(i)}
                  aria-pressed={choices[step] === i}
                >
                  {step === 0 ? (
                    <img src={img(families[i])} alt="" />
                  ) : step === 1 ? (
                    <i style={{ background: family.colors[i] }} />
                  ) : (
                    <b aria-hidden="true">{"● ".repeat(i + 1)}</b>
                  )}
                  <span>
                    {opt}
                    {step === 0 && <small>{families[i].mood}</small>}
                  </span>
                  <em>{choices[step] === i && <Check size={15} />}</em>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="bp-actions">
          {step > 0 && (
            <button
              type="button"
              className="bp-back"
              onClick={() => setStep(step - 1)}
            >
              <ArrowRight size={17} /> قبلی
            </button>
          )}
          <button
            type="button"
            className="btn"
            disabled={ready ? !offer.available : choices[step] == null}
            onClick={ready ? order : () => setStep(step + 1)}
          >
            {ready ? "افزودن پک به سبد" : "ادامه"} <ArrowLeft size={18} />
          </button>
        </div>
        <a className="bp-link" href={href("/samples")}>
          نمونه‌ها را دارم <ChevronLeft size={16} />
        </a>
      </section>
      <img
        className="bp-photo"
        src={ready || choices[0] == null ? kitImage : img(family)}
        alt={ready || choices[0] == null ? "سه نمونه عطرانه" : family.name}
      />
    </div>
  );
}

function Samples() {
  const profile = read(profileKey);
  const demo = !valid(profile);
  const current = demo ? [0, 0, 1] : profile;
  const [base, note, strength] = current;
  const family = families[base];
  const journalKey = "atraneh:journal:" + current.join("");
  const [journal, setJournal] = useState(() => read(journalKey) || {});
  const [active, setActive] = useState(() =>
    variants[journal.active] ? journal.active : 0,
  );
  const entry = journal[active] || {};
  const save = (changes) => {
    const next = { ...journal, ...changes };
    setJournal(next);
    write(journalKey, next);
  };
  const updateEntry = (change) => save({ [active]: { ...entry, ...change } });
  const main = (note + active) % 3;
  const select = () => {
    activate({ profile: current, sample: active });
    navigate("/passport");
  };
  return (
    <div className="bp-split">
      <section className="bp-body">
        <div className="bp-kicker">
          انتخاب نسخه نهایی <span>{demo ? "پیش‌نمایش" : family.name}</span>
        </div>
        <h1>سه نمونه من</h1>
        <p>
          {demo
            ? "برای آشنایی با انتخاب عطر، سه نسخه از نارنجستان را ببین."
            : "هر نمونه را در یک روز جدا امتحان کن و بعد از چند ساعت دوباره بو کن."}
        </p>
        <div className="bp-tabs" dir="ltr">
          {variants.map((v, i) => (
            <button
              type="button"
              key={v}
              aria-pressed={active === i}
              onClick={() => {
                setActive(i);
                save({ active: i });
              }}
            >
              {v}
              {journal[i]?.score > 0 && (
                <small>
                  <Star size={12} fill="currentColor" />{" "}
                  {number(journal[i].score)}
                </small>
              )}
            </button>
          ))}
        </div>
        <div aria-live="polite">
          <div className="bp-price">
            <strong>{family.notes[main]} پررنگ‌تر</strong>
            <span>پخش بو {projections[strength]}</span>
          </div>
          {family.notes.map((n, i) => (
            <div className="bp-bar" key={n}>
              <span>{n}</span>
              <div>
                <i
                  style={{
                    background: family.colors[i],
                    width:
                      (main === i ? 100 : (main + 1) % 3 === i ? 68 : 45) + "%",
                  }}
                />
              </div>
            </div>
          ))}
        </div>
        <p className="bp-note">نوارها شدت نسبی رایحه را نشان می‌دهند.</p>
        <section className="bp-journal" aria-label="دفتر تست رایحه">
          <div className="bp-line">
            <label htmlFor="bp-feedback">
              تجربه من از نمونه {variants[active]}
            </label>
            <div role="group" aria-label="امتیاز من از پنج">
              {[1, 2, 3, 4, 5].map((score) => (
                <button
                  key={score}
                  type="button"
                  aria-label={number(score) + " از ۵"}
                  aria-pressed={entry.score === score}
                  onClick={() =>
                    updateEntry({ score: entry.score === score ? 0 : score })
                  }
                >
                  <Star
                    size={19}
                    fill={score <= entry.score ? "currentColor" : "none"}
                  />
                </button>
              ))}
            </div>
          </div>
          <textarea
            id="bp-feedback"
            rows={2}
            maxLength={600}
            value={entry.text || ""}
            placeholder="بعد از چند ساعت چه بویی روی پوستت ماند؟"
            onChange={(e) => updateEntry({ text: e.target.value })}
          />
          <small>
            {entry.score || entry.text
              ? "در این مرورگر ذخیره شد"
              : "یادداشت و امتیاز فقط برای خودت است."}
          </small>
        </section>
        <button className="btn" onClick={select}>
          ثبت نسخه {variants[active]} در شناسنامه <ArrowLeft size={18} />
        </button>
        <a className="bp-link" href={href("/quiz")}>
          طراحی دوباره <RefreshCcw size={15} />
        </a>
      </section>
      <aside className="sample-rail">
        <img className="bp-photo" src={kitImage} alt="سه نمونه با برچسب‌های A و B و C" />
        <div className="sample-index">
          <h2>مقایسه نت‌های غالب</h2>
          {variants.map((variant,i)=><button type="button" key={variant} aria-pressed={i===active}
            onClick={()=>{setActive(i);save({active:i});}}>
            <b>{variant}</b>{family.notes[(note+i)%3]}
            {journal[i]?.score>0 && <small><Star size={14} fill="currentColor"/>{number(journal[i].score)}</small>}
          </button>)}
        </div>
      </aside>
    </div>
  );
}

function Revise({ saved, add }) {
  const offer = useOffer("kit");
  const [base, note, strength] = saved.profile;
  const dominant = (note + saved.sample) % 3;
  const [nextNote, setNote] = useState(dominant);
  const [nextStrength, setStrength] = useState(strength);
  const submit = (event) => {
    event.preventDefault();
    const revised = [base, nextNote, nextStrength];
    write(profileKey, revised);
    const item = kit(revised);
    const code = codeOf(saved);
    add({
      ...item,
      id: item.id + "-" + code,
      name: "پک بازطراحی " + families[base].name + " · " + code,
    });
  };
  return (
    <details className="bp-revise">
      <summary>
        <SlidersHorizontal size={16} /> درخواست تغییر رایحه
      </summary>
      <form onSubmit={submit}>
        <p>
          برای سه نمونه تازه، نت غالب یا پخش بو را تغییر بده. نسخه فعلی در
          شناسنامه‌ات می‌ماند.
        </p>
        <label>
          رایحه غالب
          <select
            value={nextNote}
            onChange={(e) => setNote(Number(e.target.value))}
          >
            {families[base].notes.map((name, i) => (
              <option key={name} value={i}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          پخش بو
          <select
            value={nextStrength}
            onChange={(e) => setStrength(Number(e.target.value))}
          >
            {projections.map((name, i) => (
              <option key={name} value={i}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <button
          className="bp-secondary"
          disabled={!offer.available || (nextNote === dominant && nextStrength === strength)}
        >
          افزودن پک جدید به سبد · {offer.available ? offer.price.toLocaleString("fa-IR") + " تومان" : "ناموجود"}
        </button>
      </form>
    </details>
  );
}

function Passport({ add }) {
  const offer = useOffer("custom");
  const [saved, setSaved] = useState(() => read(passportKey));
  const profile = saved?.profile;
  if (!isVersion(saved))
    return (
      <div className="bp-split bp-empty">
        <section className="bp-body">
          <div className="bp-kicker" lang="en">
            <Fingerprint size={23} strokeWidth={1.5}/> SCENT PASSPORT
          </div>
          <h1>شناسنامه عطر من</h1>
          <p>
            از میان سه نمونه، عطر دلخواهت را انتخاب کن. نام، نت‌ها و کد نسخه‌ات اینجا می‌ماند تا دوباره همان عطر را سفارش بدهی.
          </p>
          <div className="passport-actions">
          <a className="btn" href={href("/quiz")}>
            طراحی عطر من <ArrowLeft size={18} />
          </a>
          <a className="bp-link" href={href("/samples")}>
            مقایسه نمونه‌ها <ChevronLeft size={16} />
          </a>
          </div>
        </section>
        <img className="bp-photo" src={kitImage} alt="پک عطرانه" />
      </div>
    );
  const { sample } = saved;
  const family = families[profile[0]];
  const code = codeOf(saved);
  const history = historyList();
  const restore = (version) => {
    activate(version);
    setSaved(version);
    window.scrollTo(0, 0);
  };
  const order = () =>
    add({
      id: "custom-" + code,
      name: family.name + " · نسخه " + variants[sample],
      size: "۳۰ میل",
      image: img(family),
    });
  return (
    <div className="bp-split">
      <section className="bp-body">
        <div className="bp-kicker">
          <Fingerprint size={21} strokeWidth={1.5}/> شناسنامه عطر من
        </div>
        <h1>
          {family.name}، نسخه {variants[sample]}
        </h1>
        <Profile profile={profile} sample={sample} />
        <div className="bp-price">
          شیشه ۳۰ میلی‌لیتری <strong>{offer.available ? offer.price.toLocaleString("fa-IR") + " تومان" : "ناموجود"}</strong>
        </div>
        {manualCheckout && !saved.batch ? <a className="btn" href={href("/orders")}>انتخاب نمونه از سفارش‌ها</a> :
        <button className="btn" disabled={!offer.available} onClick={order}>
          سفارش این نسخه <ShoppingBag size={18} />
        </button>}
        <a
          className="bp-link"
          href={href("/samples")}
          onClick={() => write(profileKey, profile)}
        >
          تغییر انتخاب <RefreshCcw size={15} />
        </a>
        <Revise key={code} saved={saved} add={add} />
        {history.length > 0 && (
          <section className="bp-history">
            <h2>نسخه‌های قبلی</h2>
            {history.map((v) => (
              <button type="button" key={codeOf(v)} onClick={() => restore(v)}>
                <span>
                  {families[v.profile[0]].name} · <bdi>{codeOf(v)}</bdi>
                </span>
                <span>
                  بازیابی <RefreshCcw size={14} />
                </span>
              </button>
            ))}
          </section>
        )}
        <p className="bp-note">شناسنامه روی این مرورگر ذخیره شده است.</p>
      </section>
      <figure className="passport-visual">
        <img className="bp-photo" src={img(family)} alt={family.name} />
        <figcaption>کد نسخه <bdi dir="ltr">{code}</bdi></figcaption>
      </figure>
    </div>
  );
}

export default function Bespoke({ page, add }) {
  return (
    <div className="wrap bp" key={page}>
      {page === "quiz" ? (
        <Quiz add={add} />
      ) : page === "samples" ? (
        <Samples />
      ) : (
        <Passport add={add} />
      )}
    </div>
  );
}

export function currentPassport() {
  const saved = read(passportKey);
  return isVersion(saved) ? {profile:saved.profile,sample:saved.sample,batch:saved.batch} : null;
}

export function passportTitle(saved) {
  return families[saved.profile[0]].name+" · "+codeOf(saved);
}

export function restorePassport(saved) {
  if (isVersion(saved)) activate(saved);
}
