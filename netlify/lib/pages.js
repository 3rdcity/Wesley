// Editable page text (Home, About, PluriCarb and the page intros).
//
// The HTML files mark each editable region with comments:
//   <!--wm:about.bio_heading-->Studying how law…<!--/wm:about.bio_heading-->
// and attributes with data-wm-attr="href:about.video_url bg:about.portrait".
// Lists hold their items as <!--item-->…<!--/item-->; the first item in the
// file is the template, and fields inside it are marked with a leading dot
// (<!--wm:.title-->…<!--/wm:.title-->, data-wm-attr="href:.url"). <!--wm:.n-->
// is the item number (01, 02…). data-wm-if="key" hides an element when that
// field is empty.
//
// The text in the HTML files is the default. Only fields changed in the admin
// are stored (Blobs doc "pages"), and the edge function writes them into the
// page before it is served. Keep this file free of imports: it runs in Deno
// (edge) and Node (functions, tests).

const LINK_STYLE = "color: #8a6a3e; border-bottom: 1px solid currentColor";

const RICH_HINT = "Plain text. *Italics* with stars, links as [words](https://…).";
const PARAS_HINT = "Leave an empty line between paragraphs. *Italics* with stars, links as [words](https://…).";

// Field types: text (one line, or several with long: true), rich (text with
// italics and links), paras (several rich paragraphs), url, image, list.
export const PAGES = [
  {
    key: "home", label: "Home", path: "/",
    sections: [
      { title: "Top of the page", fields: [
        { key: "hero_title", label: "Big heading", type: "text", max: 80 },
        { key: "hero_subtitle", label: "Line under it", type: "text", long: true, max: 300, hint: "Each line here is a line on the page." },
        { key: "hero_button", label: "Button text", type: "text", max: 40 },
        { key: "hero_button_url", label: "Button link", type: "url" },
        { key: "hero_image", label: "Background photo", type: "image", hint: "Wide landscape photos work best. A dark shade is laid over it so the text stays readable." },
        { key: "hero_image_alt", label: "Photo description", type: "text", max: 200 },
      ] },
      { title: "About Wesley", fields: [
        { key: "about_lead", label: "Opening sentence (large)", type: "rich", max: 600, hl: "color: #8a6a3e", hint: RICH_HINT + " ==Words between double equals== show in the gold colour." },
        { key: "about_body", label: "Paragraphs under it", type: "paras", max: 4000, hint: PARAS_HINT },
      ] },
      { title: "Three cards", fields: [
        { key: "card_project", label: "Dark card: text", type: "rich", max: 300, hl: "color: #8f887c", hint: "==Words between double equals== show in grey." },
        { key: "card_project_meta", label: "Dark card: small line", type: "text", max: 60 },
        { key: "portrait", label: "Portrait", type: "image" },
        { key: "portrait_alt", label: "Portrait description", type: "text", max: 200 },
        { key: "portrait_name", label: "Name on the portrait", type: "text", max: 60 },
        { key: "portrait_role", label: "Role on the portrait", type: "text", max: 60 },
        { key: "card_big", label: "White card: big word", type: "text", max: 20 },
        { key: "card_title", label: "White card: title", type: "text", max: 60 },
        { key: "card_text", label: "White card: text", type: "text", max: 200 },
        { key: "card_facts", label: "White card: facts", type: "list", max_items: 5, add: "Add a fact", fields: [
          { key: "label", label: "Label", type: "text", max: 30 },
          { key: "value", label: "Value", type: "text", max: 60 },
        ] },
      ] },
      { title: "Research areas", fields: [
        { key: "research_text", label: "Text next to the research tiles", type: "text", long: true, max: 300, hint: "The tiles themselves are edited under Research. If this starts with “Four connected strands”, the number follows the strands list." },
      ] },
      { title: "Current project", fields: [
        { key: "project_heading", label: "Heading", type: "text", max: 120 },
        { key: "project_tags", label: "Tags", type: "list", max_items: 6, add: "Add a tag", fields: [{ key: "tag", label: "Tag", type: "text", max: 40 }] },
        { key: "project_points", label: "Fold-out points", type: "list", max_items: 6, add: "Add a point", fields: [
          { key: "title", label: "Title", type: "text", max: 80 },
          { key: "text", label: "Text", type: "text", long: true, max: 300 },
        ] },
        { key: "project_card_label", label: "Card: small line", type: "text", max: 60 },
        { key: "project_card_text", label: "Card: text", type: "text", long: true, max: 300 },
        { key: "project_card_title", label: "Card: title", type: "text", max: 40 },
        { key: "project_image", label: "Card photo", type: "image" },
        { key: "project_image_alt", label: "Card photo description", type: "text", max: 200 },
        { key: "project_image_label", label: "Label on the photo", type: "text", max: 40 },
      ] },
      { title: "Selected publications", fields: [
        { key: "selected_heading", label: "Heading", type: "text", max: 80 },
        { key: "selected", label: "Cards", type: "list", max_items: 6, add: "Add a card", hint: "Three cards fill one row.", fields: [
          { key: "year", label: "Year", type: "text", max: 20 },
          { key: "title", label: "Title", type: "text", max: 200 },
          { key: "citation", label: "Citation", type: "rich", max: 300, hint: "*Journal name* in stars shows in italics." },
          { key: "link_label", label: "Link text", type: "text", max: 40 },
          { key: "url", label: "Link", type: "url" },
        ] },
      ] },
      { title: "Public engagement", fields: [
        { key: "engagement_text", label: "Text", type: "rich", max: 1000, hint: RICH_HINT },
        { key: "engagement_links", label: "Buttons", type: "list", max_items: 5, add: "Add a button", fields: [
          { key: "label", label: "Button text", type: "text", max: 60 },
          { key: "url", label: "Link", type: "url" },
        ] },
      ] },
      { title: "Get in touch (bottom of the page)", fields: [
        { key: "contact_heading", label: "Heading", type: "text", max: 60 },
        { key: "contact_text", label: "Text", type: "text", max: 200 },
      ] },
    ],
  },
  {
    key: "about", label: "About", path: "/about",
    sections: [
      { title: "Top of the page", fields: [
        { key: "eyebrow", label: "Small gold line", type: "text", max: 120 },
        { key: "intro", label: "Intro", type: "text", long: true, max: 400 },
      ] },
      { title: "Biography", fields: [
        { key: "portrait", label: "Portrait", type: "image", hint: "Tall photos work best." },
        { key: "portrait_alt", label: "Portrait description", type: "text", max: 200 },
        { key: "bio_heading", label: "Heading", type: "text", max: 160 },
        { key: "bio", label: "Biography", type: "paras", max: 6000, hint: PARAS_HINT },
        { key: "video_label", label: "Video link text", type: "text", max: 120 },
        { key: "video_url", label: "Video link", type: "url", hint: "Leave empty to hide the video link." },
        { key: "linkedin_label", label: "LinkedIn button text", type: "text", max: 40 },
        { key: "linkedin_url", label: "LinkedIn link", type: "url" },
      ] },
      { title: "Interdisciplinary training", fields: [
        { key: "disciplines_label", label: "Small heading", type: "text", max: 60 },
        { key: "disciplines", label: "Disciplines", type: "list", max_items: 4, add: "Add a discipline", fields: [
          { key: "title", label: "Name", type: "text", max: 30 },
          { key: "text", label: "Text", type: "text", long: true, max: 200 },
        ] },
      ] },
      { title: "Positions", fields: [
        { key: "positions_heading", label: "Heading", type: "text", max: 60 },
        { key: "positions_a_heading", label: "Left column heading", type: "text", max: 60 },
        { key: "positions_a", label: "Left column", type: "list", max_items: 20, add: "Add a position", fields: [
          { key: "years", label: "Years", type: "text", max: 30 },
          { key: "title", label: "Role", type: "text", max: 200 },
          { key: "org", label: "Where", type: "text", max: 200 },
        ] },
        { key: "positions_b_heading", label: "Right column heading", type: "text", max: 60 },
        { key: "positions_b", label: "Right column", type: "list", max_items: 20, add: "Add a position", fields: [
          { key: "years", label: "Years", type: "text", max: 30 },
          { key: "title", label: "Role", type: "text", max: 200 },
          { key: "org", label: "Where", type: "text", max: 200 },
        ] },
      ] },
      { title: "Education", fields: [
        { key: "education_heading", label: "Heading", type: "text", max: 60 },
        { key: "education", label: "Degrees", type: "list", max_items: 10, add: "Add a degree", fields: [
          { key: "years", label: "Year", type: "text", max: 30 },
          { key: "title", label: "Degree", type: "text", max: 200 },
          { key: "org", label: "University", type: "text", max: 200 },
          { key: "note", label: "Note (optional)", type: "text", long: true, max: 500, hint: "For example the thesis title. Shown in italics." },
        ] },
      ] },
      { title: "Fellowships, grants and distinctions", fields: [
        { key: "fellowships_heading", label: "Heading", type: "text", max: 80 },
        { key: "fellowships", label: "Items", type: "list", max_items: 15, add: "Add an item", fields: [
          { key: "years", label: "Years", type: "text", max: 30 },
          { key: "title", label: "Title", type: "text", max: 200 },
          { key: "org", label: "Details", type: "text", max: 300 },
        ] },
      ] },
      { title: "Theoretical approach", fields: [
        { key: "theory_heading", label: "Heading", type: "text", max: 60 },
        { key: "theory", label: "Ideas", type: "list", max_items: 4, add: "Add an idea", fields: [
          { key: "title", label: "Title", type: "text", max: 60 },
          { key: "text", label: "Text", type: "text", long: true, max: 400 },
        ] },
        { key: "languages", label: "Languages", type: "text", max: 200 },
      ] },
      { title: "Bottom of the page", fields: [
        { key: "cta_heading", label: "Big text", type: "text", long: true, max: 60, hint: "Each line here is a line on the page." },
        { key: "cta_button", label: "Button text", type: "text", max: 40 },
      ] },
    ],
  },
  {
    key: "pluricarb", label: "PluriCarb", path: "/pluricarb",
    sections: [
      { title: "Top of the page", fields: [
        { key: "eyebrow", label: "Small gold line", type: "text", max: 120 },
        { key: "full_title", label: "Full project title", type: "text", max: 200 },
        { key: "question", label: "Research question", type: "text", long: true, max: 400 },
      ] },
      { title: "Key facts", fields: [
        { key: "facts", label: "Facts", type: "list", max_items: 8, add: "Add a fact", fields: [
          { key: "label", label: "Label", type: "text", max: 40 },
          { key: "value", label: "Value", type: "rich", max: 300, hint: "Links as [words](https://…)." },
        ] },
        { key: "image", label: "Wide photo", type: "image" },
        { key: "image_alt", label: "Photo description", type: "text", max: 200 },
      ] },
      { title: "Background", fields: [
        { key: "background_heading", label: "Heading", type: "text", max: 160 },
        { key: "background", label: "Text", type: "paras", max: 4000, hint: PARAS_HINT },
      ] },
      { title: "What the project examines", fields: [
        { key: "objectives_heading", label: "Heading", type: "text", max: 120 },
        { key: "objectives", label: "Lines of inquiry", type: "list", max_items: 10, add: "Add a line of inquiry", hint: "Numbered automatically.", fields: [
          { key: "title", label: "Title", type: "text", max: 80 },
          { key: "text", label: "Text", type: "text", long: true, max: 300 },
        ] },
      ] },
      { title: "Who the findings are for", fields: [
        { key: "audiences_label", label: "Small heading", type: "text", max: 80 },
        { key: "audiences", label: "Audiences", type: "list", max_items: 6, add: "Add an audience", fields: [
          { key: "title", label: "Who", type: "text", max: 40 },
          { key: "text", label: "Text", type: "text", long: true, max: 200 },
        ] },
      ] },
      { title: "Outputs", fields: [
        { key: "outputs_heading", label: "Heading", type: "text", max: 80 },
        { key: "outputs", label: "Outputs", type: "list", max_items: 20, add: "Add an output", fields: [
          { key: "label", label: "Kind and year", type: "text", max: 60, hint: "For example Presentation · 2026" },
          { key: "title", label: "Title", type: "text", max: 300 },
          { key: "details", label: "Details", type: "rich", max: 400, hint: "Links as [words](https://…)." },
        ] },
      ] },
      { title: "Funding acknowledgement", fields: [
        { key: "acknowledgement", label: "Text", type: "text", long: true, max: 1000, hint: "EU rules ask for this wording. Change it only if the grant terms change." },
      ] },
    ],
  },
  {
    key: "research", label: "Research intro", path: "/research",
    sections: [
      { title: "Top of the page", fields: [
        { key: "lead", label: "Opening line", type: "text", max: 200 },
        { key: "intro", label: "Intro", type: "text", long: true, max: 400, hint: "If this starts with “Four connected strands”, the number follows the strands list." },
      ] },
      { title: "Research communities band", fields: [
        { key: "communities_eyebrow", label: "Small line", type: "text", max: 60 },
        { key: "communities_heading", label: "Heading", type: "text", max: 80 },
      ] },
    ],
  },
  {
    key: "publications", label: "Publications intro", path: "/publications",
    sections: [
      { title: "Top of the page", fields: [
        { key: "title", label: "Page heading", type: "text", long: true, max: 60, hint: "Each line here is a line on the page." },
        { key: "intro", label: "Intro", type: "text", long: true, max: 400 },
      ] },
    ],
  },
  {
    key: "workshops", label: "Workshops intro", path: "/workshops",
    sections: [
      { title: "Top of the page", fields: [
        { key: "title", label: "Page heading", type: "text", max: 60 },
        { key: "intro", label: "Intro", type: "text", long: true, max: 400 },
        { key: "list_heading", label: "List heading", type: "text", max: 80 },
      ] },
    ],
  },
  {
    key: "contact", label: "Contact intro", path: "/contact",
    sections: [
      { title: "Top of the page", fields: [
        { key: "title", label: "Page heading", type: "text", long: true, max: 60, hint: "Each line here is a line on the page." },
        { key: "intro", label: "Intro", type: "text", long: true, max: 400 },
      ] },
    ],
  },
];

