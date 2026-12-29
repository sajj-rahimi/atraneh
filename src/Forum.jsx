import {tones} from "./tones";
import {ordersApi} from "./orders";
import {requestJson,explain} from "./api";
import { connected, href } from "./navigation";
import React, { useState } from "react";
import { ArrowLeft, ArrowRight, Leaf, MessageCircle, PenLine } from "lucide-react";
import { art } from "./art";
import { local } from "./store";
import {Confirm} from "./UI";
import "./forum.css";

export const featured = {
  id: "greenley",
  name: "مارلی گرینلی",
  brand: "Parfums de Marly · Greenley",
  tags: ["جنگلی و سبز", "مرکباتی", "چوبی"],
  image: art("greenley"),
  description: "سیب سبز و مرکبات در شروع، سبزیِ برگ مرکبات در میانه و چوب گرم در پایان. گرینلی برای تو بیشتر حس یک باغ خنک را دارد یا یک جنگل چوبی؟",
};

const states={pending:"در انتظار بررسی",published:"منتشر شده",hidden:"منتشر نشده"};
const storageKey = "atraneh-scent-discussions-v1";

function readEntries() {
  try {
    const data = JSON.parse(local.getItem(storageKey) || "[]");
    return Array.isArray(data) ? data.filter(row => row && typeof row.fragrance === "string" && typeof row.body === "string") : [];
  } catch {
    return [];
  }
}

function Tags({ tags }) {
  return <ul className="forum-tags" aria-label="حال‌وهوای رایحه">{tags.map(tag => <li key={tag}>{tag}</li>)}</ul>;
}

