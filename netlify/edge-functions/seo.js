// Writes page text edited in the admin (lib/pages.js) and each page's SEO tags (title, description, canonical, Open Graph,
// Twitter, robots, verification codes and schema.org data) into the HTML
// before it leaves Netlify, so search engines and link previews see them
// without running JavaScript. If anything fails, the page is served as is.
import { buildMeta, injectMeta, pageKeyForPath } from "../lib/seo.js";
import { applyPage } from "../lib/pages.js";

export default async (req, context) => {
  const url = new URL(req.url);
  const res = await context.next();
  if (!res.ok || !(res.headers.get("content-type") || "").includes("text/html")) return res;

  let kind = "page", pageKey = null, slug = null;
  const story = url.pathname.match(/^\/news\/([^/]+)\/?$/);
  if (story) { kind = "article"; slug = decodeURIComponent(story[1]); }
  else { pageKey = pageKeyForPath(url.pathname); if (!pageKey) return res; }

  let data;
  try {
    const api = new URL("/api/public", url.origin);
    api.searchParams.set("include", pageKey === "publications" ? "seo,pages,publications" : "seo,pages");
    if (slug) api.searchParams.set("article", slug);
    const r = await fetch(api, { headers: { accept: "application/json" } });
    if (!r.ok) return res;
    data = await r.json();
  } catch {
    return res;
  }

  const meta = buildMeta({ kind, pageKey, item: data.article || null, publications: data.publications, seo: data.seo, requestUrl: req.url });
  let html = await res.text();
  if (pageKey) html = applyPage(html, pageKey, data.pages?.[pageKey]); // page text edited in the admin
  html = injectMeta(html, meta);

  const headers = new Headers(res.headers);
  headers.delete("content-length");
  headers.delete("etag");
  headers.set("content-type", "text/html; charset=utf-8");
  headers.set("cache-control", "public, max-age=0, must-revalidate");
  headers.set("netlify-cdn-cache-control", "public, durable, s-maxage=600, stale-while-revalidate=60");
  headers.set("netlify-cache-tag", "wm-content");
  if (meta.noindex) headers.set("x-robots-tag", "noindex");
  return new Response(html, { status: meta.notFound ? 404 : res.status, headers });
};

export const config = {
  path: [
    "/", "/index.html",
    "/about", "/about.html", "/research", "/research.html", "/pluricarb", "/pluricarb.html",
    "/publications", "/publications.html", "/workshops", "/workshops.html", "/news", "/news.html", "/contact", "/contact.html",
    "/news/*",
  ],
  cache: "manual",
  onError: "bypass",
};
