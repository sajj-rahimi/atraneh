import React, { useState } from "react";
import { Plus, Check, ArrowUpLeft } from "lucide-react";
import { initialCatalog, validProduct } from "./catalog";
import { digits, number } from "./workshop";
import { art } from "./art";
import { href } from "./navigation";

const blank = { id:"", name:"", family:"", mood:"", photo:"citrus", revision:0, description:"",
  notes:[["",90,"#de9a47"],["",70,"#79977a"],["",50,"#ad7357"]] };

function Editor({ product, busy, save }) {
  const [entry, set] = useState(product || blank);
  const [error, warn] = useState("");
  const update = (key,value) => set({...entry,[key]:value});
  function note(i, field, value) {
    update("notes",entry.notes.map((row,index) => index !== i ? row : row.map((v,j) => j === field ? value : v)));
  }
  function submit(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const amount = key => Number(digits(form.get(key)).replace(/[٬, ]/g,""));
    const opening = product ? undefined : Object.fromEntries([2,30].map(size =>
      [size,{price:amount("price"+size),quantity:amount("quantity"+size)}]));
    if (!validProduct(entry,opening)) {
      warn("کد یکتا، سه نت متفاوت، تعداد صحیح و قیمت بین ۱ تا ۱۰۰ میلیون تومان وارد کن.");
      return;
    }
    warn("");
    save({entry,opening});
  }
  return <form className="stock-pane catalog-form" onSubmit={submit}>
    <div className="stock-preview">
      <h2>{product ? "ویرایش عطر" : "ثبت عطر جدید"}</h2>
      {product && <a href={href("/product/"+product.id)}>مشاهده در فروشگاه <ArrowUpLeft size={16}/></a>}
    </div>
    <div className="stock-inputs">
      <label>نام عطر<input name="name" required maxLength={60} value={entry.name} onChange={e=>update("name",e.target.value)}/></label>
      <label>کد ثابت عطر<input name="id" required dir="ltr" placeholder="narenj" pattern="[a-z][a-z0-9]{1,23}" readOnly={!!product} maxLength={24} value={entry.id} onChange={e=>update("id",digits(e.target.value.toLowerCase()))}/></label>
    </div>
    {!product && <small>کد با حرف انگلیسی شروع می‌شود و ۲ تا ۲۴ حرف یا عدد دارد. بعد از ثبت در نشانی محصول ثابت می‌ماند.</small>}
    <div className="stock-inputs">
      <label>خانواده بویایی<input name="family" required maxLength={40} placeholder="مرکباتی" value={entry.family} onChange={e=>update("family",e.target.value)}/></label>
      <label>حس و حال<input name="mood" required maxLength={80} placeholder="خنک و شاداب" value={entry.mood} onChange={e=>update("mood",e.target.value)}/></label>
    </div>
    <label>توصیف رایحه<textarea name="description" rows={3} required maxLength={700} value={entry.description} onChange={e=>update("description",e.target.value)}/></label>
    <b>تصویر محصول</b>
    <div className="catalog-art">{initialCatalog.map(p =>
      <button key={p.id} type="button" aria-pressed={entry.photo===p.id} onClick={()=>update("photo",p.id)}><img src={art(p.id)} alt={p.name}/></button>)}</div>
    <b>نت‌های آغاز، میانه و پایان · شدت و رنگ</b>
    {entry.notes.map(([name,weight,color],i) => <div key={i} className="catalog-note">
      <input name={"note"+i} aria-label={"نت "+number(i+1)} maxLength={32} required value={name} onChange={e=>note(i,0,e.target.value)}/>
      <input aria-label={"شدت نت "+number(i+1)} type="range" min="1" max="100" style={{accentColor:color}} value={weight} onChange={e=>note(i,1,Number(e.target.value))}/>
      <span>{number(weight)}٪</span>
      <input type="color" aria-label={"رنگ نت "+number(i+1)} value={color} onChange={e=>note(i,2,e.target.value)}/>
    </div>)}
    {!product ? <>
      <b>قیمت و موجودی اولیه</b>
      {[2,30].map(size => <div className="stock-inputs" key={size}>
        <label>{number(size)} میل · تومان<input inputMode="numeric" name={"price"+size} required pattern="[0-9۰-۹٠-٩٬,]+" /></label>
        <label>تعداد آماده<input inputMode="numeric" name={"quantity"+size} required defaultValue="0" pattern="[0-9۰-۹٠-٩]+"/></label>
      </div>)}
      <small>با ثبت، عطر منتشر می‌شود. حجم‌هایی با موجودی صفر قابل خرید نیستند.</small>
    </> : <small>برای تغییر قیمت یا تعداد از بخش قیمت‌گذاری یا محصولات استفاده کن.</small>}
    {error && <p role="alert">{error}</p>}
    <button className="btn" disabled={busy}><Check size={18}/>{product ? "ذخیره تغییرات" : "ثبت و انتشار عطر"}</button>
  </form>;
}

export default function CatalogEditor({ catalog, busy, save }) {
  const [id, select] = useState("");
  const product = catalog.find(item => item.id === id);
  return <div className="stock-columns catalog-editor">
    <div className="stock-pane">
      <div className="stock-preview"><h2>عطرها · {number(catalog.length)}</h2>
        <button className="btn" disabled={busy} onClick={()=>select("")}><Plus size={16}/>عطر جدید</button></div>
      <label>انتخاب برای ویرایش<select disabled={busy} value={id} onChange={e=>select(e.target.value)}>
        <option value="">عطر جدید</option>
        {catalog.map(p=><option key={p.id} value={p.id}>{p.name} · {p.id}</option>)}
      </select></label>
    </div>
    <Editor key={id+":"+product?.revision} product={product} busy={busy}
      save={async change=>{if(await save(change)) select(change.entry.id);}}/>
  </div>;
}