function Thread({ scent, entries, save }) {
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  const [tone, setTone] = useState("");
  const [notice, setNotice] = useState("");

  const [busy,setBusy]=useState(false);
  const [mine,setMine]=useState(null);
  const [more,setMore]=useState([]);
  const [end,setEnd]=useState(false);
  const [failure,setFailure]=useState("");
  React.useEffect(()=>{
    if(connected) ordersApi("my-discussions?fragrance="+scent.id).then(setMine).catch(err=>setFailure(err.message));
  },[scent.id]);
  const visible=[...entries.filter(p=>!p.state||p.state==="published"),...more];
  const personal=connected?mine?.posts:entries;
  const [removed,setRemoved]=useState([]);
  const [reported,setReported]=useState([]);
  async function act(id,action) {
    setBusy(true);
    setFailure("");
    try {
      await ordersApi("discussion/action",{id,action});
      if(action==="remove") {
        setRemoved(ids=>[...ids,id]);
        setMine({posts:mine.posts.filter(p=>p.id!==id)});
      } else setReported(ids=>[...ids,id]);
    } catch(err) {setFailure(err.message);}
    finally {setBusy(false);}
  }
  function controls(id) {
    if(!mine?.posts) return null;
    return <div className="review-actions">{mine.posts.some(p=>p.id===id)?
      <Confirm label="حذف برداشت" busy={busy} onConfirm={()=>act(id,"remove")}>برداشتت برای همیشه حذف شود؟</Confirm>:
      reported.includes(id)?<span role="status">برای بررسی گزارش شد.</span>:
      <Confirm label="گزارش برداشت" busy={busy} onConfirm={()=>act(id,"report")}>این برداشت برای بررسی دوباره به مدیر گزارش شود؟</Confirm>}
    </div>;
  }
  async function older() {
    setBusy(true);
    setFailure("");
    try {
      const rows=await ordersApi("discussion/"+scent.id+"?before="+visible.at(-1).id);
      setMore([...more,...rows]);
      setEnd(rows.length<20);
    } catch(err) {setFailure(err.message);}
    finally {setBusy(false);}
  }
  async function submit(event) {
    event.preventDefault();
    const text = body.trim();
    if (!text) {
      setNotice("کمی دربارهٔ بوی عطر بنویس.");
      return;
    }
    if(connected) {
      setBusy(true);
      setNotice("");
      try {
        const post=await ordersApi("discussion",{fragrance:scent.id,name,tone,body:text});
        setMine({posts:[post,...mine.posts]});
        setBody("");
        setTone("");
        setNotice("برداشتت برای بررسی به مدیر انجمن فرستاده شد.");
      } catch(err) {setNotice(err.message);}
      finally {setBusy(false);}
      return;
    }
    const newest = readEntries();
    save([{
      id: crypto.randomUUID(), fragrance: scent.id, state:"pending", created:Date.now(),
      name: name.trim() || "ناشناس", tone, body: text,
    }, ...newest]);
    setBody("");
    setTone("");
    setNotice("برداشتت در صف بررسی همین مرورگر ثبت شد.");
  }

  const shown=visible.filter(p=>!removed.includes(p.id));
  return <>
    <a className="forum-back" href={href("/forum")}><ArrowRight size={17} /> همهٔ گفت‌وگوها</a>
    <article className="forum-feature">
      <div className="forum-feature-image"><img src={scent.image} alt={scent.id === featured.id ? "تصویر الهام‌گرفته از رایحهٔ سبز و چوبی گرینلی" : scent.name} /></div>
      <div className="forum-feature-copy">
        {scent.brand && <p className="forum-brand" lang="en" dir="ltr">{scent.brand}</p>}
        <h1>{scent.name}</h1>
        <Tags tags={scent.tags} />
        <p>{scent.description}</p>
        {scent.id === featured.id && <a className="forum-source" href="https://parfums-de-marly.com/products/greenley" target="_blank" rel="noreferrer">نت‌ها در صفحهٔ رسمی گرینلی ↗</a>}
      </div>
    </article>

    {scent.id === featured.id && <section className="forum-editorial">
      <h2>از سیب سبز تا چوب گرم</h2>
      <p>در معرفی برند، سیب سبز، ترنج و نارنگی نت‌های آغازین‌اند. پتی‌گرین، که از برگ و شاخهٔ مرکبات به دست می‌آید، وجه سبز عطر را پررنگ می‌کند. در پایه، سدر و چوب کهربایی حال‌وهوای گرم‌تری می‌سازند.</p>
      <p>اگر امتحانش کردی، بگو اول کدام حس را گرفتی و بعد از چند ساعت چه چیزی ماند. دیدگاه تو می‌تواند با این برداشت اولیه فرق داشته باشد.</p>
    </section>}

    <section className="forum-discussion" aria-label="گفت‌وگو دربارهٔ رایحه">
      <div className="forum-heading">
        <h2><MessageCircle size={23} aria-hidden="true" /> برداشت‌ها از رایحه</h2>
        <span>{shown.length.toLocaleString("fa-IR")} برداشت {connected?"در این صفحه":"در این مرورگر"}</span>
      </div>
      {shown.length === 0 && <p className="forum-empty">هنوز برداشتی اینجا ثبت نشده. اگر این عطر را امتحان کرده‌ای، اولین برداشت را بنویس.</p>}
      {shown.map(entry => (
        <article className="forum-entry" key={entry.id}>
          <div className="forum-entry-head"><strong>{entry.name || "ناشناس"}</strong>{entry.tone && <span>{entry.tone}</span>}</div>
          <p dir="auto">{entry.body}</p>{controls(entry.id)}
        </article>
      ))}
      {!connected && entries.some(e=>e.state==="pending") && <a className="cart-text" href={href("/inventory/moderation")}>بررسی در مدیریت انجمن</a>}
      {connected && entries.length===20 && !end && <button className="btn" disabled={busy} onClick={older}>برداشت‌های بیشتر</button>}
      {failure && <p role="alert">{failure}</p>}
      {personal?.filter(p=>p.fragrance===scent.id && p.state && p.state!=="published").map(p=>
        <article className="forum-entry" key={p.id}><strong>برداشت من · {states[p.state]}</strong><p dir="auto">{p.body}</p>{controls(p.id)}</article>)}
      {connected && !mine?.posts ? mine?.guest ?
        <a className="btn" href={href("/account?thread="+scent.id)}>ورود برای نوشتن برداشت</a>
        : !failure && <p role="status">در حال بررسی حساب…</p> :
      <form className="forum-form" onSubmit={submit}>
        <h3><PenLine size={19} aria-hidden="true" /> برداشتت را بنویس</h3>
        <div className="forum-fields">
          <label>نام نمایشی <span>اختیاری</span><input autoComplete="nickname" value={name} onChange={event => setName(event.target.value)} maxLength={40} /></label>
          <label>حال‌وهوا <span>اختیاری</span>
            <select value={tone} onChange={event => setTone(event.target.value)}>
              <option value="">انتخاب حال‌وهوا</option>
              {tones.map(value => <option key={value}>{value}</option>)}
            </select>
          </label>
        </div>
        <label>از بوی عطر بگو
          <textarea required value={body} onChange={event => setBody(event.target.value)} maxLength={1200} rows={4} placeholder="مثلاً شروعش مرکباتی بود و بعد روی پوستم چوبی‌تر شد…" />
        </label>
        <div className="forum-form-footer">
          <button className="btn" disabled={busy} type="submit">{connected?"ارسال برای بررسی":"ذخیرهٔ برداشت"} <ArrowLeft size={17} aria-hidden="true" /></button>
          <small>{connected?"متن و نام نمایشی پس از تأیید عمومی می‌شوند. اطلاعات شخصی ننویس.":"در این پیش‌نمایش، برداشت‌ها فقط در همین مرورگر دیده می‌شوند."}</small>
        </div>
        <div className="forum-notice" role="status">{notice}</div>
      </form>}
    </section>
  </>;
}

