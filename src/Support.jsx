import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft, ChevronLeft, ClipboardList, Compass, FlaskConical,
  Package, Search, Truck, X,
} from "lucide-react";
import { answers, topics, findProduct, findSize, findQuantity, matchKnownQuestion, routeQuestion } from "./support-tree";
import { questionBank } from "./question-bank";
import { art } from "./art";
import "./support.css";

const categoryIcons = {
  "find-fragrance": Compass,
  bespoke: FlaskConical,
  catalog: Package,
  "order-help": Truck,
  production: ClipboardList,
};

const shortcuts = ["نارنجستان ۳۰ میل موجوده؟", "چند تا نمونه می‌فرستید؟", "هزینه پست چقدره؟"];

function CategoryIcon({ id }) {
  const Icon = categoryIcons[id];
  return <span className="support-category-icon" data-category={id}><Icon size={22} aria-hidden="true" /></span>;
}

function Next({ link }) {
  return <a className="btn" href={link[1]}>{link[0]} <ArrowLeft size={17}/></a>;
}

function ProductFields({ products, question, request, onProduct, onSize }) {
  return (
    <div className="support-fields">
      <label>عطر
        <select name="product" required defaultValue={findProduct(question, products)} onChange={onProduct}>
          <option value="">انتخاب محصول</option>
          {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          {request && <option value="other">رایحهٔ سفارشی</option>}
        </select>
      </label>
      <label>حجم شیشه
        <select name="size" required defaultValue={findSize(question)} onChange={onSize}>
          <option value="">انتخاب حجم</option>
          <option value="2">۲ میلی‌لیتر</option>
          <option value="30">۳۰ میلی‌لیتر</option>
        </select>
      </label>
    </div>
  );
}

function Availability({ products, question }) {
  const [selected, choose] = useState(findProduct(question, products));
  const [size, setSize] = useState(findSize(question));
  const product = products.find(item => item.id === selected);
  return <>
    <p>موجودی لحظه‌ای در پیش‌نمایش قابل استعلام نیست. محصول و حجم را انتخاب کن تا مشخصات درخواست روشن باشد.</p>
    <ProductFields products={products} question={question} onProduct={event => choose(event.target.value)} onSize={event => setSize(event.target.value)} />
    {product && size && <p className="support-summary"><strong>{product.name}، {Number(size).toLocaleString("fa-IR")} میل</strong> · موجودی تأیید نشده</p>}
    <Next link={selected ? ["مشاهده صفحهٔ محصول", "#/product/" + selected] : ["مشاهده محصولات", "#/shop"]} />
  </>;
}

function Bulk({ products, question }) {
  const [summary, setSummary] = useState(null);
  return <>
    <p>آماده‌بودن برای ارسال با امکان تولید فرق دارد. تعداد و تاریخ تحویل باید با کارگاه تأیید شوند.</p>
    <form onSubmit={event => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      const product = products.find(item => item.id === fields.get("product"));
      setSummary({ product: product?.name || "رایحهٔ سفارشی", size: fields.get("size"), qty: Number(fields.get("quantity")), date: fields.get("date") });
    }}>
      <ProductFields products={products} question={question} request />
      <div className="support-fields">
        <label>تعداد<input name="quantity" type="number" inputMode="numeric" min="1" max="1000000" step="1" defaultValue={findQuantity(question) || ""} required /></label>
        <label>تاریخ تحویل دلخواه<input name="date" type="date" required /></label>
      </div>
      <button type="submit" className="btn">مرور درخواست آزمایشی <ArrowLeft size={17} /></button>
    </form>
    {summary && <div className="support-summary" role="status">
      <strong>خلاصهٔ درخواست · نیازمند بررسی کارگاه</strong>
      <p>{summary.product}، {Number(summary.size).toLocaleString("fa-IR")} میل، {summary.qty.toLocaleString("fa-IR")} عدد، تحویل در <bdi>{summary.date}</bdi></p>
      <p>این خلاصه به کارگاه ارسال نشده و ظرفیت یا قیمت را تأیید نمی‌کند.</p>
    </div>}
  </>;
}

