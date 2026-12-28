import { connected } from "./navigation";
import { mediaUrl, photoId } from "./media";

export function art(id,size="medium") {
  if (globalThis.atrImages?.[id]) return globalThis.atrImages[id];
  if (photoId.test(id)) {
    if (connected) return mediaUrl(id,size);
    id = "kit";
  }
  return (connected ? "/images/" : "images/") + id + ".webp";
}
