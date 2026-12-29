import {Privacy,Recovery} from "./Privacy";
import {Confirm} from "./UI";
import React, { useEffect, useState } from "react";
import { Fingerprint, MapPin, UserRound } from "lucide-react";
import { connected, href, manualCheckout } from "./navigation";
import { ordersApi } from "./orders";
import { accountInfo, saveAccount } from "./membership";
import { fields, normalizeAddress } from "./address";
import { currentPassport, passportTitle, restorePassport } from "./Bespoke";
import "./membership.css";

export default function Membership() {
  const [unread,setUnread]=useState(0);
  const [user,setUser] = useState(null);
  const [register,setRegister] = useState(false);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");
  const [editing,setEditing] = useState(false);
  const [device,setDevice] = useState(null);

  async function run(task,message="") {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const next=await task();
      setUser(next);
      if(connected) ordersApi("notices").then(rows=>setUnread(rows.filter(n=>!n.seen).length)).catch(()=>setUnread(0));
      const thread=new URLSearchParams(location.search).get("thread");
      if(connected && next.username && thread && /^[a-z0-9-]+$/.test(thread)) location.replace(href("/forum/"+thread));
      setEditing(false);
      setNotice(message);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  useEffect(()=>{setDevice(currentPassport());run(accountInfo);},[]);
  function login(e) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    run(()=>ordersApi("account/login",{
      username:data.get("username").trim().toLowerCase(),password:data.get("password"),
      register,importOrders:data.has("transfer"),
    }));
  }
  function save(action,value,message) {
    run(()=>saveAccount(user.username,action,value),message);
  }
  function addAddress(e) {
    e.preventDefault();
    const address = normalizeAddress(Object.fromEntries(new FormData(e.currentTarget)));
    if (!address) return setError("نام، شماره همراه، شهر، کد پستی و نشانی را بررسی کن.");
    save(editing.id?"edit":"address",editing.id?{...address,id:editing.id}:address,"نشانی ذخیره شد.");
  }
  function passwordChange(e) {
    e.preventDefault();
    const form=e.currentTarget;
    const data=Object.fromEntries(new FormData(form));
    if(data.password!==data.repeat) return setError("تکرار رمز جدید یکسان نیست.");
    run(async()=>{
      const next=await ordersApi("account/password",{current:data.current,password:data.password});
      form.reset();
      return next;
    },"رمز تغییر کرد و دستگاه‌های دیگر از حساب خارج شدند.");
  }
  const passport = user?.passport;
  return <section className="member-panel" aria-busy={busy}>
    {unread>0&&<p><a className="cart-text" href={href("/requests")}>{unread.toLocaleString("fa-IR")} اعلان خوانده‌نشده · مشاهده پیام‌ها</a></p>}
    {!user ? error ? <button onClick={()=>run(accountInfo)}>تلاش دوباره</button> : <p>در حال بررسی حساب…</p>
    : user.guest ? <form onSubmit={login}>
      <div className="member-row">
        <h2><UserRound size={20}/>{register ? "ساخت حساب" : "ورود به حساب"}</h2>
        <button type="button" disabled={busy} onClick={()=>{setRegister(!register);setError("");}}>{register ? "قبلاً عضو شده‌ام" : "ساخت حساب"}</button>
      </div>
      <p>با حساب کاربری، از دستگاه‌های دیگر هم به سفارش‌ها و شناسنامه عطرت دسترسی داری. خرید مهمان هم ممکن است.</p>
      <div className="member-fields">
        <label>نام کاربری<input required dir="ltr" name="username" pattern="[A-Za-z0-9_]{4,32}" maxLength={32} placeholder="mina_24" autoComplete="username"/></label>
        <label>رمز عبور<input required dir="ltr" type="password" minLength={10} maxLength={128} name="password" autoComplete={register?"new-password":"current-password"}/></label>
      </div>
      {register && <p>نام کاربری ۴ تا ۳۲ حرف انگلیسی، عدد یا زیرخط و رمز حداقل ۱۰ نویسه باشد. پس از ورود از بخش امنیت حساب کد بازیابی بگیر.</p>}
      <label className="member-check"><input name="transfer" type="checkbox"/> سفارش‌های مهمان این مرورگر و درخواست‌ها و پیام‌ها و پرونده‌های عطرشان را به حسابم منتقل کن.</label>
      <button className="btn" disabled={busy}>{register ? "ثبت‌نام" : "ورود"}</button>
    </form> : <>
      {connected && <div className="member-row">
        <h2><UserRound size={20}/><bdi>{user.username}</bdi></h2>
        <button disabled={busy} onClick={()=>{setRegister(false);run(()=>ordersApi("account/logout",{}));}}>خروج از حساب</button>
      </div>}
      <div className="member-row">
        <h2><MapPin size={20}/>نشانی‌های من</h2>
        <button disabled={busy} onClick={()=>{setEditing(!editing);setError("");setNotice("");}}>{editing?"انصراف":"افزودن نشانی"}</button>
      </div>
      <p>{connected?"نشانی‌های ذخیره‌شده در حساب برای پر کردن فرم تحویل در دسترس‌اند.":"نسخه نمایشی · نشانی‌ها فقط در همین مرورگر می‌مانند."}{!manualCheckout&&" از اطلاعات ساختگی استفاده کن."}</p>
      {user.addresses.map(a=><div className="member-row member-address" key={a.id}>
        <span>{a.recipient} · {a.city}، {a.address}<small><bdi>{a.phone}</bdi> · کد پستی {a.postcode}</small></span>
        <button disabled={busy} onClick={()=>{setEditing(a);setError("");setNotice("");}}>ویرایش نشانی</button>
        <Confirm busy={busy} label="حذف نشانی" onConfirm={()=>save("remove",a.id,"نشانی حذف شد.")}>نشانی {a.city} از دفتر نشانی‌ها حذف شود؟</Confirm>
      </div>)}
      {editing && <form key={editing.id||"new"} onSubmit={addAddress}>
        <div className="member-fields">{fields.map(f=><label key={f.name}>{f.label}
          <input required name={f.name} defaultValue={editing[f.name]||""} maxLength={f.name==="address"?220:70} inputMode={f.numeric?"numeric":"text"} placeholder={f.example}/>
        </label>)}</div>
        <button disabled={busy} className="btn">ذخیره نشانی</button>
      </form>}
      {connected && <div className="member-pass">
        <h2><Fingerprint size={20}/>شناسنامه عطر در حساب</h2>
        <p>{passport ? passportTitle(passport) : "هنوز نسخه‌ای در حساب ذخیره نکرده‌ای."}</p>
        <div className="member-actions">
          {device && <button disabled={busy} onClick={()=>save("passport",device,"شناسنامه در حساب ذخیره شد.")}>{passport?"جایگزینی با":"ذخیره"} نسخه این دستگاه · {passportTitle(device)}</button>}
          {passport && <><button onClick={()=>{restorePassport(passport);location.href=href("/passport");}}>بازیابی روی این دستگاه</button>
            <Confirm busy={busy} label="حذف از حساب" onConfirm={()=>save("passport",null,"نسخه حساب حذف شد.")}>شناسنامه ذخیره‌شده از حساب حذف شود؟</Confirm></>}
          {!device && !passport && <a href={href("/samples")}>انتخاب نمونه دلخواه</a>}
        </div>
        <small>نسخه دستگاه و یادداشت‌های شخصی پس از خروج در همین مرورگر می‌مانند.</small>
      </div>}
      {connected && <details className="member-pass">
        <summary>تغییر رمز و خروج از دستگاه‌های دیگر</summary>
        <form onSubmit={passwordChange}>
          <div className="member-fields">
            {["رمز فعلی","رمز جدید","تکرار رمز جدید"].map((label,i)=><label key={label}>{label}
              <input required dir="ltr" type="password" minLength={10} maxLength={128}
                name={["current","password","repeat"][i]} autoComplete={i?"new-password":"current-password"}/>
            </label>)}
          </div>
          <p>رمز جدید باید حداقل ۱۰ نویسه و با رمز فعلی متفاوت باشد.</p>
          <button className="btn" disabled={busy}>تغییر رمز</button>
        </form>
      </details>}
    </>}
    {connected && user && (user.guest?<Recovery/>:<Privacy/>)}
    <details className="member-pass">
      <summary>حریم خصوصی این مرورگر</summary>
      <Confirm label="پاک کردن اطلاعات شخصی مرورگر" busy={busy} onConfirm={()=>{
        try {
          for(const k of Object.keys(localStorage)) if(["atr-hearts","atr-cart","atraneh:passport","atraneh:profile","atraneh:history","demo-addresses"].includes(k)||k.startsWith("atraneh:journal:")) localStorage.removeItem(k);
          for(const k of Object.keys(sessionStorage)) if(k.startsWith("brief:")||k==="service-draft") sessionStorage.removeItem(k);
          location.reload();
        } catch {setError("مرورگر اجازه پاک کردن اطلاعات را نداد.");}
      }}>سبد، علاقه‌مندی‌ها، شناسنامه و یادداشت‌ها، نشانی تمرینی و پاسخ‌های ذخیره‌شده در این مرورگر پاک شوند؟ سفارش‌ها و اطلاعات حساب باقی می‌مانند.</Confirm>
    </details>
    {error && <p role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
  </section>;
}
