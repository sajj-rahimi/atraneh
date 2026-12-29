import {requestJson,explain} from './api';
import { Loading } from "./UI";
import { restorePhotos } from "./uploads";
import { connected, href, navigate, manualCheckout } from "./navigation";
import { local, session } from "./store";
import { kitDetails } from "./briefs";
import { art } from "./art";
import React, { useState, useEffect } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import {
  ShoppingBag,
  Warehouse,
  UserRound,
  Heart,
  Search,
  Menu,
  ArrowLeft,
  X,
  ChevronLeft,
} from "lucide-react";
import "@fontsource-variable/vazirmatn";
import "./main.css";
import Bespoke from "./Bespoke";
import BespokeBrief from "./BespokeBrief";
import Ready from "./Ready";
import Support from "./Support";
import {ShopContext,Policies,localInfo} from "./ShopInfo";
import Compare from "./Compare";
import "./polish.css";
import Service from "./Service";
import Forum from "./Forum";
import Cart from "./Cart";
const Inventory=React.lazy(()=>import("./Inventory"));
import { Offers, useOffer } from "./availability";
import { publicOffers, skuOf } from "./pricing";
import { practice } from "./workshop";
import { HomeSections, Guide, Help, Account, Notes } from "./Pages";
import "./pages.css";
import "./spatial.css";
import "./system.css";
import "./journey.css";
const DesignSystem=React.lazy(()=>import("./DesignSystem"));