export default function Support({ products }) {
  const [input, setInput] = useState("");
  const [result, show] = useState(null);
  const [revision, setRevision] = useState(0);
  const [categoryId, setCategoryId] = useState(questionBank[0].id);
  const resultHeading = useRef(null);
  const searchInput = useRef(null);
  useEffect(() => { resultHeading.current?.focus(); }, [revision]);
  const category = questionBank.find(group => group.id === categoryId);
  const active = topics.find(topic => topic.id === result?.topic);
  const faq = answers.find(answer => answer.id === result?.faq);

  function select(next, question = "") {
    show({ ...next, question });
    setRevision(number => number + 1);
  }

  function ask(question) {
    const query = question.trim();
    if (!query) return;
    const known = matchKnownQuestion(query);
    if (known) setCategoryId(known.categoryId);
    select(routeQuestion(query), query);
  }

  function openLabel(label) {
    const { topic, faq: faqId } = label.response;
    select({ topic, faq: faqId });
  }

  return (
    <section className="wrap support-page">
      <div className="support-hero">
        <div className="support-hero-copy">
          <h1>راهنمای عطرانه</h1>
          <p>از انتخاب رایحه تا پیگیری سفارش، سؤالت را بپرس یا یک موضوع را باز کن.</p>
          <form className="support-search" onSubmit={event => { event.preventDefault(); ask(input); }}>
            <label className="support-sr" htmlFor="support-question">سؤال تو</label>
            <div className="support-search-bar">
              <Search size={20} aria-hidden="true" />
              <input id="support-question" ref={searchInput} value={input} onChange={event => setInput(event.target.value)} maxLength={240} placeholder="مثلاً نارنجستان ۳۰ میل موجوده؟" required />
              {input && <button aria-label="پاک کردن سؤال" className="support-clear" type="button" onClick={() => { setInput(""); show(null); searchInput.current.focus(); }}><X size={18} /></button>}
              <button className="btn" type="submit">جست‌وجو</button>
            </div>
          </form>
          <div className="support-shortcuts" aria-label="سؤال‌های پیشنهادی">
            {shortcuts.map(question => <button key={question} type="button" onClick={() => { setInput(question); ask(question); }}>{question}</button>)}
          </div>
        </div>
        <div className="support-hero-photo" aria-hidden="true">
          <img src={art("atelier")} alt="" />
        </div>
      </div>

      {result && (
        <section className="support-result" key={revision} aria-label="نتیجه">
          <div className="support-result-header">
            <div>
              {result.question && <p className="support-result-query">{result.question}</p>}
              <h2 ref={resultHeading} tabIndex={-1}>{active?.title || "لطفاً موضوع سؤال را مشخص کن"}</h2>
            </div>
            <button type="button" className="support-dismiss" aria-label="بستن نتیجه" onClick={() => { show(null); searchInput.current.focus(); }}><X size={20} /></button>
          </div>
          {result.topic === "clarify" && <p>موضوع را از دسته‌های پایین انتخاب کن یا جزئیاتی مثل نام عطر و حجم شیشه را به سؤالت اضافه کن.</p>}
          {result.topic === "ready" && <><p>با پنج انتخاب دربارهٔ رایحه و کاربرد، چند عطر مناسب از کاتالوگ پیدا کن.</p><Next link={active.link} /></>}
          {result.topic === "bespoke" && <><p>رایحه‌های محبوب و نامطلوب و میزان پخش دلخواهت را برای درخواست نمونه مشخص کن.</p><Next link={active.link} /></>}
          {result.topic === "stock" && <Availability products={products} question={result.question} />}
          {result.topic === "bulk" && <Bulk products={products} question={result.question} />}
          {result.topic === "formula" && <p>برای امتحان عطر اختصاصی، سه نمونه و راهنمای تست در نظر گرفته می‌شود. فرمول، نسبت ترکیب و گزارش ساخت در اختیار کارگاه می‌ماند.</p>}
          {faq && <div className="support-faq"><h3>{faq.question}</h3><p>{faq.answer}</p><Next link={faq.link} /></div>}
        </section>
      )}

      <h2 className="support-browse-title">دسته‌های راهنما</h2>
      <div className="support-library">
        <nav className="support-topics" aria-label="دسته‌های سؤال">
          {questionBank.map(item => (
            <button key={item.id} type="button" aria-pressed={item.id === categoryId} onClick={() => setCategoryId(item.id)}>
              <CategoryIcon id={item.id} />
              <span>{item.title}</span>
              <ChevronLeft className="support-chevron" size={17} aria-hidden="true" />
            </button>
          ))}
        </nav>
        <section className="support-group" aria-label={category.title}>
          <div className="support-group-header">
            <CategoryIcon id={category.id} />
            <h3>{category.title}</h3>
          </div>
          <ul>
            {category.children.map(label => (
              <li key={label.id}>
                <details className="support-topic-detail">
                  <summary>{label.title}<ChevronLeft size={18} aria-hidden="true" /></summary>
                  <div className="support-topic-body">
                    {label.questions.map(question => (
                      <button key={question} type="button" onClick={() => { setInput(question); ask(question); }}>
                        {question}<ArrowLeft size={16} aria-hidden="true" />
                      </button>
                    ))}
                    <button className="support-open-answer" type="button" onClick={() => openLabel(label)}>مشاهده پاسخ <ArrowLeft size={16} /></button>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </section>
  );
}
