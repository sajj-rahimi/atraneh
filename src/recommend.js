import {products as originalProducts} from "./products.js";
export const undecided = ["any", "مطمئن نیستم"];

export const questions = [
  {
    id: "temperature",
    label: "طبع عطر",
    title: "رایحهٔ خنک دوست داری یا گرم؟",
    options: [["cool", "خنک"], ["warm", "گرم"]],
  },
  {
    id: "taste",
    label: "حس رایحه",
    title: "رایحه چه حسی داشته باشد؟",
    hint: "منظور حس بوی عطر است.",
    options: [["sweet", "شیرین"], ["bitter", "تلخ"], ["salty", "شور"], ["tart", "ترش"]],
  },
  {
    id: "family",
    label: "خانوادهٔ بویایی",
    title: "بیشتر به سمت کدام بو می‌روی؟",
    options: [
      ["fruit", "میوه‌ای"], ["citrus", "مرکباتی"], ["green", "جنگلی و سبز"],
      ["marine", "دریایی"], ["aromatic", "آروماتیک و گیاهی"],
      ["spicy", "ادویه‌ای"], ["industrial", "صنعتی و فلزی"],
      ["mineral", "معدنی"], ["floral", "گلی"], ["leather", "چرمی"],
      ["amber", "عنبری"], ["wood", "چوبی"],
    ],
  },
  {
    id: "use",
    label: "موقعیت استفاده",
    title: "عطر را بیشتر کجا استفاده می‌کنی؟",
    options: [["formal", "رسمی"], ["gym", "باشگاه"], ["daily", "روزمره"], ["date", "قرار ملاقات"], ["evening", "مهمانی شب"]],
  },
  {
    id: "presentation",
    label: "استایل رایحه",
    title: "کدام استایل را بیشتر می‌پسندی؟",
    hint: "سلیقهٔ بویایی را انتخاب کن. هر رایحه را هر کسی می‌تواند بپوشد.",
    options: [["masculine", "مردانه"], ["feminine", "زنانه"], ["unisex", "اسپرت / مشترک"]],
  },
];

const catalogProfiles = {
  citrus: { temperature: ["cool"], taste: ["tart"], family: ["citrus", "floral", "wood"], use: ["daily", "gym"], season: "بهار و تابستان" },
  leather: { temperature: ["warm"], taste: ["bitter"], family: ["leather", "spicy", "amber"], use: ["formal", "evening"], season: "پاییز و زمستان" },
  orbit: { temperature: ["cool"], taste: [], family: ["industrial", "mineral", "spicy"], use: ["formal", "date"], season: "بهار و تابستان" },
  iris: { temperature: [], taste: [], family: ["floral", "green"], use: ["date", "daily"], season: "بهار و پاییز" },
  tea: { temperature: ["cool"], taste: ["bitter", "sweet"], family: ["green", "aromatic", "fruit"], use: ["daily", "gym"], season: "بهار و تابستان" },
  amber: { temperature: ["warm"], taste: ["sweet"], family: ["amber", "floral", "spicy"], use: ["date", "evening", "formal"], season: "پاییز و زمستان" },
};

const weights = { temperature: 3, taste: 2, family: 5, use: 2 };

export function answerLabel(question, value) {
  return question.options.find(([key]) => key === value)?.[1] || undecided[1];
}

// New listings only match descriptors the workshop actually entered.
export function profileFor(product) {
  const base = catalogProfiles[product.id];
  if (base && (!product.revision || originalProducts.some(p =>
    p.id === product.id && p.mood === product.mood && p.family === product.family))) return base;
  const terms = product.mood.split(/[،\s]+/);
  const matches = key => questions.find(q => q.id === key).options
    .filter(([, label]) => key === "family"
      ? label === product.family || label.split(" و ").includes(product.family)
      : terms.includes(label))
    .map(([value]) => value);
  return { temperature:matches("temperature"), taste:matches("taste"), family:matches("family"), use:[] };
}

export function rankReadyProducts(products, answers, {offers,avoid=[],prefer="",hidden=[]}={}) {
  return products.flatMap(product => {
    const notes=product.notes.map(([name])=>name);
    if(hidden.includes(product.id)||avoid.some(n=>notes.includes(n))) return [];
    const available=!offers||[2,30].some(size=>offers[product.id+"-"+size]?.available);
    const profile = profileFor(product);
    let score = 0;
    const matches = [];
    for (const question of questions) {
      const value = answers[question.id];
      const values = profile[question.id];
      if (!value || value === undecided[0] || !values?.length) continue;
      if(!values.includes(value)){
        if(question.id==="temperature") score-=3;
        continue;
      }
      const isPrimaryFamily = question.id !== "family" || values[0] === value;
      score += isPrimaryFamily ? weights[question.id] : 3;
      matches.push(answerLabel(question, value));
    }
    if(notes.includes(prefer)) {score+=6;matches.push("نت "+prefer);}
    return [{ product, score, matches, available, season: profile.season }];
  }).sort((a, b) => Number(b.available)-Number(a.available)||b.score-a.score);
}
