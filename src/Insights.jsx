import React, { useState } from "react";
import { ChartColumn, Search, Users, ArrowUpLeft } from "lucide-react";
import { connected } from "./navigation";
import { digits, number } from "./workshop";
import { dateLabel, profilesFor, salesReport, salesSheets } from "./sales";
import { stageLabel } from "./fulfillment";
import { stockItems } from "./stock";
import ExcelDownload from "./ExcelDownload";

const money = amount => number(amount) + " تومان";

// Kept separate from checkout, inventory and fulfillment.
function exampleOrders() {
  const now = Date.now();
  return [0,1,2,4,6,7,10,11,13,16,18,20,22,24,27,29,41,65].map((age,i)=>{
    const item = stockItems[(i*5)%12];
    const qty = i%4===0 ? 2 : 1;
    const gross = item.price*qty;
    const fee = i%3 ? 65000 : 0;
    const discount = i%4 ? 0 : gross/10;
    return {customer:101+i%7,code:9018-i,created:now-age*86400000,items:[{...item,id:item.sku,qty}],
      stage:i===4 || i===10 ? -1 : Math.min(i,3), total:gross+fee-discount,fee,discount,
      delivery:fee?"ارسال با پست":"تحویل حضوری",coupon:discount?"DEMO10":undefined,pickup:!fee};
  });
}

function Sales({orders,example}) {
  const [days, range] = useState(30);
  const r = salesReport(orders,days);
  const max = Math.max(1,...r.trend.map(t=>t.net));
  const [selected, select] = useState(null);
  const point = r.trend[selected] || r.trend.at(-1);
  return <>
    <div className="stock-preview">
      <div className="stock-filters">
        {[7,30,90,0].map(n=><button key={n} aria-pressed={days===n} onClick={()=>{range(n);select(null);}}>{n?number(n)+" روز":"همه"}</button>)}
      </div>
      <ExcelDownload sheets={salesSheets(r)} disabled={!r.period.length} filename={(example?"example-":"")+"sales-"+(days||"all")}>اکسل فروش</ExcelDownload>
    </div>
    <div className="insight-cards">
      {[
        ["فروش خالص",number(r.net),"تومان، بدون هزینه ارسال"],
        ["سفارش‌ها",number(r.count),number(r.delivered)+" تحویل‌شده · "+number(r.cancelled)+" لغوشده خارج از جمع"],
        ["میانگین خرید",number(r.average),"تومان برای هر سفارش"],
        ["مشتریان",number(r.customers.length),number(r.repeat)+" مهمان با چند خرید در بازه"],
      ].map(([title,value,caption])=><div className="stock-pane" key={title}><span>{title}</span><strong>{value}</strong><small>{caption}</small></div>)}
    </div>
    <div className="stock-columns sales-chart">
      <section className="stock-pane">
        <h2>روند فروش خالص</h2>
        <p aria-live="polite">{point.label} · {money(point.net)} · {number(point.count)} سفارش</p>
        <div className="sales-bars" dir="ltr">
          {r.trend.map((t,i)=><button key={i} aria-label={t.label+" · "+money(t.net)} aria-pressed={point===t}
            onClick={()=>select(i)} onFocus={()=>select(i)}><span style={{height:Math.max(2,t.net/max*100)+"%"}}/></button>)}
        </div>
        <div className="stock-preview" dir="ltr"><small>{r.trend[0].label}</small><small>{r.trend.at(-1).label}</small></div>
      </section>
      <section className="stock-pane">
        <h2>جزئیات مبلغ</h2>
        {[["پیش از تخفیف",r.gross],["تخفیف‌ها",r.discounts],["فروش خالص",r.net],["ارسال",r.shipping],["جمع با ارسال",r.net+r.shipping]].map(([label,value])=>
          <div className="stock-event" key={label}><span>{label}</span><b>{money(value)}</b></div>)}
      </section>
    </div>
    <section className="stock-pane">
      <h2>پرفروش‌ترین محصولات</h2>
      <p>به ترتیب تعداد · مبلغ پیش از تخفیف</p>
      {!r.count && <p>در این بازه فروش ثبت نشده است.</p>}
      {r.products.map(p=><div className="stock-event" key={p.id}>
        <b>{p.name} · {p.size}</b><span>{number(p.units)} عدد · {money(p.gross)}</span>
      </div>)}
    </section>
    <small>مبنای گزارش، تاریخ ثبت سفارش به وقت تهران است. سفارش‌های لغوشده در فروش محاسبه نمی‌شوند.</small>
  </>;
}

