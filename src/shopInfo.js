export const standardInfo={
  contact:"",hours:"",pickup:"",preparation:"",returns:"",privacy:"",revision:0,
  rates:{"*":65000}
};
export const infoLabels={
  contact:"راه تماس عمومی",hours:"ساعت پاسخ‌گویی",pickup:"محل و شرایط دریافت حضوری",
  preparation:"زمان آماده‌سازی و تحویل",returns:"شرایط لغو و مرجوعی",privacy:"توضیحات تکمیلی حریم خصوصی"
};
export function cleanInfo(value) {
  if(!value||!Number.isSafeInteger(value.revision)||value.revision<0) return null;
  const result={revision:value.revision};
  for(const key of Object.keys(infoLabels)) {
    const field=value[key];
    if(typeof field!=="string"||field.length>700||field.includes("\0")) return null;
    result[key]=field.trim();
  }
  if(!value.rates||!Object.hasOwn(value.rates,"*")||Object.keys(value.rates).length>51) return null;
  const rates={};
  for(const [city,fee] of Object.entries(value.rates)){
    const name=city.trim().replaceAll("ي","ی").replaceAll("ك","ک").replace(/\s+/g," ");
    if(name!=="*"&&(!/^[\p{L} ‌-]{2,60}$/u.test(name)||!/[\p{L}]/u.test(name))) return null;
    if(Object.hasOwn(rates,name)||!Number.isInteger(fee)||fee<0||fee>100000000) return null;
    rates[name]=fee;
  }
  return {...result,rates};
}
