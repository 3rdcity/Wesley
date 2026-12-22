// Field rules for publications and news articles. Everything coming from the
// admin passes through clean() before it is stored, so the public pages can
// trust the shape.
import { HttpError } from "./core.mjs";
import { PAGE_KEYS, PROFILE_KEYS } from "./seo.js";
import { pageDef, pageFields } from "./pages.js";

export const STATUSES = ["published", "draft"];
export const KINDS = ["publication", "talk", "teaching", "workshop"];
// Suggested labels per kind. The admin offers these, but any short label is allowed.
export const WORK_TYPES = {
  publication: ["Journal article", "Book", "Book chapter", "Policy brief", "Report", "Working paper", "PhD thesis", "Master's dissertation", "Media article", "Op-ed", "Blog post"],
  talk: ["Talk", "Conference talk", "Workshop talk", "Panel chair", "Keynote", "Panel", "Webinar", "Public lecture", "Podcast", "Interview"],
  teaching: ["Course", "Seminar", "Guest lecture", "Supervision"],
  workshop: ["Paper", "Panel chair", "Discussant", "Keynote", "Organiser"],
};
export const ARTICLE_CATEGORIES = ["Announcement", "Media", "Event"];

export function slugify(text) {
  return String(text || "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

const str = (v, max, field) => {
  if (v === null || v === undefined) return "";
  if (typeof v !== "string" && typeof v !== "number") throw new HttpError(400, `${field} must be text.`);
  const s = String(v).replace(/\r\n/g, "\n").trim();
  if (s.length > max) throw new HttpError(400, `${field} is too long (max ${max} characters).`);
  return s;
};

const required = (v, field) => {
  if (!v) throw new HttpError(400, `${field} is required.`);
  return v;
};

const oneOf = (v, list, field, fallback) => {
  if (v === undefined || v === null || v === "") v = fallback;
  if (!list.includes(v)) throw new HttpError(400, `${field} must be one of: ${list.filter(Boolean).join(", ")}.`);
  return v;
};

const bool = (v) => v === true || v === "true" || v === 1 || v === "on";

const num = (v, fallback = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

const list = (v, maxItems, maxLen, field) => {
  if (v === undefined || v === null) return [];
  if (typeof v === "string") v = v.split("\n");
  if (!Array.isArray(v)) throw new HttpError(400, `${field} must be a list.`);
  const out = v.map((x) => str(x, maxLen, field)).filter(Boolean);
  if (out.length > maxItems) throw new HttpError(400, `${field} has too many items (max ${maxItems}).`);
  return out;
};

const date = (v, field) => {
  if (!v) return null;
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) {
    throw new HttpError(400, `${field} must be a date like 2026-12-01.`);
  }
  return v;
};

// Links: site-relative paths, anchors, http(s), mailto and tel only.
export function safeHref(v, field = "Link", { allowEmpty = true } = {}) {
  const s = str(v, 500, field);
  if (!s) {
    if (allowEmpty) return "";
    throw new HttpError(400, `${field} is required.`);
  }
  if (/\s/.test(s)) throw new HttpError(400, `${field} can't contain spaces.`);
  const scheme = s.match(/^([a-z][a-z0-9+.-]*):/i);
  if (scheme && !["http", "https", "mailto", "tel"].includes(scheme[1].toLowerCase())) {
    throw new HttpError(400, `${field} must start with /, https://, mailto: or tel:.`);
  }
  if (s.startsWith("//")) throw new HttpError(400, `${field} must include https://.`);
  return s;
}

// Images: bundled /images/..., uploaded /media/..., or an https URL.
const image = (v, field = "Image") => {
  const s = str(v, 500, field);
  if (!s) return "";
  if (/^\/(images|media)\/[A-Za-z0-9._\/-]+$/.test(s) || /^https:\/\/\S+$/.test(s)) return s;
  throw new HttpError(400, `${field} must be an uploaded image or an https:// link.`);
};

const year = (v, field = "Year") => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1900 || n > 2100) throw new HttpError(400, `${field} must be a year like 2025.`);
  return n;
};

