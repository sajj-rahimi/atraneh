import React,{useEffect,useState} from "react";
import {ordersApi} from "./orders";
import {Confirm} from "./UI";

export function Recovery() {
  const [notice,setNotice]=useState("");
  const [busy,setBusy]=useState(false);
  async function recover(e) {
    e.preventDefault();
    const form=e.currentTarget, data=Object.fromEntries(new FormData(form));
    setBusy(true);
    try {
      await ordersApi("account/recover",{...data,username:data.username.trim().toLowerCase(),code:data.code.trim().toLowerCase()});
      form.reset();
      setNotice("رمز تغییر کرد. وارد شو و کد بازیابی تازه بگیر.");
    } catch(err) {setNotice(err.message);}
    finally {setBusy(false);}
  }
  return <details className="member-pass"><summary>رمز را فراموش کرده‌ام</summary>
    <p>کد یک‌بارمصرفی را که از بخش امنیت حساب گرفته‌ای وارد کن. بدون کد، بازیابی خودکار ممکن نیست.</p>
    <form onSubmit={recover}><div className="member-fields">
      <label>نام کاربری<input required name="username" dir="ltr" autoComplete="username"/></label>
      <label>کد بازیابی<input required name="code" dir="ltr" autoComplete="off"/></label>
      <label>رمز تازه<input required name="password" dir="ltr" type="password" minLength={10} maxLength={128} autoComplete="new-password"/></label>
    </div><button disabled={busy} className="btn">ثبت رمز تازه</button></form>
    <p role="status">{notice}</p>
  </details>;
}
export function Privacy() {
  const [devices,setDevices]=useState([]),[code,setCode]=useState(""),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
  const input=React.useRef(null);
  function refresh(){return ordersApi("account/devices").then(setDevices).catch(e=>setNotice(e.message));}
  useEffect(()=>{refresh();},[]);
  async function run(action,device) {
    if(!input.current.value) {input.current.focus();setNotice("رمز فعلی را وارد کن.");return;}
    setBusy(true);setNotice("");setCode("");
    try {
      const result=await ordersApi("account/privacy",{current:input.current.value,action,device});
      input.current.value="";
      if(result.deleted) return location.reload();
      if(result.code) setCode(result.code);
      else {await refresh();setNotice("نشست پایان یافت.");}
    } catch(e) {setNotice(e.message);}
    finally {setBusy(false);}
  }
  return <details className="member-pass" onToggle={e=>{if(!e.currentTarget.open){setCode("");input.current.value="";}}}>
    <summary>امنیت حساب، کد بازیابی و حریم خصوصی</summary>
    <div className="member-fields"><label>رمز فعلی برای تأیید عملیات<input type="password" dir="ltr" ref={input} autoComplete="current-password"/></label></div>
    <p>کد یک‌بارمصرف را در جای امن نگه دار. با تغییر رمز یا ساخت کد تازه، کد قبلی باطل می‌شود.</p>
    <button disabled={busy} onClick={()=>run("recovery")}>ساخت کد بازیابی</button>
    {code&&<p role="status">فقط همین بار نمایش داده می‌شود. <bdi style={{overflowWrap:"anywhere",userSelect:"all"}}>{code}</bdi></p>}
    <p role="status">{notice}</p>
    <h3>نشست‌های فعال</h3>
    {devices.map(d=><div className="member-row" key={d.device}>
      <span>{d.current?"این دستگاه":"نشست دیگر"} · انقضا {new Date(d.expires).toLocaleString("fa-IR")}</span>
      {!d.current&&<button disabled={busy} onClick={()=>run("revoke",d.device)}>پایان نشست</button>}
    </div>)}
    <p>حذف حساب، نشانی‌ها، شناسنامه، برداشت‌ها، گفت‌وگوها و پاسخ‌های شخصی را پاک می‌کند. سوابق مالی و تولید بدون پیوند حساب می‌مانند. سفارش و درخواست باز باید اول بسته شود. داده‌های محلی مرورگر جدا هستند.</p>
    <Confirm label="حذف حساب" busy={busy} onConfirm={()=>run("delete")}>حساب برای همیشه حذف شود؟ دسترسی به سفارش‌های قبلی از بین می‌رود.</Confirm>
  </details>;
}
