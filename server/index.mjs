import {readInfo} from "./shopInfo.mjs";
import compress from "@fastify/compress";
import {published} from "./forum.mjs";
import {secureRequests,siteOrigin} from "./security.mjs";
import { manualConfig, expireHolds } from "./payments.mjs";
import { moveStock } from "./inventory.mjs";
import { apiLimits } from "./limits.mjs";
import { operations } from "./operations.mjs";
import { readCatalog } from "./catalog.mjs";
import Fastify from "fastify";
import cookie from "@fastify/cookie";
import serve from "@fastify/static";
import pg from "pg";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathsFor, render, manualCheckout } from "../build/ssr/render.js";
import { currentOffers, inventoryRoutes } from "./inventory.mjs";
import { initialize, orderRoutes } from "./orders.mjs";

const { DATABASE_URL, COOKIE_SECRET, SITE_URL = "http://localhost:3000" } = process.env;
if (!DATABASE_URL || !COOKIE_SECRET || COOKIE_SECRET.length < 32) {
  throw new Error("Set DATABASE_URL and a COOKIE_SECRET of at least 32 characters");
}
const site=siteOrigin(SITE_URL,manualCheckout);
const {origin,protocol}=site;
const config = manualCheckout ? manualConfig(process.env) : null;
if ((process.env.CHECKOUT_MODE || "demo") !== (manualCheckout ? "manual" : "demo"))
  throw Error("CHECKOUT_MODE must match the storefront build");
const db = new pg.Pool({ connectionString: DATABASE_URL, connectionTimeoutMillis: 2500 });
db.on("error", () => console.error("PostgreSQL connection lost"));
let staff;
try {staff=JSON.parse(process.env.STAFF_ACCOUNTS || "[]");}
catch {throw Error("Invalid STAFF_ACCOUNTS JSON");}
if(!Array.isArray(staff)) throw Error("Invalid STAFF_ACCOUNTS");
if (config && !(process.env.INVENTORY_TOKEN?.length>=32 || staff.some(account=>account.role==="owner")))
  throw Error("An owner account is required for payment review");
await initialize(db,manualCheckout?"manual":"demo");
const app = Fastify({ trustProxy: process.env.TRUSTED_PROXY_CIDRS?.split(",") || false, bodyLimit: 16384, ajv: { customOptions: { coerceTypes: false, removeAdditional: false } } });
await app.register(compress,{global:false,globalDecompression:false,encodings:["br","gzip"],threshold:1024});
const statusSnapshot = operations(app, db);
secureRequests(app,site);
apiLimits(app);
await app.register(cookie, { secret: COOKIE_SECRET });
await app.register(async api => orderRoutes(api, db, protocol === "https:",config), { prefix: "/api" });
await app.register(async api => inventoryRoutes(api, db, process.env.INVENTORY_TOKEN, staff, statusSnapshot,config), { prefix: "/api" });
const root = resolve("build/store");
const shell = readFileSync(resolve(root, "index.html"), "utf8");
await app.register(serve, { root, serve: false });
app.get("/assets/*", {compress:{encodings:["br","gzip"],threshold:1024}}, (req, reply) => reply.sendFile("assets/" + req.params["*"], { immutable: true, maxAge: "1y" }));
app.get("/images/*", (req, reply) => reply.sendFile("images/" + req.params["*"],{maxAge:"1d"}));
app.get("/El-Messiri-OFL.txt", (_, reply) => reply.sendFile("El-Messiri-OFL.txt"));
app.get("/favicon.ico", (_, reply) => reply.redirect("/images/citrus.webp"));
app.get("/robots.txt", (_, reply) => reply.type("text/plain").send("User-agent: *\nAllow: /\nSitemap: " + origin + "/sitemap.xml\n"));
app.get("/sitemap.xml", async (_, reply) => {
  const urls = pathsFor(await readCatalog(db)).map(path => "<url><loc>" + origin + path + "</loc></url>");
  return reply.type("application/xml").send('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + urls.join("") + "</urlset>");
});
app.get("/*", {compress:{encodings:["br","gzip"],threshold:1024}}, async (req, reply) => {
  const path = req.url.split("?")[0];
  if (path === "/index.html" || path === "/glass/") return reply.redirect("/", 301);
  if (path.length > 1 && path.endsWith("/") && /^\/[a-z0-9/-]+\/$/.test(path) && !path.includes("//")) {
    return reply.redirect(path.slice(0, -1), 301);
  }
  const [catalog,info,posts]=await Promise.all([readCatalog(db),readInfo(db,config),path.startsWith("/forum/")?published(db,path.slice(7)):[]]);
  const { status, head, body } = render(path, origin, pathsFor(catalog).includes(path) ? await currentOffers(db) : undefined, catalog, posts, info, new URLSearchParams(req.url.split("?")[1]).get("size"));
  const html = shell.replace(/<title>.*?<\/title>/, () => head)
    .replace('<div id="root"></div>', () => '<div id="root">' + body + '</div>');
  return reply.code(status).type("text/html").send(html);
});
let timer;
if(config) {
  await expireHolds(db,moveStock);
  timer=setInterval(()=>expireHolds(db,moveStock).catch(()=>console.error("Stock release failed")),30000).unref();
}
app.addHook("onClose", () => { clearInterval(timer); return db.end(); });
await app.listen({ host: process.env.HOST || "127.0.0.1", port: Number(process.env.PORT || 3000) });
for (const signal of ["SIGINT","SIGTERM"]) process.once(signal, () => app.close());
