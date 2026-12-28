import { useEffect, useState } from "react";
import { connected } from "./navigation";

export function useAvailability(sku) {
  const [stock, setStock] = useState(null);
  useEffect(() => {
    if (!connected || !sku) return;
    const controller = new AbortController();
    fetch("/api/availability", { signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then(setStock)
      .catch(() => { if (!controller.signal.aborted) setStock(null); });
    return () => controller.abort();
  }, [sku]);
  return stock?.[sku];
}
