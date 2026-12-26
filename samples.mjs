import { cp, readFile, writeFile } from "node:fs/promises";

const entry = await readFile("dist/index.html", "utf8");

for (const style of ["classic", "glass"]) {
  await cp("dist", style, { recursive: true });
  await writeFile(
    style + "/index.html",
    entry.replace("<html ", '<html data-default-style="' + style + '" '),
  );
}
