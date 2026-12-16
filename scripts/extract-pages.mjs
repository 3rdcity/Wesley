// Regenerates netlify/lib/page-defaults.json from the marked-up HTML.
// Run after changing text inside a <!--wm:...--> region: npm run pages
import { readFileSync, writeFileSync } from "node:fs";
import { PAGES, extractPage, PAGE_FILES } from "../netlify/lib/pages.js";
const out = {};
for (const p of PAGES) {
  const html = readFileSync(new URL(`../public/${PAGE_FILES[p.key]}`, import.meta.url), "utf8");
  const { values, missing } = extractPage(html, p.key);
  if (missing.length) throw new Error(`${p.key}: no marker for ${missing.join(", ")}`);
  out[p.key] = values;
}
writeFileSync(new URL("../netlify/lib/page-defaults.json", import.meta.url), JSON.stringify(out, null, 2) + "\n");
console.log("Wrote netlify/lib/page-defaults.json");
