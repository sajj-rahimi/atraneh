export const connected = import.meta.env.MODE === "storefront";

export function href(path) {
  return connected ? path : "#" + path;
}

// Keep the current React state while moving between checkout steps.
export function navigate(path, replace = false) {
  if (!connected) {
    if (replace) location.replace(href(path));
    else location.hash = path;
    return;
  }
  if (replace) history.replaceState(null, "", path);
  else history.pushState(null, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

export const manualCheckout = connected && import.meta.env.VITE_CHECKOUT_MODE === "manual";
