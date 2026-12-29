import {ShopContext} from "./ShopInfo";
import {draft} from "./Service";
import {eligible} from "./service";
import {kitDetails} from "./briefs";
import { Transfer, PrintOrder, paymentLabels } from "./Payments";
import { shippingFee } from "./shipping";
import { manualCheckout } from "./navigation";
import { accountInfo } from "./membership";
import { fields, latinDigits } from "./address";
import { SampleFeedback } from "./Studio";
import { discountFor, validCode } from "./discounts";
import { readOrders, reserve, practice, digits } from "./workshop";
import { stageLabel } from "./fulfillment";
import { connected, href, navigate } from "./navigation";
import { ordersApi } from "./orders";
import { local, session } from "./store";
import React, { useState } from "react";
import {
  ArrowLeft,
  CreditCard,
  CircleAlert,
  Check,
  Minus,
  Plus,
  ShoppingBag,
  Store,
  Trash2,
  Truck,
} from "lucide-react";
import { art } from "./art";
import "./Cart.css";

const number = (value) => value.toLocaleString("fa-IR");
const money = (value) => number(value) + " تومان";
const baseMethods = [
  {
    label: "ارسال با پست",
    icon: Truck,
    detail: "۳ تا ۵ روز کاری پس از آماده‌سازی",
    fee: 65000,
  },
  {
    label: "تحویل حضوری",
    icon: Store,
    detail: "دریافت از کارگاه پس از هماهنگی",
    fee: 0,
  },
];
const stages = ["سبد", "تحویل", "پرداخت", "رسید"];



function imageKey({ imageId, image, id }) {
  const value = imageId || image || "";
  if (value.startsWith("data:")) {
    return (
      Object.keys(window.atrImages || {}).find(
        (key) => window.atrImages[key] === value,
      ) || "kit"
    );
  }
  return (
    value
      .split("/")
      .pop()
      .replace(/\.webp$/, "") || String(id).split("-")[0]
  );
}

function OrderPath({order}) {
  if(order.stage===-1||order.payment&&order.payment!=="paid") return null;
  const labels=["ثبت سفارش","آماده‌سازی",order.pickup?"آماده دریافت":"ارسال","تحویل"];
  return <ol className="order-path" aria-label="مراحل سفارش">{labels.map((label,i)=>{
    const at=i?order.events?.find(e=>e.stage===i)?.at:order.created;
    return <li key={i} className={i<=(order.stage??0)?"done":""} aria-current={i===(order.stage??0)?"step":undefined}>
      {label}{at&&<time dateTime={new Date(at).toISOString()}>{new Date(at).toLocaleDateString("fa-IR",{day:"numeric",month:"short"})}</time>}
    </li>;
  })}</ol>;
}

function SummaryLines({items}) {
  return <section className="order-review" aria-label="اقلام سفارش">
    {items.map(item=><div key={item.id}><span>{item.name} · {item.size} × {number(item.qty)}
      {kitDetails(item.id)&&<small className="kit-detail">{kitDetails(item.id)}</small>}</span>
      <b>{money(item.price*item.qty)}</b></div>)}
  </section>;
}

function Fulfillment({ order }) {
  return <div className="fulfillment">
    <span role="status">{stageLabel(order)}</span>
    {order.tracking && <span>کد رهگیری پستی <bdi dir="ltr">{order.tracking}</bdi></span>}
  </div>;
}

function Receipts({ page, id, setCart }) {
  const [cases,setCases] = useState(()=>connected ? [] : practice().cases);
  const [orders, setOrders] = useState(() => connected ? null : readOrders());
  const [error, setError] = useState("");
  React.useEffect(() => {
    if (connected && page==="orders") ordersApi("my-samples").then(setCases).catch(err=>setError(err.message));
    if (connected) ordersApi("orders").then(setOrders).catch(err => setError(err.message));
  }, []);
  if (!orders) return (
    <section className="wrap cart-end">
      {error ? <><p role="alert">{error}</p><button className="btn" onClick={() => location.reload()}>تلاش دوباره</button></>
        : <p role="status">در حال دریافت سفارش‌ها…</p>}
    </section>
  );
  if (page === "success") return <Confirmation id={id} orders={orders} />;
  return <><p role="alert" hidden={!error}>{error}</p><Orders orders={orders} cases={cases} setCart={setCart} /></>;
}

