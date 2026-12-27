import assert from "node:assert/strict";
import test from "node:test";
import { findProduct, findQuantity, findSize, routeQuestion, topics } from "../src/support-tree.js";

const cases = [
  ["برای قرار عطر تلخ چی پیشنهاد میدی؟", "ready"],
  ["یه عطر شبیه اونتوس می‌خوام", "ready"],
  ["برای باشگاه چی خوبه؟", "ready"],
  ["چه عطری برای تابستون خوبه؟", "ready"],
  ["عطر شخصی‌سازی می‌خوام", "bespoke"],
  ["عطر سفارشی با پخش کم میخوام", "bespoke"],
  ["می‌خوام از صفر برام بسازی", "bespoke"],
  ["عطر دست‌ساز سبک می‌خوام", "bespoke"],
  ["نارنجستان ۳۰ میلی‌لیتر موجوده؟", "stock"],
  ["مدار تموم شده؟", "stock"],
  ["چند تا دارین تو انبار؟", "stock"],
  ["۳۰ میل چرم تبریز موجوده و چنده؟", "stock"],
  ["قیمت ۲٬۰۰۰ عدد چای باران چقدره؟", "bulk"],
  ["٢٠٠٠ تا از این می‌تونید بسازید؟", "bulk"],
  ["سفارش سازمانی برای هدیه دارین؟", "bulk"],
  ["ظرفیت تولید چقدره و موجودی دارید؟", "bulk"],
  ["فرمول عطرم رو می‌دین؟", "formula"],
  ["نسبت مواد داخل عطر اختصاصی چیه؟", "formula"],
  ["پک عطر اختصاصی چند تا نمونه داره؟", "faq", "samples"],
  ["فرق تستر و شیشه اصلی چیه؟", "faq", "samples"],
  ["قیمت نارنجستان چنده؟", "faq", "price"],
  ["هزینه پست چقدره؟", "faq", "delivery"],
  ["با پیک ارسال می‌شه؟", "faq", "delivery"],
  ["اگه نخواستم می‌تونم پس بدم؟", "faq", "returns"],
  ["رسید سفارش آزمایشی کجاست؟", "faq", "orders"],
  ["۲ تا نمونه چطوری بگیرم؟", "faq", "samples"],
  ["سلام", "clarify"],
  ["این رو میخوام", "clarify"],
  ["۳۰ میل لطفاً", "clarify"],
  ["برای دیروز می‌خواستم", "clarify"],
];

for (const [question, topic, faq] of cases) {
  test(question, () => assert.deepEqual(routeQuestion(question), faq ? { topic, faq } : { topic }));
}

test("each public starter question follows its advertised branch", () => {
  for (const topic of topics) assert.equal(routeQuestion(topic.example).topic, topic.id);
});

test("stock fields identify a single catalog item and supported size", () => {
  const products = [{ name: "نارنجستان", id: "citrus" }, { name: "چای باران", id: "tea" }];
  assert.equal(findProduct("نارنجستان ۳۰میل", products), "citrus");
  assert.equal(findProduct("مقایسه نارنجستان و چای باران", products), "");
  assert.equal(findSize("۲ میلی‌لیتر"), "2");
  assert.equal(findSize("۲۰۰۰ میل"), "");
  assert.equal(findQuantity("٢٬٠٠٠ شیشه ۳۰ میل"), 2000);
});
