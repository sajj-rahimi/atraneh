// Some offline viewers disable Web Storage. Keep the demo usable in that tab.
function storage(type) {
  const fallback = new Map();
  return {
    getItem(key) {
      try {
        return window[type].getItem(key) ?? fallback.get(key);
      } catch {
        return fallback.get(key);
      }
    },
    setItem(key, value) {
      fallback.set(key, value);
      try {
        window[type].setItem(key, value);
      } catch {
        /* volatile only */
      }
    },
  };
}
export const local = storage("localStorage");
export const session = storage("sessionStorage");
