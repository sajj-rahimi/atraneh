import { local } from "./store";
import { art } from "./art";
import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  ShoppingBag,
  UserRound,
  Heart,
  Search,
  Menu,
  ArrowLeft,
  Layers,
  X,
  ChevronLeft,
} from "lucide-react";
import "@fontsource-variable/vazirmatn";
import "./main.css";
import Bespoke from "./Bespoke";
import BespokeBrief from "./BespokeBrief";
import Ready from "./Ready";
import Support from "./Support";
import Forum from "./Forum";
import Cart from "./Cart";
import { HomeSections, Guide, Help, Account, Notes } from "./Pages";
import "./pages.css";
import "./spatial.css";

const products = [
  [
    "citrus",
    "نارنجستان",
    "مرکباتی",
    "خنک و شاداب",
    "صبح بهاری در حیاطی پر از شکوفه. ترنج تازه کم‌کم جایش را به بهارنارنج و گرمای ملایم سدر می‌دهد.",
    1500000,
    [
      ["بهارنارنج", 98, "#df8b3d"],
      ["ترنج", 76, "#8a9a66"],
      ["سدر", 48, "#bd9776"],
    ],
  ],
  [
    "leather",
    "چرم تبریز",
    "چرمی",
    "گرم و تلخ",
    "زعفران در آغاز و بوی چرم نرم در میانه، با ردی از کهربا که تا پایان روی پوست می‌ماند.",
    1850000,
    [
      ["چرم", 96, "#935335"],
      ["زعفران", 70, "#e29331"],
      ["کهربا", 58, "#b3844a"],
    ],
  ],
  [
    "orbit",
    "مدار",
    "معدنی",
    "خنک و فلزی",
    "خنکای فلز زیر باران، با شروعی از فلفل صورتی و پایانی آرام از مشک سفید.",
    1650000,
    [
      ["فلزی", 94, "#83969e"],
      ["مشک", 75, "#b1aaa0"],
      ["فلفل صورتی", 50, "#c98687"],
    ],
  ],
  [
    "iris",
    "بنفشه",
    "گلی",
    "پودری و لطیف",
    "بنفشه با طراوت برگ‌های سبز باز می‌شود. نرمی زنبق و مشک سفید به‌آرامی روی پوست باقی می‌ماند.",
    1600000,
    [
      ["زنبق", 95, "#9875a7"],
      ["بنفشه", 80, "#bc9dd3"],
      ["مشک", 48, "#baa798"],
    ],
  ],
  [
    "tea",
    "چای باران",
    "سبز",
    "خنک و گیاهی",
    "تلخی ظریف چای سبز کنار شیرینی انجیر تازه قرار می‌گیرد. در پایان بوی ریشه خس‌خس به یاد خاک باران‌خورده می‌ماند.",
    1450000,
    [
      ["چای سبز", 96, "#899951"],
      ["انجیر", 73, "#915b6e"],
      ["خس‌خس", 56, "#ad885b"],
    ],
  ],
  [
    "amber",
    "شب کاشان",
    "عنبری",
    "گرم و شیرین",
    "زعفران راه را برای گل محمدی باز می‌کند و گرمای عنبر تا ساعت‌ها حس گلبرگ‌ها را زنده نگه می‌دارد.",
    1900000,
    [
      ["گل محمدی", 95, "#c17475"],
      ["زعفران", 78, "#e19336"],
      ["عنبر", 64, "#ad6741"],
    ],
  ],
].map(([id, name, family, mood, description, price, notes]) => ({
  id,
  name,
  family,
  mood,
  description,
  price,
  notes,
  image: art(id),
}));
const links = [
  ["shop", "فروشگاه"],
  ["discover", "پیشنهاد عطر آماده"],
  ["quiz", "عطر اختصاصی"],
  ["forum", "انجمن رایحه‌ها"],
  ["story", "درباره ما"],
];
const extra = [
  ["passport", "شناسنامه عطر من"],
  ["samples", "مقایسه سه نمونه"],
  ["saved", "علاقه‌مندی‌ها"],
  ["orders", "سفارش‌های من"],
];
const money = (n) => n.toLocaleString("fa-IR") + " تومان";
const route = () => location.hash.slice(2) || "home";
function stored(key, initial) {
  const [value, set] = useState(() => {
    try {
      return JSON.parse(local.getItem(key)) ?? initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    local.setItem(key, JSON.stringify(value));
  }, [value]);
  return [value, set];
}
function shine(e) {
  const t = e.currentTarget,
    r = t.getBoundingClientRect();
  t.style.setProperty("--px", (100 * (e.clientX - r.left)) / r.width + "%");
  t.style.setProperty("--py", (100 * (e.clientY - r.top)) / r.height + "%");
}
function Nav({ items }) {
  return items.map(([id, name]) => (
    <a key={id} href={"#/" + id}>
      {name}
    </a>
  ));
}
function Header({ page, cart }) {
  const [glass, toggle] = useState(
      () => {
        const style = new URLSearchParams(location.search).get("style");
        return (style ?? document.documentElement.dataset.defaultStyle) === "glass";
      },
    ),
    [open, expand] = useState(false);
  useEffect(() => {
    document.documentElement.classList.toggle("spatial", glass);
  }, [glass]);
  useEffect(() => {
    const close = (e) => {
      if (e.key === "Escape") expand(false);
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
  }, []);
  useEffect(() => expand(false), [page]);
  const count = cart.reduce((n, p) => n + p.qty, 0);
  return (
    <header
      className="topbar"
      onClick={(e) => e.target.closest("a") && expand(false)}
    >
      <div className="wrap bar">
        <button
          className="burger"
          onClick={() => expand(!open)}
          aria-label="فهرست"
          aria-expanded={open}
        >
          {open ? <X /> : <Menu />}
        </button>
        <a className="brand" href="#/">
          ATRANEH
        </a>
        <nav>
          <Nav items={links} />
        </nav>
        <div className="actions">
          <a href="#/cart" aria-label="سبد خرید">
            <ShoppingBag />
            {count > 0 && <b>{count.toLocaleString("fa")}</b>}
          </a>
          <a className="person" href="#/account" aria-label="عطرانه من">
            <UserRound />
          </a>
          <a href="#/search" aria-label="جستجو">
            <Search />
          </a>
          <button
            className="switch"
            onClick={() => {
              const u = new URL(location.href);
              const style = glass ? "classic" : "glass";
              if (style === (document.documentElement.dataset.defaultStyle ?? "classic")) {
                u.searchParams.delete("style");
              } else {
                u.searchParams.set("style", style);
              }
              try {
                history.replaceState(null, "", u);
              } catch {}
              toggle(!glass);
            }}
            aria-label="حالت شیشه‌ای"
            title={glass ? "بازگشت به حالت کلاسیک" : "نمایش حالت شیشه‌ای"}
            aria-pressed={glass}
          >
            <Layers size={17} />
            <span>{glass ? "شیشه‌ای" : "کلاسیک"}</span>
          </button>
        </div>
      </div>
      {open && (
        <div className="mobile-links">
          <Nav
            items={[
              ["account", "عطرانه من"],
              ...links,
              ...extra,
              ["help", "راهنمای خرید"],
        ["support", "راهنمای عطرانه"],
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
        className="hero-art"
        src={art("kit")}
        alt="سه نمونه عطر عطرانه با برچسب‌های A، B و C"
        fetchPriority="high"
      />
      <div className="wrap">
        <div className="hero-copy">
          <small>BESPOKE PERFUME</small>
          <h1>عطری برای خودت</h1>
          <p>سه نمونه را امتحان کن و رایحه‌ی خودت را انتخاب کن.</p>
          <div className="hero-choices">
            <a href="#/discover" className="btn light">
              پیشنهاد عطر آماده <ArrowLeft size={18} />
            </a>
            <a href="#/quiz" className="btn hero-secondary">
              عطر دست‌ساز
            </a>
            <a href="#/support" className="btn hero-secondary">راهنمای عطرانه</a>
          </div>
        </div>
      </div>
    </section>
  );
}
function Collection({ page, liked, like, related }) {
  const [sort, order] = useState("default"),
    [term, change] = useState(""),
    [family, filter] = useState("");
  const home = page === "home",
    saved = page === "saved";
  const clean = (t) =>
    t
      .toLowerCase()
      .replaceAll("ي", "ی")
      .replaceAll("ك", "ک")
      .replace(/[\s‌]/g, "");
  let list = products.filter(
    (p) =>
      p.id !== related &&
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
    list.sort((a, b) => (a.price - b.price) * (sort === "up" ? 1 : -1));
  return (
    <section className="collection wrap">
      <div className="heading">
        <h2>
          {home
            ? related
              ? "شاید این‌ها را هم بپسندی"
              : "منتخب عطرها"
            : saved
              ? "علاقه‌مندی‌ها"
              : page === "search"
                ? "جستجو"
                : "فروشگاه"}
        </h2>
        {home ? (
          <a href="#/shop">
            مشاهده همه <ArrowLeft size={18} />
          </a>
        ) : (
          <a href={saved ? "#/shop" : "#/saved"}>
            {saved ? "فروشگاه" : "علاقه‌مندی‌ها"} <Heart size={18} />
          </a>
        )}
      </div>
      {!home && !saved && (
        <>
          <input
            className="query"
            type="search"
            autoFocus={page === "search"}
            placeholder="نام عطر، نت یا حال‌و‌هوا"
            aria-label="جستجوی عطر"
            value={term}
            onChange={(e) => change(e.target.value)}
          />
          <div className="filters">
            {["", ...products.map((p) => p.family)].map((f) => (
              <button
                key={f}
                aria-pressed={family === f}
                onClick={() => filter(f)}
              >
                {f || "همه"}
              </button>
            ))}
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
              <option value="up">شیشه ۳۰ میل، ارزان‌ترین</option>
              <option value="down">شیشه ۳۰ میل، گران‌ترین</option>
            </select>
          </div>
        </>
      )}
      {!list.length && (
        <p>
          {saved
            ? "با لمس قلب کنار هر عطر، آن را اینجا ذخیره کن."
            : "عطری با این مشخصات پیدا نشد."}{" "}
          {!saved && (
            <button
              className="rerun"
              onClick={() => {
                filter("");
                change("");
              }}
            >
              پاک کردن فیلترها
            </button>
          )}
        </p>
      )}
      <div className={home ? "grid featured" : "grid"}>
        {list.map((p) => (
          <article className="product-card" key={p.id} onPointerMove={shine}>
            <a href={"#/product/" + p.id}>
              <div className="product-photo">
                <img src={p.image} alt={p.name} />
              </div>
              <h3>{p.name}</h3>
              <div className="sub">
                {p.family}، {p.mood}
              </div>
              <span>
                {home ? "از " + money(150000) : money(p.price) + " · ۳۰ میل"}
              </span>
            </a>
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
function Detail({ p, add, liked, like }) {
  const [full, set] = useState(false);
  const price = full ? p.price : 150000;
  return (
    <section className="wrap detail">
      <div className="product-photo">
        <img src={p.image} alt={p.name} />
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
        <a className="crumb" href="#/shop">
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
              onClick={() => set(!!i)}
            >
              {n}
            </button>
          ))}
        </div>
        <div className="buy glass-dock">
          <strong>{money(price)}</strong>
          <button
            className="btn"
            onClick={() =>
              add({
                ...p,
                id: p.id + (full ? "-30" : "-2"),
                size: full ? "۳۰ میل" : "۲ میل",
                price,
              })
            }
          >
            افزودن به سبد خرید
          </button>
        </div>
        <p>{p.description}</p>
        <Notes id={p.id} />
        <p className="forum-product-link"><a href={"#/forum/" + p.id}>نقد و گفت‌وگو دربارهٔ رایحه <ArrowLeft size={16} /></a></p>
        <a href="#/quiz">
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
        <a href="#/quiz" className="btn">
          شروع طراحی عطر <ArrowLeft />
        </a>
      </div>
    </section>
  );
}
function App() {
  const [path, go] = useState(route),
    [cart, setCart] = stored("atr-cart", []),
    [liked, save] = stored("atr-hearts", []);
  const [page, id] = path.split("/");
  useEffect(() => {
    const change = () => {
      go(route());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  const add = (source) => {
    const { id, name, size, price, profile, image } = source;
    const item = {
      id,
      name,
      size,
      price,
      profile,
      image:
        Object.keys(window.atrImages || {}).find(
          (k) => window.atrImages[k] === image,
        ) || image,
    };
    setCart((c) =>
      c.some((i) => i.id === item.id)
        ? c.map((i) => (i.id === item.id ? { ...i, qty: i.qty + 1 } : i))
        : [...c, { ...item, qty: 1 }],
    );
    location.hash = "/cart";
  };
  const current = products.find((p) => p.id === id);
  const pages = { guide: Guide, help: Help, account: Account, story: Story };
  const View = Object.hasOwn(pages, page) ? pages[page] : null;
  useEffect(() => {
    document.title =
      ([
        ...links,
        ...extra,
        ["help", "راهنمای خرید"],
        ["support", "راهنمای عطرانه"],
        ["account", "عطرانه من"],
        ["cart", "سبد خرید"],
        ["search", "جستجو"],
        ["success", "تأیید سفارش"],
        ["checkout", "تحویل و پرداخت"],
      ].find(([key]) => key === page)?.[1] ||
        current?.name ||
        "عطری برای خودت") + " | عطرانه";
  }, [path]);
  const shared = {
    page,
    liked,
    add,
    like: (id) =>
      save(liked.includes(id) ? liked.filter((x) => x !== id) : [...liked, id]),
  };
  return (
    <>
      <Header page={page} cart={cart} />
      <main key={path}>
        {page === "home" && <Hero />}
        {["cart", "checkout", "success", "orders"].includes(page) ? (
          <Cart {...{ page, cart, setCart }} />
        ) : page === "forum" ? (
          <Forum products={products} fragranceId={id} />
        ) : page === "support" ? (
          <Support products={products} />
        ) : page === "discover" ? (
          <Ready products={products} />
        ) : page === "quiz" ? (
          <BespokeBrief />
        ) : ["sample-demo", "samples", "passport"].includes(page) ? (
          <Bespoke page={page === "sample-demo" ? "quiz" : page} add={add} />
        ) : View ? (
          <View />
        ) : page === "product" && current ? (
          <>
            <Detail {...shared} p={current} />
            <Collection {...shared} page="home" related={id} />
          </>
        ) : ["shop", "search", "saved", "home"].includes(page) ? (
          <Collection {...shared} />
        ) : (
          <section className="wrap guide-page">
            <h1>این صفحه پیدا نشد.</h1>
            <a className="btn" href="#/shop">
              بازگشت به فروشگاه
            </a>
          </section>
        )}
        {page === "home" && <HomeSections />}
      </main>
      <footer>
        <div className="wrap">
          <a className="brand" href="#/">
            ATRANEH
          </a>
          <div className="footer-col">
            <strong>کشف عطرانه</strong>
            <Nav items={links} />
          </div>
          <div className="footer-col">
            <strong>
              <a href="#/account">عطرانه من</a>
            </strong>
            <Nav items={extra} />
          </div>
          <div className="footer-col">
            <strong>راهنمای خرید</strong>
            <a href="#/support">راهنمای عطرانه</a>
            <a href="#/guide">راهنمای انتخاب رایحه</a>
            <a href="#/help">پرسش‌های متداول</a>
            <a href="#/help">ارسال و حریم خصوصی</a>
            <small>نسخه نمایشی · بدون پرداخت واقعی</small>
          </div>
        </div>
      </footer>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
