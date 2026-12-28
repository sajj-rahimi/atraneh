import { connected, href } from "./navigation";
import React, { useState } from "react";
import { ArrowLeft, ArrowRight, Leaf, MessageCircle, PenLine } from "lucide-react";
import { art } from "./art";
import { local } from "./store";
import "./forum.css";

export const featured = {
  id: "greenley",
  name: "مارلی گرینلی",
  brand: "Parfums de Marly · Greenley",
  tags: ["جنگلی و سبز", "مرکباتی", "چوبی"],
  image: art("greenley"),
  description: "سیب سبز و مرکبات در شروع، سبزیِ برگ مرکبات در میانه و چوب گرم در پایان. گرینلی برای تو بیشتر حس یک باغ خنک را دارد یا یک جنگل چوبی؟",
};

const tones = ["سبز و جنگلی", "مرکباتی", "چوبی", "گلی", "ادویه‌ای", "دریایی", "چرمی", "پودری"];
const storageKey = "atraneh-scent-discussions-v1";

function readEntries() {
  try {
    const data = JSON.parse(local.getItem(storageKey) || "[]");
    return Array.isArray(data) ? data.filter(row => row && typeof row.fragrance === "string" && typeof row.body === "string") : [];
  } catch {
    return [];
  }
}

function Tags({ tags }) {
  return <ul className="forum-tags" aria-label="حال‌وهوای رایحه">{tags.map(tag => <li key={tag}>{tag}</li>)}</ul>;
}

function Thread({ scent, entries, save }) {
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  const [tone, setTone] = useState("");
  const [notice, setNotice] = useState("");

  function submit(event) {
    event.preventDefault();
    const text = body.trim();
    if (!text) {
      setNotice("کمی دربارهٔ بوی عطر بنویس.");
      return;
    }
    const newest = readEntries();
    save([{
      id: crypto.randomUUID(), fragrance: scent.id,
      name: name.trim() || "ناشناس", tone, body: text,
    }, ...newest]);
    setBody("");
    setTone("");
    setNotice("برداشتت در همین مرورگر ذخیره شد.");
  }

  return <>
    <a className="forum-back" href={href("/forum")}><ArrowRight size={17} /> همهٔ گفت‌وگوها</a>
    <article className="forum-feature">
      <div className="forum-feature-image"><img src={scent.image} alt={scent.id === featured.id ? "تصویر الهام‌گرفته از رایحهٔ سبز و چوبی گرینلی" : scent.name} /></div>
      <div className="forum-feature-copy">
        {scent.brand && <p className="forum-brand" lang="en" dir="ltr">{scent.brand}</p>}
        <h1>{scent.name}</h1>
        <Tags tags={scent.tags} />
        <p>{scent.description}</p>
        {scent.id === featured.id && <a className="forum-source" href="https://parfums-de-marly.com/products/greenley" target="_blank" rel="noreferrer">نت‌ها در صفحهٔ رسمی گرینلی ↗</a>}
      </div>
    </article>

    {scent.id === featured.id && <section className="forum-editorial">
      <h2>از سیب سبز تا چوب گرم</h2>
      <p>در معرفی برند، سیب سبز، ترنج و نارنگی نت‌های آغازین‌اند. پتی‌گرین، که از برگ و شاخهٔ مرکبات به دست می‌آید، وجه سبز عطر را پررنگ می‌کند. در پایه، سدر و چوب کهربایی حال‌وهوای گرم‌تری می‌سازند.</p>
      <p>اگر امتحانش کردی، بگو اول کدام حس را گرفتی و بعد از چند ساعت چه چیزی ماند. دیدگاه تو می‌تواند با این برداشت اولیه فرق داشته باشد.</p>
    </section>}

    <section className="forum-discussion" aria-label="گفت‌وگو دربارهٔ رایحه">
      <div className="forum-heading">
        <h2><MessageCircle size={23} aria-hidden="true" /> برداشت‌ها از رایحه</h2>
        <span>{entries.length.toLocaleString("fa-IR")} برداشت در این مرورگر</span>
      </div>
      {entries.length === 0 && <p className="forum-empty">هنوز برداشتی اینجا ثبت نشده. اگر این عطر را امتحان کرده‌ای، اولین برداشت را بنویس.</p>}
      {entries.map(entry => (
        <article className="forum-entry" key={entry.id}>
          <div className="forum-entry-head"><strong>{entry.name || "ناشناس"}</strong>{entry.tone && <span>{entry.tone}</span>}</div>
          <p>{entry.body}</p>
        </article>
      ))}
      <form className="forum-form" onSubmit={submit}>
        <h3><PenLine size={19} aria-hidden="true" /> برداشتت را بنویس</h3>
        <div className="forum-fields">
          <label>نام نمایشی <span>اختیاری</span><input autoComplete="nickname" value={name} onChange={event => setName(event.target.value)} maxLength={40} /></label>
          <label>حال‌وهوا <span>اختیاری</span>
            <select value={tone} onChange={event => setTone(event.target.value)}>
              <option value="">انتخاب حال‌وهوا</option>
              {tones.map(value => <option key={value}>{value}</option>)}
            </select>
          </label>
        </div>
        <label>از بوی عطر بگو
          <textarea required value={body} onChange={event => setBody(event.target.value)} maxLength={1200} rows={4} placeholder="مثلاً شروعش مرکباتی بود و بعد روی پوستم چوبی‌تر شد…" />
        </label>
        <div className="forum-form-footer">
          <button className="btn" type="submit">ذخیرهٔ برداشت <ArrowLeft size={17} aria-hidden="true" /></button>
          <small>در این پیش‌نمایش، برداشت‌ها فقط در همین مرورگر دیده می‌شوند.</small>
        </div>
        <div className="forum-notice" role="status">{notice}</div>
      </form>
    </section>
  </>;
}

