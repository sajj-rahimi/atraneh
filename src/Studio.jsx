import Procurement from "./Procurement";
import Production from "./FormulaProduction";
import { activateSample } from "./Bespoke";
import React, {useState} from "react";
import {fields,stages,guestView} from "./briefs";
import {number,workshop} from "./workshop";
import {FormulaLab,Run,title} from "./FormulaLab";
import {samples,validSet,sampleCode} from "./formulas";
import {connected,href,manualCheckout} from "./navigation";
import {ordersApi} from "./orders";

function Case({row,busy,save,library}) {
  const [notes,edit] = useState(row.notes);
  const answers = fields.filter(f=>row.answers[f.id]);
  const [ids,assign]=useState(row.draft || row.runs?.at(-1)?.formulas || ["","",""]);
  const needsSet=manualCheckout || row.runs?.length || ids.some(Boolean);
  const change = stage=>save({code:row.code,id:row.id,revision:row.revision,stage,notes,
    ...((stage===1 || (row.stage!==2 && needsSet)) && {formulas:ids})});
  return <section className="stock-pane studio-case">
    <h2>{row.name} · {number(row.code)}</h2>
    <p>{stages[row.stage]} · {new Date(row.created).toLocaleDateString("fa-IR")}</p>
    <FeedbackList row={row}/>
    <h3>سلیقه مشتری</h3>
    {!answers.length && <p>پاسخی برای این سفارش به اشتراک گذاشته نشده است.</p>}
    {answers.map(f=><div className="stock-event" key={f.id}><span>{f.label}</span><b>{row.answers[f.id]}</b></div>)}
    <h3>یادداشت خصوصی عطرساز</h3>
    <textarea aria-label="یادداشت خصوصی عطرساز" maxLength={1500} value={notes} readOnly={row.stage===4}
      onChange={e=>edit(e.target.value)} placeholder="جزئیات نمونه‌های A، B و C و تغییرات هر نسخه"/>
    <small>{connected?"فقط در پنل عطرساز و مدیر نمایش داده می‌شود.":"نسخه تمرینی است. فرمول واقعی یا اطلاعات خصوصی وارد نکن."}{row.by && " آخرین ویرایش توسط "+row.by}</small>
    {row.stage!==2 && row.stage!==4 && <div className="assignment">
      <h3>نسخه هر نمونه</h3>
      <small>سه نسخه متفاوت انتخاب کن. با اعلام آمادگی، نسخه‌ها ثابت می‌شوند.{!manualCheckout && !row.runs?.length && " در حالت تمرینی می‌توانی هر سه را خالی بگذاری."}</small>
      {samples.map((s,i)=><label key={s}>نمونه {s}
        <select value={ids[i]} onChange={e=>assign(ids.map((v,j)=>i===j?e.target.value:v))}>
          <option value="">انتخاب نسخه</option>
          {library.formulas.map(f=><option key={f.id} disabled={ids.includes(f.id) && ids[i]!==f.id} value={f.id}>{title(f)}</option>)}
        </select>
      </label>)}
    </div>}
    {!!row.runs?.length && <p>برای کسر مواد مصرفی، ساخت هر سری را در «تولید و سود» تأیید کن.</p>}
    {row.runs?.slice().reverse().map(run=><Run key={run.batch} run={run} row={row} library={library}/>)}
    {row.stage!==4 && <div className="stock-filters">
      {row.stage!==2 && <button disabled={busy} onClick={()=>change(1)}>ثبت طرح</button>}
      <button disabled={busy || (row.stage!==2 && !!needsSet && !validSet(ids,library.formulas))} className="btn" onClick={()=>change(2)}>{row.stage===2?"ذخیره یادداشت":"نمونه‌ها آماده‌اند"}</button>
    </div>}
  </section>;
}

function FeedbackList({row}) {
  return row.feedback.map((feedback,i)=><div key={i} className="studio-feedback">
    <b>{feedback.revise?"درخواست تغییر":"انتخاب نهایی"} · نمونه {feedback.sample} · {number(feedback.score)} از ۵</b>
    {feedback.code && <div><bdi dir="ltr">{feedback.code}</bdi></div>}
    <p>{feedback.message}</p>
  </div>);
}