function Orders({ setCart, orders, cases }) {
  const [query,setQuery]=useState("");
  const [status,setStatus]=useState("");
  const term=digits(query.trim()).replace(/[٬,]/g,"").toLowerCase();
  const visible=orders.filter(order=>(!status||stageLabel(order)===status) &&
    [order.code,order.tracking||"",...order.items.map(i=>i.name)].some(v=>digits(String(v)).toLowerCase().includes(term)));
  function reorder(items) {
    setCart((prev) => {
      const merged = new Map(prev.map((item) => [item.id, item]));
      for (const item of items) {
        const existing = merged.get(item.id);
        merged.set(
          item.id,
          existing ? { ...existing, qty: Math.min(99,existing.qty + item.qty) } : item,
        );
      }
      return Array.from(merged.values());
    });
    navigate("/cart");
  }
  if (!orders.length)
    return (
      <section className="wrap cart-end">
        <ShoppingBag size={46} />
        <h1>هنوز سفارشی ثبت نکرده‌اید</h1>
        {connected && <a className="cart-text" href={href("/account")}>ورود یا بررسی حساب کاربری</a>}
        <a href={href("/shop")} className="btn">
          مشاهده عطرها <ArrowLeft size={18} />
        </a>
      </section>
    );
  return (
    <section className="wrap cart-page cart-orders">
      <h1>سفارش‌های من</h1>
      <p>{connected ? "سفارش‌های حساب یا خریدهای مهمان این مرورگر" : "فقط سفارش‌های آزمایشی همین مرورگر نمایش داده می‌شوند."}</p>
      <div className="history-tools panel">
        <label>جست‌وجو در سفارش‌ها<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="نام عطر، شماره سفارش یا رهگیری"/></label>
        <label>وضعیت سفارش<select value={status} onChange={e=>setStatus(e.target.value)}>
          <option value="">همه وضعیت‌ها</option>
          {[...new Set(orders.map(stageLabel))].map(s=><option key={s}>{s}</option>)}
        </select></label>
        <span role="status">{visible.length?number(visible.length)+" سفارش":"سفارشی پیدا نشد"}</span>
        {(query||status)&&<button type="button" onClick={()=>{setStatus("");setQuery("");}}>پاک کردن فیلترها</button>}
      </div>
      {visible.map((order) => (
        <article key={order.code} className="cart-receipt panel">
          <div className="cart-title">
            <h2><a href={href("/success/" + order.code)}>رسید سفارش {number(order.code)}</a></h2>
            <time dateTime={new Date(order.created).toISOString()}>
              {new Date(order.created).toLocaleDateString("fa-IR", {
                dateStyle: "medium",
              })}
            </time>
          </div>
          <Fulfillment order={order} />
          {eligible(order)&&<a className="cart-text" href={href("/requests")} onClick={()=>draft({kind:"return",code:order.code})}>درخواست مرجوعی کل سفارش</a>}
          {order.payment==="waiting" && <a className="btn" href={href("/success/"+order.code)}>ادامه پرداخت</a>}
          {order.payment==="paid" && <PrintOrder order={order}/>}
          {order.items.map((item) => (
            <div className="cart-mini" key={item.id}>
              <img src={art(imageKey(item))} alt="" />
              <span>
                {item.name}
                <small>
                  {item.size} × {number(item.qty)}
                    {kitDetails(item.id) && <span className="kit-detail">{kitDetails(item.id)}</span>}
                </small>
                {item.profile && (!order.payment || order.payment==="paid") && (
                  <a
                    className="cart-text"
                    href={href("/samples")}
                    onClick={() =>
                      local.setItem(
                        "atraneh:profile",
                        JSON.stringify(item.profile),
                      )
                    }
                  >
                    مقایسه این پک
                  </a>
                )}
              </span>
              <span>{money(item.price * item.qty)}</span>
            </div>
          ))}
          {cases.filter(c=>c.code===order.code).map(c=><SampleFeedback key={c.id} initial={c} item={order.items.find(i=>i.id===c.id)}/>)}
          <div className="cart-receipt-total">
            <div>
              <small>
                {order.delivery} · {order.fee ? money(order.fee) : "رایگان"}
              </small>
              {order.coupon && <small>تخفیف <bdi>{order.coupon}</bdi> · {money(order.discount)}</small>}
              <b>جمع کل {money(order.total)}</b>
            </div>
            <button
              className="btn cart-reorder"
              onClick={() => reorder(order.items)}
            >
              سفارش مجدد <ArrowLeft size={16} />
            </button>
          </div>
        </article>
      ))}
    </section>
  );
}

