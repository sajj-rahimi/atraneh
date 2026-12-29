import React,{useRef} from "react";
import {ArrowLeftRight,X} from "lucide-react";
import {href} from "./navigation";

export default function Compare({items,clear,offers}) {
  const ref=useRef(null);
  return <>
    <div className="compare-bar">
      <span role="status">{items.length===1?"یک عطر دیگر انتخاب کن":items.length===3?"حداکثر ۳ عطر":items.length.toLocaleString("fa-IR")+" عطر انتخاب شد"}</span>
      <button disabled={items.length<2} onClick={()=>ref.current.showModal()}><ArrowLeftRight size={18}/> مقایسه</button>
      <button aria-label="پاک کردن مقایسه" onClick={clear}><X size={18}/></button>
    </div>
    <dialog className="compare-sheet" aria-labelledby="compare-title" ref={ref}>
      <div><h2 id="compare-title">مقایسه رایحه‌ها</h2><button aria-label="بستن مقایسه" onClick={()=>ref.current.close()}><X/></button></div>
      <section style={{"--columns":items.length}}>
        {items.map(p=><article key={p.id}>
          <img src={p.image} alt=""/>
          <h3>{p.name}</h3>
          <p>{p.family} · {p.mood}</p>
          <ul>{p.notes.map(([n,w,c])=><li key={n}>{n}<i style={{width:w+"%",background:c}}/></li>)}</ul>
          {[2,30].map(size=>{
            const offer=offers[p.id+"-"+size];
            return <a key={size} href={href("/product/"+p.id+"?size="+size)}>
              {size===2?"نمونه ۲ میل":"شیشه ۳۰ میل"}<strong>{offer.available?offer.price.toLocaleString("fa-IR")+" تومان":"ناموجود"}</strong>
            </a>;
          })}
        </article>)}
      </section>
    </dialog>
  </>;
}
