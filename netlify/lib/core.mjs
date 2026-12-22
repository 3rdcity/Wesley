// Shared helpers for the site's Netlify Functions: storage, sessions, responses.
import { getStore } from "@netlify/blobs";
import { createHmac, createHash, timingSafeEqual, randomBytes } from "node:crypto";


import seedPublications from "../../public/content/publications.json" with { type: "json" };
import seedArticles from "../../public/content/articles.json" with { type: "json" };
import seedStrands from "../../public/content/strands.json" with { type: "json" };
import seedCommunities from "../../public/content/communities.json" with { type: "json" };
import { DEFAULT_SEO } from "./seo.js";

export const SEEDS = {
  publications: seedPublications,
  articles: seedArticles,
  strands: seedStrands,
  communities: seedCommunities,
  seo: DEFAULT_SEO,
  pages: {}, // only the page text changed in the admin; see lib/pages.js
};

export const COLLECTIONS = ["publications", "articles", "strands", "communities"];

const SESSION_COOKIE = "wm_session";
const SESSION_HOURS = 12;

// ---------- stores ----------

export const contentStore = () => getStore({ name: "content", consistency: "strong" });
export const mediaStore = () => getStore({ name: "media", consistency: "strong" });
export const limitStore = () => getStore({ name: "ratelimits", consistency: "strong" });

// Collections live as one JSON document each. The first read seeds them from
// the bundled content/*.json so the live site starts with today's content.
//
// Items added to content/*.json later (by id) are merged into a store that was
// already seeded, once each. The ids offered so far are kept under "_seeded/<name>",
// so an item deleted in the admin never comes back.
//
// To push a correction to an item that's already live, raise its "rev" in the
// JSON. The next read replaces the live copy with the bundled one (once per rev;
// applied revs are kept under "_seedrev/<name>"). Items deleted in the admin
// stay deleted.
//
// To take a bundled item off a live site, replace it in the JSON with
// { "id": "...", "removed": true, "rev": <higher number> }. The next read deletes
// it (once), and it's never seeded into a fresh store.
// Page text: when the bundled HTML gets new wording that must show even if
// someone already changed that field in the admin, list the fields here under
// a new id. The next read drops those stored overrides, once per id.
const PAGE_RESETS = {
  "2026-12-22-wesley-feedback": {
    home: ["hero_image", "hero_image_alt", "portrait", "portrait_alt", "portrait_name", "portrait_role", "contact_text", "research_text", "card_text"],
    about: ["bio", "positions_a", "theory", "theory_heading", "education", "portrait_alt"],
    pluricarb: ["outputs"],
    publications: ["intro"],
    contact: ["title", "intro"],
    workshops: ["title", "intro", "list_heading"],
  },
};

async function applyPageResets(store, data) {
  const done = new Set((await store.get("_pageresets", { type: "json" })) ?? []);
  const todo = Object.keys(PAGE_RESETS).filter((id) => !done.has(id));
  if (!todo.length) return data;
  const next = structuredClone(data);
  for (const id of todo) {
    for (const [page, keys] of Object.entries(PAGE_RESETS[id])) {
      if (!next[page]) continue;
      for (const k of keys) delete next[page][k];
      if (!Object.keys(next[page]).length) delete next[page];
    }
    done.add(id);
  }
  await store.setJSON("pages", next);
  await store.setJSON("_pageresets", [...done]);
  return next;
}

const FIRST_SEED_IDS = ["pub-adr-africa", "pub-access-justice-zim", "clima-fellowship"];

export async function readDoc(name) {
  const store = contentStore();
  const data = await store.get(name, { type: "json" });
  const seed = SEEDS[name] ?? [];
  if (data === null || data === undefined) {
    const fresh = structuredClone(Array.isArray(seed) ? seed.filter((x) => !x.removed) : seed); // arrays, except "seo" and "pages" (objects)
    await store.setJSON(name, fresh);
    if (name === "pages") await store.setJSON("_pageresets", Object.keys(PAGE_RESETS));
    if (Array.isArray(fresh)) {
      await store.setJSON(`_seeded/${name}`, seed.map((x) => x.id));
      await store.setJSON(`_seedrev/${name}`, Object.fromEntries(seed.filter((x) => x.rev).map((x) => [x.id, x.rev])));
    }
    return fresh;
  }
  if (name === "pages") return applyPageResets(store, data);
  if (!Array.isArray(data) || !Array.isArray(seed)) return data;
  return syncSeeds(store, name, data, seed);
}

async function syncSeeds(store, name, data, seed) {
  const offered = new Set((await store.get(`_seeded/${name}`, { type: "json" })) ?? FIRST_SEED_IDS);
  const revs = (await store.get(`_seedrev/${name}`, { type: "json" })) ?? {};
  const fresh = seed.filter((x) => !offered.has(x.id));
  const revised = seed.filter((x) => offered.has(x.id) && (x.rev ?? 0) > (revs[x.id] ?? 0));
  if (!fresh.length && !revised.length) return data;

  const byId = new Map(data.map((x, i) => [x.id, i]));
  for (const x of revised) {
    if (byId.has(x.id)) data[byId.get(x.id)] = x.removed ? null : structuredClone(x);
    revs[x.id] = x.rev;
  }
  data = data.filter(Boolean);
  for (const x of fresh) {
    if (!byId.has(x.id) && !x.removed) data.push(structuredClone(x));
    offered.add(x.id);
    if (x.rev) revs[x.id] = x.rev;
  }
  // Bundled items take the bundled order; anything added in the admin keeps its place after them.
  const seedOrder = new Map(seed.filter((x) => !x.removed).map((x, i) => [x.id, i]));
  let next = seed.length;
  for (const x of data) x.order = seedOrder.has(x.id) ? seedOrder.get(x.id) : next++;
  data.sort((a, b) => a.order - b.order);

  await store.setJSON(name, data);
  await store.setJSON(`_seeded/${name}`, [...offered]);
  await store.setJSON(`_seedrev/${name}`, revs);
  return data;
}