export default function Forum({ products, fragranceId, initialPosts=[] }) {
  const [entries, setEntries] = useState(() => connected ? initialPosts : readEntries());

  const fragrances = [featured, ...products.map(product => ({ ...product, tags: [product.family, product.mood] }))];
  const scent = fragrances.find(item => item.id === fragranceId);
  function save(next) {
    local.setItem(storageKey, JSON.stringify(next));
    setEntries(next);
  }
  return <div className="wrap forum-page">
    {scent ? <Thread scent={scent} entries={entries.filter(entry => entry.fragrance === scent.id)} save={save} />
      : fragranceId ? <><h1>این گفت‌وگو پیدا نشد</h1><a href={href("/forum")}>همهٔ گفت‌وگوها <ArrowLeft size={16} /></a></>
      : <>
        <header className="forum-intro">
          <h1>انجمن رایحه‌ها</h1>
          <p>دربارهٔ حس و حال خود عطر حرف بزنیم. از اولین بو تا چیزی که روی پوست می‌ماند.</p>
        </header>
        <article className="forum-feature">
          <a className="forum-feature-image" href={href("/forum/greenley")} aria-label="نقد و گفت‌وگوی مارلی گرینلی"><img src={featured.image} alt="سیب سبز و چوب روی بستر خزه" /></a>
          <div className="forum-feature-copy">
            <p className="forum-brand" lang="en" dir="ltr">{featured.brand}</p>
            <h2>مارلی گرینلی</h2>
            <Tags tags={featured.tags} />
            <p>{featured.description}</p>
            <a className="btn" href={href("/forum/greenley")}>خواندن نقد و گفت‌وگو <ArrowLeft size={17} /></a>
          </div>
        </article>
        <section className="forum-more">
          <h2><Leaf size={22} aria-hidden="true" /> رایحه‌های دیگر</h2>
          <div className="forum-grid">
            {fragrances.slice(1).map(item => (
              <a className="forum-card" key={item.id} href={href("/forum/" + item.id)}>
                <img src={item.image} alt="" loading="lazy" />
                <div>
                  <h3>{item.name}</h3>
                  <p>{item.tags.join(" · ")}</p>
                  <span>گفت‌وگو دربارهٔ رایحه <ArrowLeft size={15} aria-hidden="true" /></span>
                </div>
              </a>
            ))}
          </div>
        </section>
      </>}
  </div>;
}

