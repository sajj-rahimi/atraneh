import { practice } from "./workshop";
import { useEffect, useState } from "react";
import { connected } from "./navigation";

export function useAvailability(sku) {
  const [stock, setStock] = useState(null);
  useEffect(() => {
    if (!sku) return;
    if (!connected) {
      setStock(Object.fromEntries(practice().stock.map(row => [row.sku, row.available > 0])));
      return;
    }
    const controller = new AbortController();
    fetch("/api/availability", { signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then(setStock)
      .catch(() => { if (!controller.signal.aborted) setStock(null); });
    return () => controller.abort();
  }, [sku]);
  return stock?.[sku];
}
