import { connected } from "./navigation";

export const art = (id) => globalThis.atrImages?.[id] || (connected ? "/images/" : "images/") + id + ".webp";