export default function Forum({ products, fragranceId }) {
  const [entries, setEntries] = useState(() => connected ? [] : readEntries());
  React.useEffect(() => { if (connected) setEntries(readEntries()); }, []);
  const fragrances = [featured, ...products.map(product => ({ ...product, tags: [product.family, product.mood] }))];
  const scent = fragrances.find(item => item.id === fragranceId);
  function save(next) {
    local.setItem(storageKey, JSON.stringify(next));
    setEntries(next);
  }
  return <div className="wrap forum-page">
    {scent ? <Thread scent={scent} entries={entries.filter(entry => entry.fragrance === scent.id)} save={save} />
      : fragranceId ? <><h1>این گفت‌وگو پیدا نشد</h1><a href={href("/forum")}>همهٔ گفت‌وگوها <ArrowLeft size={16} /></a></>
      : <>
        <header className="forum-intro">
          <h1>انجمن رایحه‌ها</h1>
          <p>دربارهٔ حس و حال خود عطر حرف بزنیم. از اولین بو تا چیزی که روی پوست می‌ماند.</p>
        </header>
        <article className="forum-feature">
          <a className="forum-feature-image" href={href("/forum/greenley")} aria-label="نقد و گفت‌وگوی مارلی گرینلی"><img src={featured.image} alt="سیب سبز و چوب روی بستر خزه" /></a>
          <div className="forum-feature-copy">
            <p className="forum-brand" lang="en" dir="ltr">{featured.brand}</p>
            <h2>مارلی گرینلی</h2>
            <Tags tags={featured.tags} />
            <p>{featured.description}</p>
            <a className="btn" href={href("/forum/greenley")}>خواندن نقد و گفت‌وگو <ArrowLeft size={17} /></a>
          </div>
        </article>
        <section className="forum-more">
          <h2><Leaf size={22} aria-hidden="true" /> رایحه‌های دیگر</h2>
          <div className="forum-grid">
            {fragrances.slice(1).map(item => (
              <a className="forum-card" key={item.id} href={href("/forum/" + item.id)}>
                <img src={item.image} alt="" loading="lazy" />
                <div>
                  <h3>{item.name}</h3>
                  <p>{item.tags.join(" · ")}</p>
                  <span>گفت‌وگو دربارهٔ رایحه <ArrowLeft size={15} aria-hidden="true" /></span>
                </div>
              </a>
            ))}
          </div>
        </section>
      </>}
  </div>;
}
