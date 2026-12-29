import { questionBank } from "./question-bank.js";

export const topics = [
  { id: "ready", title: "پیشنهاد عطر آماده", description: "پیدا کردن رایحه برای سلیقه و موقعیت تو", example: "برای باشگاه عطر خنک چی پیشنهاد می‌دی؟", link: ["شروع آزمون عطر آماده", "#/discover"] },
  { id: "bespoke", title: "ساخت عطر دست‌ساز", description: "طراحی رایحه و درخواست سه نمونه", example: "می‌خوام یه عطر اختصاصی بدون وانیل بسازم", link: ["شروع فرم عطر دست‌ساز", "#/quiz"] },
  { id: "stock", title: "موجودی و اندازه", description: "انتخاب محصول و حجم موردنظر", example: "نارنجستان ۳۰ میل موجوده؟" },
  { id: "bulk", title: "سفارش تعداد بالا", description: "جمع‌آوری مشخصات برای استعلام تولید", example: "می‌تونید ۲۰۰۰ تا از این عطر بسازید؟" },
  { id: "faq", title: "قیمت، ارسال و نمونه‌ها", description: "پاسخ به پرسش‌های رایج خرید", example: "چند تا نمونه می‌فرستید؟" },
  { id: "formula", title: "اطلاعات فرمول", description: "محتویات بستهٔ نمونهٔ اختصاصی", example: "می‌تونم فرمول عطر اختصاصی رو بگیرم؟" },
];

export const answers = [
  { id: "samples", question: "در پک اختصاصی چند نمونه هست؟", answer: "پک اختصاصی شامل سه نمونهٔ ۲ میلی‌لیتری است. سفارش شیشهٔ اصلی بعد از امتحان نمونه‌ها اختیاری است.", clues: /نمونه|تستر/, link: ["فرم عطر دست‌ساز", "#/quiz"] },
  { id: "price", question: "قیمت عطرها کجاست؟", answer: "در صفحهٔ هر عطر می‌توانی قیمت نمایشی حجم‌های مختلف را ببینی. برای سفارش تعداد بالا، قیمت باید جداگانه استعلام شود.", clues: /قیمت|هزینه|چند میشه|چنده|تومان/, link: ["مشاهده فروشگاه", "#/shop"] },
  { id: "delivery", question: "ارسال چطور انجام می‌شه؟", answer: "در نسخهٔ نمایشی، گزینه‌های ارسال و هزینه در سبد خرید نشان داده می‌شوند. ارسال واقعی فعال نیست.", clues: /ارسال|تحویل|پست|پیک/, link: ["راهنمای خرید", "#/help"] },
  { id: "returns", question: "شرایط مرجوعی چیه؟", answer: "از سفارش‌های من، درخواست مرجوعی کل سفارش ارسال یا تحویل شده را ثبت کن. قبل از بازگرداندن کالا منتظر تأیید کارگاه بمان. ثبت درخواست تضمین بازپرداخت نیست.", clues: /مرجوع|بازگشت وجه|پس بدم/, link: ["سفارش‌های من", "#/orders"] },
  { id: "orders", question: "سفارش آزمایشی‌ام کجاست؟", answer: "سفارش‌های آزمایشی در همان مرورگری که سفارش را ثبت کردی نمایش داده می‌شوند.", clues: /پیگیری|رسید|سفارش (من|خودم|آزمایشی)|سفارشم/, link: ["سفارش‌های من", "#/orders"] },
];

function digitsToAscii(value) {
  return value.replace(/[۰-۹٠-٩]/g, digit => String(digit.charCodeAt(0) & 15));
}

export function normalizeQuestion(value) {
  return digitsToAscii(value.normalize("NFKC"))
    .replace(/[يى]/g, "ی").replace(/ك/g, "ک")
    .replace(/[،٬,](?=[0-9])/g, "")
    .replace(/[\u064b-\u065f\u0670\u0640]/g, "")
    .replace(/[\u200c\u200d]/g, " ")
    .replace(/[؟?!.,،:]/g, " ")
    .replace(/\s+/g, " ").trim().toLowerCase();
}

const knownQuestions = new Map();
for (const category of questionBank) {
  for (const label of category.children) {
    for (const question of label.questions) {
      knownQuestions.set(normalizeQuestion(question), {
        categoryId: category.id,
        labelId: label.id,
        response: label.response,
      });
    }
  }
}

export function matchKnownQuestion(question) {
  return knownQuestions.get(normalizeQuestion(question)) ?? null;
}

export function routeQuestion(question) {
  const known = matchKnownQuestion(question);
  if (known) {
    const { topic, faq } = known.response;
    return faq ? { topic, faq } : { topic };
  }

  const query = normalizeQuestion(question);
  if (/عمده|تیراژ|تعداد بالا|ظرفیت تولید|استعلام تولید|سفارش سازمانی|wholesale/.test(query) ||
      findQuantity(question) >= 10) return { topic: "bulk" };
  if (/فرمول|درصد ترکیب|نسبت مواد|recipe/.test(query) && !/از صفر|بساز|ساختن/.test(query)) return { topic: "formula" };
  if (/موجود|ناموجود|تموم شده|باقی مونده|تو انبار|چند تا دارین|in stock/.test(query)) return { topic: "stock" };
  if (/دست[ -]?ساز|اختصاصی|سفارشی|از صفر|برام بساز|شخصی سازی/.test(query) &&
      !/پک|چند.*نمونه|قیمت.*نمونه/.test(query)) return { topic: "bespoke" };

  // A question about delivery cost belongs to delivery even when it also says cost.
  const ordered = ["orders", "returns", "delivery", "samples", "price"];
  const faq = ordered.map(id => answers.find(answer => answer.id === id)).find(answer => answer.clues.test(query));
  if (faq) return { topic: "faq", faq: faq.id };
  if (/پیشنهاد|چه عطری|چه بویی|چی بخر|چی خوبه|برای باشگاه|برای مهمونی|می پسندم|شبیه .*|اونتوس|فبیولس/.test(query)) return { topic: "ready" };
  return { topic: "clarify" };
}

export function findProduct(question, products) {
  const normalized = normalizeQuestion(question);
  const matches = products.filter(p => normalized.includes(normalizeQuestion(p.name)));
  return matches.length === 1 ? matches[0].id : "";
}

export function findSize(question) {
  const match = normalizeQuestion(question).match(/(?:^| )(2|30)\s*(?:میلی\s*لیتر|میل|ml)(?![\p{L}])/u);
  return match?.[1] || "";
}

export function findQuantity(question) {
  const match = normalizeQuestion(question).match(/(?:^| )([0-9]+)\s*(?:تا|عدد|بطری|شیشه|دونه|واحد|pcs|bottles)(?![\p{L}])/u);
  return match ? Number(match[1]) : 0;
}
