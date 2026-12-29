import React, { useEffect, useRef, useState } from "react";
import {
  Settings, Boxes, ChartColumn, ChevronLeft, ClipboardList, Factory, FlaskConical,
  PackageCheck, PackageOpen, PanelRight, ReceiptText, Sprout, Tags,
  MessageCircle, LayoutDashboard, Wallet, TicketPercent, Users, Warehouse, X,
} from "lucide-react";
import { href } from "./navigation";
import { number } from "./workshop";

const groups = [
  ["فروش و مشتریان", [
    ["dashboard", "نمای کلی", LayoutDashboard],
    ["fulfillment", "سفارش‌ها", PackageCheck],
    ["service", "درخواست‌ها و مرجوعی", MessageCircle],
    ["customers", "مشتریان", Users],
    ["perfumer", "میز عطرساز", FlaskConical],
    ["sales", "تحلیل فروش", ChartColumn],
    ["finance", "مدیریت مالی", Wallet],
  ]],
  ["فروشگاه", [
    ["settings","تنظیمات فروشگاه",Settings],
    ["catalog", "کاتالوگ عطر", Sprout],
    ["moderation", "مدیریت انجمن", MessageCircle],
    ["pricing", "قیمت‌گذاری", Tags],
    ["campaigns", "کدهای تخفیف", TicketPercent],
  ]],
  ["انبار و تولید", [
    ["inventory", "موجودی محصولات", Boxes],
    ["materials", "مواد و بسته‌بندی", PackageOpen],
    ["purchases", "دفتر خرید", ReceiptText],
    ["batches", "بررسی تولید", Factory],
    ["reports", "گزارش انبار", ClipboardList],
  ]],
];

export const tabs = Object.fromEntries(groups.flatMap(([,items]) => items));

export default function WorkshopNav({ tab, restricted, busy, switchTab, data }) {
  const drawer = useRef(null);
  const [compact, setCompact] = useState(() => matchMedia("(max-width: 1039px)").matches);
  useEffect(() => {
    const media = matchMedia("(max-width: 1039px)");
    const resize = () => setCompact(media.matches);
    media.addEventListener("change",resize);
    return () => media.removeEventListener("change",resize);
  }, []);
  useEffect(() => {
    drawer.current?.close();
  }, [tab]);

  const counts = {
    fulfillment: data.orders?.filter(o => (o.stage ?? 0) >= 0 && (o.stage ?? 0) < 3).length,
    perfumer: data.cases?.filter(c => c.stage === 0 || c.stage === 3).length,
  };
  const menu = <>
    <div className="workshop-brand">
      <Warehouse size={21}/> مدیریت کارگاه
      {compact && <button aria-label="بستن منوی مدیریت" onClick={()=>drawer.current.close()}><X size={20}/></button>}
    </div>
    <nav className="workshop-nav" aria-label="بخش‌های مدیریت کارگاه">
      {groups.map(([title,items]) => {
        const links = items.filter(([key]) => !restricted || key===restricted);
        if (!links.length) return null;
        return <div key={title} className="workshop-group">
          <span>{title}</span>
          {links.map(([key,label,Icon]) => <a key={key}
            href={href(key==="inventory" ? "/inventory" : "/inventory/"+key)}
            aria-current={tab===key ? "page" : undefined} aria-disabled={busy || undefined}
            onClick={event=>{
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
              if (busy) return;
              drawer.current?.close();
              switchTab(key);
            }}>
            <Icon size={18} strokeWidth={1.7}/>{label}
            {counts[key]>0 ? <b title={key==="perfumer"?"در انتظار بررسی":"سفارش در جریان"}>{number(counts[key])}</b>
              : tab===key && <ChevronLeft size={16}/>}
          </a>)}
        </div>;
      })}
    </nav>
  </>;
  if (!compact) return <aside className="stock-pane workshop-sidebar">{menu}</aside>;
  return <>
    <button className="workshop-trigger" aria-haspopup="dialog" onClick={()=>drawer.current.showModal()}>
      <PanelRight size={19}/> منوی مدیریت کارگاه
    </button>
    <dialog className="workshop-drawer" ref={drawer} aria-label="مدیریت کارگاه"
      onClick={e=>{if (e.clientX < e.currentTarget.getBoundingClientRect().left) drawer.current.close();}}>
      {menu}
    </dialog>
  </>;
}
