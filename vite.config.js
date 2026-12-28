import { readFileSync } from "node:fs";

// GitHub Pages serves the root redirect. Vite serves the storefront itself.
export default ({ mode }) => ({
  build: mode === "offline" ? { rolldownOptions: { output: { codeSplitting: false } } } : {},
  plugins: [{
    name: "storefront-entry",
    transformIndexHtml: {
      order: "pre",
      handler: () => readFileSync(new URL("./storefront.html", import.meta.url), "utf8"),
    },
  }],
});
