import { readFileSync } from "node:fs";

const ids = [
  "temperature", "taste", "family", "occasion", "presentation",
  "favorite1", "favorite2", "favorite3", "liked", "avoided",
  "projection", "wearTime", "setting", "duration", "effect",
  "complexity", "novelty", "opening", "dryDown", "extra",
];

const demo = {
  temperature: "خنک", taste: "ترش", family: "مرکباتی",
  occasion: "روزمره", presentation: "مشترک و اسپرت",
  favorite1: "نارنجستان", liked: "ترنج و چای سبز", avoided: "وانیل",
  projection: "هاله ملایم", setting: "فضای بسته", effect: "آراسته",
};

function makePerfumerBrief(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("Provide a JSON object with fragrance preferences.");
  }
  const answers = Object.fromEntries(ids.flatMap(id => {
    const value = typeof input[id] === "string"
      ? input[id].replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 360)
      : "";
    return value ? [[id, value]] : [];
  }));
  const referenceNames = ["favorite1", "favorite2", "favorite3"]
    .map(id => answers[id])
    .filter(Boolean);
  const referencesNeedReview = referenceNames.length
    ? "نام، نسخه و نت‌های عطرهای مرجع را با کاتالوگ تأیید کن."
    : "عطر مرجع مشخص نشده. یک پایه موجود نزدیک به خانواده دلخواه را بررسی کن.";
  const directions = answers.avoided
    ? ["پایه را بعد از بررسی رایحه‌های نامطلوب انتخاب کن", "تأکید بر نت دلخواه با همان محدودیت‌ها", "یک تغییر در پخش بو، با حفظ حس مشترک"]
    : ["پایه موجود نزدیک به سلیقه", "تأکید بر نت دلخواه", "تغییر کنترل‌شده در پخش بو"];

  return {
    audience: "کارگاه عطرسازی",
    status: "برای بررسی عطرساز",
    profile: {
      طبع_عطر: answers.temperature ?? "نامشخص",
      حس_رایحه: answers.taste ?? "نامشخص",
      خانواده: answers.family ?? "نامشخص",
      کاربرد: answers.occasion ?? "نامشخص",
      سبک_ترجیحی: answers.presentation ?? "نامشخص",
      پخش: answers.projection ?? "نامشخص",
      فصل_پیشنهادی: answers.temperature === "خنک" ? "بهار و تابستان" :
        answers.temperature === "گرم" ? "پاییز و زمستان" : "نیازمند تأیید بعد از تست",
      رایحه_دلخواه: answers.liked ?? "نامشخص",
      رایحه_نامطلوب: answers.avoided ?? "نامشخص",
    },
    referenceNames,
    customerPreferences: answers,
    referencesNeedReview,
    suggestedWorkflow: [
      "اول پایه آماده و سازگار را در مقیاس نمونه امتحان کن. انتخاب پایه، سازگاری و نسبت را خود عطرساز تأیید می‌کند.",
      "اگر پایه مناسب نیست، ساخت از صفر را با توجه به ظرفیت کارگاه و زمان تحویل بررسی کن.",
    ],
    sampleDirections: directions,
    releaseToCustomer: "فقط سه نمونه برچسب‌خورده و راهنمای تست",
  };
}

if (import.meta.url === new URL(process.argv[1], "file:").href) {
  try {
    const input = process.argv.includes("--demo") ? demo : JSON.parse(readFileSync(0, "utf8"));
    console.log(JSON.stringify(makePerfumerBrief(input), null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

export { makePerfumerBrief };