function DeliveryFields({ pickup, onConfirm, values, setValues }) {
  const [errors, setErrors] = useState({});
  const [addresses,setAddresses] = useState([]);
  React.useEffect(()=>{
    accountInfo().then(user=>setAddresses(user.addresses || [])).catch(()=>setAddresses([]));
  },[]);
  const active = pickup ? fields.slice(0, 2) : fields;
  function prefill() {
    setValues(Object.fromEntries(fields.map((f) => [f.name, f.example])));
    setErrors({});
  }
  function submit(e) {
    e.preventDefault();
    const mistakes = {};
    for (const field of active) {
      const entered = (values[field.name] || "").trim();
      const value = field.numeric
        ? latinDigits(entered).replace(/[ –-]/g, "")
        : entered;
      if (!field.valid(value)) mistakes[field.name] = field.error;
    }
    setErrors(mistakes);
    const first = Object.keys(mistakes)[0];
    if (first) return e.currentTarget.elements.namedItem(first).focus();
    onConfirm();
  }
  return (
    <form id="cart-delivery" autoComplete="off" noValidate onSubmit={submit}>
      <div className="cart-field-title">
        <h2>مشخصات گیرنده</h2>
        {!manualCheckout && <button
          type="button"
          className="cart-prefill cart-text"
          onClick={prefill}
        >
          پر کردن با اطلاعات نمونه
        </button>}
      </div>
      <small>
        {manualCheckout ? "مشخصات گیرنده با ثبت سفارش برای تحویل ذخیره می‌شود." : "از اطلاعات ساختگی استفاده کنید. این مشخصات ذخیره یا ارسال نمی‌شوند."}
      </small>
      {addresses.length>0 && <select className="saved-address" aria-label="انتخاب نشانی ذخیره‌شده" value="" onChange={event=>{
        const address = addresses.find(a=>a.id===event.target.value);
        if (address) { setValues(address); setErrors({}); }
      }}>
        <option value="">پر کردن از نشانی‌های من</option>
        {addresses.map(a=><option key={a.id} value={a.id}>{a.recipient} · {a.city}، {a.address}</option>)}
      </select>}
      <div className="cart-fields">
        {active.map(({ name, label, numeric, example }) => (
          <label key={name}>
            {label}
            <input
              id={"cart-" + name}
              name={name}
              autoComplete="off"
              required
              value={values[name] || ""}
              placeholder={example}
              maxLength={numeric ? 16 : name === "address" ? 220 : 70}
              dir={numeric ? "ltr" : "rtl"}
              inputMode={numeric ? "numeric" : "text"}
              aria-invalid={!!errors[name]}
              aria-describedby={errors[name] ? name + "-error" : undefined}
              onChange={(e) => {
                setValues({ ...values, [name]: e.target.value });
                setErrors({ ...errors, [name]: null });
              }}
            />
            {errors[name] && (
              <small role="alert" id={name + "-error"}>
                {errors[name]}
              </small>
            )}
          </label>
        ))}
      </div>
    </form>
  );
}

function Steps({ step }) {
  return (
    <ol className="cart-steps" aria-label="مراحل خرید">
      {stages.map((stage, i) => (
        <li key={stage} aria-current={i === step ? "step" : undefined}>
          <span>{i < step ? <Check size={14} /> : number(i + 1)}</span>
          {stage}
        </li>
      ))}
    </ol>
  );
}

