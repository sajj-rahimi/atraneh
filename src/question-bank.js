// Stable labels let the storefront and a future channel integration share this bank.
export const questionBank = [
  {
    id: "find-fragrance",
    title: "انتخاب عطر",
    children: [
      {
        id: "ready-by-occasion", title: "پیشنهاد بر اساس کاربرد",
        questions: ["برای باشگاه عطر خنک چی پیشنهاد می‌دی؟", "برای محل کار چه عطری بزنم؟", "برای استفاده روزانه چی بگیرم؟", "برای قرار ملاقات چی مناسبه؟"],
        response: { kind: "workflow", topic: "ready" },
      },
      {
        id: "ready-by-reference", title: "پیشنهاد بر اساس عطر مرجع",
        questions: ["یه عطر شبیه اونتوس می‌خوام", "مشابه فبیولس چی دارید؟", "یه چیزی نزدیک به عطری که قبلاً می‌زدم می‌خوام"],
        response: { kind: "workflow", topic: "ready" },
      },
      {
        id: "ready-by-season", title: "پیشنهاد بر اساس فصل",
        questions: ["چه عطری برای تابستون خوبه؟", "برای زمستون چی بگیرم؟", "عطر مناسب پاییز چی دارین؟"],
        response: { kind: "workflow", topic: "ready" },
      },
    ],
  },
  {
    id: "bespoke", title: "عطر دست‌ساز",
    children: [
      {
        id: "custom-request", title: "درخواست ساخت",
        questions: ["می‌خوام یه عطر اختصاصی بدون وانیل بسازم", "عطر سفارشی با پخش کم میخوام", "از کجا ساخت رایحه شخصی رو شروع کنم؟", "یه رایحه مخصوص خودم می‌خوام"],
        response: { kind: "workflow", topic: "bespoke" },
      },
      {
        id: "custom-sample-count", title: "تعداد و اندازهٔ نمونه‌ها",
        questions: ["در پک اختصاصی چند نمونه هست؟", "چند تا نمونه می‌فرستید؟", "پک عطر اختصاصی چند تا نمونه داره؟", "داخل بسته تست چند شیشه هست؟"],
        response: { kind: "answer", topic: "faq", faq: "samples" },
      },
      {
        id: "custom-formula-policy", title: "دسترسی به فرمول",
        questions: ["می‌تونم فرمول عطر اختصاصی رو بگیرم؟", "فرمول عطرم رو می‌دین؟", "نسبت مواد داخل عطر اختصاصی چیه؟", "ترکیب دقیق نمونه‌ها رو هم می‌فرستید؟"],
        response: { kind: "answer", topic: "formula" },
      },
    ],
  },
  {
    id: "catalog", title: "کاتالوگ و موجودی",
    children: [
      {
        id: "variant-availability", title: "موجودی محصول و حجم",
        questions: ["نارنجستان ۳۰ میل موجوده؟", "مدار تموم شده؟", "۳۰ میل چرم تبریز موجوده و چنده؟", "چند تا از این توی انبار مونده؟"],
        response: { kind: "workflow", topic: "stock" },
      },
      {
        id: "catalog-price", title: "قیمت و حجم شیشه",
        questions: ["قیمت عطرها کجاست؟", "قیمت نارنجستان چنده؟", "قیمت شیشه ۳۰ میل رو از کجا ببینم؟", "لیست قیمت دارین؟"],
        response: { kind: "answer", topic: "faq", faq: "price" },
      },
    ],
  },
  {
    id: "order-help", title: "ارسال و سفارش",
    children: [
      {
        id: "delivery-methods", title: "روش و هزینهٔ ارسال",
        questions: ["ارسال چطور انجام می‌شه؟", "هزینه پست چقدره؟", "با پیک ارسال می‌شه؟", "شیوه تحویل چیه؟"],
        response: { kind: "answer", topic: "faq", faq: "delivery" },
      },
      {
        id: "find-receipt", title: "دیدن رسید سفارش",
        questions: ["سفارش آزمایشی‌ام کجاست؟", "رسید سفارش آزمایشی کجاست؟", "از کجا سفارشم رو ببینم؟", "خرید قبلیم کجا ثبت شده؟"],
        response: { kind: "answer", topic: "faq", faq: "orders" },
      },
      {
        id: "return-policy", title: "شرایط مرجوعی",
        questions: ["شرایط مرجوعی چیه؟", "اگه نخواستم می‌تونم پس بدم؟", "امکان بازگشت وجه هست؟"],
        response: { kind: "answer", topic: "faq", faq: "returns" },
      },
    ],
  },
  {
    id: "production", title: "تولید و سفارش عمده",
    children: [
      {
        id: "bulk-capacity", title: "استعلام امکان تولید",
        questions: ["می‌تونید ۲۰۰۰ تا از این عطر بسازید؟", "٢٠٠٠ تا از این می‌تونید بسازید؟", "امکان ساخت تعداد زیاد هست؟", "سفارش سازمانی برای هدیه دارین؟"],
        response: { kind: "workflow", topic: "bulk" },
      },
      {
        id: "bulk-price", title: "استعلام قیمت عمده",
        questions: ["قیمت ۲٬۰۰۰ عدد چای باران چقدره؟", "برای تعداد بالا قیمت جداست؟", "قیمت همکاری عطر چنده؟", "برای سفارش عمده چطوری پیش‌فاکتور بگیرم؟"],
        response: { kind: "workflow", topic: "bulk" },
      },
    ],
  },
];
