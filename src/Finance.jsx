import React,{useState} from "react";
import {Wallet,ReceiptText,Landmark,ChartColumn} from "lucide-react";
import {financials,categories,monthOf} from "./financials";
import {number,digits} from "./workshop";
import {connected} from "./navigation";
import ExcelDownload from "./ExcelDownload";
import {Confirm} from "./UI";
import "./finance.css";

const money=n=>n==null?"هزینه ناقص":number(n)+" تومان";
const monthName=key=>["فروردین","اردیبهشت","خرداد","تیر","مرداد","شهریور","مهر","آبان","آذر","دی","بهمن","اسفند"][Number(key.slice(-2))-1]+" "+number(Number(key.slice(0,4)));
const vendor=v=>v.name+(v.id.startsWith("atelier:")?" · فرمول":" · انبار");
const date=at=>new Date(at).toLocaleDateString("fa-IR",{timeZone:"Asia/Tehran"});
const types={expense:"هزینه جاری",supplier:"تسویه تأمین‌کننده",production:"پرداخت تولید"};

function example() {
  const now=Date.now();
  const orders=[],entries=[],ledger=[];
  for(let i=0;i<24;i++) {
    const at=now-i*7*86400000;
    orders.push({code:100+i,created:at,items:[{id:"kit-012",qty:1}],total:450000});
    ledger.push({job:"demo"+i,key:(100+i)+":kit-012",cost:85000+i%4*18000,at});
    entries.push({id:i+1,kind:"expense",amount:60000+i%5*12000,at,label:"ارسال"});
  }
  return financials({orders,entries,ledger,purchases:[{supplier:"شیشه نمونه",unit_cost:24000,delta:30}]});
}