export function Moderation({token,catalog}) {
  const [state,filter]=useState("pending");
  const [rows,setRows]=useState([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [version,refresh]=useState(0);
  const [after,setAfter]=useState(0);
  const headers={Authorization:"Session "+token};
  React.useEffect(()=>{
    const controller=new AbortController();
    setError("");
    setBusy(true);
    setRows([]);
    const task=connected?requestJson("/api/moderation?state="+state+"&after="+after,{headers,signal:controller.signal}):
      Promise.resolve(readEntries().filter(entry=>(entry.state||"published")===state));
    task.then(result=>{if(!controller.signal.aborted) setRows(result);})
      .catch(e=>{if(!controller.signal.aborted)setError(explain(e));})
      .finally(()=>{if(!controller.signal.aborted)setBusy(false);});
    return ()=>controller.abort();
  },[token,state,after,version,catalog]);
  async function review({id,revision},next) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if(connected) await requestJson("/api/moderation",{method:"POST",headers:{...headers,"Content-Type":"application/json"},
        body:JSON.stringify({id,revision,state:next})});
      else local.setItem(storageKey,JSON.stringify(readEntries().map(p=>p.id===id?{...p,state:next}:p)));
      setNotice(next==="published"?"برداشت منتشر شد.":"برداشت از نمایش عمومی خارج شد.");
      refresh(v=>v+1);
    } catch(e) {
      setError(explain(e,{stale_review:"این برداشت قبلاً بررسی شده است. فهرست را تازه کن."}));
      setBusy(false);
    }
  }
  return <section className="stock-pane review-panel" aria-label="بررسی برداشت‌ها">
    <p>{connected?"فقط برداشت‌های مرتبط با خود رایحه و بدون اطلاعات شخصی را منتشر کن.":"نسخه تمرینی · برداشت‌های همین مرورگر را بررسی کن."}</p>
    <div className="review-actions">
      {Object.entries(connected?{...states,reported:"گزارش‌شده"}:states).map(([key,title])=><button key={key} disabled={busy} aria-pressed={key===state}
        onClick={()=>{filter(key);setAfter(0);setNotice("");refresh(v=>v+1);}}>{title}</button>)}
    </div>
    {error && <p role="alert">{error}</p>}
    <p role="status">{busy?"در حال بررسی…":notice}</p>
    {!busy&&!error&&!rows.length && <p>برداشتی در این فهرست نیست.</p>}
    {rows.map(post=><article key={post.id} className="forum-entry">
      <h2><a href={href("/forum/"+post.fragrance)}>{[featured,...catalog].find(p=>p.id===post.fragrance)?.name||post.fragrance}</a></h2>
      <strong><bdi>{post.name}</bdi> · {post.tone}</strong>
      {post.created && <small> · {new Date(post.created).toLocaleDateString("fa-IR")}</small>}
      <p dir="auto">{post.body}</p>
      {post.reviewer && <small>بررسی‌کننده · {post.reviewer}</small>}
      <div className="review-actions">
        {state!=="published" && <button disabled={busy} onClick={()=>review(post,"published")}>{state==="reported"?"ادامه نمایش":"انتشار"}</button>}
        {state!=="hidden" && <button disabled={busy} onClick={()=>review(post,"hidden")}>{state==="pending"?"رد برداشت":"پنهان کردن"}</button>}
      </div>
    </article>)}
    <div className="review-actions">
      {!!after && <button disabled={busy} onClick={()=>setAfter(0)}>ابتدای فهرست</button>}
      {connected&&rows.length===30 && <button disabled={busy} onClick={()=>setAfter(rows.at(-1).id)}>صفحه بعد</button>}
    </div>
  </section>;
}
