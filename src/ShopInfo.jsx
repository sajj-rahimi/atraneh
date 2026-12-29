import React,{useState} from "react";
import {Clock,MapPin,MessageCircle,Package,RotateCcw,ShieldCheck,Truck} from "lucide-react";
import {standardInfo,infoLabels,cleanInfo} from "./shopInfo";
import {requestJson,explain} from "./api";
import {href,connected,manualCheckout} from "./navigation";
import {local} from "./store";
import {latinDigits} from "./address";
import {shippingFee} from "./shipping";
import {Confirm} from "./UI";

const key="atr-shop-info";
export function localInfo() {
  try {return cleanInfo(JSON.parse(local.getItem(key)))||standardInfo;}
  catch {return standardInfo;}
}
const icons={contact:MessageCircle,hours:Clock,pickup:MapPin,preparation:Package,returns:RotateCcw,privacy:ShieldCheck};
const fallback={
  contact:"برای تماس با کارگاه از بخش پیام‌ها و درخواست‌ها استفاده کن.",
  hours:"زمان پاسخ‌گویی هنوز مشخص نشده است.",
  pickup:"پیش از مراجعه، زمان و نشانی را با کارگاه هماهنگ کن.",
  preparation:"زمان آماده‌سازی را پیش از سفارش از کارگاه بپرس.",
  returns:"از سفارش‌های من درخواست بازگشت ثبت کن و تا تأیید کارگاه بسته را نفرست. شرایط دقیق را پیش از خرید بپرس.",
  privacy:"پاسخ‌های فرم عطر اختصاصی فقط با اجازه تو همراه سفارش ذخیره می‌شوند. تنظیمات حریم خصوصی در صفحه حساب است."
};
export const ShopContext=React.createContext(standardInfo);
export function Policies({info}) {
  const [city,setCity]=useState("");
  return <section className="wrap shop-policies">
    <h1>خرید و ارتباط با کارگاه</h1>
    <div className="policy-grid">
      <section className="panel rate-check">
        <h2><Truck/> برآورد هزینه پست</h2>
        <label>شهر مقصد<input value={city} placeholder="نام شهر" maxLength={60} onChange={e=>setCity(e.target.value)}/></label>
        <output>{!city.trim()?"تعرفه پایه":"هزینه ارسال"} · {shippingFee(info.rates,city).toLocaleString("fa-IR")} تومان</output>
        <small>دریافت حضوری رایگان است.</small>
        {connected&&!manualCheckout&&<small>در خرید آزمایشی، شهر به سرور ارسال نمی‌شود و تعرفه پایه اعمال می‌شود.</small>}
      </section>
      {Object.entries(infoLabels).map(([field,title])=>{
        const Icon=icons[field];
        return <section className="panel" key={field}>
          <h2><Icon/>{title}</h2><p>{info[field]||fallback[field]}</p>
          {field==="contact"&&<a href={href("/requests")}>ارسال پیام به کارگاه</a>}
          {field==="returns"&&<a href={href("/orders")}>پیگیری سفارش</a>}
          {field==="privacy"&&<a href={href("/account")}>مدیریت حساب</a>}
        </section>;
      })}
    </div>
  </section>;
}
export function ShopEditor({info,token,onSave}) {
  const [fields,setFields]=useState(info);
  const [zones,setZones]=useState(()=>Object.entries(info.rates).filter(([city])=>city!=="*"));
  const [fee,setFee]=useState(String(info.rates["*"]));
  const [message,setMessage]=useState("");
  const [busy,wait]=useState(false);
  const parse=v=>/^\d{1,9}$/.test(latinDigits(String(v)))?Number(latinDigits(String(v))):NaN;
  async function save(){
    const rates=Object.fromEntries([["*",parse(fee)],...zones.map(([city,v])=>[city,parse(v)])]);
    const data=cleanInfo({...fields,rates});
    if(!data||Object.keys(rates).length!==zones.length+1) return setMessage("نام شهر، تکراری نبودن آن و مبلغ صحیح به تومان را بررسی کن.");
    wait(true);
    try {
      let next;
      if(connected) next=await requestJson("/api/shop-info",{method:"POST",headers:{Authorization:"Session "+token,"Content-Type":"application/json"},body:JSON.stringify(data)});
      else {
        if(localInfo().revision!==data.revision) throw Error("info_changed");
        next={...data,revision:data.revision+1};
        local.setItem(key,JSON.stringify(next));
      }
      setFields(next);onSave(next);setMessage("اطلاعات و تعرفه‌ها ذخیره شد.");
    } catch(e){setMessage(explain(e,{info_changed:"تنظیمات در جای دیگری تغییر کرده است. صفحه را تازه کن."}));}
    finally {wait(false);}
  }
  return <section className="stock-pane service shop-editor">
    <p>این متن‌ها عمومی هستند. فقط اطلاعات تأییدشده کارگاه را بنویس. نشانی شخصی و اطلاعات بانکی ننویس.</p>
    <div className="member-fields">{Object.entries(infoLabels).map(([k,title])=>
      <label key={k}>{title}<textarea maxLength={700} value={fields[k]} placeholder={fallback[k]} onChange={e=>setFields({...fields,[k]:e.target.value})}/></label>)}</div>
    <h2>تعرفه پست</h2>
    <label>مبلغ پایه برای سایر شهرها · تومان<input inputMode="numeric" value={fee} onChange={e=>setFee(e.target.value)}/></label>
    {zones.map((pair,i)=><div className="zone-row" key={i}>
      {pair.map((v,j)=><label key={j}>{j?"تومان":"شهر"}<input inputMode={j?"numeric":"text"} value={v} onChange={e=>setZones(zones.map((p,n)=>n===i?p.map((x,m)=>m===j?e.target.value:x):p))}/></label>)}
      <button onClick={()=>setZones(zones.filter((_,n)=>n!==i))}>حذف</button>
    </div>)}
    <button disabled={busy||zones.length>=50} onClick={()=>setZones([...zones,["",""]])}>+ شهر با تعرفه متفاوت</button>
    <div className="member-actions"><Confirm busy={busy} label="ذخیره تنظیمات" onConfirm={save}>اطلاعات عمومی و هزینه ارسال خریدهای جدید به‌روز شود؟</Confirm>
    <a href={href("/policies")}>مشاهده صفحه عمومی</a></div>
    <p role="status">{message}</p>
  </section>;
}
