import React,{useState} from "react";
import {ArrowUpLeft,Boxes,ChevronLeft,ChartNoAxesCombined,FlaskConical,PackageCheck,Wallet,ReceiptText,Truck,ClipboardList} from "lucide-react";
import {overview} from "./overview";
import {stageLabel} from "./fulfillment";
import {stages} from "./briefs";
import {number} from "./workshop";
import {connected} from "./navigation";
import {art} from "./art";
import "./dashboard.css";

const money=value=>number(value)+" تومان";
const date=at=>new Date(at).toLocaleDateString("fa-IR",{month:"short",day:"numeric",timeZone:"Asia/Tehran"});

function example(data,now) {
  const orders=[0,0,1,2,3,4,5,6,8,12].map((ago,i)=>({code:1050-i,created:now-ago*86400000,
    total:[750000,450000,560000,920000,650000,1270000,380000,890000,640000,450000][i],
    items:[{id:"tea-2",qty:1}],stage:i<4?i%3:3,pickup:i===1}));
  return {...data,orders,cases:[{code:1049,stage:3,created:now},{code:1046,stage:0,created:now-86400000}],
    entries:[],ledger:[],purchases:[{supplier:"نمونه",delta:5,unit_cost:95000}],
    batches:[{sku:"tea-2",cost_toman:180000,quantity:1,created:now-20*86400000}]};
}

function Chart({days}) {
  const [index,pick]=useState(6);
  const max=Math.max(1,...days.map(d=>d.receipts));
  const active=days[index];
  return <div className="overview-chart">
    <div aria-live="polite"><span>دریافت روزانه · {active.label}</span><b>{money(active.receipts)}</b></div>
    <div className="overview-week" dir="ltr">{days.map((d,i)=><button key={d.label} aria-pressed={index===i}
      aria-label={(i===6?"امروز · ":"")+d.label+" · "+money(d.receipts)} onClick={()=>pick(i)} onFocus={()=>pick(i)} onMouseEnter={()=>pick(i)}>
      <i style={{height:Math.max(3,d.receipts/max*65)}}/><small dir="rtl">{i===6?"امروز":d.label.split(" ")[0]}</small>
    </button>)}</div>
  </div>;
}

