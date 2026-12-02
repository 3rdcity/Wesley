// GET /sitemap.xml, built from the static pages plus every published article.
import { readDoc } from "../lib/core.mjs";

const SITE = "https://wesleymaraire.com";
// News is hidden for now (see netlify.toml). Set this back to true to list
// /news and every published story again.
const NEWS_ENABLED = false;
const PAGES = ["/", "/about", "/research", "/pluricarb", "/publications", "/contact", ...(NEWS_ENABLED ? ["/news"] : [])];
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export default async () => {
  const articles = !NEWS_ENABLED ? [] : (await readDoc("articles")).filter((a) => a.status === "published" && !a.external_url);
  const urls = [
    ...PAGES.map((p) => `  <url><loc>${SITE}${p}</loc></url>`),
    ...articles.map((a) => `  <url><loc>${SITE}/news/${esc(a.slug)}</loc>${a.date ? `<lastmod>${a.date}</lastmod>` : ""}</url>`),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=0, must-revalidate",
      "Netlify-CDN-Cache-Control": "public, durable, s-maxage=3600, stale-while-revalidate=600",
      "Netlify-Cache-Tag": "wm-content",
    },
  });
};

export const config = { path: "/sitemap.xml" };