export const PAGE_FILES = { home: "index.html", about: "about.html", pluricarb: "pluricarb.html", research: "research.html", publications: "publications.html", workshops: "workshops.html", contact: "contact.html" };

export function pageDef(key) { return PAGES.find((p) => p.key === key) || null; }
export function pageFields(page) { return page.sections.flatMap((s) => s.fields); }

// ---------- text <-> HTML ----------

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escAttr = (s) => esc(s).replace(/"/g, "&quot;");
const decode = (s) => String(s)
  .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const safeUrl = (u) => (/^(https?:|mailto:|tel:|\/|#)/i.test(u) && !/^\/\//.test(u) ? u : "");

function textHtml(v) { return esc(v).replace(/\n/g, "<br>"); }

function richHtml(v, hl) {
  let s = esc(v);
  s = s.replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, (m, label, url) => {
    const href = safeUrl(decode(url));
    if (!href) return label;
    const ext = /^https?:/i.test(href);
    return `<a href="${escAttr(href)}"${ext ? ' target="_blank" rel="noopener"' : ""} style="${LINK_STYLE}">${label}</a>`;
  });
  s = s.replace(/\*([^*\n]+)\*/g, "<em>$1</em>");
  s = s.replace(/==([^=\n]+)==/g, `<span style="${hl || "color: #8a6a3e"}">$1</span>`);
  return s.replace(/\n/g, "<br>");
}

function htmlToText(h) { return decode(h.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "")).trim(); }

function htmlToRich(h) {
  let s = h.replace(/<br\s*\/?>/gi, "\n");
  s = s.replace(/<a\s[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (m, href, inner) => `[${inner}](${decode(href)})`);
  s = s.replace(/<em>([\s\S]*?)<\/em>/gi, "*$1*");
  s = s.replace(/<span\s[^>]*>([\s\S]*?)<\/span>/gi, "==$1==");
  return decode(s.replace(/<[^>]+>/g, "")).trim();
}

// ---------- regions ----------

const TOP = /<!--wm:([a-z_]+)\.([a-z0-9_]+)-->([\s\S]*?)<!--\/wm:\1\.\2-->/g;
const SUB = /<!--wm:\.([a-z0-9_]+)-->([\s\S]*?)<!--\/wm:\.\1-->/g;
const ITEM = /<!--item-->([\s\S]*?)<!--\/item-->/g;
const ATTR_TAG = /<[a-z][a-z0-9]*\s[^>]*data-wm-(?:attr|if)="[^"]*"[^>]*>/gi;

function renderValue(def, value, inner) {
  if (def.type === "list") return renderList(def, value || [], inner);
  if (def.type === "rich") return richHtml(value || "", def.hl);
  if (def.type === "paras") {
    const open = (inner.match(/<p\b[^>]*>/i) || ["<p>"])[0];
    return String(value || "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
      .map((p) => open + richHtml(p, def.hl) + "</p>").join("\n");
  }
  return textHtml(value || "");
}

function renderList(def, items, inner) {
  const first = [...inner.matchAll(ITEM)][0];
  if (!first) return inner;
  const tpl = first[1];
  const subs = Object.fromEntries(def.fields.map((f) => [f.key, f]));
  return items.map((item, i) => {
    const get = (k) => (k === "n" ? String(i + 1).padStart(2, "0") : item[k] ?? "");
    let out = tpl.replace(SUB, (m, k, cur) => `<!--wm:.${k}-->${k === "n" ? get("n") : subs[k] ? renderValue(subs[k], get(k), cur) : cur}<!--/wm:.${k}-->`);
    out = applyAttrs(out, (key) => (key.startsWith(".") ? get(key.slice(1)) : undefined));
    if (i > 0) out = out.replace(/(<details\b[^>]*?)\sopen(?=[\s>])/g, "$1"); // only the first fold-out starts open
    return `<!--item-->${out}<!--/item-->`;
  }).join("\n");
}

// data-wm-attr="href:about.video_url bg:about.portrait aria-label:about.portrait_alt"
function applyAttrs(html, resolve) {
  return html.replace(ATTR_TAG, (tag) => {
    let t = tag;
    const attr = (tag.match(/data-wm-attr="([^"]*)"/) || [])[1];
    if (attr) for (const pair of attr.trim().split(/\s+/)) {
      const [name, key] = pair.split(":");
      const v = resolve(key);
      if (v === undefined) continue;
      if (name === "bg") {
        if (!v) continue;
        const url = `--wm-img:url(&quot;${escAttr(v).replace(/[()\\]/g, "")}&quot;)`;
        t = /--wm-img:url\(([^)]*)\)/.test(t) ? t.replace(/--wm-img:url\(([^)]*)\)/, url) : t.replace(/style="([^"]*)"/, (m, s) => `style="${s.replace(/;?\s*$/, "")}; ${url}"`);
      } else {
        const val = name === "href" ? safeUrl(v) : v;
        const re = new RegExp(`\\s${name}="[^"]*"`);
        t = re.test(t) ? t.replace(re, ` ${name}="${escAttr(val)}"`) : t.replace(/^<([a-z0-9]+)/i, `<$1 ${name}="${escAttr(val)}"`);
      }
    }
    const cond = (tag.match(/data-wm-if="([^"]*)"/) || [])[1];
    if (cond) {
      const v = resolve(cond);
      if (v !== undefined) {
        t = t.replace(/\shidden(?=[\s>])/, "");
        if (!String(v).trim()) t = t.replace(/^<([a-z0-9]+)/i, "<$1 hidden");
      }
    }
    return t;
  });
}

