// SEO helpers shared by the edge function (Deno) and the Node functions.
// Plain JavaScript with no imports, so it runs in both runtimes.

export const PAGE_KEYS = ["home", "about", "research", "pluricarb", "publications", "news", "contact"];

export const PAGE_PATHS = {
  home: "/", about: "/about", research: "/research", pluricarb: "/pluricarb",
  publications: "/publications", news: "/news", contact: "/contact",
};

export const PAGE_LABELS = {
  home: "Home", about: "About", research: "Research", pluricarb: "PluriCarb",
  publications: "Publications & Talks", news: "News", contact: "Contact",
};

export const PROFILE_KEYS = ["orcid_url", "scholar_url", "linkedin_url", "cv_url"];

export const DEFAULT_SEO = {
  site_name: "Wesley Maraire",
  title_format: "{site} — {title}",
  default_description: "Wesley Maraire is a socio-legal scholar and Marie Skłodowska-Curie Postdoctoral Fellow at CLIMA, Faculty of Law, University of Copenhagen.",
  default_image: "/images/share-portrait.jpg", // 1200 × 630 crop of the portrait
  site_url: "https://wmaraire.com",
  twitter_handle: "",
  google_verification: "",
  bing_verification: "",
  discourage_indexing: false,
  person: {
    name: "Wesley Maraire",
    job_title: "Marie Skłodowska-Curie Postdoctoral Fellow",
    affiliation: "CLIMA – Centre for Climate Change Law and Governance, Faculty of Law, University of Copenhagen",
    image: "/images/wesley-portrait.jpg",
    topics: ["Legal pluralism", "Access to justice", "Dispute resolution", "Climate governance", "Carbon capture and storage", "Law and inequality", "Institutional design"],
  },
  profiles: { orcid_url: "https://orcid.org/0000-0002-0561-5886", scholar_url: "", linkedin_url: "https://www.linkedin.com/in/wesley-maraire/", cv_url: "" },
  pages: {
    home: { title: "Socio-legal scholar", description: "", image: "", noindex: false },
    about: { title: "About", description: "About Wesley Maraire, socio-legal scholar trained in political science, sociology and law: positions, education, fellowships and languages.", image: "/images/wesley-portrait.jpg", noindex: false },
    research: { title: "Research", description: "Research areas: access to justice and dispute resolution, climate and environmental governance, legal pluralism, decolonial and deimperial theory, and law, inequality and institutional design.", image: "", noindex: false },
    pluricarb: { title: "PluriCarb", description: "PluriCarb: Transnational Carbon Governance: Legal Pluralism and Cross-Border CCS Regulation in the North Sea. A Marie Skłodowska-Curie project at CLIMA.", image: "/images/north-sea.jpg", noindex: false },
    publications: { title: "Publications & Talks", description: "Peer-reviewed articles, policy briefs, work in progress, talks, podcasts, teaching and supervision by Wesley Maraire.", image: "", noindex: false },
    news: { title: "News", description: "News and updates from Wesley Maraire and the PluriCarb project.", image: "", noindex: false },
    contact: { title: "Contact", description: "Email Wesley Maraire about research collaboration, advisory work, peer review, supervision and speaking invitations.", image: "", noindex: false },
  },
};

// Which settings page a URL path belongs to (null = article or other page).
export function pageKeyForPath(pathname) {
  const p = String(pathname || "/").replace(/\/index\.html$/, "/").replace(/\.html$/, "").replace(/\/+$/, "") || "/";
  if (p === "/") return "home";
  const m = p.match(/^\/(about|research|pluricarb|publications|news|contact)$/);
  return m ? m[1] : null;
}

// Earlier versions of the defaults. The live store saved a copy of the defaults
// on first load, so a stored value that still equals an old default means
// "never changed in the admin": the current default is used instead.
const OLD_DEFAULTS = new Set([
  "https://wesleymaraire.com", // the site was never on this domain; it's wmaraire.com
  "/images/hero.jpg",
  "Research areas: access to justice and dispute resolution, climate and environmental governance, legal pluralism and decolonial theory, and law, inequality and institutional design.",
  "Peer-reviewed articles, policy briefs, work in progress, talks, teaching and podcasts by Wesley Maraire.",
  "Get in touch with Wesley Maraire about research partnerships, policy dialogue and speaking.",
  "Wesley Maraire is a sociolegal researcher and Marie Skłodowska-Curie Postdoctoral Fellow at CLIMA, University of Copenhagen, working on access to justice and climate governance.",
  "Sociolegal researcher",
  "About Wesley Maraire, sociolegal researcher trained in law, sociology and political science.",
  "Research areas: access to justice, climate governance, legal pluralism and natural resources.",
  "Research areas: access to justice, climate governance, legal pluralism, and law, inequality and institutional design.",
  "Publications, talks and teaching by Wesley Maraire.",
  "PluriCarb: a Marie Skłodowska-Curie project on cross-border carbon capture and storage governance in the North Sea.",
  JSON.stringify(["Access to justice", "Climate governance", "Legal pluralism", "Natural resources", "Carbon capture and storage"]),
  JSON.stringify(["Access to justice", "Climate governance", "Legal pluralism", "Law and inequality", "Institutional design", "Carbon capture and storage"]),
]);
const isOld = (v) => OLD_DEFAULTS.has(typeof v === "string" ? v : JSON.stringify(v));

