import React,{useState} from "react";
import {Confirm} from "./UI";
import {connected} from "./navigation";
import {digits,number} from "./workshop";
import {productionView,scale} from "./atelierLedger";
import {Boxes,FlaskConical,ChartNoAxesCombined} from "lucide-react";

const ml=n=>(n/scale).toLocaleString("fa-IR",{maximumFractionDigits:4})+" میل";
const money=n=>number(n)+" تومان";
const integer=value=>/^\d{1,10}$/.test(digits(value))?Number(digits(value)):NaN;
const label=j=>j.revision?"پک سه‌تایی · نوبت "+number(j.revision):"شیشه ۳۰ میل · "+j.id.split("-")[3];
const lotName=l=>l.name+" · "+l.lot;

function Receipt({lot,post,busy}) {
  const [value,set]=useState("");
  const raw=digits(value).replace("٫",".");
  const units=/^\d{1,7}(\.\d{1,4})?$/.test(raw)?Math.round(Number(raw)*scale):0;
  return <div className="lot-row">
    <div><b>{lotName(lot)}</b><small>{money(lot.price)} برای هر میل</small></div>
    <strong>{ml(lot.units)}</strong>
    <input aria-label={"ورود به میل "+lotName(lot)} placeholder="مقدار به میل" inputMode="decimal" value={value} onChange={e=>set(e.target.value)}/>
    <Confirm label="ثبت ورود" busy={busy || !units || units>1e6*scale} onConfirm={async()=>{
      if(await post({kind:"receive",id:lot.id,units})) set("");
    }}>{ml(units)} به موجودی {lotName(lot)} اضافه می‌شود.</Confirm>
  </div>;
}

function Job({job,lots,busy,post}) {
  const [work,setWork]=useState("0");
  const [pack,setPack]=useState("0");
  const labor=integer(work),packaging=integer(pack);
  const valid=[labor,packaging].every(n=>n<=1e9);
  const cost=job.materials+labor+packaging;
  return <section className="stock-pane">
    <h3>سفارش {number(job.code)} · {label(job)} × {number(job.qty)}</h3>
    <small>سری <bdi>{job.batch}</bdi></small>
    {job.parts.map(p=>{
      const lot=lots.find(l=>l.id===p.id);
      const balance=lot.units+p.units;
      return <div className="stock-event" key={p.id}><span>{lotName(lot)} · {ml(-p.units)}</span>
        {balance<0?<strong className="loss">کسری {ml(-balance)}</strong>:<span>مانده {ml(balance)}</span>}</div>;
    })}
    <div className="cost-inputs">
      <label>دستمزد کل (تومان)<input inputMode="numeric" value={work} onChange={e=>setWork(e.target.value)}/></label>
      <label>بسته‌بندی کل (تومان)<input inputMode="numeric" value={pack} onChange={e=>setPack(e.target.value)}/></label>
    </div>
    <p>مواد {money(job.materials)} · فروش {money(job.revenue)}</p>
    {valid && <b>هزینه کل {money(cost)} · سود {money(job.revenue-cost)}</b>}
    {job.revision>1 && <small>فروش فقط در نوبت اول محاسبه می‌شود.</small>}
    {job.shortage?<p className="loss">ابتدا کسری مواد را در انبار ثبت و تأمین کن.</p>:
      <Confirm label="تأیید تولید و کسر مواد" busy={busy || !valid}
        onConfirm={()=>post({kind:"produce",job:job.job,labor,packaging})}>
        مواد سری {job.batch} از انبار کسر و هزینه {valid && money(cost)} ثبت می‌شود. این ثبت برگشت‌پذیر نیست.
      </Confirm>}
  </section>;
}

export default function Production({data,busy,save}) {
  const {lots,jobs,history,revision,plan}=connected?data.production:productionView(data.library,data.cases,data.orders,data.ledger);
  const post=input=>save({movement:{...input,revision}});
  const sum=field=>history.reduce((s,e)=>s+(e[field]||0),0);
  const revenue=sum("revenue"),cost=sum("cost"),profit=revenue-cost;
  return <div className="atelier">
    <section className="stock-pane">
      <h2><ChartNoAxesCombined/> عملکرد تولید ثبت‌شده</h2>
      <div className="cost-summary">
        {[["فروش پس از تخفیف",revenue],["هزینه مستقیم",cost],["سود ناخالص",profit]].map(([name,value])=>
          <div key={name}>{name}<strong className={value<0?"loss":""}>{money(value)}</strong></div>)}
      </div>
      <small>مواد {money(sum("materials"))} · دستمزد {money(sum("labor"))} · بسته‌بندی {money(sum("packaging"))}</small>
      <p>فقط تولیدهای تأییدشده، بدون ارسال و سربار. پس از لغو یا بازپرداخت، هزینه ساخت باقی می‌ماند.</p>
    </section>
    {plan.some(l=>l.low) && <p className="stock-pane" role="status">هشدار موجودی برای {number(plan.filter(l=>l.low).length)} سری ماده اولیه. جزئیات را در «خرید مواد» ببین.</p>}
    <div className="stock-columns">
      <div className="job-list">
        <h2><FlaskConical/> در انتظار ثبت ساخت · {number(jobs.length)}</h2>
        {!jobs.length && <p>با آماده شدن نمونه‌های دارای فرمول یا خرید شیشه از شناسنامه، سفارش اینجا می‌آید.</p>}
        {jobs.map(job=><Job key={job.job} {...{job,lots,busy,post}}/>)}
      </div>
      <section className="stock-pane">
        <h2><Boxes/> انبار مواد فرمول</h2>
        <p>موجودی اولیه را اینجا ثبت کن. تحویل سفارش خرید را فقط در «خرید مواد» ثبت کن. برای سری یا قیمت جدید از کتابخانه استفاده کن.</p>
        {lots.map(lot=><Receipt key={lot.id} {...{lot,post,busy}}/>)}
      </section>
    </div>
    <section className="stock-pane">
      <h2>گردش مواد</h2>
      {!history.length && <p>هنوز ورودی یا مصرفی ثبت نشده است.</p>}
      {history.map((e,i)=><details key={revision-i}><summary>
        {e.job?"سفارش "+number(e.code)+" · "+label(e)+" · سود "+money(e.revenue-e.cost):"ورود "+lotName(lots.find(l=>l.id===e.parts[0].id))+" · "+ml(e.parts[0].units)}
        {e.po && " · خرید "+number(e.po)}<small>{e.by} · {new Date(e.at).toLocaleString("fa-IR")}</small>
      </summary>
        {e.job && <p>{e.batch} · فروش {money(e.revenue)} · مواد {money(e.materials)} · دستمزد {money(e.labor)} · بسته‌بندی {money(e.packaging)}</p>}
        {e.parts.map(p=><div key={p.id} className="stock-event">{lotName(lots.find(l=>l.id===p.id))}<bdi>{ml(p.units)}</bdi></div>)}
      </details>)}
    </section>
  </div>;
}
