import { cp } from "node:fs/promises";

await cp("dist", "glass", { recursive: true });