// Fill in defaults: missing keys, values still equal to an old default, and
// empty profile links (so the known ORCID and LinkedIn show until changed).
function withDefaults(defaults, stored, emptyIsDefault = false) {
  const out = { ...defaults };
  for (const [k, v] of Object.entries(stored || {})) {
    if (isOld(v)) continue;
    if (emptyIsDefault && v === "" && defaults[k]) continue;
    out[k] = v;
  }
  return out;
}

export function mergeSeo(stored) {
  const s = stored && typeof stored === "object" ? stored : {};
  const pages = {};
  for (const k of PAGE_KEYS) pages[k] = withDefaults(DEFAULT_SEO.pages[k], (s.pages || {})[k]);
  const { person, profiles, pages: _p, ...top } = s;
  return {
    ...withDefaults(DEFAULT_SEO, top),
    person: withDefaults(DEFAULT_SEO.person, person),
    profiles: withDefaults(DEFAULT_SEO.profiles, profiles, true),
    pages,
  };
}

export function siteOrigin(seo, requestUrl) {
  const configured = String(seo.site_url || "").trim().replace(/\/+$/, "");
  if (/^https?:\/\/[^\s/]+$/.test(configured)) return configured;
  return new URL(requestUrl).origin;
}

export function formatTitle(seo, title) {
  if (!title) return seo.site_name;
  if (title === seo.site_name) return title;
  return String(seo.title_format || "{site} — {title}").replace("{site}", seo.site_name).replace("{title}", title);
}

