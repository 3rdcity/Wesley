// GET /sitemap.xml and /robots.txt, built from the live content and SEO settings.
import { readDoc } from "../lib/core.mjs";
import { sitemapXml, robotsTxt } from "../lib/seo.js";

// News is hidden for now (see netlify.toml). Set this back to true to list
// /news and every published story again.
const NEWS_ENABLED = false;

const CACHE = {
  "Cache-Control": "public, max-age=0, must-revalidate",
  "Netlify-CDN-Cache-Control": "public, durable, s-maxage=3600, stale-while-revalidate=600",
  "Netlify-Cache-Tag": "wm-content",
};

export default async (req) => {
  const seo = await readDoc("seo");
  if (new URL(req.url).pathname === "/robots.txt") {
    return new Response(robotsTxt({ seo, requestUrl: req.url }), { headers: { "Content-Type": "text/plain; charset=utf-8", ...CACHE } });
  }
  const articles = NEWS_ENABLED ? await readDoc("articles") : [];
  return new Response(sitemapXml({ seo, articles, newsEnabled: NEWS_ENABLED, requestUrl: req.url }), {
    headers: { "Content-Type": "application/xml; charset=utf-8", ...CACHE },
  });
};

export const config = { path: ["/sitemap.xml", "/robots.txt"] };
