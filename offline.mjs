import fs from "node:fs";
const read = (path) => fs.readFileSync("dist/" + path, "utf8");
const uri = (path, mime) =>
  "data:" +
  mime +
  ";base64," +
  fs.readFileSync("dist/" + path).toString("base64");
let html = read("index.html");
const images = Object.fromEntries(
  ["kit", "citrus", "leather", "orbit", "iris", "tea", "amber", "atelier", "greenley"].map(
    (id) => [id, uri("images/" + id + ".webp", "image/webp")],
  ),
);
html = html
  .replace(
    /<script [^>]*src="(.*?)"><\/script>/,
    (_, file) =>
      '<script type="module">window.atrImages=' +
      JSON.stringify(images) +
      ";" +
      read(file).replaceAll("</script", "<\\/script") +
      "</script>",
  )
  .replace(
    /<link rel="stylesheet" crossorigin href="(.*?)">/,
    (_, file) =>
      "<style>" +
      read(file).replace(
        /url\(\.\/(.*?)\)/g,
        (_, font) => "url(" + uri("assets/" + font, "font/woff2") + ")",
      ) +
      "</style>",
  );
fs.writeFileSync("Atraneh.html", html);