const absolute = (origin, u) => {
  if (!u) return "";
  if (/^https?:\/\//.test(u)) return u;
  return origin + (u.startsWith("/") ? u : "/" + u);
};

export function plainText(markdown, max = 160) {
  const t = String(markdown || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/^[#>\-*+\s]+|[*_`~]/gm, "")
    .replace(/\s+/g, " ")
    .trim();
  return clip(t, max);
}

export function clip(text, max = 160) {
  const t = String(text || "").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  return cut.slice(0, cut.lastIndexOf(" ") > max * 0.6 ? cut.lastIndexOf(" ") : cut.length).replace(/[,;:.\s]+$/, "") + "…";
}

function personLd(seo, origin) {
  const p = seo.person;
  const sameAs = ["orcid_url", "scholar_url", "linkedin_url"].map((k) => seo.profiles[k]).filter((u) => /^https:\/\//.test(u || ""));
  const person = {
    "@type": "Person",
    "@id": origin + "/#person",
    name: p.name || seo.site_name,
    url: origin + "/",
  };
  if (p.job_title) person.jobTitle = p.job_title;
  if (p.affiliation) person.affiliation = { "@type": "Organization", name: p.affiliation };
  if (p.image) person.image = absolute(origin, p.image);
  if (p.topics && p.topics.length) person.knowsAbout = p.topics;
  if (sameAs.length) person.sameAs = sameAs;
  return person;
}

// One publication -> schema.org. Journal articles become ScholarlyArticle,
// books Book, chapters Chapter, theses Thesis, media pieces Article,
// everything else CreativeWork.
export function publicationLd(pub, person) {
  const t = pub.type || "";
  const type = /book chapter/i.test(t) ? "Chapter" : /^book$/i.test(t) ? "Book"
    : /thesis|dissertation/i.test(t) ? "Thesis"
    : /book review/i.test(t) ? "Review"
    : /media|blog|op-ed|news|public writing/i.test(t) ? "Article"
    : /article|paper|brief|report/i.test(t) ? "ScholarlyArticle" : "CreativeWork";
  const authors = String(pub.authors || person.name).split(/\s*(?:,|;|\band\b|&)\s*/).filter(Boolean)
    .map((n) => (n === person.name ? { "@id": person["@id"] } : { "@type": "Person", name: n }));
  const o = { "@type": type, name: pub.title, headline: pub.title.slice(0, 110), author: authors };
  if (pub.year) o.datePublished = String(pub.year);
  if (pub.summary) o.abstract = pub.summary;
  if (pub.url) o.url = pub.url;
  if (pub.doi) { o.sameAs = `https://doi.org/${pub.doi}`; o.identifier = { "@type": "PropertyValue", propertyID: "DOI", value: pub.doi }; }
  if (pub.venue) o[type === "ScholarlyArticle" ? "isPartOf" : "publisher"] = type === "ScholarlyArticle"
    ? { "@type": "Periodical", name: pub.venue } : { "@type": "Organization", name: pub.venue };
  if (pub.pdf_url) o.encoding = { "@type": "MediaObject", contentUrl: pub.pdf_url, encodingFormat: "application/pdf" };
  return o;
}

// Work out every tag for one page.
//   kind: "page" | "article"
//   item: the news article (null if not found)
//   publications: published publications (for the Publications page)
export function buildMeta({ kind, pageKey, item, publications, seo: rawSeo, requestUrl }) {
  const seo = mergeSeo(rawSeo);
  const origin = siteOrigin(seo, requestUrl);
  const url = new URL(requestUrl);
  let path = url.pathname.replace(/\/index\.html$/, "/").replace(/\.html$/, "");
  if (path.length > 1) path = path.replace(/\/+$/, "");
  const canonical = origin + path;
  const person = personLd(seo, origin);
  const meta = {
    title: seo.site_name,
    description: seo.default_description,
    image: absolute(origin, seo.default_image),
    imageAlt: "",
    canonical,
    type: "website",
    noindex: Boolean(seo.discourage_indexing),
    notFound: false,
    siteName: seo.site_name,
    twitter: seo.twitter_handle ? "@" + String(seo.twitter_handle).replace(/^@/, "") : "",
    google: seo.google_verification,
    bing: seo.bing_verification,
    jsonld: [],
  };
  const crumbs = (trail) => ({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Home", item: origin + "/" }, ...trail].map((c, i) => ({ "@type": "ListItem", position: i + 1, ...c })),
  });

  if (kind === "page") {
    const pg = seo.pages[pageKey] || {};
    meta.title = formatTitle(seo, pg.title || PAGE_LABELS[pageKey] || "");
    meta.description = pg.description || seo.default_description;
    if (pg.image) meta.image = absolute(origin, pg.image);
    if (pg.noindex) meta.noindex = true;
    if (pageKey === "home") {
      meta.canonical = origin + "/";
      meta.type = "profile";
      meta.jsonld.push({ "@context": "https://schema.org", "@type": "WebSite", name: seo.site_name, url: origin + "/" });
      meta.jsonld.push({ "@context": "https://schema.org", "@type": "ProfilePage", url: origin + "/", mainEntity: person });
    } else {
      meta.jsonld.push(crumbs([{ name: PAGE_LABELS[pageKey], item: canonical }]));
    }
    if (pageKey === "about") meta.jsonld.push({ "@context": "https://schema.org", "@type": "ProfilePage", url: canonical, mainEntity: person });
    if (pageKey === "publications" && publications && publications.length) {
      // Work that isn't out yet stays out of the structured list.
      const pubs = publications.filter((p) => p.kind === "publication" && !/forthcoming|under review|in preparation/i.test(p.type || ""));
      if (pubs.length) meta.jsonld.push({
        "@context": "https://schema.org",
        "@type": "ItemList",
        name: "Publications by " + person.name,
        itemListElement: pubs.map((p, i) => ({ "@type": "ListItem", position: i + 1, item: publicationLd(p, person) })),
      });
    }
    return meta;
  }

  // news article
  if (!item) {
    meta.title = formatTitle(seo, "Story not found");
    meta.noindex = true;
    meta.notFound = true;
    return meta;
  }
  meta.type = "article";
  meta.title = item.seo_title ? formatTitle(seo, item.seo_title) : formatTitle(seo, item.title);
  meta.description = clip(item.seo_description || item.excerpt || plainText(item.body, 300) || seo.default_description, 300);
  const image = item.seo_image || item.image;
  if (image) { meta.image = absolute(origin, image); meta.imageAlt = item.seo_image ? "" : item.image_alt || ""; }
  if (item.noindex) meta.noindex = true;
  meta.articleDate = item.date || "";
  meta.articleTag = item.category || "";
  const article = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: clip(item.title, 110),
    description: meta.description,
    author: { "@id": person["@id"], "@type": "Person", name: person.name },
    mainEntityOfPage: canonical,
  };
  if (image) article.image = [absolute(origin, image)];
  if (item.date) article.datePublished = item.date;
  if (item.updated_at) article.dateModified = item.updated_at;
  if (item.tags && item.tags.length) article.keywords = item.tags.join(", ");
  meta.jsonld.push(article, crumbs([{ name: "News", item: origin + "/news" }, { name: item.title, item: canonical }]));
  return meta;
}

const attr = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const text = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const jsonForScript = (o) => JSON.stringify(o).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");

// Replace the page's own head tags with the computed ones.
export function injectMeta(html, m) {
  const tags = [
    `<title>${text(m.title)}</title>`,
    `<meta name="description" content="${attr(m.description)}">`,
    `<link rel="canonical" href="${attr(m.canonical)}">`,
    m.noindex ? `<meta name="robots" content="noindex, follow">` : `<meta name="robots" content="index, follow, max-image-preview:large">`,
    `<meta property="og:site_name" content="${attr(m.siteName)}">`,
    `<meta property="og:type" content="${attr(m.type)}">`,
    `<meta property="og:title" content="${attr(m.title)}">`,
    `<meta property="og:description" content="${attr(m.description)}">`,
    `<meta property="og:url" content="${attr(m.canonical)}">`,
    `<meta property="og:locale" content="en_GB">`,
    m.image ? `<meta property="og:image" content="${attr(m.image)}">` : "",
    m.image && m.imageAlt ? `<meta property="og:image:alt" content="${attr(m.imageAlt)}">` : "",
    m.articleDate ? `<meta property="article:published_time" content="${attr(m.articleDate)}">` : "",
    m.articleTag ? `<meta property="article:section" content="${attr(m.articleTag)}">` : "",
    `<meta name="twitter:card" content="${m.image ? "summary_large_image" : "summary"}">`,
    m.twitter ? `<meta name="twitter:site" content="${attr(m.twitter)}">` : "",
    `<meta name="twitter:title" content="${attr(m.title)}">`,
    `<meta name="twitter:description" content="${attr(m.description)}">`,
    m.image ? `<meta name="twitter:image" content="${attr(m.image)}">` : "",
    m.google ? `<meta name="google-site-verification" content="${attr(m.google)}">` : "",
    m.bing ? `<meta name="msvalidate.01" content="${attr(m.bing)}">` : "",
    `<meta name="wm-meta" content="edge">`,
    ...m.jsonld.map((o) => `<script type="application/ld+json">${jsonForScript(o)}</script>`),
  ].filter(Boolean);

  const out = html
    .replace(/<title>[\s\S]*?<\/title>\s*/i, "")
    .replace(/<meta\s+(?:name="(?:description|robots|twitter:[^"]+)"|property="(?:og|article):[^"]+")[^>]*>\s*/gi, "")
    .replace(/<link\s+rel="canonical"[^>]*>\s*/gi, "");
  return out.replace(/<\/head>/i, `${tags.join("\n")}\n</head>`);
}

export function sitemapXml({ seo: rawSeo, articles, newsEnabled, requestUrl }) {
  const seo = mergeSeo(rawSeo);
  const origin = siteOrigin(seo, requestUrl);
  const urls = [];
  if (!seo.discourage_indexing) {
    for (const k of PAGE_KEYS) {
      if (k === "news" && !newsEnabled) continue;
      if (!seo.pages[k].noindex) urls.push({ loc: origin + PAGE_PATHS[k] });
    }
    for (const path of ["/privacy", "/accessibility"]) urls.push({ loc: origin + path });
    if (newsEnabled) for (const a of articles) {
      if (a.status === "published" && !a.noindex && !a.external_url) urls.push({ loc: `${origin}/news/${encodeURIComponent(a.slug)}`, lastmod: a.updated_at || a.date });
    }
  }
  const body = urls
    .map((u) => `  <url><loc>${text(u.loc)}</loc>${u.lastmod ? `<lastmod>${text(String(u.lastmod).slice(0, 10))}</lastmod>` : ""}</url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

export function robotsTxt({ seo: rawSeo, requestUrl }) {
  const seo = mergeSeo(rawSeo);
  const origin = siteOrigin(seo, requestUrl);
  if (seo.discourage_indexing) return "User-agent: *\nDisallow: /\n";
  return `User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\n\nSitemap: ${origin}/sitemap.xml\n`;
}
