// Round trip: read the defaults out of each page, write them back in, and
// compare. Also lists fields that have no marker in the HTML.
import { readFileSync } from "node:fs";
import { PAGES, PAGE_FILES, extractPage, applyPage } from "../netlify/lib/pages.js";
let bad = 0;
for (const p of PAGES) {
  const html = readFileSync(new URL(`../public/${PAGE_FILES[p.key]}`, import.meta.url), "utf8");
  const { values, missing } = extractPage(html, p.key);
  if (missing.length) { bad++; console.log(p.key, "missing:", missing.join(", ")); }
  const again = applyPage(html, p.key, values);
  if (again !== html) {
    bad++;
    let i = 0; while (again[i] === html[i]) i++;
    console.log(p.key, "differs at", i, "\n file: ", JSON.stringify(html.slice(i - 80, i + 120)), "\n again:", JSON.stringify(again.slice(i - 80, i + 120)));
  }
}
process.exit(bad ? 1 : 0);
