import {sampleCode,validSet,batchPattern} from "./formulas.js";
const choice = (id, label, options, optional = false) => ({ id, label, options, optional });
const text = (id, label) => ({ id, label, optional: true });

export const sections = [
  {
    title: "از چه بویی شروع کنیم؟",
    description: "برای هر سؤال یک گزینه انتخاب کن. اگر شک داری، «مطمئن نیستم» را بزن.",
    fields: [
      choice("temperature", "طبع عطر", ["خنک", "گرم", "متعادل", "مطمئن نیستم"]),
      choice("taste", "حس رایحه", ["شیرین", "تلخ", "شور", "ترش", "مطمئن نیستم"]),
      choice("family", "خانواده بویایی", ["میوه‌ای", "مرکباتی", "جنگلی و سبز", "دریایی", "آروماتیک", "ادویه‌ای", "صنعتی", "معدنی", "گلی", "چرمی", "مطمئن نیستم"]),
      choice("occasion", "بیشتر کجا از عطر استفاده می‌کنی؟", ["رسمی", "باشگاه", "روزمره", "قرار ملاقات", "چند موقعیت"]),
      choice("presentation", "سبک رایحه را چطور دوست داری؟", ["زنانه", "مردانه", "مشترک و اسپرت", "فرقی ندارد"]),
    ],
  },
  {
    title: "عطرهایی که قبلاً دوست داشتی",
    description: "اگر نام دقیق یا نسخه را یادت هست، بنویس. می‌توانی این بخش را رد کنی.",
    fields: [
      text("favorite1", "عطر محبوب اول"),
      text("favorite2", "عطر محبوب دوم"),
      text("favorite3", "عطر محبوب سوم"),
      text("liked", "کدام بو را دوست داری توی عطرت حس کنی؟"),
      text("avoided", "کدام بو را نمی‌خواهی توی عطرت حس کنی؟"),
    ],
  },
  {
    title: "عطر چقدر حضور داشته باشد؟",
    description: "به موقعیتی فکر کن که بیشترین استفاده را از عطرت داری.",
    fields: [
      choice("projection", "پخش بو", ["پوستی و نزدیک", "هاله ملایم", "محسوس در جمع", "مطمئن نیستم"]),
      choice("wearTime", "معمولاً چه زمانی عطر می‌زنی؟", ["صبح", "عصر", "شب", "در طول روز"], true),
      choice("setting", "بیشتر در چه فضایی هستی؟", ["فضای بسته", "فضای باز", "هر دو"], true),
      choice("duration", "برای چه مدتی می‌خواهی رایحه را حس کنی؟", ["چند ساعت", "نیم‌روز", "بیشتر روز", "فرقی ندارد"], true),
      choice("effect", "دوست داری عطرت چه حسی بدهد؟", ["آرام", "پرانرژی", "آراسته", "جسور", "فرقی ندارد"], true),
    ],
  },
  {
    title: "چند ترجیح آخر",
    description: "فصل مناسب از ویژگی‌های رایحه و کاربرد آن پیشنهاد می‌شود.",
    fields: [
      choice("complexity", "رایحه ساده یا چندلایه؟", ["ساده و واضح", "چندلایه و متغیر", "فرقی ندارد"], true),
      choice("novelty", "چقدر دوست داری با انتخاب‌های قبلی‌ات فرق داشته باشد؟", ["نزدیک به عطرهای آشنا", "کمی متفاوت", "کاملاً تازه"], true),
      choice("opening", "بوی اول چطور باشد؟", ["تازه و روشن", "نرم و ملایم", "گرم و پررنگ", "فرقی ندارد"], true),
      choice("dryDown", "دوست داری چه حسی از عطر باقی بماند؟", ["تمیز و سبک", "چوبی و خشک", "گرم و نرم", "فرقی ندارد"], true),
      text("extra", "نکته دیگری درباره رایحه یا کاربردش هست؟"),
    ],
  },
];

export const fields = sections.flatMap(section=>section.fields);
export const stages = ["در انتظار بررسی","در حال طراحی","نمونه‌ها آماده‌اند","درخواست بازطراحی","انتخاب نهایی"];
const validText = (value,n) => typeof value==="string" && value.length<=n && !value.includes("\0");

export function validBriefs(briefs,items) {
  if (!briefs || typeof briefs!=="object" || Array.isArray(briefs)) return false;
  return Object.entries(briefs).every(([id,answers]) =>
    items.some(item=>item.id===id && item.profile) &&
    answers && typeof answers==="object" && !Array.isArray(answers) &&
    fields.every(f=>f.optional || answers[f.id]) &&
    Object.entries(answers).every(([key,value])=>{
      const field = fields.find(f=>f.id===key);
      return field && (field.options ? field.options.includes(value) : validText(value,key==="extra"?360:120));
    }));
}

export function newCase(order,item,answers={}) {
  return {code:order.code,id:item.id,name:item.name,created:order.created,answers,revision:0,stage:0,notes:"",feedback:[]};
}

export function guestView({code,id,revision,stage,feedback,runs,finalCode,batch=runs?.at(-1)?.batch}) {
  return {code,id,revision,stage,feedback,...(batch && {batch}),...(finalCode && {finalCode})};
}

export function updateCase(row,input,staff,formulas=[],batch,requireSet=false) {
  if (!row || row.revision!==input.revision || row.cancelled) return null;
  const next = {...row,revision:row.revision+1};
  if (staff) {
    if (![1,2].includes(input.stage) || !validText(input.notes,1500) || row.stage===4) return null;
    if (row.stage===2 && input.stage!==2) return null;
    if(input.stage===1 && input.formulas) {
      if(!Array.isArray(input.formulas) || input.formulas.length!==3 ||
         !input.formulas.every(id=>id==="" || formulas.some(f=>f.id===id))) return null;
      next.draft=input.formulas;
    } else if (input.stage===2 && row.stage!==2) {
      delete next.draft;
      if(input.formulas || requireSet || row.runs?.length) {
        if(!validSet(input.formulas,formulas) || !batchPattern.test(batch)) return null;
        next.runs=[...(row.runs||[]),{batch,formulas:[...input.formulas],at:Date.now(),by:staff.name}];
      }
    } else if(input.formulas) return null;
    return {...next,notes:input.notes,stage:input.stage,by:staff.name};
  }
  const {sample,score,message,revise} = input;
  if (row.stage!==2 || !["A","B","C"].includes(sample) || !Number.isInteger(score) || score<1 || score>5 ||
      !validText(message,600) || typeof revise!=="boolean" || (revise && !message.trim())) return null;
  const run=row.runs?.at(-1);
  const code=run && sampleCode([...row.id.slice(4,7)].map(Number),sample,run.batch);
  if(code && !revise) next.finalCode=code;
  return {...next,stage:revise?3:4,feedback:[...row.feedback,{sample,score,message,revise,at:Date.now(),...(code && {code})}]};
}

// A standard sample kit encodes family, opening and projection in its ID.
// A redesign also has a sample code and must stay attached to that sample.
export function kitDetails(id) {
  const match=/^kit-[0-5]([0-2])([0-2])$/.exec(id);
  if(!match) return "";
  const opening=["تازه و روشن","نرم و ملایم","گرم و پررنگ"][match[1]];
  const projection=["پوستی و نزدیک","هاله ملایم","محسوس در جمع"][match[2]];
  return "شروع "+opening+" · پخش بو "+projection;
}
