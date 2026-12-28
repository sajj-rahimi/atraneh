import { activateSample } from "./Bespoke";
import React, {useState} from "react";
import {fields,stages} from "./briefs";
import {number,workshop} from "./workshop";
import {connected,href} from "./navigation";
import {ordersApi} from "./orders";

function Case({row,busy,save}) {
  const [notes,edit] = useState(row.notes);
  const answers = fields.filter(f=>row.answers[f.id]);
  const change = stage=>save({code:row.code,id:row.id,revision:row.revision,stage,notes});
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
    {row.stage!==4 && <div className="stock-filters">
      {row.stage!==2 && <button disabled={busy} onClick={()=>change(1)}>ثبت طرح</button>}
      <button disabled={busy} className="btn" onClick={()=>change(2)}>{row.stage===2?"ذخیره یادداشت":"نمونه‌ها آماده‌اند"}</button>
    </div>}
  </section>;
}

function FeedbackList({row}) {
  return row.feedback.map((feedback,i)=><div key={i} className="studio-feedback">
    <b>{feedback.revise?"درخواست تغییر":"انتخاب نهایی"} · نمونه {feedback.sample} · {number(feedback.score)} از ۵</b>
    <p>{feedback.message}</p>
  </div>);
}

export default function Studio({cases,busy,save}) {
  const [key,select] = useState("");
  const [filter,choose] = useState("");
  const list = cases.filter(row=>!filter || String(row.stage)===filter);
  const keyOf = row=>row.code+":"+row.id;
  const active = list.find(row=>keyOf(row)===key)||list[0];
  return <div className="stock-columns customer-columns">
    <div className="stock-pane stock-list">
      <h2>میز عطرساز · {number(list.length)}</h2>
      <select aria-label="وضعیت طراحی" value={filter} onChange={e=>choose(e.target.value)}>
        <option value="">همه مراحل</option>
        {stages.map((stage,i)=><option key={i} value={i}>{stage}</option>)}
      </select>
      {!list.length && <p>در این بخش سفارشی نیست. پس از ثبت نهایی سفارش پک، پرونده اینجا نمایش داده می‌شود.</p>}
      {!connected && !cases.length && <a className="btn" href={href("/quiz")}>شروع سفارش تمرینی</a>}
      {list.map(row=><button disabled={busy} key={keyOf(row)} className="stock-row" aria-pressed={row===active}
        onClick={()=>select(keyOf(row))}><span>{row.name}<small>{stages[row.stage]}</small></span><b>{number(row.code)}</b></button>)}
    </div>
    {active && <Case key={keyOf(active)+":"+active.revision} row={active} busy={busy} save={save}/>}
  </div>;
}

export function SampleFeedback({initial,item}) {
  const [row,setRow] = useState(initial);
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
        (await workshop("","my-samples",input)).cases.find(c=>c.code===row.code && c.id===row.id);
      setRow(updated);
      if (!revise) {
        activateSample(item.profile,input.sample);
      }
      warn("");
    } catch { warn("ثبت انجام نشد. وضعیت سفارش را تازه‌سازی کن و برای تغییر، توضیح بنویس."); }
    finally { setBusy(false); }
  }
  return <section className="sample-reply">
    <b>{item.name} · {stages[row.stage]}</b>
    <FeedbackList row={row}/>
    {row.stage===4 && <a className="cart-text" href={href("/passport")} onClick={()=>activateSample(item.profile,row.feedback.at(-1).sample)}>مشاهده شناسنامه عطر</a>}
    {row.stage===2 && <form onSubmit={send}>
      <label>نمونه دلخواه<select name="sample">{["A","B","C"].map(s=><option key={s}>{s}</option>)}</select></label>
      <label>امتیاز از پنج<select name="score" required defaultValue=""><option value="">انتخاب امتیاز</option>{[1,2,3,4,5].map(n=><option key={n} value={n}>{number(n)}</option>)}</select></label>
      <label><input type="checkbox" checked={revise} onChange={e=>change(e.target.checked)}/> می‌خواهم رایحه تغییر کند</label>
      <textarea name="message" aria-label="بازخورد برای عطرساز" maxLength={600} required={revise} placeholder="بازخورد برای عطرساز و مدیر"/>
      {error && <p role="alert">{error}</p>}
      <button className="btn" disabled={busy}>{revise?"ارسال درخواست تغییر":"انتخاب نهایی و ثبت در شناسنامه"}</button>
    </form>}
  </section>;
}
