import { test } from "node:test";
import assert from "node:assert/strict";
import { buildMeta, injectMeta, pageKeyForPath, sitemapXml, robotsTxt, mergeSeo, publicationLd, DEFAULT_SEO } from "../netlify/lib/seo.js";
import { cleanSeo } from "../netlify/lib/schema.mjs";
import pubs from "../public/content/publications.json" with { type: "json" };

const URL_ = (p) => "https://example.netlify.app" + p;

test("paths map to settings pages", () => {
  assert.equal(pageKeyForPath("/"), "home");
  assert.equal(pageKeyForPath("/index.html"), "home");
  assert.equal(pageKeyForPath("/publications"), "publications");
  assert.equal(pageKeyForPath("/about.html"), "about");
  assert.equal(pageKeyForPath("/news/x"), null);
  assert.equal(pageKeyForPath("/thank-you"), null);
});

test("page titles, descriptions and canonical use the main domain", () => {
  const m = buildMeta({ kind: "page", pageKey: "about", seo: {}, requestUrl: URL_("/about.html") });
  assert.equal(m.title, "Wesley Maraire — About");
  assert.equal(m.canonical, "https://wmaraire.com/about");
  assert.match(m.image, /^https:\/\/wmaraire\.com\/images\/wesley-portrait\.jpg$/);
  const home = buildMeta({ kind: "page", pageKey: "home", seo: {}, requestUrl: URL_("/index.html") });
  assert.equal(home.canonical, "https://wmaraire.com/");
  assert.equal(home.description, DEFAULT_SEO.default_description);
  assert.ok(home.jsonld.some((j) => j["@type"] === "ProfilePage" && j.mainEntity.name === "Wesley Maraire"));
});

test("profile links become sameAs on the person", () => {
  const seo = { profiles: { orcid_url: "https://orcid.org/0000-0001-2345-6789", scholar_url: "", linkedin_url: "", cv_url: "/media/cv.pdf" } };
  const m = buildMeta({ kind: "page", pageKey: "home", seo, requestUrl: URL_("/") });
  const person = m.jsonld.find((j) => j["@type"] === "ProfilePage").mainEntity;
  // An empty LinkedIn falls back to the known default address.
  assert.deepEqual(person.sameAs, ["https://orcid.org/0000-0001-2345-6789", "https://www.linkedin.com/in/wesley-maraire/"]);
});

test("publications page lists scholarly articles with DOIs", () => {
  const m = buildMeta({ kind: "page", pageKey: "publications", publications: pubs, seo: {}, requestUrl: URL_("/publications") });
  const list = m.jsonld.find((j) => j["@type"] === "ItemList");
  assert.equal(list.itemListElement.length, pubs.filter((p) => p.kind === "publication" && !/forthcoming|under review|in preparation/i.test(p.type)).length);
  const types = list.itemListElement.map((x) => x.item["@type"]);
  assert.ok(types.includes("Thesis") && types.includes("Article") && types.includes("Review"));
  const first = list.itemListElement.map((x) => x.item).find((x) => x.identifier && x.identifier.value === "10.1017/S0021855324000251");
  assert.equal(first["@type"], "ScholarlyArticle");
  assert.equal(first.isPartOf.name, "Journal of African Law");
  assert.equal(first.identifier.value, "10.1017/S0021855324000251");
  assert.equal(first.datePublished, "2025");
});

test("co-authors are split out", () => {
  const person = { "@id": "x#person", name: "Wesley Maraire" };
  const ld = publicationLd({ title: "T", type: "Book chapter", authors: "Wesley Maraire, Jane Doe and Sam Roe", year: 2025, venue: "Routledge" }, person);
  assert.equal(ld["@type"], "Chapter");
  assert.deepEqual(ld.author.map((a) => a.name || a["@id"]), ["x#person", "Jane Doe", "Sam Roe"]);
});

test("articles: own search fields, missing ones 404", () => {
  const item = { title: "Story", slug: "story", excerpt: "Short.", seo_title: "Search story", date: "2026-03-17", category: "Announcement", body: "x" };
  const m = buildMeta({ kind: "article", item, seo: {}, requestUrl: URL_("/news/story") });
  assert.equal(m.title, "Wesley Maraire — Search story");
  assert.equal(m.type, "article");
  assert.ok(m.jsonld.some((j) => j["@type"] === "NewsArticle"));
  const gone = buildMeta({ kind: "article", item: null, seo: {}, requestUrl: URL_("/news/nope") });
  assert.ok(gone.notFound && gone.noindex);
});

