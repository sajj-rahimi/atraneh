import React,{useEffect,useState} from "react";
import {Activity} from "lucide-react";
import {requestJson,explain} from "./api";
import {number} from "./workshop";

const backupStates={unconfigured:"تنظیم نشده",verified:"تأیید شده",failed:"اجرای ناموفق",stale:"بیش از ۳۶ ساعت گذشته",unknown:"وضعیت نامشخص"};
const time=at=>new Date(at).toLocaleString("fa-IR",{timeZone:"Asia/Tehran",dateStyle:"short",timeStyle:"medium"});

export default function Operations({initial,token}) {
  const [ops,set]=useState(initial);
  const [error,warn]=useState("");
  const [query,search]=useState("");
  useEffect(()=>{
    set(initial);
    warn("");
    if(!token) return;
    const controller=new AbortController();
    let pending=false;
    async function poll() {
      if(document.hidden || pending) return;
      pending=true;
      try {
        const result=await requestJson("/api/operations",{signal:controller.signal,headers:{Authorization:"Session "+token}});
        if(!controller.signal.aborted) {set(result);warn("");}
      } catch(err) {
        if(!controller.signal.aborted) warn(explain(err,{},"تازه‌سازی وضعیت انجام نشد."));
      } finally {pending=false;}
    }
    poll();
    const timer=setInterval(poll,60000);
    document.addEventListener("visibilitychange",poll);
    return ()=>{controller.abort();clearInterval(timer);document.removeEventListener("visibilitychange",poll);};
  },[initial,token]);
  const recent=ops?.recent;
  const matches=ops?.incidents?.filter(i=>i.reference.includes(query.trim().toLowerCase()))||[];
  return <section className="stock-pane operations">
    <h2><Activity/> وضعیت فروشگاه</h2>
    {error && <p role="alert">{error} اطلاعات قبلی ممکن است به‌روز نباشد.</p>}
    {!ops?<p>وضعیت سرور در دسترس نیست.</p>:<>
      {recent && <>
        <p>۱۵ دقیقه اخیر · به‌روزرسانی هر دقیقه · {time(ops.checkedAt)}</p>
        <div className="cost-summary">
          {[["درخواست",recent.requests],["خطای سرور",recent.errors],["محدودیت نرخ",recent.limited],["یک ثانیه یا بیشتر",recent.slow]].map(([label,value])=>
            <div key={label}>{label}<strong>{number(value)}</strong></div>)}
        </div>
        {recent.samples>0 && <p>۹۵٪ از {number(recent.samples)} پاسخ اخیر حداکثر {number(recent.p95)} میلی‌ثانیه طول کشیده‌اند.</p>}
      </>}
      <div className="stock-event">پایگاه داده<strong>{ops.database?"متصل":"قطع"}</strong></div>
      <div className="stock-event">فضای تصاویر<strong>{ops.uploads==="local"?"محلی · در دسترس":ops.uploads==="s3-unchecked"?"ابری · بررسی نشده":"خارج از دسترس"}</strong></div>
      {ops.backup && <div className="stock-event"><span>پشتیبان‌گیری خودکار{ops.backup.verified && <small>آخرین تأیید · {time(ops.backup.verified)}</small>}</span><strong>{backupStates[ops.backup.state]}</strong></div>}
      <p>از زمان راه‌اندازی · {number(Math.floor(ops.uptime/60))} دقیقه · {number(ops.requests)} درخواست · {number(ops.errors)} خطا</p>
      {!!ops.incidents?.length && <details>
        <summary>آخرین خطاهای سرور · {number(ops.incidents.length)}</summary>
        <input aria-label="جستجوی کد پیگیری" placeholder="جستجوی کد پیگیری" type="search" value={query} onChange={e=>search(e.target.value)}/>
        {!matches.length && <p>این کد در فهرست اخیر نیست.</p>}
        {matches.map(i=><div className="stock-event" key={i.reference}>
          <span><bdi dir="ltr">{i.method} {i.route} · {i.status}</bdi><small>{time(i.at)}</small></span>
          <bdi dir="ltr">{i.reference}</bdi>
        </div>)}
      </details>}
    </>}
  </section>;
}