function Confirmation({ id, orders }) {
  const receipt = id ? orders.find(order => String(order.code) === id) : orders[0];
  if (!receipt)
    return (
      <section className="wrap cart-end">
        <h1>رسید در این مرورگر پیدا نشد</h1>
        <a className="btn" href={href("/shop")}>
          مشاهده فروشگاه <ArrowLeft size={17} />
        </a>
      </section>
    );
  const compare = !receipt.payment && receipt.kit && receipt.stage !== -1;
  return (
    <section className="wrap cart-page">
      <Steps step={3} />
      <div className="cart-end">
        {receipt.payment && receipt.payment!=="paid" ? <CreditCard size={38}/> : <Check size={46} strokeWidth={1.2} />}
        <h1>{receipt.payment ? paymentLabels[receipt.payment] : receipt.stage === -1 ? "سفارش لغو شد" : "سفارش آزمایشی ثبت شد"}</h1>
        <Fulfillment order={receipt}/>
        <OrderPath order={receipt}/>
        <SummaryLines items={receipt.items}/>
        {receipt.payment ? <Transfer order={receipt}/> : <p>{connected ? "رسید آزمایشی روی سرور ذخیره شد." : "این رسید فقط در همین مرورگر ذخیره شد."} مبلغی از حساب شما کم نشده است.</p>}
        {receipt.payment==="paid" && <PrintOrder order={receipt}/>}
        <dl>
          <div>
            <dt>شماره سفارش</dt>
            <dd>{number(receipt.code)}</dd>
          </div>
          <div>
            <dt>تعداد کالا</dt>
            <dd>{number(receipt.count)}</dd>
          </div>
          {receipt.coupon && <div><dt>تخفیف <bdi>{receipt.coupon}</bdi></dt><dd>{money(receipt.discount)}</dd></div>}
          {receipt.reference && <div><dt>پیگیری پرداخت آزمایشی</dt><dd dir="ltr">{receipt.reference}</dd></div>}
          <div>
            <dt>روش تحویل</dt>
            <dd>{receipt.delivery}</dd>
          </div>
          <div>
            <dt>هزینه تحویل</dt>
            <dd>{money(receipt.fee??0)}</dd>
          </div>
          <div>
            <dt>مبلغ سفارش</dt>
            <dd>{money(receipt.total)}</dd>
          </div>
        </dl>
        {compare && (
          <p>
            در این پیش‌نمایش می‌توانید همین حالا سه نمونه را مقایسه کنید و عطر
            مورد علاقه‌تان را انتخاب کنید.
          </p>
        )}
        <a className="btn" href={href(compare ? "/samples" : "/shop")}
          onClick={() => {
            const kit = receipt.items.find(item => item.profile);
            if (kit) local.setItem("atraneh:profile", JSON.stringify(kit.profile));
          }}>
          {compare ? "مقایسه سه نمونه" : "بازگشت به فروشگاه"}{" "}
          <ArrowLeft size={17} />
        </a>
        <a className="cart-text" href={href("/orders")}>
          پیگیری سفارش‌های من
        </a>
      </div>
    </section>
  );
}

function Payment({ delivery, count, total, onPay, busy, error, quote,values }) {
  if (manualCheckout) return <section className="wrap cart-page">
    <Steps step={2}/>
    <div className="cart-end payment">
      <h1>بازبینی سفارش</h1>
      <SummaryLines items={quote.items}/>
      <div className="order-review">{values.recipient} · <bdi>{values.phone}</bdi>
        {!quote.pickup&&<p>{values.city}، {values.address} · {values.postcode}</p>}
      </div>
      {quote.total!==total&&<p role="status">قیمت یا هزینه ارسال تغییر کرده است. مبلغ نهایی را دوباره بررسی کن.</p>}
      <p>{number(count)} کالا · {delivery.label} · هزینه تحویل {money(quote.fee)}</p>
      {quote.discount>0 && <p>تخفیف {money(quote.discount)}</p>}
      <strong>مبلغ نهایی {money(quote.total)}</strong>
      <p>{quote.total ? "پس از رزرو، ۳۰ دقیقه برای واریز و ثبت کد پیگیری فرصت داری. سفارش پس از بررسی واریز آماده می‌شود." : "این سفارش نیازی به پرداخت ندارد."}</p>
      {error && <p role="alert">{error} <a className="cart-text" href={href("/orders")}>سفارش‌های من</a></p>}
      <button className="btn" disabled={busy} onClick={onPay}>{quote.total?"رزرو و مشاهده اطلاعات واریز":"ثبت سفارش"}</button>
      <button className="cart-text" disabled={busy} onClick={()=>navigate("/checkout",true)}>ویرایش تحویل</button>
    </div>
  </section>;
  return <DemoPayment {...{delivery,count,total,onPay,busy,error,quote}}/>;
}