// DOI like 10.1017/S0021855324000251. Pasted doi.org links are trimmed down.
export function cleanDoi(v) {
  let s = str(v, 200, "DOI").replace(/^https?:\/\/(dx\.)?doi\.org\//i, "").replace(/^doi:\s*/i, "");
  if (s && !/^10\.\d{4,9}\/\S+$/.test(s)) throw new HttpError(400, "DOI should look like 10.1017/S0021855324000251.");
  return s;
}

export const SCHEMAS = {
  publications: {
    prefix: "pub",
    clean(input) {
      const title = required(str(input.title, 300, "Title"), "Title");
      const kind = oneOf(input.kind, KINDS, "Kind", "publication");
      return {
        kind,
        type: str(input.type, 40, "Type") || WORK_TYPES[kind][0],
        title,
        authors: str(input.authors, 500, "Authors"),
        venue: str(input.venue, 200, kind === "publication" ? "Journal or publisher" : "Host"),
        details: str(input.details, 200, "Details"),
        year: year(input.year),
        when: str(input.when, 60, "Date label"),
        city: str(input.city, 80, "City"),
        summary: str(input.summary, 2000, "Summary"),
        url: safeHref(input.url, "Main link"),
        recording_url: safeHref(input.recording_url, "Recording link"),
        pdf_url: safeHref(input.pdf_url, "PDF link"),
        doi: cleanDoi(input.doi),
        image: image(input.image, "Image"),
        image_alt: str(input.image_alt, 300, "Alt text"),
        home: bool(input.home),
        status: oneOf(input.status, STATUSES, "Status", "draft"),
        order: num(input.order),
      };
    },
  },
  articles: {
    prefix: "art",
    clean(input) {
      const title = required(str(input.title, 200, "Title"), "Title");
      return {
        title,
        slug: slugify(input.slug || title),
        category: oneOf(input.category, ARTICLE_CATEGORIES, "Category", "Announcement"),
        date: date(input.date, "Date"),
        source: str(input.source, 160, "Source"),
        excerpt: str(input.excerpt, 600, "Summary"),
        image: image(input.image, "Lead image"),
        image_alt: str(input.image_alt, 300, "Alt text"),
        caption: str(input.caption, 300, "Caption"),
        body: str(input.body, 100000, "Body"),
        tags: list(input.tags, 12, 40, "Tags"),
        external_url: safeHref(input.external_url, "External link"),
        featured: bool(input.featured),
        seo_title: str(input.seo_title, 120, "Search title"),
        seo_description: str(input.seo_description, 320, "Search description"),
        seo_image: image(input.seo_image, "Share image"),
        noindex: bool(input.noindex),
        status: oneOf(input.status, STATUSES, "Status", "draft"),
        order: num(input.order),
      };
    },
  },
  strands: {
    prefix: "str",
    clean(input) {
      const title = required(str(input.title, 160, "Title"), "Title");
      const rel = input.related ?? [];
      if (!Array.isArray(rel)) throw new HttpError(400, "Related work must be a list.");
      if (rel.length > 10) throw new HttpError(400, "Related work has too many items (max 10).");
      const related = rel.map((r, i) => ({
        title: str(r?.title, 300, `Related item ${i + 1} title`),
        note: str(r?.note, 160, `Related item ${i + 1} note`),
        url: safeHref(r?.url, `Related item ${i + 1} link`),
      })).filter((r) => r.title);
      const link_url = safeHref(input.link_url, "Button link");
      return {
        title,
        teaser: str(input.teaser, 200, "One-line summary"),
        summary: str(input.summary, 1500, "Summary"),
        tags: list(input.tags, 8, 50, "Tags"),
        image: image(input.image, "Image"),
        image_alt: str(input.image_alt, 300, "Alt text"),
        related_label: str(input.related_label, 60, "Related heading") || "Related publications",
        related,
        link_url,
        link_label: link_url ? (str(input.link_label, 60, "Button text") || "Read more") : "",
        status: oneOf(input.status, STATUSES, "Status", "draft"),
        order: num(input.order),
      };
    },
  },
  communities: {
    prefix: "com",
    clean(input) {
      return {
        name: required(str(input.name, 80, "Name"), "Name"),
        full_name: str(input.full_name, 200, "Full name"),
        role: str(input.role, 120, "My role"),
        url: safeHref(input.url, "Link"),
        status: oneOf(input.status, STATUSES, "Status", "draft"),
        order: num(input.order),
      };
    },
  },
};

const TITLE_FORMATS = ["{site} — {title}", "{title} — {site}", "{title} | {site}"];

export function cleanSeo(input) {
  if (!input || typeof input !== "object") throw new HttpError(400, "SEO settings must be an object.");
  const siteUrl = str(input.site_url, 200, "Site address").replace(/\/+$/, "");
  if (siteUrl && !/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}$/i.test(siteUrl)) {
    throw new HttpError(400, "Site address should look like https://wmaraire.com (no path).");
  }
  const token = (v, field) => {
    let t = str(v, 200, field);
    // Accept the whole <meta ... content="..."> tag pasted from Google or Bing.
    const m = t.match(/content=["']([^"']+)["']/i);
    if (m) t = m[1];
    if (t && !/^[A-Za-z0-9_\-.=+\/]+$/.test(t)) throw new HttpError(400, `${field} should be just the code, letters and numbers only.`);
    return t;
  };
  const https = (v, field) => {
    const u = safeHref(v, field);
    if (u && !/^https:\/\//.test(u) && !/^\/(media|images)\//.test(u)) throw new HttpError(400, `${field} must start with https://.`);
    return u;
  };
  const pages = {};
  for (const key of PAGE_KEYS) {
    const pg = (input.pages || {})[key] || {};
    pages[key] = {
      title: str(pg.title, 120, `${key} page title`),
      description: str(pg.description, 320, `${key} page description`),
      image: image(pg.image, `${key} page share image`),
      noindex: bool(pg.noindex),
    };
  }
  const person = input.person || {};
  const profiles = {};
  const PROFILE_LABELS = { orcid_url: "ORCID link", scholar_url: "Google Scholar link", linkedin_url: "LinkedIn link", cv_url: "CV link" };
  for (const k of PROFILE_KEYS) profiles[k] = https((input.profiles || {})[k], PROFILE_LABELS[k]);
  return {
    site_name: required(str(input.site_name, 80, "Site name"), "Site name"),
    title_format: TITLE_FORMATS.includes(input.title_format) ? input.title_format : TITLE_FORMATS[0],
    default_description: str(input.default_description, 320, "Default description"),
    default_image: image(input.default_image, "Default share image"),
    site_url: siteUrl,
    twitter_handle: str(input.twitter_handle, 40, "X / Twitter handle").replace(/^@/, "").replace(/[^A-Za-z0-9_]/g, ""),
    google_verification: token(input.google_verification, "Google verification code"),
    bing_verification: token(input.bing_verification, "Bing verification code"),
    discourage_indexing: bool(input.discourage_indexing),
    person: {
      name: str(person.name, 120, "Name"),
      job_title: str(person.job_title, 160, "Job title"),
      affiliation: str(person.affiliation, 300, "Affiliation"),
      image: image(person.image, "Portrait"),
      topics: list(person.topics, 15, 80, "Research topics"),
    },
    profiles,
    pages,
  };
}

// Page text from the admin. Returns only the fields that differ from the
// defaults (the text in the HTML files), so later edits to the files still show.
export function cleanPage(key, input, defaults) {
  const page = pageDef(key);
  if (!page) throw new HttpError(404, "Unknown page.");
  if (!input || typeof input !== "object") throw new HttpError(400, "Page text must be an object.");
  const one = (f, v, label) => {
    if (f.type === "url") return safeHref(v, label);
    if (f.type === "image") return image(v, label);
    if (f.type === "list") {
      if (v === undefined || v === null) return [];
      if (!Array.isArray(v)) throw new HttpError(400, `${label} must be a list.`);
      if (v.length > (f.max_items || 30)) throw new HttpError(400, `${label} has too many items (max ${f.max_items || 30}).`);
      return v.map((item, i) => Object.fromEntries(f.fields.map((sf) => [sf.key, one(sf, (item || {})[sf.key], `${label} ${i + 1}: ${sf.label}`)])));
    }
    let t = str(v, f.max || (f.type === "paras" ? 6000 : f.type === "rich" ? 2000 : 300), label);
    if (f.type === "text" && !f.long) t = t.replace(/\s*\n\s*/g, " ");
    if (f.type === "paras") t = t.replace(/\n{3,}/g, "\n\n");
    return t;
  };
  const out = {};
  for (const f of pageFields(page)) {
    if (!(f.key in input)) continue;
    const v = one(f, input[f.key], f.label);
    if (JSON.stringify(v) !== JSON.stringify(defaults?.[f.key])) out[f.key] = v;
  }
  return out;
}
