import { connected, href, navigate } from "./navigation";
import { ordersApi } from "./orders";
import { local } from "./store";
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
const methods = [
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

const ordersKey = "atraneh:orders";
const fields = [
  {
    name: "recipient",
    label: "نام و نام خانوادگی",
    example: "مینا نمونه",
    valid: (v) => /^\p{L}[\p{L}‌ ً-ٟ.-]+$/u.test(v) && v.length >= 3,
    error: "نام گیرنده را با حروف بنویسید.",
  },
  {
    name: "phone",
    label: "تلفن همراه",
    example: "۰۹۱۲۰۰۰۰۰۰۰",
    numeric: true,
    valid: (v) => /^09\d{9}$/.test(v),
    error: "شماره همراه باید ۱۱ رقم باشد و با ۰۹ شروع شود.",
  },
  {
    name: "city",
    label: "شهر",
    example: "شیراز",
    valid: (v) => /\p{L}.*\p{L}/u.test(v),
    error: "نام شهر را وارد کنید.",
  },
  {
    name: "postcode",
    label: "کد پستی",
    example: "۷۱۳۴۵۶۷۸۹۰",
    numeric: true,
    valid: (v) => /^\d{10}$/.test(v),
    error: "کد پستی ۱۰ رقمی را وارد کنید.",
  },
  {
    name: "address",
    label: "نشانی کامل",
    example: "خیابان نمونه، کوچه نارنج، پلاک ۱۲",
    valid: (v) => v.length >= 8 && /\p{L}/u.test(v),
    error: "نشانی را با نام خیابان و پلاک وارد کنید.",
  },
];
function latinDigits(value) {
  return value.replace(/[۰-۹٠-٩]/g, (digit) =>
    String(digit.charCodeAt(0) % 16),
  );
}
function readOrders() {
  try {
    const receipts = JSON.parse(local.getItem(ordersKey));
    return Array.isArray(receipts) ? receipts : [];
  } catch {
    return [];
  }
}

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

function Fulfillment({ order }) {
  const [step, setStep] = useState(order.stage ?? 0);
  const stages = [
    "پرداخت تأیید شد",
    "در حال آماده‌سازی",
    order.pickup ? "آماده دریافت از کارگاه" : "تحویل به پست",
    "تحویل شد",
  ];
  function advance() {
    const orders = readOrders().map(item =>
      item.code === order.code ? { ...item, stage: step + 1 } : item
    );
    local.setItem(ordersKey, JSON.stringify(orders));
    setStep(step + 1);
  }
  return (
    <div className="fulfillment">
      <span role="status">{stages[step]}</span>
      {step < stages.length - 1 && (
        <button className="cart-text" onClick={advance}>
          شبیه‌سازی مرحله بعد
        </button>
      )}
    </div>
  );
}

function Receipts({ page, id, setCart }) {
  const [orders, setOrders] = useState(() => connected ? null : readOrders());
  const [error, setError] = useState("");
  React.useEffect(() => {
    if (connected) ordersApi("orders").then(setOrders).catch(err => setError(err.message));
  }, []);
  if (!orders) return (
    <section className="wrap cart-end">
      {error ? <><p role="alert">{error}</p><button className="btn" onClick={() => location.reload()}>تلاش دوباره</button></>
        : <p role="status">در حال دریافت سفارش‌ها…</p>}
    </section>
  );
  if (page === "success") return <Confirmation id={id} orders={orders} />;
  return <Orders orders={orders} setCart={setCart} />;
}

function Orders({ setCart, orders }) {
  function reorder(items) {
    setCart((prev) => {
      const merged = new Map(prev.map((item) => [item.id, item]));
      for (const item of items) {
        const existing = merged.get(item.id);
        merged.set(
          item.id,
          existing ? { ...existing, qty: existing.qty + item.qty } : item,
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
        <a href={href("/shop")} className="btn">
          مشاهده عطرها <ArrowLeft size={18} />
        </a>
      </section>
    );
  return (
    <section className="wrap cart-page cart-orders">
      <h1>سفارش‌های من</h1>
      <p>فقط سفارش‌های آزمایشی همین مرورگر نمایش داده می‌شوند.</p>
      {orders.map((order) => (
        <article key={order.code} className="cart-receipt panel">
          <div className="cart-title">
            <h2><a href={href("/success/" + order.code)}>رسید سفارش {number(order.code)}</a></h2>
            <time dateTime={new Date(order.created).toISOString()}>
              {new Date(order.created).toLocaleDateString("fa-IR", {
                dateStyle: "medium",
              })}
            </time>
          </div>
          {!connected && order.reference && <Fulfillment order={order} />}
          {order.items.map((item) => (
            <div className="cart-mini" key={item.id}>
              <img src={art(imageKey(item))} alt="" />
              <span>
                {item.name}
                <small>
                  {item.size} × {number(item.qty)}
                </small>
                {item.profile && (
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
          <div className="cart-receipt-total">
            <div>
              <small>
                {order.delivery} · {order.fee ? money(order.fee) : "رایگان"}
              </small>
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
        <button
          type="button"
          className="cart-prefill cart-text"
          onClick={prefill}
        >
          پر کردن با اطلاعات نمونه
        </button>
      </div>
      <small>
        از اطلاعات ساختگی استفاده کنید. این مشخصات ذخیره یا ارسال نمی‌شوند.
      </small>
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
  return (
    <section className="wrap cart-page">
      <Steps step={3} />
      <div className="cart-end">
        <Check size={46} strokeWidth={1.2} />
        <h1>سفارش آزمایشی ثبت شد</h1>
        <p>{connected ? "رسید آزمایشی با شناسه مهمان روی سرور ذخیره شد." : "این رسید فقط در همین مرورگر ذخیره شد."} مبلغی از حساب شما کم نشده است.</p>
        <dl>
          <div>
            <dt>شماره سفارش</dt>
            <dd>{number(receipt.code)}</dd>
          </div>
          <div>
            <dt>تعداد کالا</dt>
            <dd>{number(receipt.count)}</dd>
          </div>
          {receipt.reference && <div><dt>پیگیری پرداخت آزمایشی</dt><dd dir="ltr">{receipt.reference}</dd></div>}
          <div>
            <dt>روش تحویل</dt>
            <dd>{receipt.delivery}</dd>
          </div>
          <div>
            <dt>مبلغ سفارش</dt>
            <dd>{money(receipt.total)}</dd>
          </div>
        </dl>
        {receipt.kit && (
          <p>
            در این پیش‌نمایش می‌توانید همین حالا سه نمونه را مقایسه کنید و عطر
            مورد علاقه‌تان را انتخاب کنید.
          </p>
        )}
        <a className="btn" href={href(receipt.kit ? "/samples" : "/shop")}
          onClick={() => {
            const kit = receipt.items.find(item => item.profile);
            if (kit) local.setItem("atraneh:profile", JSON.stringify(kit.profile));
          }}>
          {receipt.kit ? "مقایسه سه نمونه" : "بازگشت به فروشگاه"}{" "}
          <ArrowLeft size={17} />
        </a>
        <a className="cart-text" href={href("/orders")}>
          پیگیری سفارش‌های من
        </a>
      </div>
    </section>
  );
}

function Payment({ delivery, count, total, onPay, busy, error, quote }) {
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
          <div><dt>مبلغ نهایی</dt><dd>{money(quote?.total ?? total)}</dd></div>
        </dl>
        {quote && quote.total !== total && <p role="status">مبلغ بر اساس قیمت روز به‌روزرسانی شد.</p>}
        {error && <p role="alert">{error}</p>}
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
  const [method, setMethod] = useState(0);
  const checkout = page === "checkout";
  React.useEffect(() => {
    if (checkout && id === "payment" && !validated) {
      navigate("/checkout", true);
    }
  }, [checkout, id, validated]);
  if (page === "orders" || page === "success") return <Receipts {...{ page, id, setCart }} />;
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

  const count = cart.reduce((sum, item) => sum + item.qty, 0);
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const delivery = methods[method];
  const total = subtotal + (checkout ? delivery.fee : 0);
  const adjust = (id, qty) =>
    setCart((prev) =>
      prev
        .map((item) => (item.id === id ? { ...item, qty } : item))
        .filter((item) => item.qty > 0),
    );
  function localReceipt() {
    const orders = readOrders();
    const receipt = {
      code: (orders[0]?.code || 1000) + 1,
      created: Date.now(),
      reference: "DEMO-" + Date.now().toString(36).toUpperCase(),
      kit: cart.some(item => item.id.startsWith("kit-")),
      count,
      total,
      delivery: delivery.label,
      pickup: method === 1,
      fee: delivery.fee,
      items: cart.map((item) => {
        const { id, name, size, price, qty, profile } = item;
        return { id, name, size, price, qty, profile, image: imageKey(item) };
      }),
    };
    local.setItem(ordersKey, JSON.stringify([receipt, ...orders]));

    return receipt;
  }

  async function confirmOrder() {
    if (committed.current) return;
    committed.current = true;
    setBusy(true);
    setError("");
    try {
      const receipt = connected
        ? await ordersApi("demo-orders", { quoteId: quote.id })
        : localReceipt();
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
    return <Payment {...{ delivery, count, total, busy, error, quote }} onPay={confirmOrder} />;
  }

  async function reviewPayment() {
    if (busy) return;
    setError("");
    if (connected) {
      setBusy(true);
      try {
        const items = cart.map(({ id, qty }) => ({ id, qty }));
        setQuote(await ordersApi("quotes", { items, pickup: method === 1 }));
      } catch (err) {
        setError(err.message);
        return;
      } finally {
        setBusy(false);
      }
    }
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
                  <div className="cart-qty">
                    <button
                      type="button"
                      onClick={() => adjust(item.id, item.qty + 1)}
                      aria-label={"افزایش تعداد " + item.name}
                    >
                      <Plus size={15} />
                    </button>
                    <span aria-live="polite">{number(item.qty)}</span>
                    <button
                      type="button"
                      disabled={item.qty <= 1}
                      onClick={() => adjust(item.id, item.qty - 1)}
                      aria-label={"کاهش تعداد " + item.name}
                    >
                      <Minus size={15} />
                    </button>
                  </div>
                </div>
                <div className="cart-cost">
                  <button
                    type="button"
                    onClick={() => adjust(item.id, 0)}
                    aria-label={"حذف " + item.name}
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
                  </small>
                </span>
              </div>
            ))}
          <dl aria-live="polite">
            <div>
              <dt>جمع کالاها ({number(count)})</dt>
              <dd>{money(subtotal)}</dd>
            </div>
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
          {checkout ? (
            <button className="btn" disabled={busy} type="submit" form="cart-delivery">
              ادامه به پرداخت <ArrowLeft size={18} />
            </button>
          ) : (
            <a className="btn" href={href("/checkout")}>
              ادامه ثبت سفارش <ArrowLeft size={18} />
            </a>
          )}
          {error && <p role="alert">{error}</p>}
          <small>نسخه نمایشی · بدون پرداخت واقعی</small>
        </aside>
      </div>
    </section>
  );
}