function DemoPayment({delivery,count,total,onPay,busy,error,quote}) {
  const [failed, setFailed] = useState(false);
  const Icon = failed ? CircleAlert : CreditCard;
  return (
    <section className="wrap cart-page">
      <Steps step={2} />
      <div className="cart-end payment">
        <Icon size={34} strokeWidth={1.5} aria-hidden="true" />
        <h1>{failed ? "پرداخت ناموفق بود" : "درگاه آزمایشی"}</h1>
        {failed ? (
          <p role="alert">سفارش ثبت نشد. سبد خرید و روش تحویل برای تلاش دوباره حفظ شده‌اند.</p>
        ) : (
          <p>این پرداخت شبیه‌سازی است. به اطلاعات کارت نیازی نیست و پولی جابه‌جا نمی‌شود.</p>
        )}
        <dl>
          <div><dt>فروشنده</dt><dd>عطرانه</dd></div>
          <div><dt>تعداد کالا</dt><dd>{number(count)}</dd></div>
          <div><dt>تحویل</dt><dd>{delivery.label}</dd></div>
          {quote?.coupon && <div><dt>تخفیف <bdi>{quote.coupon}</bdi></dt><dd>{money(quote.discount)}</dd></div>}
          <div><dt>مبلغ نهایی</dt><dd>{money(quote?.total ?? total)}</dd></div>
        </dl>
        {quote && quote.total !== total && <p role="status">مبلغ بر اساس قیمت روز به‌روزرسانی شد.</p>}
        {error && <p role="alert">{error} <a className="cart-text" href={href("/orders")}>سفارش‌های من</a></p>}
        <button className="btn" disabled={busy} onClick={failed ? () => setFailed(false) : onPay}>
          {failed ? "تلاش دوباره" : "تأیید پرداخت آزمایشی"} <ArrowLeft size={18} />
        </button>
        {!busy && <div className="payment-options">
          <button className="cart-text" onClick={() => navigate("/checkout", true)}>انصراف و بازگشت</button>
          {!failed && <button className="cart-text" onClick={() => setFailed(true)}>شبیه‌سازی خطا</button>}
        </div>}
      </div>
    </section>
  );
}

