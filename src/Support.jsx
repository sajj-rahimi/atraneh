import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, CircleHelp, FlaskConical, Package, ClipboardList, Compass, LockKeyhole } from "lucide-react";
import { answers, topics, findProduct, findSize, findQuantity, routeQuestion } from "./support-tree";
import "./support.css";

const icons = [Compass, FlaskConical, Package, ClipboardList, CircleHelp, LockKeyhole];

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
  const resultHeading = useRef(null);
  useEffect(() => { resultHeading.current?.focus(); }, [revision]);
  const active = topics.find(topic => topic.id === result?.topic);
  const faq = answers.find(answer => answer.id === result?.faq);

  function select(next, question = "") {
    show({ ...next, question });
    setRevision(number => number + 1);
  }

  return (
    <section className="wrap support-page">
      <div className="support-intro">
        <h1>راهنمای عطرانه</h1>
        <p>سؤالت را بنویس یا موضوعی را انتخاب کن.</p>
        <form className="support-search" onSubmit={event => { event.preventDefault(); if (input.trim()) select(routeQuestion(input), input); }}>
          <label htmlFor="support-question">سؤال تو</label>
          <div>
            <input id="support-question" value={input} onChange={event => setInput(event.target.value)} maxLength={240} placeholder="مثلاً نارنجستان ۳۰ میل موجوده؟" required />
            <button className="btn" type="submit">پیدا کردن پاسخ</button>
          </div>
        </form>
      </div>
      <div className="support-topics" aria-label="موضوع سؤال">
        {topics.map(({ id, title, description }, index) => {
          const Icon = icons[index];
          return <button type="button" key={id} aria-pressed={active?.id === id} onClick={() => select({ topic: id })}>
            <Icon aria-hidden="true" size={22} />
            <span><strong>{title}</strong><small>{description}</small></span>
          </button>;
        })}
      </div>
      {result && (
        <section className="support-result" key={revision} aria-label="نتیجه">
          <h2 ref={resultHeading} tabIndex={-1}>{active?.title || "لطفاً موضوع سؤال را مشخص کن"}</h2>
          {result.topic === "clarify" && <p>موضوع را از گزینه‌های بالا انتخاب کن یا جزئیاتی مثل نام عطر و حجم شیشه را به سؤالت اضافه کن.</p>}
          {result.topic === "ready" && <><p>با پنج انتخاب دربارهٔ رایحه و کاربرد، چند عطر مناسب از کاتالوگ پیدا کن.</p><Next link={active.link} /></>}
          {result.topic === "bespoke" && <><p>رایحه‌های محبوب و نامطلوب و میزان پخش دلخواهت را برای درخواست نمونه مشخص کن.</p><Next link={active.link} /></>}
          {result.topic === "stock" && <Availability products={products} question={result.question} />}
          {result.topic === "bulk" && <Bulk products={products} question={result.question} />}
          {result.topic === "formula" && <p>برای امتحان عطر اختصاصی، سه نمونه و راهنمای تست در نظر گرفته می‌شود. فرمول، نسبت ترکیب و گزارش ساخت در اختیار کارگاه می‌ماند.</p>}
          {result.topic === "faq" && (
            <div className="support-faq">
              {faq ? <><h3>{faq.question}</h3><p>{faq.answer}</p><Next link={faq.link} /><button className="support-text-button" type="button" onClick={() => select({ topic: "faq" })}>همهٔ سؤال‌های خرید</button></> :
                answers.map(item => <button className="support-faq-choice" key={item.id} type="button" onClick={() => select({ topic: "faq", faq: item.id })}>{item.question} <ArrowLeft size={17} /></button>)}
            </div>
          )}
        </section>
      )}
      <div className="support-examples">
        <p>چند نمونه سؤال برای امتحان</p>
        {topics.map(({ id, example }) => <button key={id} type="button" onClick={() => { setInput(example); select(routeQuestion(example), example); }}>{example}</button>)}
      </div>
    </section>
  );
}
