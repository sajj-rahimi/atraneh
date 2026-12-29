import React,{useState} from "react";
import {createPortal,flushSync} from "react-dom";
import {QRCodeSVG} from "qrcode.react";
import {Printer,Trash2} from "lucide-react";
import {digits,number} from "./workshop";
import {calculateBlend,libraryEntry,samples,sampleCode} from "./formulas";
import {connected} from "./navigation";

const blank=()=>({ingredient:"",percent:""});
const points=value=>{
  const decimal=digits(value).replace("٫",".");
  return /^\d{1,3}(\.\d{1,2})?$/.test(decimal)?Math.round(Number(decimal)*100):0;
};
const amount=ml=>ml.toLocaleString("fa-IR",{maximumFractionDigits:4})+" میل";
const lotName=i=>i.name+" · "+i.lot;
export const title=f=>f.name+" · نسخه "+number(f.version);

export function FormulaLab({library,busy,save}) {
  const {ingredients,formulas}=library;
  const [search,filter]=useState("");
  const [name,rename]=useState("");
  const [volume,resize]=useState("30");
  const [rows,edit]=useState([blank(),blank()]);
  const update=(index,change)=>edit(rows.map((r,i)=>i===index?{...r,...change}:r));
  const ml=Number(digits(volume));
  const lines=rows.map(r=>({ingredient:r.ingredient,points:points(r.percent)}));
  const total=lines.reduce((sum,l)=>sum+l.points,0);
  const blend=calculateBlend(lines,ingredients,ml);
  const version=formulas.filter(f=>f.name===name.trim()).length+1;
  const formula={kind:"formula",name,ml,lines,version};
  function load(f) {
    rename(f?.name||"");
    resize(String(f?.ml||30));
    edit(f?f.lines.map(l=>({ingredient:l.ingredient,percent:String(l.points/100)})):[blank(),blank()]);
    document.getElementById("formula-editor").scrollIntoView({block:"nearest"});
  }
  async function add(e) {
    e.preventDefault();
    const form=e.currentTarget;
    const input=Object.fromEntries(new FormData(form));
    if(await save({libraryEntry:{...input,kind:"ingredient",price:Number(digits(input.price))}})) form.reset();
  }
  return <>
    <p>{connected?"دسترسی محدود به مدیر و عطرساز.":"محیط تمرینی با داده‌های ساختگی. فرمول واقعی وارد نکن."} هر نسخه جداگانه ذخیره می‌شود. هزینه فقط برآورد مواد است و موجودی تغییر نمی‌کند.</p>
    <div className="stock-columns customer-columns lab">
      <section className="stock-pane">
        <details open={!ingredients.length}>
          <summary>ثبت سری ماده اولیه · {number(ingredients.length)}</summary>
          <form onSubmit={add}>
            <label>نام ماده<input required maxLength={72} name="name"/></label>
            <label>شماره سری<input required maxLength={48} name="lot"/></label>
            <label>تومان برای هر میل<input required name="price" inputMode="numeric" maxLength={9}/></label>
            <button className="btn" disabled={busy}>ثبت ماده</button>
          </form>
        </details>
        <h2>نسخه‌های ثبت‌شده</h2>
        <input type="search" aria-label="جستجوی فرمول" placeholder="جستجوی فرمول" value={search} onChange={e=>filter(e.target.value)}/>
        <div className="stock-list">
          {formulas.filter(f=>title(f).includes(search.trim())).map(f=><button key={f.id} className="stock-row" disabled={busy} onClick={()=>load(f)}>
            <span>{title(f)}<small>{f.by} {f.created && new Date(f.created).toLocaleDateString("fa-IR")}</small></span><b>{amount(f.ml)}</b>
          </button>)}
        </div>
      </section>
      <section className="stock-pane" id="formula-editor">
        <div className="stock-event"><h2>ساخت نسخه {number(version)}</h2><button onClick={()=>load()}>فرمول تازه</button></div>
        <label>نام فرمول<input maxLength={72} value={name} onChange={e=>rename(e.target.value)}/></label>
        <label>حجم کل به میل<input inputMode="numeric" maxLength={5} value={volume} onChange={e=>resize(e.target.value)}/></label>
        {rows.map((r,i)=><div className="lab-line" key={i}>
          <select aria-label={"ماده "+number(i+1)} value={r.ingredient} onChange={e=>update(i,{ingredient:e.target.value})}>
            <option value="">انتخاب سری</option>
            {ingredients.map(m=><option key={m.id} value={m.id}>{lotName(m)} · {number(m.price)} تومان</option>)}
          </select>
          <input inputMode="decimal" maxLength={6} aria-label={"درصد "+number(i+1)} placeholder="درصد" value={r.percent} onChange={e=>update(i,{percent:e.target.value})}/>
          <button aria-label={"حذف ماده "+number(i+1)} disabled={rows.length===1} onClick={()=>edit(rows.filter((_,j)=>i!==j))}><Trash2 size={17}/></button>
          {blend && <small>{amount(blend.parts[i].ml)}</small>}
        </div>)}
        <div className="stock-filters"><button disabled={rows.length>=32} onClick={()=>edit([...rows,blank()])}>+ افزودن ماده</button></div>
        <div className="stock-event" aria-live="polite"><b>جمع {number(total/100)}٪</b>
          {blend?.total===10000 ? number(blend.cost)+" تومان" : "سری‌های متفاوت با مجموع ۱۰۰٪ و حجم صحیح وارد کن."}
        </div>
        <button className="btn" disabled={busy || !libraryEntry(library,formula,"")} onClick={async()=>{
          if(await save({libraryEntry:formula})) load();
        }}>ثبت نسخه {number(version)}</button>
      </section>
    </div>
  </>;
}

export function Run({run,row,library}) {
  const [printing,show]=useState(false);
  const codes=samples.map(s=>sampleCode([...row.id.slice(4,7)].map(Number),s,run.batch));
  function print() {
    flushSync(()=>show(true));
    try {window.print();} finally {show(false);}
  }
  return <div className="studio-feedback">
    <p>{run.by} · {new Date(run.at).toLocaleDateString("fa-IR")}</p>
    {run.formulas.map((id,i)=>{
      const f=library.formulas.find(f=>f.id===id);
      if(!f) return <p key={id}>کتابخانه را تازه‌سازی کن.</p>;
      const chosen=codes[i]===row.finalCode;
      return <details key={id} open={chosen}>
        <summary>{samples[i]} · {title(f)} {chosen && "· انتخاب نهایی"}</summary>
        <bdi dir="ltr">{codes[i]}</bdi>
        {[2,30].map(ml=>{
          const blend=calculateBlend(f.lines,library.ingredients,ml);
          return <div key={ml}><b>{amount(ml)} · {number(blend.cost)} تومان</b>
            {blend.parts.map(p=><div className="stock-event" key={p.ingredient}>
              <span>{lotName(library.ingredients.find(m=>m.id===p.ingredient))} · {number(p.points/100)}٪</span>{amount(p.ml)}
            </div>)}
          </div>;
        })}
        {chosen && row.reorders?.map(o=><p key={o.code}>سفارش {number(o.code)} · {number(Number(o.qty))} شیشه</p>)}
      </details>;
    })}
    <button className="print-order" onClick={print}><Printer size={16}/>چاپ برچسب نمونه‌ها</button>
    {printing && createPortal(<article id="print-order" dir="ltr">
      {codes.map((code,i)=><div className="sample-label" key={code}><QRCodeSVG value={code} size={84} marginSize={4}/><div><strong>ATRANEH · {samples[i]}</strong><br/>{code}</div></div>)}
    </article>,document.body)}
  </div>;
}