function Entry({balances,busy,post}) {
  const [kind,choose]=useState("expense");
  const [value,set]=useState("");
  const [supplier,select]=useState("");
  const [category,pick]=useState(categories[0]);
  const [note,write]=useState("");
  const amount=Number(digits(value));
  const due=balances.find(s=>s.id===supplier)?.due;
  const valid=/^\d{1,15}$/.test(digits(value)) && amount>0 && amount<=1e14 && (kind!=="supplier" || amount<=due);
  return <section className="stock-pane finance-entry">
    <h2><ReceiptText/> ثبت پرداخت امروز</h2>
    <label>نوع سند<select value={kind} onChange={e=>{choose(e.target.value);set("");}}>
      {Object.entries(types).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    {kind==="expense" && <label>دسته هزینه<select value={category} onChange={e=>pick(e.target.value)}>
      {categories.map(c=><option key={c}>{c}</option>)}</select></label>}
    {kind==="supplier" && <label>تأمین‌کننده<select value={supplier} onChange={e=>select(e.target.value)}>
      <option value="">انتخاب کن</option>{balances.filter(s=>s.due>0).map(s=><option key={s.id} value={s.id}>{vendor(s)}</option>)}</select>
      <small>{due!=null?"مانده "+money(due):"فقط تأمین‌کنندگان دارای مانده"}</small></label>}
    <label>مبلغ (تومان)<input inputMode="numeric" maxLength={15} value={value} onChange={e=>set(e.target.value)}/></label>
    <label>شرح اختیاری<input value={note} maxLength={120} onChange={e=>write(e.target.value)}/></label>
    <p>{kind==="expense"?"خرید مواد و هزینه‌های ثبت‌شده در تولید را اینجا وارد نکن.":kind==="production"?"پرداخت دستمزد یا بسته‌بندی که هزینه‌اش قبلاً در تولید ثبت شده است.":"این ثبت فقط مانده بدهی و جریان نقد را تغییر می‌دهد."}</p>
    {kind==="supplier" && amount>due && <small className="loss">مبلغ از بدهی بیشتر است.</small>}
    <Confirm label="ثبت پرداخت" busy={busy || !valid} onConfirm={async()=>{
      if(await post({kind,amount,supplier,category,note})) {set("");write("");select("");}
    }}>{types[kind]} · {money(amount)} ثبت شود؟ این کار انتقال وجه انجام نمی‌دهد.</Confirm>
  </section>;
}

function HistoricalCost({item,post,busy}) {
  const [value,set]=useState(item.unit?String(item.unit):"");
  const amount=Number(digits(value));
  return <div className="stock-event">
    <label>سفارش {number(item.code)} · <bdi>{item.sku}</bdi> × {number(item.qty)}
      <input inputMode="numeric" placeholder="هزینه هر عدد به تومان" value={value} onChange={e=>set(e.target.value)}/>
    </label>
    <Confirm label={item.unit?"اصلاح هزینه":"ثبت هزینه واحد"} busy={busy || !/^\d+$/.test(digits(value)) || amount<=0 || amount>1e10 || item.unit===amount}
      onConfirm={()=>post({kind:"unitCost",key:item.key,amount})}>
      جمع هزینه {money(amount*item.qty)} در ماه فروش ثبت می‌شود. این سند پرداخت نیست.
    </Confirm>
  </div>;
}

export default function Finance({data,busy,save}) {
  const [demo,setDemo]=useState(false);
  const [selected,select]=useState("");
  const {months,balances,activity,revision,costs,unbatched}=demo?example():connected?data.finance:financials(data);
  const m=months.find(row=>row.month===selected)||months[0];
  const pending=unbatched.filter(i=>i.month===m.month);
  const rows=activity.filter(e=>monthOf(e.at)===m.month);
  const post=input=>save({...input,revision});
  const payable=balances.reduce((s,v)=>s+v.due,0);
  const items=[["دریافت سفارش‌ها",m.sales],["بازپرداخت",-m.refunds],["هزینه مستقیم",-m.direct],["هزینه جاری",-m.expenses]];
  const scale=Math.max(1,...months.flatMap(r=>[Math.abs(r.net),Math.abs(r.flow)]));
  const sheets=[
    {name:"ماهانه",headings:["ماه","وصول","استرداد","هزینه مستقیم","هزینه جاری","سود برآوردی","تسویه","پرداخت تولید","خالص نقد","سفارش با هزینه ناقص"],
      rows:months.map(r=>[monthName(r.month),r.sales,r.refunds,r.direct,r.expenses,r.profit??"ناقص",r.settled,r.productionPaid,r.flow,r.missing.join("، ")])},
    {name:"گردش نقد",headings:["تاریخ","شرح","تومان","ثبت‌کننده"],rows:activity.map(e=>[date(e.at),e.label,e.amount,e.by||"فروشگاه"])},
    {name:"هزینه دستی",headings:["تاریخ ثبت","سفارش و کالا","هزینه واحد","ثبت‌کننده"],rows:costs.map(e=>[date(e.at),e.key,e.amount,e.by])},
    {name:"مانده امروز",headings:["تأمین‌کننده","خرید","تسویه","مانده"],rows:balances.map(v=>[vendor(v),v.billed,v.paid,v.due])}
  ];
  return <div className="atelier finance">
    <div className="finance-tools">
      <select aria-label="ماه گزارش" value={m.month} onChange={e=>select(e.target.value)}>
        {months.map(r=><option key={r.month} value={r.month}>{monthName(r.month)}</option>)}
      </select>
      {!connected && <button onClick={()=>{setDemo(!demo);select("");}}>{demo?"بازگشت به دفتر من":"نمایش مثال"}</button>}
      <ExcelDownload sheets={sheets} filename={demo?"finance-demo":"finance"}>اکسل همه ماه‌ها</ExcelDownload>
    </div>
    {demo && <b>مثال آموزشی · داده‌های ساختگی و فقط خواندنی</b>}
    <div className="finance-cards">
      {[[ChartColumn,"سود برآوردی ماه",m.profit],[Wallet,"خالص جریان نقد ماه",m.flow],[Landmark,"بدهی امروز",payable]].map(([Icon,label,value])=>
        <div className="stock-pane" key={label}><Icon size={21}/>{label}<strong className={value<0?"loss":""}>{money(value)}</strong></div>)}
    </div>
    <div className="stock-columns">
      <section className="stock-pane">
        <h2>سود و زیان · {monthName(m.month)}</h2>
        {items.map(([label,value])=><div className="stock-event" key={label}>{label}<b>{money(value)}</b></div>)}
        {!!m.missing.length && <p className="loss">بهای تمام‌شده سفارش‌های {m.missing.map(number).join("، ")} کامل نیست. سود این ماه محاسبه نشده است.</p>}
        {!!pending.length && <details className="manual-costs">
          <summary>هزینه فروش از موجودی قبلی · {number(pending.length)} قلم</summary>
          {pending.map(item=><HistoricalCost key={item.key+":"+item.unit} {...{item,busy,post}}/>)}
        </details>}
        <small>دریافت‌ها پس از تخفیف و با هزینه ارسال هستند. هزینه عطر آماده بر اساس آخرین سری تولید پیش از فروش و هزینه عطر اختصاصی در ماه ثبت ساخت محاسبه می‌شود.</small>
        <h2>ورودی و خروجی نقد</h2>
        <div className="stock-event">وصول پس از بازپرداخت<b>{money(m.net)}</b></div>
        <div className="stock-event">تسویه تأمین‌کننده<b>{money(m.settled)}</b></div>
        <div className="stock-event">پرداخت تولید<b>{money(m.productionPaid)}</b></div>
        <div className="stock-event">هزینه جاری<b>{money(m.expenses)}</b></div>
      </section>
      {!demo && <Entry {...{balances,busy,post}}/>}
      {demo && <section className="stock-pane"><h2>مقایسه ماه‌ها</h2><p>برای دیدن جزئیات هر ماه، ردیف آن را انتخاب کن. اطلاعات این مثال وارد دفتر مالی نمی‌شود.</p></section>}
    </div>
    <section className="stock-pane">
      <h2>فروش و جریان نقد · شش ماه ثبت‌شده اخیر</h2>
      {months.slice(0,6).map(r=><button className="finance-bar" key={r.month} aria-pressed={r===m} onClick={()=>select(r.month)}>
        <b>{monthName(r.month)}</b>
        <span>فروش {money(r.net)}<i style={{width:Math.abs(r.net)/scale*100+"%"}}/></span>
        <span className={r.flow<0?"loss":""}>نقد {money(r.flow)}<i style={{width:Math.abs(r.flow)/scale*100+"%"}}/></span>
      </button>)}
    </section>
    <section className="stock-pane">
      <h2>مانده تأمین‌کنندگان امروز</h2>
      {!balances.length && <p>هنوز خریدی دریافت نشده است.</p>}
      {balances.map(s=><div key={s.id} className="stock-event"><span>{vendor(s)}<small>خرید {money(s.billed)} · تسویه {money(s.paid)}</small></span><b>{money(s.due)}</b></div>)}
    </section>
    <section className="stock-pane">
      <h2>گردش نقد · {monthName(m.month)}</h2>
      {!rows.length && <p>در این ماه تراکنشی ثبت نشده است.</p>}
      {rows.map((e,i)=><div className="stock-event" key={e.id||"order"+i}><span>{e.label}<small>{date(e.at)} · {e.by||"فروشگاه"}</small></span>
        <b className={e.amount<0?"loss":""}>{money(e.amount)}</b>
        {!demo && e.canReverse && <Confirm label="برگشت سند" busy={busy} onConfirm={()=>post({kind:"reverse",id:e.id})}>
          سند معکوس برای {e.label} با مبلغ {money(-e.amount)} به تاریخ امروز ثبت شود؟</Confirm>}
      </div>)}
    </section>
  </div>;
}
