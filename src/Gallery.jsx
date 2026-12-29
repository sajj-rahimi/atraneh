import {explain} from './api';
import React, { useState } from "react";
import { art } from "./art";
import { upload } from "./uploads";
import { initialCatalog } from "./catalog";
import { number } from "./workshop";

export default function Gallery({entry,set,token,busy,uploading,setUploading}) {
  const [error,warn] = useState("");
  const photos = entry.gallery || [entry.photo];
  function change(list) {
    set(previous=>({...previous,photo:list[0],gallery:list}));
  }
  async function receive(e) {
    const files = Array.from(e.target.files);
    e.target.value = "";
    warn("");
    if (files.length+photos.length>6) return warn("حداکثر شش تصویر انتخاب کن.");
    setUploading(true);
    const list = [...photos];
    try {
      for (const file of files) list.push(await upload(file,token));
    } catch(error) {
      warn(explain(error,{},"بارگذاری انجام نشد. نوع و حجم فایل، دسترسی و فضای ذخیره‌سازی را بررسی کن."));
    } finally {
      change(list);
      setUploading(false);
    }
  }
  return <fieldset className="gallery-editor" disabled={busy || uploading}>
    <legend>گالری محصول · {number(photos.length)} از ۶</legend>
    <small>تصاویر عمومی هستند. فقط عکس محصول را بارگذاری کن. برای انتخاب جلد روی تصویر بزن.</small>
    <div className="gallery-list">{photos.map((id,i)=><div key={id}>
      <button type="button" aria-pressed={i===0} onClick={()=>change([id,...photos.filter(x=>x!==id)])}>
        <img src={art(id,"small")} alt={"عکس "+number(i+1)}/>{i===0?"جلد":"انتخاب جلد"}
      </button>
      <button type="button" disabled={photos.length===1} onClick={()=>change(photos.filter(x=>x!==id))}>حذف از گالری</button>
    </div>)}</div>
    <label>افزودن عکس · JPG، PNG یا WebP تا ۱۰ مگابایت
      <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={photos.length>=6} onChange={receive}/>
    </label>
    {uploading && <small role="status">در حال آماده‌سازی تصویر…</small>}
    {error && <p role="alert">{error}</p>}
    <small>تصاویر آماده · برای افزودن انتخاب کن</small>
    <div className="catalog-art">{initialCatalog.map(p =>
      <button key={p.id} type="button" disabled={photos.includes(p.id)||photos.length>=6} onClick={()=>change([...photos,p.id])}><img src={art(p.id)} alt={p.name}/></button>)}</div>
  </fieldset>;
}
