import Membership from "./Membership";
import { connected, href, manualCheckout } from "./navigation";
import React from "react";
import {
  ArrowLeft,
  ChevronLeft,
  FlaskConical,
  Heart,
  BookOpen,
  SlidersHorizontal,
  ClipboardList,
  Droplets,
  SprayCan,
  Fingerprint,
} from "lucide-react";
import { art } from "./art";

const steps = [
  [
    Droplets,
    "سلیقه‌ات را بگو",
    "خانواده بویایی، نت دلخواه و میزان پخش بو را انتخاب کن.",
  ],
  [
    SprayCan,
    "سه نمونه را امتحان کن",
    "هر روز یک نمونه را روی پوست امتحان کن. بعد از چند ساعت حست را ثبت کن.",
  ],
  [
    Fingerprint,
    "امضایت را انتخاب کن",
    "نسخه دلخواهت را در شناسنامه ذخیره کن و هر زمان خواستی دوباره سفارش بده.",
  ],
];
const faqs = [
  [
    "پک اختصاصی چه تفاوتی با نمونه‌ تکی دارد؟",
    "قیمت نمونه ۲ میلی‌لیتری را در صفحه هر عطر ببین. پک اختصاصی سه نسخه ۲ میلی‌لیتری از یک خانواده بویایی دارد. شیشه ۳۰ میلی‌لیتری جداگانه سفارش داده می‌شود.",
  ],
  [
    "چطور نمونه‌ها را با هم مقایسه کنم؟",
    "در هر روز یک نمونه را روی پوست سالم و بدون عطر امتحان کن. مچ‌ها را به هم نمال. برداشت اول و بویی را که چند ساعت بعد می‌ماند در بخش مقایسه بنویس. اگر پوستت تحریک شد، استفاده را متوقف کن.",
  ],
  [
    "اگر هیچ‌کدام را نپسندیدم چه می‌شود؟",
    "خرید شیشه اصلی اختیاری است. می‌توانی به طراحی عطر برگردی، رایحه‌ یا پخش بو را عوض کنی و یک پک جدید با قیمت نمایش‌داده‌شده بسازی.",
  ],
  [
    "نوارهای رنگی چه چیزی را نشان می‌دهند؟",
    "طول هر نوار نشان می‌دهد آن رایحه چقدر در تجربه بویایی برجسته است. این اعداد درصد مواد یا فهرست ترکیبات حساسیت‌زا نیستند.",
  ],
  [
    "محصولات چطور ارسال می‌شوند؟",
    manualCheckout ? "هزینه پست با توجه به شهر در فرم تحویل نمایش داده می‌شود. دریافت حضوری رایگان است. سفارش پس از تأیید واریز آماده می‌شود." : "در این پیش‌نمایش، هزینه پست ۶۵٬۰۰۰ تومان و زمان تقریبی تحویل ۳ تا ۵ روز کاری بعد از آماده‌سازی است. دریافت حضوری رایگان است. پرداخت، ارسال و مرجوعی واقعی انجام نمی‌شود.",
  ],
  [
    "سفارش‌ها و شناسنامه من کجا ذخیره می‌شوند؟",
    manualCheckout ? "مشخصات گیرنده و سفارش برای تحویل ذخیره می‌شوند. پاسخ‌های فرم با رضایتت به کارگاه می‌رسند. نشانی‌های حساب و شناسنامه را جداگانه مدیریت کن." : connected ? "سفارش آزمایشی و کد نمونه روی سرور ذخیره می‌شوند. رسید مهمان به کوکی همین مرورگر وابسته است. فرم تحویل ارسال نمی‌شود. نشانی و شناسنامه فقط با انتخاب خودت در حساب ذخیره می‌شوند. پاسخ‌های پرسش‌نامه در صورت موافقت تو و بازخوردی که برای عطرساز می‌فرستی روی سرور ذخیره می‌شوند. یادداشت‌های شخصی و علاقه‌مندی‌ها روی مرورگرت می‌مانند." : "اطلاعات رایحه، یادداشت‌ها، علاقه‌مندی‌ها و سفارش‌های آزمایشی فقط در همین مرورگر می‌مانند. با پاک کردن داده‌های سایت ممکن است از دست بروند. فرم تحویل را با اطلاعات نمونه پر کن. نام و نشانی به سرور ارسال نمی‌شوند.",
  ],
];
export function Questions({ compact = false }) {
  return (
    <div className="help-list">
      {faqs.slice(0, compact ? 3 : undefined).map(([q, a]) => (
        <details key={q}>
          <summary>{q}</summary>
          <p>{a}</p>
        </details>
      ))}
    </div>
  );
}
export function HomeSections() {
  return (
    <>
      <section className="atelier-banner">
        <img src={art("atelier")} alt="ارزیابی رایحه با کاغذ تست در کارگاه" />
        <div>
          <small>THE ATELIER</small>
          <h2>از کارگاه تا شناسنامه عطر تو</h2>
          <p>
            ترنج بیشتر یا کمی بهارنارنج؟ با تغییر یک نت، حال‌و‌هوای عطر عوض
            می‌شود. سه نسخه نزدیک به هم را امتحان کن و ببین کدام روی پوستت بهتر
            می‌نشیند.
          </p>
          <a href={href("/story")}>
            داستان عطرانه <ArrowLeft size={18} />
          </a>
        </div>
      </section>
      <section className="wrap process">
        <div className="heading">
          <h2>سه گام تا عطر اختصاصی</h2>
          <a href={href("/quiz")}>
            شروع طراحی <ArrowLeft size={16} />
          </a>
        </div>
        <div className="step-row">
          {steps.map(([Icon, title, body]) => (
            <article key={title}>
              <Icon size={28} />
              <h3>{title}</h3>
              <p>{body}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="wrap home-faq">
        <div className="heading">
          <h2>پیش از انتخاب</h2>
          <a href={href("/help")}>
            همه پرسش‌ها <ArrowLeft size={16} />
          </a>
        </div>
        <Questions compact />
      </section>
    </>
  );
}
export function Guide() {
  return (
    <section className="wrap guide-page">
      <h1>راهنمای انتخاب رایحه</h1>
      <p>
        به عطری که قبلاً دوست داشتی فکر کن. بیشتر از شروع آن لذت می‌بردی یا از
        بویی که روی پوستت باقی می‌ماند؟
      </p>
      <div className="step-row">
        {[
          ["نت آغازین", "اولین برداشت از عطر، مثل تیزی پوست تازه ترنج."],
          [
            "نت میانی",
            "وقتی بوی اول آرام می‌گیرد، گل‌ها یا ادویه‌ها بیشتر به چشم می‌آیند.",
          ],
          ["نت پایانی", "رایحه‌ای که ساعت‌ها بعد حس می‌کنی، مثل چوب یا مشک."],
        ].map(([t, b]) => (
          <article key={t}>
            <h2>{t}</h2>
            <p>{b}</p>
          </article>
        ))}
      </div>
      <h2>از حس آشنا شروع کن</h2>
      <div className="account-grid">
        {[
          ["باغ مرکبات", "ترنج و بهارنارنج", "citrus"],
          ["چای کنار پنجره", "چای سبز و انجیر", "tea"],
          ["کیف چرمی تازه", "چرم و زعفران", "leather"],
          ["هوای سرد شهر", "فلز و مشک", "orbit"],
          ["باغ گل‌های بنفش", "زنبق و بنفشه", "iris"],
          ["غروب در کاشان", "گل محمدی و عنبر", "amber"],
        ].map(([name, desc, id]) => (
          <a href={href("/product/" + id)} key={id}>
            <img alt="" src={art(id)} />
            <div>
              <strong>{name}</strong>
              <p>{desc}</p>
            </div>
            <ChevronLeft />
          </a>
        ))}
      </div>
      <a href={href("/quiz")} className="btn">
        طراحی عطر من <ArrowLeft size={17} />
      </a>
    </section>
  );
}
export function Help() {
  return (
    <section className="wrap faq-page">
      <h1>راهنمای خرید و پرسش‌ها</h1>
      <Questions />
      <a href={href("/orders")} className="btn">
        سفارش‌های من <ArrowLeft size={18} />
      </a>
    </section>
  );
}
export function Account() {
  const views = [
    [
      Fingerprint,
      "شناسنامه عطر",
      "مشاهده نسخه انتخابی و سفارش دوباره",
      "passport",
    ],
    [
      FlaskConical,
      "مقایسه نمونه‌ها",
      "امتیاز و یادداشت برای هر نمونه",
      "samples",
    ],
    [ClipboardList, "پیام‌ها و درخواست‌ها", "اعلان‌ها، پشتیبانی، مرجوعی و خرید عمده", "requests"],
    [ClipboardList, "سفارش‌های من", "تاریخچه خریدها", "orders"],
    [Heart, "علاقه‌مندی‌ها", "عطرهایی که ذخیره کرده‌ای", "saved"],
    [SlidersHorizontal, "طراحی عطر", "انتخاب نت‌های مورد علاقه", "quiz"],
    [BookOpen, "راهنمای خرید", "نمونه‌ها، تحویل و حریم خصوصی", "help"],
  ];
  return (
    <section className="wrap guide-page">
      <h1>عطرانه من</h1>
      <Membership/>
      <div className="account-grid">
        {views.map(([Icon, name, desc, id]) => (
          <a href={href("/" + id)} key={id}>
            <Icon />
            <div>
              <strong>{name}</strong>
              <p>{desc}</p>
            </div>
            <ChevronLeft />
          </a>
        ))}
      </div>
    </section>
  );
}
const journey = {
  citrus: ["ترنج", "بهارنارنج", "سدر", "بهار و تابستان", "روزمره و محل کار"],
  leather: ["زعفران", "چرم", "کهربا", "پاییز و زمستان", "مهمانی شبانه"],
  orbit: ["فلفل صورتی", "فلز", "مشک", "بهار و تابستان", "قرارهای عصرگاهی"],
  iris: ["بنفشه", "زنبق", "مشک", "بهار و پاییز", "روزمره و محل کار"],
  tea: ["چای سبز", "انجیر", "خس‌خس", "بهار و تابستان", "صبح و روزمره"],
  amber: ["زعفران", "گل محمدی", "عنبر", "پاییز و زمستان", "عصر و مهمانی"],
};
export function Notes({ product }) {
  const original = journey[product.id];
  const names = product.notes.map(note => note[0]);
  const values = original && names.every(name => original.slice(0,3).includes(name)) ? original : names;
  return (
    <>
      <div className="scent-timeline">
        {["آغاز", "میانه", "پایان"].map((t, i) => (
          <div key={t}>
            <small>{t}</small>
            <strong>{values[i]}</strong>
          </div>
        ))}
      </div>
      <div className="help-list">
        {values[3] && <details>
          <summary>فصل و موقعیت پیشنهادی</summary>
          <p>
            {values[3]} · {values[4]}
          </p>
        </details>}
        <details>
          <summary>اندازه و شیوه تحویل</summary>
          <p>
            نمونه ۲ میلی‌لیتری برای تست یا شیشه ۳۰ میلی‌لیتری برای استفاده
            روزانه. عکس مربوط به شیشه اصلی است. ارسال با پست یا دریافت حضوری در
            مرحله بعد انتخاب می‌شود.
          </p>
        </details>
      </div>
    </>
  );
}