// Writes stored values for one page into its HTML. Fields without a stored
// value keep the text that's in the file.
export function applyPage(html, pageKey, values) {
  const page = pageDef(pageKey);
  if (!page || !values || typeof values !== "object" || !Object.keys(values).length) return html;
  const defs = Object.fromEntries(pageFields(page).map((f) => [f.key, f]));
  let out = html.replace(TOP, (m, p, k, inner) => {
    if (p !== pageKey || !defs[k] || !(k in values)) return m;
    return `<!--wm:${p}.${k}-->${renderValue(defs[k], values[k], inner)}<!--/wm:${p}.${k}-->`;
  });
  out = applyAttrs(out, (key) => {
    const [p, k] = key.split(".");
    return p === pageKey && defs[k] && k in values ? values[k] : undefined;
  });
  return out;
}

// ---------- reading the defaults out of the HTML ----------

function readAttr(html, name, key) {
  for (const tag of html.match(ATTR_TAG) || []) {
    const attr = (tag.match(/data-wm-attr="([^"]*)"/) || [])[1] || "";
    if (!attr.split(/\s+/).includes(`${name}:${key}`)) continue;
    if (name === "bg") return decode((tag.match(/--wm-img:url\(([^)]*)\)/) || [])[1] || "").replace(/^["']|["']$/g, "");
    return decode((tag.match(new RegExp(`\\s${name}="([^"]*)"`)) || [])[1] || "");
  }
  return undefined;
}

function readValue(def, inner) {
  if (def.type === "list") {
    return [...inner.matchAll(ITEM)].map(([, body]) => {
      const item = {};
      const regions = Object.fromEntries([...body.matchAll(SUB)].map(([, k, v]) => [k, v]));
      for (const f of def.fields) {
        if (f.key in regions) item[f.key] = readValue(f, regions[f.key]);
        else {
          const name = f.type === "image" ? "bg" : f.type === "url" ? "href" : "aria-label";
          item[f.key] = readAttr(body, name, "." + f.key) ?? "";
        }
      }
      return item;
    });
  }
  if (def.type === "rich") return htmlToRich(inner);
  if (def.type === "paras") return [...inner.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map(([, p]) => htmlToRich(p)).join("\n\n");
  return htmlToText(inner);
}

export function extractPage(html, pageKey) {
  const page = pageDef(pageKey);
  const regions = {};
  for (const [, p, k, inner] of html.matchAll(TOP)) if (p === pageKey) regions[k] = inner;
  const out = {}, missing = [];
  for (const f of pageFields(page)) {
    if (f.key in regions) { out[f.key] = readValue(f, regions[f.key]); continue; }
    const name = f.type === "image" ? "bg" : f.type === "url" ? "href" : "aria-label";
    const v = readAttr(html, name, `${pageKey}.${f.key}`);
    if (v === undefined) missing.push(f.key); else out[f.key] = v;
  }
  return { values: out, missing };
}