export default function Studio({data,cases,busy,save,library,initial}) {
  const [lab,toggle]=useState(initial?.lab||false);
  const [key,select] = useState(initial?.caseKey||"");
  const [filter,choose] = useState("");
  const list = cases.filter(row=>!filter || String(row.stage)===filter);
  const keyOf = row=>row.code+":"+row.id;
  const active = list.find(row=>keyOf(row)===key)||list[0];
  return <>
  <div className="stock-filters lab-toggle">
    <button aria-pressed={!lab} onClick={()=>toggle(false)}>پرونده‌ها</button>
    <button disabled={busy} aria-pressed={lab==="production"} onClick={async()=>{
      if(!connected || await save({refreshProduction:true})) toggle("production");
    }}>تولید و سود</button>
    <button disabled={busy} aria-pressed={lab==="buy"} onClick={async()=>{
      if(!connected || await save({refreshProduction:true})) toggle("buy");
    }}>خرید مواد</button>
    <button aria-pressed={lab===true} onClick={()=>toggle(true)}>کتابخانه فرمول‌ها</button>
  </div>
  {lab==="buy" && <Procurement data={data} busy={busy} save={save}/>}
  {lab==="production" && <Production data={data} busy={busy} save={save}/>}
  <div hidden={lab!==true}><FormulaLab library={library} busy={busy} save={save}/></div>
  <div hidden={lab}><div className="stock-columns customer-columns">
    <div className="stock-pane stock-list">
      <h2>میز عطرساز · {number(list.length)}</h2>
      <select aria-label="وضعیت طراحی" value={filter} onChange={e=>choose(e.target.value)}>
        <option value="">همه مراحل</option>
        {stages.map((stage,i)=><option key={i} value={i}>{stage}</option>)}
      </select>
      {!list.length && <p>در این بخش سفارشی نیست. پس از ثبت نهایی سفارش پک، پرونده اینجا نمایش داده می‌شود.</p>}
      {!connected && !cases.length && <a className="btn" href={href("/quiz")}>شروع سفارش تمرینی</a>}
      {!connected && !cases.length && <button disabled={busy} className="stock-row" onClick={()=>save({demoCase:true})}>ساخت پرونده تمرینی</button>}
      {list.map(row=><button disabled={busy} key={keyOf(row)} className="stock-row" aria-pressed={row===active}
        onClick={()=>select(keyOf(row))}><span>{row.name}<small>{stages[row.stage]}</small></span><b>{number(row.code)}</b></button>)}
    </div>
    {active && <Case library={library} key={keyOf(active)+":"+active.revision} row={active} busy={busy} save={save}/>}
  </div></div></>;
}

export function SampleFeedback({initial,item}) {
  const [row,setRow] = useState(guestView(initial));
  const [busy,setBusy] = useState(false);
  const [error,warn] = useState("");
  const [revise,change] = useState(false);
  async function send(e) {
    e.preventDefault();
    setBusy(true);
    const form = new FormData(e.currentTarget);
    const input = {code:row.code,id:row.id,revision:row.revision,revise,sample:form.get("sample"),
      score:Number(form.get("score")),message:form.get("message").trim()};
    try {
      const updated = connected ? await ordersApi("my-samples",input) :
        guestView((await workshop("","my-samples",input)).cases.find(c=>c.code===row.code && c.id===row.id));
      setRow(updated);
      if (!revise) {
        activateSample(item.profile,input.sample,updated.batch);
      }
      warn("");
    } catch { warn("ثبت انجام نشد. وضعیت سفارش را تازه‌سازی کن و برای تغییر، توضیح بنویس."); }
    finally { setBusy(false); }
  }
  return <section className="sample-reply">
    <b>{item.name} · {stages[row.stage]}</b>
    <FeedbackList row={row}/>
    {row.stage===4 && <a className="cart-text" href={href("/passport")} onClick={()=>activateSample(item.profile,row.feedback.at(-1).sample,row.batch)}>مشاهده شناسنامه عطر</a>}
    {row.stage===2 && <form onSubmit={send}>
      <label>نمونه دلخواه<select name="sample">{samples.map(s=><option key={s} value={s}>{row.batch ? sampleCode(item.profile,s,row.batch):s}</option>)}</select></label>
      <label>امتیاز از پنج<select name="score" required defaultValue=""><option value="">انتخاب امتیاز</option>{[1,2,3,4,5].map(n=><option key={n} value={n}>{number(n)}</option>)}</select></label>
      <label><input type="checkbox" checked={revise} onChange={e=>change(e.target.checked)}/> می‌خواهم رایحه تغییر کند</label>
      <textarea name="message" aria-label="بازخورد برای عطرساز" maxLength={600} required={revise} placeholder="بازخورد برای عطرساز و مدیر"/>
      {error && <p role="alert">{error}</p>}
      <button className="btn" disabled={busy}>{revise?"ارسال درخواست تغییر":"انتخاب نهایی و ثبت در شناسنامه"}</button>
    </form>}
  </section>;
}