export default function Dashboard({data,open,busy}) {
  const [demo,setDemo]=useState(false);
  const now=Date.now();
  const {month,days,alerts,open:orders,production,cases,review,missing,low,due}=overview(demo?example(data,now):data,now);
  const [showAll,expand]=useState(false);
  const disabled=busy||demo;
  const tasks=[
    ...(data.payments?[{icon:ReceiptText,title:"واریز در انتظار بررسی",count:review,page:"fulfillment"}]:[]),
    {icon:PackageCheck,title:"سفارش در جریان",count:orders.length,page:"fulfillment"},
    {icon:FlaskConical,title:"پرونده در دست طراحی",count:cases.length,page:"perfumer"},
    {icon:ClipboardList,title:"در انتظار ثبت تولید",count:production.jobs.length,page:"perfumer",options:{lab:"production"}},
    {icon:Boxes,title:"هشدار مواد فرمول",count:low,page:"perfumer",options:{lab:"buy"}}
  ];
  return <div className="overview">
    {!connected && <div className="overview-demo"><small>{demo?"مثال آموزشی · فقط خواندنی":"اطلاعات همین مرورگر"}</small>
      <button onClick={()=>{setDemo(!demo);expand(false);}}>{demo?"بازگشت به کارگاه":"نمایش مثال"}</button></div>}
    {connected && (!data.operations || !data.operations.database || data.operations.uploads==="unavailable" ||
      data.operations.recent?.errors>0 || ["failed","stale","unknown"].includes(data.operations.backup?.state)) &&
      <button className="stock-pane overview-row" onClick={()=>open("reports")} disabled={busy}>
        <span>وضعیت فروشگاه نیاز به بررسی دارد</span>مشاهده گزارش<ChevronLeft size={16}/>
      </button>}
    <section className="stock-pane overview-hero">
      <div>
        <span>فروش خالص · {new Date(now).toLocaleDateString("fa-IR",{month:"long",year:"numeric",timeZone:"Asia/Tehran"})}</span>
        <strong>{money(month.net)}</strong>
        <small>دریافت سفارش‌ها با ارسال، پس از کسر بازپرداخت</small>
        <button disabled={disabled} onClick={()=>open("sales")}>تحلیل فروش <ArrowUpLeft size={16}/></button>
      </div>
      <Chart key={String(demo)} days={days}/>
    </section>
    <div className="overview-metrics">
      {[[ChartNoAxesCombined,"سود برآوردی ماه",month.profit],[Wallet,"جریان نقد ماه",month.flow],[Truck,"بدهی به تأمین‌کنندگان",due]].map(([Icon,title,value])=>
        <button className="stock-pane" key={title} disabled={disabled} onClick={()=>open("finance")}>
          <span><Icon size={18}/>{title}<ChevronLeft size={16}/></span>
          <strong className={value<0?"negative":""}>{value==null?number(month.missing.length)+" سفارش با هزینه ناقص":money(value)}</strong>
        </button>)}
    </div>
    <div className="overview-grid">
      <section className="stock-pane">
        <h2>پیگیری کارگاه</h2>
        {tasks.map(({icon:Icon,title,count,page,options})=><button key={title} className="overview-row" disabled={disabled} onClick={()=>open(page,options)}>
          <Icon size={18}/><span>{title}</span><b className={count?"todo":""}>{number(count)}</b><ChevronLeft size={15}/></button>)}
        {missing>0 && <small>مواد لازم برای {number(missing)} نوبت تولید کافی نیست.</small>}
      </section>
      <section className="stock-pane">
        <h2>سفارش‌های باز <button disabled={disabled} onClick={()=>open("fulfillment")}>همه سفارش‌ها <ChevronLeft size={15}/></button></h2>
        {!orders.length && <p>سفارشی در انتظار آماده‌سازی یا تحویل نیست.</p>}
        {orders.slice(0,4).map(o=><button className="overview-row" key={o.code} data-order={o.code} disabled={disabled} onClick={()=>open("fulfillment",{code:o.code})}>
          <span>سفارش {number(o.code)}<small>{date(o.created)} · {stageLabel(o)}</small></span><b>{money(o.total)}</b><ChevronLeft size={15}/></button>)}
      </section>
      <section className="stock-pane">
        <h2>موجودی کم · {number(alerts.length)} {alerts.length>4 && <button onClick={()=>expand(!showAll)}>{showAll?"کمتر":"نمایش همه"}</button>}</h2>
        {!alerts.length && <p>موجودی محصولات و مواد انبار بالاتر از حد هشدار است.</p>}
        {alerts.slice(0,showAll?undefined:4).map(item=><button key={item.sku} className="overview-row" disabled={disabled} onClick={()=>open(item.tab,{sku:item.sku})}>
          <img src={art(item.image)} alt=""/><span>{item.name}<small>{item.size||item.unit} · حد هشدار {number(item.threshold)}</small></span>
          <b className={!item.available?"negative":""}>{item.available?number(item.available)+" باقی‌مانده":"ناموجود"}</b><ChevronLeft size={15}/></button>)}
      </section>
      <section className="stock-pane">
        <h2>میز عطرساز <button disabled={disabled} onClick={()=>open("perfumer")}>همه پرونده‌ها <ChevronLeft size={15}/></button></h2>
        {!cases.length && <p>پرونده‌ای برای بررسی یا بازطراحی وجود ندارد.</p>}
        {cases.slice(0,4).map(c=><button className="overview-row" key={c.code+":"+c.id} disabled={disabled} onClick={()=>open("perfumer",{caseKey:c.code+":"+c.id})}>
          <span>سفارش {number(c.code)}<small>{c.name||date(c.created)}</small></span><b>{stages[c.stage]}</b><ChevronLeft size={15}/></button>)}
      </section>
    </div>
  </div>;
}