test("injectMeta replaces the export's tags instead of duplicating them", () => {
  const html = `<html><head><title>Old</title>\n<meta name="description" content="old">\n<link rel="canonical" href="x">\n<meta property="og:title" content="old">\n<meta name="twitter:card" content="x">\n</head><body></body></html>`;
  const out = injectMeta(html, buildMeta({ kind: "page", pageKey: "contact", seo: {}, requestUrl: URL_("/contact") }));
  assert.equal((out.match(/<title>/g) || []).length, 1);
  assert.equal((out.match(/name="description"/g) || []).length, 1);
  assert.equal((out.match(/rel="canonical"/g) || []).length, 1);
  assert.equal((out.match(/og:title/g) || []).length, 1);
  assert.doesNotMatch(out, /content="old"/);
  assert.match(out, /<title>Wesley Maraire — Contact<\/title>/);
});

test("JSON-LD can't break out of its script tag", () => {
  const m = buildMeta({ kind: "article", item: { title: "</script><script>alert(1)</script>", slug: "x" }, seo: {}, requestUrl: URL_("/news/x") });
  const out = injectMeta("<head></head>", m);
  assert.doesNotMatch(out, /<\/script><script>alert/);
});

test("sitemap and robots follow the settings", () => {
  const xml = sitemapXml({ seo: {}, articles: [], newsEnabled: false, requestUrl: URL_("/sitemap.xml") });
  assert.match(xml, /<loc>https:\/\/wmaraire\.com\/publications<\/loc>/);
  assert.doesNotMatch(xml, /\/news/);
  assert.doesNotMatch(xml, /workshops/);
  assert.match(xml, /<loc>https:\/\/wmaraire\.com\/privacy<\/loc>/);
  const withNews = sitemapXml({ seo: {}, articles: [{ slug: "a", status: "published", date: "2026-01-02" }, { slug: "b", status: "draft" }], newsEnabled: true, requestUrl: URL_("/") });
  assert.match(withNews, /news\/a<\/loc><lastmod>2026-01-02/);
  assert.doesNotMatch(withNews, /news\/b/);
  const hidden = sitemapXml({ seo: { pages: { contact: { noindex: true } } }, articles: [], requestUrl: URL_("/") });
  assert.doesNotMatch(hidden, /contact/);
  assert.match(robotsTxt({ seo: {}, requestUrl: URL_("/") }), /Sitemap: https:\/\/wmaraire\.com\/sitemap\.xml/);
  assert.equal(robotsTxt({ seo: { discourage_indexing: true }, requestUrl: URL_("/") }), "User-agent: *\nDisallow: /\n");
});

test("cleanSeo validates and accepts pasted verification tags", () => {
  const s = cleanSeo({ ...mergeSeo({}), google_verification: '<meta name="google-site-verification" content="abc_123-XYZ" />' });
  assert.equal(s.google_verification, "abc_123-XYZ");
  assert.throws(() => cleanSeo({ ...mergeSeo({}), site_url: "wmaraire.com" }), /Site address/);
  assert.throws(() => cleanSeo({ ...mergeSeo({}), profiles: { orcid_url: "http://orcid.org/x" } }), /must start with https/);
  assert.throws(() => cleanSeo({ ...mergeSeo({}), profiles: { orcid_url: "javascript:alert(1)" } }), /must start with/);
  assert.deepEqual(cleanSeo({ ...mergeSeo({}), person: { topics: "A\nB" } }).person.topics, ["A", "B"]);
});

test("stored values that still equal an old default pick up the new default", () => {
  const merged = mergeSeo({
    default_description: "Wesley Maraire is a sociolegal researcher and Marie Skłodowska-Curie Postdoctoral Fellow at CLIMA, University of Copenhagen, working on access to justice and climate governance.",
    pages: { research: { description: "Research areas: access to justice, climate governance, legal pluralism and natural resources." }, about: { description: "My own words" } },
    profiles: { orcid_url: "", scholar_url: "" },
  });
  assert.match(merged.default_description, /socio-legal scholar/);
  assert.match(merged.pages.research.description, /institutional design/);
  assert.equal(merged.pages.about.description, "My own words");
  assert.equal(merged.profiles.orcid_url, "https://orcid.org/0000-0002-0561-5886");
  assert.equal(merged.profiles.scholar_url, "");
});

test("a stored copy of the old domain or hero image falls back to the new defaults", () => {
  const m = mergeSeo({ site_url: "https://wesleymaraire.com", default_image: "/images/hero.jpg" });
  assert.equal(m.site_url, "https://wmaraire.com");
  assert.equal(m.default_image, "/images/share-portrait.jpg");
  assert.equal(pageKeyForPath("/workshops"), null);
});