export default function Cart({ page, id, cart, setCart }) {
  const [values, setValues] = useState({});
  const [validated, setValidated] = useState(false);
  const committed = React.useRef(false);
  const [quote, setQuote] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const [applied, apply] = useState(null);
  const [method, setMethod] = useState(0);
  const checkout = page === "checkout";
  const info=React.useContext(ShopContext);
  const [rates,setRates] = useState(manualCheckout?null:info.rates);
  React.useEffect(()=>{
    if(manualCheckout && checkout) ordersApi("shipping").then(setRates).catch(e=>setError(e.message));
  },[checkout]);
  const methods = rates ? [{...baseMethods[0],fee:shippingFee(rates,connected&&!manualCheckout?"":values.city),detail:info.preparation||(manualCheckout?"زمان ارسال را با کارگاه هماهنگ کن.":baseMethods[0].detail)},{...baseMethods[1],detail:info.pickup||baseMethods[1].detail}] : baseMethods;

  React.useEffect(() => {
    if (checkout && id === "payment" && !validated) {
      navigate("/checkout", true);
    }
  }, [checkout, id, validated]);
  if (page === "orders" || page === "success") return <Receipts {...{ page, id, setCart }} />;
  if(manualCheckout && checkout && !rates) return <section className="wrap cart-end" role="status">{error || "دریافت هزینه ارسال…"}</section>;
  if (!cart.length)
    return (
      <section className="wrap cart-end">
        <ShoppingBag size={46} strokeWidth={1.2} />
        <h1>سبد خریدتان خالی است</h1>
        <a className="btn" href={href("/shop")}>
          مشاهده عطرها <ArrowLeft size={17} />
        </a>
      </section>
    );

  const blocked = cart.find(item => item.available === false);
  const count = cart.reduce((sum, item) => sum + item.qty, 0);
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const delivery = methods[method];
  const discount = applied?.discount || 0;
  const total = subtotal + (checkout ? delivery.fee : 0) - discount;
  async function reviewCoupon() {
    if (busy) return;
    setError("");
    if (applied) { apply(null); setCode(""); return; }
    setBusy(true);
    try {
      const result = await calculateQuote(code);
      apply({coupon:code, discount:result.discount});
    } catch (err) {
      setError(err.message);
    } finally { setBusy(false); }
  }
  async function calculateQuote(coupon) {
    const invalid = "کد معتبر نیست یا حداقل خرید و شرایط تخفیف برقرار نیست.";
    if (coupon && !validCode.test(coupon)) throw new Error(invalid);
    if (connected) {
      const items = cart.map(({id,qty}) => ({id,qty}));
      return ordersApi("quotes", {items,pickup:method===1,coupon,city:manualCheckout?values.city:undefined});
    }
    const amount = coupon ? discountFor(practice().campaigns.find(c=>c.code===coupon),subtotal) : 0;
    if (coupon && !amount) throw new Error(invalid);
    return {coupon,discount:amount,total:subtotal+delivery.fee-amount};
  }
  const adjust = (id, qty) => {
    if(qty>99) qty=99;
    if (!qty) session.setItem("brief:"+id,"");
    setCart((prev) =>
      prev
        .map((item) => (item.id === id ? { ...item, qty } : item))
        .filter((item) => item.qty > 0),
    );
  };
  function localReceipt(briefs) {
    const orders = readOrders();
    const receipt = {
      code: (orders[0]?.code || 1000) + 1,
      created: Date.now(),
      reference: "DEMO-" + Date.now().toString(36).toUpperCase(),
      kit: cart.some(item => item.id.startsWith("kit-")),
      count,
      total:quote.total,
      ...(quote.coupon && {coupon:quote.coupon,discount:quote.discount}),
      delivery: delivery.label,
      pickup: method === 1,
      fee: delivery.fee,
      items: cart.map((item) => {
        const { id, name, size, price, qty, profile } = item;
        return { id, name, size, price, qty, profile, image: imageKey(item) };
      }),
    };
    reserve(receipt,briefs);

    return receipt;
  }

  async function confirmOrder() {
    if (committed.current) return;
    committed.current = true;
    setBusy(true);
    setError("");
    try {
      const briefs = {};
      for (const item of cart.filter(i=>i.profile)) {
        const raw = session.getItem("brief:"+item.id);
        if (raw) briefs[item.id] = JSON.parse(raw);
      }
      const receipt = connected
        ? await ordersApi(manualCheckout?"orders":"demo-orders", { quoteId: quote.id, briefs, ...(manualCheckout && {contact:method===1?{recipient:values.recipient,phone:values.phone}:values}) })
        : localReceipt(briefs);
      for (const id of Object.keys(briefs)) session.setItem("brief:"+id,"");
      const kit = receipt.items.find(item => item.profile);
      if (kit) local.setItem("atraneh:profile", JSON.stringify(kit.profile));
      setCart([]);
      navigate("/success/" + receipt.code, true);
    } catch (err) {
      committed.current = false;
      setError(err.message);
      setBusy(false);
    }
  }

  if (checkout && id === "payment" && validated) {
    return <Payment {...{ delivery, count, total, busy, error, quote,values }} onPay={confirmOrder} />;
  }

  async function reviewPayment() {
    if (busy || blocked) return;
    setError("");
    setBusy(true);
    try {
      const result = await calculateQuote(code || undefined);
      setQuote(result);
      if (code) apply({coupon:code,discount:result.discount});
    } catch (err) {
      apply(null);
      setError(err.message);
      return;
    } finally { setBusy(false); }
    setValidated(true);
    navigate("/checkout/payment");
  }
  return (
    <section className="wrap cart-page">
      <Steps step={checkout ? 1 : 0} />
      <div className="cart-layout">
        <div>
          <div className="cart-title">
            <h1>{stages[checkout ? 1 : 0]}</h1>
            <a className="cart-text" href={href(checkout ? "/cart" : "/shop")}>
              {checkout ? "ویرایش سبد" : "ادامه خرید"}
            </a>
          </div>
          {checkout ? (
            <>
              <fieldset className="cart-methods">
                <legend>روش تحویل</legend>
                {methods.map(({ label, detail, fee, icon: Icon }, i) => (
                  <label key={label}>
                    <input
                      type="radio"
                      name="delivery"
                      disabled={busy}
                      checked={method === i}
                      onChange={() => { setValidated(false); setMethod(i); }}
                    />
                    <Icon size={21} strokeWidth={1.5} />
                    <span>
                      {label}
                      <small>{detail}</small>
                    </span>
                    <span>{fee ? money(fee) : "رایگان"}</span>
                  </label>
                ))}
              </fieldset>
              <a className="cart-text" target="_blank" rel="noopener" href={href("/policies")}>هزینه ارسال و شرایط مرجوعی</a>
              <DeliveryFields pickup={method === 1} onConfirm={reviewPayment}
                values={values} setValues={(next) => {
                  setValidated(false);
                  setValues(next);
                }} />
            </>
          ) : (
            cart.map((item) => (
              <article className="cart-line" key={item.id}>
                <img src={art(imageKey(item))} alt="" />
                <div>
                  <h2>{item.name}</h2>
                  <small>{item.size}</small>
                  {kitDetails(item.id) && <small className="kit-detail">{kitDetails(item.id)}</small>}
                  {item.qty>=99&&<small>سقف خرید این کالا ۹۹ عدد است. <a className="cart-text" href={href("/requests")}>درخواست خرید عمده</a></small>}
                  <div className="cart-qty">
                    <button
                      type="button"
                      disabled={item.qty>=99} onClick={() => adjust(item.id, item.qty + 1)}
                      aria-label={"افزایش تعداد " + item.name + " " + kitDetails(item.id)}
                    >
                      <Plus size={15} />
                    </button>
                    <span aria-live="polite">{number(item.qty)}</span>
                    <button
                      type="button"
                      disabled={item.qty <= 1}
                      onClick={() => adjust(item.id, item.qty - 1)}
                      aria-label={"کاهش تعداد " + item.name + " " + kitDetails(item.id)}
                    >
                      <Minus size={15} />
                    </button>
                  </div>
                </div>
                <div className="cart-cost">
                  <button
                    type="button"
                    onClick={() => adjust(item.id, 0)}
                    aria-label={"حذف " + item.name + " " + kitDetails(item.id)}
                  >
                    <Trash2 size={18} strokeWidth={1.5} />
                  </button>
                  <b>{money(item.price * item.qty)}</b>
                </div>
              </article>
            ))
          )}
        </div>
        <aside className="cart-summary panel">
          <h2>خلاصه سفارش</h2>
          {checkout &&
            cart.map((item) => (
              <div className="cart-mini" key={item.id}>
                <img src={art(imageKey(item))} alt="" />
                <span>
                  {item.name}
                  <small>
                    {item.size} × {number(item.qty)}
                    {kitDetails(item.id) && <span className="kit-detail">{kitDetails(item.id)}</span>}
                  </small>
                </span>
              </div>
            ))}
          {checkout && <div className="coupon-entry">
            <label htmlFor="coupon-code">کد تخفیف</label>
            <div><input id="coupon-code" maxLength={24} dir="ltr" disabled={busy || !!applied} value={code}
              onKeyDown={e=>{if(e.key==="Enter" && code) {e.preventDefault(); reviewCoupon();}}}
              onChange={e=>{setCode(digits(e.target.value).trim().toUpperCase());setError("");}}/>
              <button type="button" disabled={!code || busy} onClick={reviewCoupon}>{applied?"حذف":"اعمال"}</button>
            </div>
          </div>}
          <dl aria-live="polite">
            <div>
              <dt>جمع کالاها ({number(count)})</dt>
              <dd>{money(subtotal)}</dd>
            </div>
            {applied && <div><dt>تخفیف</dt><dd>− {money(discount)}</dd></div>}
            <div>
              <dt>هزینه تحویل</dt>
              <dd>
                {checkout
                  ? delivery.fee
                    ? money(delivery.fee)
                    : "رایگان"
                  : "در مرحله بعد"}
              </dd>
            </div>
            <div>
              <dt>{checkout ? "مبلغ نهایی" : "جمع سبد"}</dt>
              <dd>{money(total)}</dd>
            </div>
          </dl>
          {blocked ? <p role="alert">امکان خرید {blocked.name} ({blocked.size}) وجود ندارد. این کالا را از سبد حذف کن.</p> : checkout ? (
            <button className="btn" disabled={busy} type="submit" form="cart-delivery">
              ادامه به پرداخت <ArrowLeft size={18} />
            </button>
          ) : (
            <a className="btn" href={href("/checkout")}>
              ادامه ثبت سفارش <ArrowLeft size={18} />
            </a>
          )}
          {error && <p role="alert">{error}</p>}
          <small>{manualCheckout?"پرداخت با واریز و تأیید کارگاه":"نسخه نمایشی · بدون پرداخت واقعی"}</small>
        </aside>
      </div>
    </section>
  );
}