function Customers({orders,openOrder,example}) {
  const [query,search] = useState("");
  const [id,choose] = useState(null);
  const [repeat,filter] = useState(false);
  const visible = profilesFor(orders).filter(c=>(!repeat || c.count>1) &&
    [c.id,...c.history.flatMap(o=>[o.code,...o.items.map(item=>item.name)])].join(" ").includes(digits(query.trim())));
  const current = visible.find(c=>c.id===id) || visible[0];
  return <>
    <p>هر پروفایل مربوط به یک مرورگر مهمان است. تغییر مرورگر یا پاک کردن کوکی می‌تواند پروفایل تازه‌ای بسازد.</p>
    <div className="stock-columns customer-columns">
      <section className="stock-pane stock-list">
        <label className="stock-search"><Search size={18}/><input type="search" value={query} onChange={e=>search(e.target.value)} placeholder="شماره مهمان، سفارش یا نام عطر" aria-label="جستجوی مشتری"/></label>
        <div className="stock-filters">
          <button aria-pressed={!repeat} onClick={()=>filter(false)}>همه</button>
          <button aria-pressed={repeat} onClick={()=>filter(true)}>چند خرید</button>
        </div>
        {!visible.length && <p>مشتری پیدا نشد.</p>}
        {visible.map(c=><button className="stock-row" key={c.id} aria-pressed={current===c} onClick={()=>choose(c.id)}>
          <span>مهمان {number(c.id)}<small>{number(c.count)} خرید</small></span>
          <b>{money(c.net)}</b>
        </button>)}
      </section>
      {current && <section className="stock-pane customer-profile">
        <div className="stock-preview"><h2>مهمان {number(current.id)}</h2><b>{money(current.net)}</b></div>
        <small>جمع خرید بدون ارسال و سفارش‌های لغوشده</small>
        {current.products.length>0 && <><h3>رایحه‌های خریداری‌شده</h3>
          {current.products.map(item=><div className="stock-event" key={item.id}>{item.name} · {item.size}<b>{number(item.units)} عدد</b></div>)}</>}
        <h3>تاریخچه سفارش‌ها</h3>
        {current.history.map(order=><details key={order.code}>
          <summary>سفارش {number(order.code)} · {dateLabel(order.created)} · {stageLabel(order)}</summary>
          {order.items.map((item,i)=><p key={i}>{item.name} · {item.size} × {number(item.qty)}</p>)}
          {order.coupon && <p>تخفیف {order.coupon} · {money(order.discount)}</p>}
          <p>{order.delivery} · {money(order.fee||0)}</p>
          <b>مبلغ سفارش {money(order.total)}</b>
          {!example && <button className="btn" onClick={()=>openOrder(order.code)}>مشاهده سفارش <ArrowUpLeft size={15}/></button>}
        </details>)}
      </section>}
    </div>
  </>;
}

export default function Insights({orders,customers,openOrder}) {
  const [sample] = useState(exampleOrders);
  const [example,toggle] = useState(!connected && !orders.length);
  return <div className="insights">
    <div className="stock-preview">
      <h2>{customers?<><Users size={21}/> پروفایل مشتریان</>:<><ChartColumn size={21}/> تحلیل فروش</>}</h2>
      {!connected && <div className="stock-filters">
        <button aria-pressed={!example} onClick={()=>toggle(false)}>سفارش‌های این مرورگر</button>
        <button aria-pressed={example} onClick={()=>toggle(true)}>مثال آموزشی</button>
      </div>}
    </div>
    {example && <p className="example-note">داده‌های ساختگی برای آشنایی با گزارش‌ها · موجودی و سفارش‌های شما تغییر نمی‌کنند.</p>}
    {!example && !orders.length ? <p className="stock-pane">هنوز سفارشی ثبت نشده است.</p> :
      customers ? <Customers orders={example?sample:orders} {...{example,openOrder}}/> : <Sales orders={example?sample:orders} example={example}/>}
  </div>;
}