const links = [
  ["shop", "فروشگاه"],
  ["discover", "پیشنهاد عطر"],
  ["quiz", "عطر اختصاصی"],
  ["forum", "انجمن رایحه‌ها"],
  ["support", "راهنما"],
];
const extra = [
  ["passport", "شناسنامه عطر من"],
  ["samples", "مقایسه سه نمونه"],
  ["saved", "علاقه‌مندی‌ها"],
  ["requests", "پیام‌ها و درخواست‌ها"],
  ["orders", "سفارش‌های من"],
];
const money = (n) => n.toLocaleString("fa-IR") + " تومان";
const route = () => (connected ? location.pathname.slice(1) : location.hash.slice(2).split("?")[0]) || "home";
function stored(key, initial) {
  function read() {
    try {
      return JSON.parse(local.getItem(key)) ?? initial;
    } catch {
      return initial;
    }
  }
  const [value, set] = useState(() => connected ? null : read());
  useEffect(() => {
    if (value === null) set(read());
    else local.setItem(key, JSON.stringify(value));
  }, [value]);
  if (value === null) return [initial, set];
  return [value, set];
}
function shine(e) {
  const t = e.currentTarget,
    r = t.getBoundingClientRect();
  t.style.setProperty("--px", (100 * (e.clientX - r.left)) / r.width + "%");
  t.style.setProperty("--py", (100 * (e.clientY - r.top)) / r.height + "%");
}
function Nav({ items, page }) {
  return items.map(([id, name]) => (
    <a key={id} href={href("/" + id)} aria-current={page === id ? "page" : undefined}>
      {name}
    </a>
  ));
}
function Header({ page, cart }) {
  const [open, expand] = useState(false);
  useEffect(() => {
    const close = (e) => {
      if (e.key === "Escape" && open) {expand(false);document.querySelector(".burger")?.focus();}
    };
    const outside = (e) => {
      if (!e.target.closest("header")) expand(false);
    };
    window.addEventListener("pointerdown", outside);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("keydown", close);
      window.removeEventListener("pointerdown", outside);
    };
  }, [open]);
  useEffect(() => expand(false), [page]);
  const count = cart.reduce((n, p) => n + p.qty, 0);
  return (
    <header
      className="topbar"
      onClick={e => {
        const link = e.target.closest("a");
        if (!link) return;
        expand(false);
        if (connected && page === "inventory" && link.pathname === "/inventory/dashboard" && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
          e.preventDefault();
          navigate(link.pathname);
        }
      }}
    >
      <div className="wrap bar">
        <button
          className="burger"
          onClick={() => expand(!open)}
          aria-label="فهرست"
          aria-expanded={open} aria-controls={open?"quick-links":undefined}
        >
          {open ? <X /> : <Menu />}
        </button>
        <a className="brand" href={href("/")}>
          ATRANEH
        </a>
        <nav>
          <Nav items={links} page={page} />
        </nav>
        <div className="actions">
          <a className="workshop-link" href={href("/inventory/dashboard")} title="مدیریت کارگاه و سفارش‌ها" aria-label="مدیریت کارگاه">
            <Warehouse size={17}/><span>مدیریت کارگاه</span>
          </a>
          <a href={href("/cart")} aria-label="سبد خرید">
            <ShoppingBag />
            {count > 0 && <b>{count.toLocaleString("fa")}</b>}
          </a>
          <a className="person" href={href("/account")} aria-label="عطرانه من">
            <UserRound />
          </a>
          <a href={href("/search")} aria-label="جستجو">
            <Search />
          </a>
        </div>
      </div>
      {open && (
        <div id="quick-links" className="mobile-links" role="navigation" aria-label="دسترسی سریع">
          <Nav page={page}
            items={[
              ["account", "عطرانه من"],
              ["inventory/dashboard", "مدیریت کارگاه و سفارش‌ها"],
              ...links,
              ...extra,
              ["policies","خرید و تماس با کارگاه"],
        ["help", "راهنمای خرید"],
              ["story", "درباره ما"],
            ]}
          />
        </div>
      )}
    </header>
  );
}
function Hero() {
  return (
    <section className="hero" onPointerMove={shine}>
      <img
        className="hero-art" fetchPriority="high"
        src={art("kit")}
        alt="سه نمونه عطر عطرانه با برچسب‌های A، B و C"
        fetchPriority="high"
      />
      <div className="wrap">
        <div className="hero-copy">
          <h1>عطری برای خودت</h1>
          <p>سه نمونه را امتحان کن و رایحه‌ی خودت را انتخاب کن.</p>
          <div className="hero-choices">
            <a href={href("/discover")} className="btn light">
              پیشنهاد عطر <ArrowLeft size={18} />
            </a>
            <a href={href("/quiz")} className="btn hero-secondary">
              ساخت عطر اختصاصی
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
function Collection({ page, liked, like, related, products }) {
  const offers = React.useContext(Offers);
  const Heading = page === "home" ? "h2" : "h1";
  const [sort, order] = useState("default"),
    [term, change] = useState(""),
    [family, filter] = useState("");
  const [volume,setVolume]=useState("");
  const [inStock,setInStock]=useState(false);
  const [compare,pick]=useState([]);
  const reset=()=>{filter("");change("");order("default");setInStock(false);setVolume("");};
  const home = page === "home",
    saved = page === "saved";
  const clean = (t) =>
    t
      .toLowerCase()
      .replaceAll("ي", "ی")
      .replaceAll("ك", "ک")
      .replace(/[\s‌]/g, "");
  let list = products.map(p => {
    const sample = offers[p.id + "-2"];
    const bottle = offers[p.id + "-30"];
    const showSample = volume ? volume==="2" : sample.available && (!bottle.available || (home && sample.price < bottle.price));
    return { ...p, price: showSample ? sample.price : bottle.price,
      size: showSample ? "۲ میل" : "۳۰ میل", ml:showSample?2:30, available: showSample?sample.available:bottle.available };
  }).filter(
    (p) =>
      p.id !== related && (!inStock||p.available) &&
      (!saved || liked.includes(p.id)) &&
      (!family || family === p.family) &&
      clean(
        [
          p.name,
          p.id,
          p.family,
          p.mood,
          p.description,
          ...p.notes.map((n) => n[0]),
        ].join(" "),
      ).includes(clean(term)),
  );
  if (home) list = list.slice(0, 4);
  if (sort !== "default")
    list.sort((a, b) => Number(b.available) - Number(a.available) || (a.price - b.price) * (sort === "up" ? 1 : -1));
  return (
    <section className="collection wrap">
      <div className="heading">
        <Heading>
          {home
            ? related
              ? "شاید این‌ها را هم بپسندی"
              : "منتخب عطرها"
            : saved
              ? "علاقه‌مندی‌ها"
              : page === "search"
                ? "جستجو"
                : "فروشگاه"}
        </Heading>
        {home ? (
          <a href={href("/shop")}>
            مشاهده همه <ArrowLeft size={18} />
          </a>
        ) : (
          <a href={href(saved ? "/shop" : "/saved")}>
            {saved ? "فروشگاه" : "علاقه‌مندی‌ها"} <Heart size={18} />
          </a>
        )}
      </div>
      {!home && !saved && (
        <>
          <label className="collection-search"><Search size={19}/>
          <input
            className="query"
            type="search"
            autoFocus={page === "search"}
            placeholder="نام عطر، نت یا حال‌و‌هوا"
            aria-label="جستجوی عطر"
            value={term}
            onChange={(e) => change(e.target.value)}
          />
          </label>
          <div className="filters">
            {["", ...new Set(products.map((p) => p.family))].map((f) => (
              <button
                key={f}
                aria-pressed={family === f}
                onClick={() => filter(f)}
              >
                {f || "همه"}
              </button>
            ))}
          </div>
          <div className="buy-filters">
            <label>حجم<select aria-label="حجم عطر" value={volume} onChange={e=>setVolume(e.target.value)}>
              <option value="">همه حجم‌ها</option><option value="2">نمونه ۲ میل</option><option value="30">شیشه ۳۰ میل</option>
            </select></label>
            <label><input type="checkbox" checked={inStock} onChange={e=>setInStock(e.target.checked)}/> فقط موجود</label>
            {!!(family||term||volume||inStock||sort!=="default")&&<button onClick={reset}>پاک کردن</button>}
          </div>
          <div className="results">
            <span aria-live="polite">
              {list.length.toLocaleString("fa")} عطر
            </span>
            <select
              aria-label="مرتب‌سازی"
              value={sort}
              onChange={(e) => order(e.target.value)}
            >
              <option value="default">پیشنهاد عطرانه</option>
              <option value="up">ارزان‌ترین قیمت نمایش‌داده‌شده</option>
              <option value="down">گران‌ترین قیمت نمایش‌داده‌شده</option>
            </select>
          </div>
        </>
      )}
      {!list.length && (
        <p className="empty-result" role="status">
          {saved
            ? "با لمس قلب کنار هر عطر، آن را اینجا ذخیره کن."
            : "عطری با این مشخصات پیدا نشد."}{" "}
          {saved && <a href={href("/shop")}>دیدن عطرها <ArrowLeft size={16}/></a>}
          {!saved && (
            <button
              className="rerun"
              onClick={reset}
            >
              پاک کردن فیلترها
            </button>
          )}
        </p>
      )}
      {!!compare.length&&<Compare items={compare.map(id=>products.find(p=>p.id===id))} clear={()=>pick([])} offers={offers}/>}
      <div className={home ? "grid featured" : "grid"}>
        {list.map((p) => (
          <article className="product-card" key={p.id} onPointerMove={shine}>
            <a href={href("/product/" + p.id+"?size="+p.ml)}>
              <div className="product-photo">
                <img src={p.image} alt={p.name} decoding="async" />
              </div>
              <h3>{p.name}</h3>
              <div className="sub">
                {p.family}، {p.mood}
              </div>
              <span>
                {p.available ? money(p.price) + " · " + p.size : "ناموجود"}
              </span>
            </a>
            {!home&&<label className="choose-compare"><input type="checkbox" checked={compare.includes(p.id)}
              disabled={compare.length>=3&&!compare.includes(p.id)} aria-label={"مقایسه "+p.name}
              onChange={e=>pick(e.target.checked?[...compare,p.id]:compare.filter(id=>id!==p.id))}/>مقایسه</label>}
            <button
              className="heart"
              aria-pressed={liked.includes(p.id)}
              aria-label={"ذخیره " + p.name}
              onClick={() => like(p.id)}
            >
              <Heart fill={liked.includes(p.id) ? "currentColor" : "none"} />
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
function Detail({ p, add, liked, like,initialSize }) {
  const [photo,show] = useState(p.photo);
  const sample=useOffer(p.id+"-2"), bottle=useOffer(p.id+"-30");
  const [full, set] = useState(()=>initialSize==="30"||(!initialSize&&!sample.available&&bottle.available));
  const sku = p.id + (full ? "-30" : "-2");
  const {price, available} = useOffer(sku);
  return (
    <section className="wrap detail">
      <div className="product-photo">
        <img fetchPriority="high" src={art(photo,"large")} alt={p.name} />
        {p.gallery?.length>1 && <div className="photo-choices">{p.gallery.map((id,i)=>
          <button type="button" key={id} aria-pressed={id===photo} onClick={()=>show(id)}>
            <img src={art(id,"small")} alt={p.name+" "+(i+1)}/>
          </button>)}</div>}
        <button
          className="heart"
          aria-label="ذخیره عطر"
          aria-pressed={liked.includes(p.id)}
          onClick={() => like(p.id)}
        >
          <Heart fill={liked.includes(p.id) ? "currentColor" : "none"} />
        </button>
      </div>
      <div className="info">
        <a className="crumb" href={href("/shop")}>
          فروشگاه <ChevronLeft size={14} /> {p.family}
        </a>
        <h1>{p.name}</h1>
        <span className="sub">
          {p.family}، {p.mood}
        </span>
        <h3>رایحه‌های اصلی</h3>
        {p.notes.map(([n, w, c]) => (
          <div key={n} className="accord">
            <span>{n}</span>
            <div>
              <i style={{ background: c, width: w + "%" }} />
            </div>
          </div>
        ))}
        <div className="sizes">
          {["نمونه ۲ میل", "شیشه ۳۰ میل"].map((n, i) => (
            <button
              aria-pressed={full === !!i}
              key={n}
              onClick={() => {
                set(!!i);
                history.replaceState(history.state,"",href("/product/"+p.id+"?size="+(i?30:2)));
              }}
            >
              {n}{!(i?bottle:sample).available&&<small> · ناموجود</small>}
            </button>
          ))}
        </div>
        <div className="buy glass-dock">
          <strong>{money(price)}</strong>
          <button
            className="btn"
            disabled={available === false}
            onClick={() =>
              add({
                ...p,
                id: sku,
                size: full ? "۳۰ میل" : "۲ میل",
                price,
              })
            }
          >
            {available === false ? "ناموجود" : "افزودن به سبد خرید"}
          </button>
        </div>
        <p>{p.description}</p>
        <Notes product={p} />
        <p className="forum-product-link"><a href={href("/forum/" + p.id)}>نقد و گفت‌وگو دربارهٔ رایحه <ArrowLeft size={16} /></a></p>
        <a href={href("/quiz")}>
          طراحی عطر اختصاصی <ArrowLeft size={16} />
        </a>
      </div>
    </section>
  );
}
function Story() {
  return (
    <section className="wrap detail">
      <img src={art("atelier")} alt="سنجش بو در کارگاه عطرسازی" />
      <div className="info">
        <h1>داستان عطرانه</h1>
        <p>
          عطرانه از یک سؤال شروع شد. اگر بوی عطری را دوست داشته باشی، اما بخواهی
          کمی خنک‌تر یا کمتر شیرین باشد، چه می‌کنی؟
        </p>
        <p>
          از رایحه‌های مورد علاقه‌ات برایمان بگو. عطرساز سه نمونه نزدیک به
          سلیقه‌ات می‌سازد. هر سه را در روزهای مختلف امتحان کن و بعد از چند ساعت
          دوباره به بوی هرکدام توجه کن.
        </p>
        <p>
          انتخابت را در شناسنامه عطر نگه دار تا دفعه بعد همان نسخه را سفارش
          بدهی.
        </p>
        <a href={href("/quiz")} className="btn">
          شروع طراحی عطر <ArrowLeft />
        </a>
      </div>
    </section>
  );
}
export function App({ initialSize,initialInfo, initialPosts, initialPath, initialOffers, initialCatalog }) {
  const [path, go] = useState(initialPath || route),
    [storedCart, setCart] = stored("atr-cart", []),
    [liked, save] = stored("atr-hearts", []);
  const [page, id] = path.split("/");
  const size=import.meta.env.SSR?initialSize:new URLSearchParams(connected?location.search:location.hash.split("?")[1]).get("size");
  const [info,setInfo]=useState(()=>connected?initialInfo:localInfo());
  const [remote, setRemote] = useState({offers:initialOffers,catalog:initialCatalog});
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!connected || initialOffers) return;
    const controller = new AbortController();
    Promise.all(["catalog","offers","shop-info"].map(async key => {
      return requestJson("/api/"+key,{signal:controller.signal});
    })).then(([catalog,offers,shop]) => {setInfo(shop);setRemote({catalog,offers});}).catch(error => { if (!controller.signal.aborted) setFailed(explain(error)); });
    return () => controller.abort();
  }, [initialOffers]);
  const data = connected ? remote : practice();
  const offers = connected ? remote.offers : publicOffers(data.stock);
  const products = (data.catalog || []).map(p => ({...p,image:art(p.photo)}));
  const cart = storedCart.map(item => ({ ...item, ...offers?.[skuOf(item.id)] }));
  useEffect(() => {
    const change = () => {
      go(route());
      window.scrollTo(0, 0);
    };
    const event = connected ? "popstate" : "hashchange";
    window.addEventListener(event, change);
    return () => window.removeEventListener(event, change);
  }, []);
  const add = (source, replaceId) => {
    const { id, name, size, profile, image } = source;
    const { price, available } = offers[skuOf(id)];
    if (!available) return;
    const item = {
      id,
      name,
      size,
      price,
      profile,
      image: source.photo ||
        Object.keys(window.atrImages || {}).find(
          (k) => window.atrImages[k] === image,
        ) || image,
    };
    if (kitDetails(id) && kitDetails(replaceId) && replaceId !== id)
      session.setItem("brief:"+replaceId,"");
    setCart(c => {
      if (c.some(i=>i.id===id)) {
        if (kitDetails(id)) return c;
        return c.map(i=>i.id===id ? {...i,qty:Math.min(99,i.qty+1)} : i);
      }
      if (kitDetails(id) && kitDetails(replaceId) && c.some(i=>i.id===replaceId))
        return c.map(i=>i.id===replaceId ? {...item,qty:i.qty} : i);
      return [...c,{...item,qty:1}];
    });
    navigate("/cart");
  };
  const current = products.find((p) => p.id === id);
  const pages = { inventory: Inventory, "design-system": DesignSystem, guide: Guide, help: Help, account: Account, story: Story };
  const View = Object.hasOwn(pages, page) ? pages[page] : null;
  useEffect(() => {
    if (connected && initialPath === path) return;
    const previous = document.title;
    document.title =
      ([
        ...links,
        ...extra,
        ["policies","خرید و تماس با کارگاه"],
        ["help", "راهنمای خرید"],
        ["story", "درباره ما"],
        ["account", "عطرانه من"],
        ["inventory", "مدیریت کارگاه"],
        ["design-system", "راهنمای طراحی"],
        ["cart", "سبد خرید"],
        ["search", "جستجو"],
        ["success", "تأیید سفارش"],
        ["checkout", "تحویل و پرداخت"],
      ].find(([key]) => key === page)?.[1] ||
        current?.name ||
        "عطری برای خودت") + " | عطرانه";
    return () => { document.title = previous; };
  }, [path]);
  if (!offers) return <section className="wrap cart-end">
    {failed ? <><p role="alert">{failed}</p><button className="btn" onClick={() => location.reload()}>دریافت دوباره قیمت‌ها</button></> : <Loading label="در حال دریافت قیمت‌ها…"/>}
  </section>;
  const shared = {
    products, page,
    liked,
    add,
    like: (id) =>
      save(liked.includes(id) ? liked.filter((x) => x !== id) : [...liked, id]),
  };
  return (
    <ShopContext.Provider value={info}><Offers.Provider value={offers}>
      <a className="skip-main" href="#content" onClick={e=>{e.preventDefault();document.getElementById("content").focus();}}>رفتن به محتوای اصلی</a>
      <Header page={page} cart={cart} />
      <main id="content" tabIndex={-1} key={["checkout","inventory"].includes(page) ? page : path}>
        {page === "home" && <Hero />}
        {["cart", "checkout", "success", "orders"].includes(page) ? (
          <Cart {...{ page, id, cart, setCart }} />
        ) : page === "forum" ? (
          <Forum key={id} initialPosts={initialPosts} products={products} fragranceId={id} />
        ) : page === "policies" ? <Policies info={info}/> : page === "requests" ? (
          <Service catalog={data.catalog}/>
        ) : page === "support" ? (
          <Support products={products} />
        ) : page === "discover" ? (
          <Ready products={products} />
        ) : page === "quiz" ? (
          <BespokeBrief add={add} kits={cart.filter(i=>kitDetails(i.id))} />
        ) : ["sample-demo", "samples", "passport"].includes(page) ? (
          <Bespoke page={page === "sample-demo" ? "quiz" : page} add={add} />
        ) : View ? (
          <React.Suspense fallback={<Loading label="در حال بارگذاری…"/>}><View section={id} info={info} onSave={setInfo} /></React.Suspense>
        ) : page === "product" && current ? (
          <>
            <Detail {...shared} p={current} initialSize={size} />
            <Collection {...shared} page="home" related={id} />
          </>
        ) : ["shop", "search", "saved", "home"].includes(page) ? (
          <Collection {...shared} />
        ) : (
          <section className="wrap guide-page">
            <h1>این صفحه پیدا نشد.</h1>
            <a className="btn" href={href("/shop")}>
              بازگشت به فروشگاه
            </a>
          </section>
        )}
        {page === "home" && <HomeSections />}
      </main>
      <footer>
        <div className="wrap">
          <a className="brand" href={href("/")}>
            ATRANEH
          </a>
          <div className="footer-col">
            <strong>کشف عطرانه</strong>
            <Nav items={links} page={page} />
            <a href={href("/story")}>درباره ما</a>
            <a href={href("/inventory/dashboard")}>مدیریت کارگاه و سفارش‌ها</a>
          </div>
          <div className="footer-col">
            <strong>
              <a href={href("/account")}>عطرانه من</a>
            </strong>
            <Nav items={extra} />
          </div>
          <div className="footer-col">
            <strong>راهنمای خرید</strong>
            <a href={href("/support")}>راهنمای عطرانه</a>
            <a href={href("/requests")}>پیام‌ها و درخواست‌ها</a>
            <a href={href("/guide")}>راهنمای انتخاب رایحه</a>
            <a href={href("/help")}>پرسش‌های متداول</a>
            <a href={href("/policies")}>ارسال، مرجوعی و تماس</a>
            <small>{manualCheckout?"واریز با تأیید کارگاه":"نسخه نمایشی · بدون پرداخت واقعی"}</small>
          </div>
        </div>
      </footer>
    </Offers.Provider></ShopContext.Provider>
  );
}
class StoreBoundary extends React.Component {
  state={failed:false};
  static getDerivedStateFromError() {return {failed:true};}
  render() {
    return this.state.failed?<section className="wrap cart-end" role="alert">
      <h1>نمایش این صفحه ممکن نشد</h1>
      <p>صفحه را دوباره بارگذاری کن. اگر سفارشی ثبت کردی، ابتدا سفارش‌ها را بررسی کن.</p>
      <button className="btn" onClick={()=>location.reload()}>بارگذاری دوباره</button>
      <a href={href("/orders")}>سفارش‌های من</a>
    </section>:this.props.children;
  }
}
if (!import.meta.env.SSR) {
  const root = document.getElementById("root");
  const legacy = location.hash.slice(2);
  if (connected && location.hash.startsWith("#/") && /^[a-z0-9-]*(\/[a-z0-9-]+)?$/.test(legacy)) {
    location.replace("/" + legacy);
  } else if (root.hasChildNodes()) {
    hydrateRoot(root, <StoreBoundary><App initialInfo={JSON.parse(document.getElementById("shop-info").textContent)} initialPosts={JSON.parse(document.getElementById("store-posts").textContent)} initialPath={route()} initialCatalog={JSON.parse(document.getElementById("store-catalog").textContent)} initialOffers={JSON.parse(document.getElementById("store-offers").textContent)} /></StoreBoundary>);
  } else {
    globalThis.atrImages ||= {};
    const start = () => createRoot(root).render(<StoreBoundary><App /></StoreBoundary>);
    if (connected) start();
    else restorePhotos().then(start,start);
  }
}
