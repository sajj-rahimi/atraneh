import {standardInfo} from "../src/shopInfo.js";
import { photoId, mediaUrl } from "../src/media.js";
import { initialCatalog } from "../src/catalog.js";
import { publicOffers } from "../src/pricing.js";
import React from "react";
import { renderToString, renderToStaticMarkup } from "react-dom/server";
import { App } from "../src/main.jsx";
import { featured } from "../src/Forum.jsx";

const pages = new Map();
function page(path, title, description, image = "/images/kit.webp", type = "WebPage") {
  pages.set(path, { title, description, image, type });
}

page("/", "عطرانه | عطر دست‌ساز و نمونه‌های اختصاصی", "رایحه دلخواهت را پیدا کن، سه نمونه را امتحان کن و عطر شخصی‌ات را انتخاب کن.");
page("/shop", "فروشگاه عطر و نمونه عطر", "عطرهای عطرانه را از مرکباتی تا چرمی با نت‌های اصلی و حجم‌های مختلف مقایسه کن.");
page("/discover", "پیشنهاد عطر آماده", "با پنج سؤال درباره سلیقه و موقعیت استفاده، رایحه‌های مناسب را پیدا کن.");
page("/quiz", "ساخت عطر اختصاصی", "درباره رایحه‌های محبوبت، پخش بو و حال‌وهوای عطرت بگو تا سه نمونه اختصاصی انتخاب کنیم.");
page("/story", "داستان عطرانه", "با کارگاه ساخت عطر و مسیر رسیدن از سه نمونه به رایحه شخصی آشنا شو.", "/images/atelier.webp");
page("/guide", "راهنمای انتخاب رایحه", "نت آغازین، میانی و پایانی را بشناس و تغییر رایحه را روی پوست دنبال کن.");
page("/help", "راهنمای خرید عطر", "پاسخ پرسش‌های رایج درباره نمونه‌ها، شیشه عطر، ارسال و حریم خصوصی.");
page("/policies","ارسال، مرجوعی و تماس با کارگاه","تعرفه پست، دریافت حضوری و شرایط خرید عطرانه.");
page("/support", "پشتیبانی عطرانه", "راهنمای انتخاب عطر، سفارش‌های اختصاصی، خرید عمده و پیگیری سفارش.");
page("/forum", "انجمن نقد و بررسی عطر", "برداشت‌ها و نقدهای رایحه را بخوان و از تجربه‌ات درباره عطرها بنویس.", featured.image);
page("/forum/greenley", "نقد مارلی گرینلی | Parfums de Marly Greenley", featured.description, featured.image, "Article");
function catalogPages(catalog) {
  const entries = new Map(pages);
  for (const product of catalog) {
    const image = photoId.test(product.photo) ? mediaUrl(product.photo,"large") : "/images/" + product.photo + ".webp";
    entries.set("/product/" + product.id, {title:"عطر " + product.name + " | " + product.family, description:product.description, image, type:"Product"});
    entries.set("/forum/" + product.id, {title:"گفت‌وگو درباره عطر " + product.name, image, type:"WebPage",
      description:"تجربه رایحه " + product.name + " روی پوست و برداشت از نت‌های " + product.notes.map(note => note[0]).join("، ")});
  }
  return entries;
}
export const pathsFor = catalog => [...catalogPages(catalog).keys()];
export const publicPaths = pathsFor(initialCatalog);
const privatePaths = new Set(["/inventory/settings","/requests","/inventory/service","/inventory/moderation", "/inventory/dashboard", "/inventory/finance", "/inventory/perfumer", "/inventory/customers", "/inventory/sales", "/inventory/materials", "/inventory/batches", "/inventory/purchases", "/inventory/campaigns", "/inventory/catalog", "/inventory/pricing", "/inventory/fulfillment", "/inventory/reports", "/inventory", "/cart", "/checkout", "/checkout/payment", "/account", "/orders", "/success", "/passport", "/samples", "/sample-demo", "/saved", "/search", "/design-system"]);

export function render(path, origin, offers = publicOffers([]), catalog = initialCatalog, posts = [], info = standardInfo, size) {
  const entry = catalogPages(catalog).get(path);
  if (!entry) {
    const known = privatePaths.has(path) || /^\/success\/\d+$/.test(path);
    return {
      status: known ? 200 : 404,
      head: '<meta name="robots" content="noindex"/><title>عطرانه</title>',
      body: "",
    };
  }
  const { type, description } = entry;
  const title = path === "/" ? entry.title : entry.title + " | عطرانه";
  const url = origin + path;
  const image = origin + entry.image;
  const schema = {
    "@context": "https://schema.org", "@type": type, url, image, description,
    name: entry.title, ...(type === "Article" && { headline: entry.title }),
  };
  if (type === "Product") {
    schema.offers = [2, 30].map(size => {
      const sku = path.split("/").pop() + "-" + size;
      const offer = offers[sku];
      return { "@type": "Offer", sku, url, priceCurrency: "IRR", price: offer.price * 10,
        availability: "https://schema.org/" + (offer.available ? "InStock" : "OutOfStock") };
    });
  }
  const parent=type==="Product"?"/shop":path.startsWith("/forum/")?"/forum":null;
  const crumbs=[["/","عطرانه"],...(parent?[[parent,parent==="/shop"?"فروشگاه":"انجمن رایحه‌ها"]]:[]),[path,title]];
  const trail={"@context":"https://schema.org","@type":"BreadcrumbList",itemListElement:crumbs.map(([p,name],i)=>({
    "@type":"ListItem",position:i+1,name,item:origin+p
  }))};
  const head = renderToStaticMarkup(<>
    <script type="application/json" id="store-catalog" dangerouslySetInnerHTML={{ __html: JSON.stringify(catalog).replaceAll("<", "\\u003c") }} />
    <script type="application/json" id="shop-info" dangerouslySetInnerHTML={{ __html:JSON.stringify(info).replaceAll("<","\\u003c") }}/>
    <script type="application/json" id="store-posts" dangerouslySetInnerHTML={{ __html: JSON.stringify(posts).replaceAll("<", "\\u003c") }} />
    <script type="application/json" id="store-offers" dangerouslySetInnerHTML={{ __html: JSON.stringify(offers).replaceAll("<", "\\u003c") }} />
    {path!=="/"&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(trail).replaceAll("<","\\u003c")}}/>}
    <meta property="og:site_name" content="عطرانه"/>
    <meta name="twitter:card" content="summary_large_image"/>
    <title>{title}</title>
    <meta name="description" content={description} />
    <link rel="canonical" href={url} />
    <meta property="og:locale" content="fa_IR" />
    <meta property="og:type" content={type === "Article" ? "article" : "website"} />
    <meta property="og:title" content={title} />
    <meta property="og:description" content={description} />
    <meta property="og:url" content={url} />
    <meta property="og:image" content={image} />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replaceAll("<", "\\u003c") }} />
  </>);
  return { status: 200, head, body: renderToString(<App initialSize={size} initialInfo={info} initialPosts={posts} initialCatalog={catalog} initialOffers={offers} initialPath={path.slice(1) || "home"} />) };
}
export { manualCheckout } from "../src/navigation.js";