export async function writeDoc(name, value) {
  await contentStore().setJSON(name, value);
}

// ---------- responses ----------

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...headers,
    },
  });
}

export const error = (status, message, extra = {}) => json({ error: message, ...extra }, status);

export async function readJsonBody(req, maxBytes = 512 * 1024) {
  const text = await req.text();
  if (text.length > maxBytes) throw new HttpError(413, "That's too much data in one go.");
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, "Invalid JSON body.");
  }
}

export class HttpError extends Error {
  constructor(status, message, extra) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

export function handle(fn) {
  return async (req, context) => {
    try {
      return await fn(req, context);
    } catch (err) {
      if (err instanceof HttpError) return error(err.status, err.message, err.extra);
      console.error(err);
      return error(500, "Something went wrong on our side.");
    }
  };
}

// ---------- auth ----------

function sessionSecret() {
  const explicit = process.env.SESSION_SECRET;
  if (explicit && explicit.length >= 16) return explicit;
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw) return null;
  // Derived from the password, so changing the password signs everyone out.
  return createHash("sha256").update("wm-session:" + pw).digest("hex");
}

const b64url = (buf) => Buffer.from(buf).toString("base64url");

function sign(payload, secret) {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function passwordMatches(candidate) {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw || typeof candidate !== "string") return false;
  const a = createHash("sha256").update(candidate).digest();
  const b = createHash("sha256").update(pw).digest();
  return timingSafeEqual(a, b);
}

export function adminConfigured() {
  return Boolean(process.env.ADMIN_PASSWORD);
}

export function createSessionCookie(req) {
  const secret = sessionSecret();
  const now = Math.floor(Date.now() / 1000);
  const payload = b64url(JSON.stringify({ iat: now, exp: now + SESSION_HOURS * 3600, n: b64url(randomBytes(8)) }));
  const token = `${payload}.${sign(payload, secret)}`;
  return cookieHeader(req, token, SESSION_HOURS * 3600);
}

export function clearSessionCookie(req) {
  return cookieHeader(req, "", 0);
}

function cookieHeader(req, value, maxAge) {
  const secure = new URL(req.url).protocol === "https:" ? "; Secure" : "";
  return `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}

function readCookie(req, name) {
  const header = req.headers.get("cookie") || "";
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return rest.join("=");
  }
  return null;
}

export function isAdmin(req) {
  const secret = sessionSecret();
  if (!secret) return false;
  const token = readCookie(req, SESSION_COOKIE);
  if (!token || !token.includes(".")) return false;
  const [payload, sig] = token.split(".");
  const expected = sign(payload, secret);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    return typeof data.exp === "number" && data.exp > Date.now() / 1000;
  } catch {
    return false;
  }
}

// Every admin call needs a valid session. Writes also need a custom header,
// which browsers won't send cross-site without a CORS preflight (CSRF guard).
export function requireAdmin(req) {
  if (!isAdmin(req)) throw new HttpError(401, "Please sign in again.");
  if (req.method !== "GET" && req.method !== "HEAD" && req.headers.get("x-wm-admin") !== "1") {
    throw new HttpError(403, "Missing admin request header.");
  }
}

// ---------- rate limiting ----------

export function clientIp(req, context) {
  return context?.ip || req.headers.get("x-nf-client-connection-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

// Fixed-window counter in Blobs. Good enough to slow down guessing and spam.
export async function rateLimit(bucket, key, limit, windowSeconds) {
  const store = limitStore();
  const id = `${bucket}/${createHash("sha256").update(key).digest("hex").slice(0, 32)}`;
  const now = Date.now();
  const entry = (await store.get(id, { type: "json" })) || { count: 0, start: now };
  if (now - entry.start > windowSeconds * 1000) {
    entry.count = 0;
    entry.start = now;
  }
  entry.count += 1;
  await store.setJSON(id, entry);
  if (entry.count > limit) {
    const retry = Math.ceil((entry.start + windowSeconds * 1000 - now) / 1000);
    throw new HttpError(429, "Too many attempts. Please wait a few minutes and try again.", { retry_after: retry });
  }
}

export async function resetRateLimit(bucket, key) {
  const id = `${bucket}/${createHash("sha256").update(key).digest("hex").slice(0, 32)}`;
  await limitStore().delete(id);
}

// ---------- cache purge ----------

export async function purgePublicCache() {
  try {
    const { purgeCache } = await import("@netlify/functions");
    await purgeCache({ tags: ["wm-content"] });
  } catch (err) {
    // Not available in local dev. Public responses have a short TTL anyway.
    if (process.env.NETLIFY_DEV !== "true") console.warn("Cache purge failed:", err?.message);
  }
}

export const newId = (prefix) => `${prefix}-${randomBytes(6).toString("hex")}`;
