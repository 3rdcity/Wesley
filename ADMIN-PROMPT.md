# Prompt: add an admin backend to a static site

Copy everything below the line into a new Claude Code session that has the site's repository attached. Fill in the three bracketed parts at the top first. The rest works as is.

---

Build an admin backend for this website so the owner can update its content without touching code.

**About the site**
- Who edits it: [e.g. "the site owner, one person, not technical"]
- Lists of things that change often: [e.g. "publications, talks, events, team members, news posts". Say which fields each one has if you know]
- Pages whose text should be editable: [e.g. "all of them" or "Home, About, Services"]

Before you build anything, read the whole site and tell me in a few lines what you found: how it's built and hosted, which content repeats (each one is a candidate list), and which page text should be editable. Then go ahead without waiting, unless something is genuinely unclear.

## Architecture (keep to this unless the site makes it impossible)

- **Hosting:** Netlify. Static pages stay in the publish folder. The backend is Netlify Functions (Node, ESM) with Netlify Blobs for storage, and one Edge Function. There's no database or other service to sign up for. If the site isn't on Netlify, stop and tell me before choosing anything else.
- **No build step for the admin:** plain HTML, CSS and vanilla JS at `/admin`, with hash routing. It must match the site's own fonts, colours, radii and tone.
- **Auth:** one shared `ADMIN_PASSWORD` env var. Sign-in sets a signed, HttpOnly session cookie, and every write needs a CSRF header. Rate-limit login attempts. The admin gets `noindex` and a strict CSP.
- **Lists ("collections"):** one JSON document per collection in Blobs. Each item has an id, a status (draft/published), an order, and created_at/updated_at.
  - Seed each collection from `content/<name>.json`, built from what's on the site today, so nothing changes visually on first deploy.
  - Later additions to the seed file merge in once by id. An item deleted in the admin never comes back.
  - A `rev` number on a seed item lets me push a correction to an item that's already live.
- **Validation:** every field goes through a server-side schema with max lengths and required fields. Links may only be `/…`, `https://`, `mailto:` or `tel:`. Images may only be uploaded (`/media/…`), bundled (`/images/…`) or `https://`.
- **Images:** upload from the admin, resized in the browser (max ~2000px), stored in Blobs and served from `/media/<key>`. Include an alt-text field and a "choose existing" picker.
- **Public API:** `GET /api/public?include=…` returns only published items, minus internal fields. Responses are CDN-cached with a cache tag, and every admin write purges that tag.
- **Rendering lists:** a small `site.js` fills containers marked `data-render="<name>"`. The static markup inside stays as the fallback, so keep it matching the design.

## Editable page text (the important part)

Don't move page text into JavaScript. Do this instead:

1. Wrap each editable bit of text in the HTML in comment markers, e.g. `<!--wm:about.bio_heading-->…<!--/wm:about.bio_heading-->`.
2. Mark attributes with `data-wm-attr="href:about.video_url bg:about.portrait aria-label:about.portrait_alt"`. For background images, have the CSS class use `var(--wm-img, url(default))` and set `--wm-img` inline.
3. For repeating blocks, wrap each one as `<!--item-->…<!--/item-->`. The first item in the file is the template, and fields inside it use a leading dot (`<!--wm:.title-->`). `<!--wm:.n-->` is the item number, and `data-wm-if="key"` hides an element when that field is empty.
4. Define the fields in one import-free module, `lib/pages.js`, so it runs in both Deno and Node:
   - Each page has sections, and each section has fields.
   - Field types: `text` (optionally multi-line), `rich` (`*italics*`, `[link](url)`, optional `==highlight==`), `paras` (paragraphs separated by blank lines), `url`, `image` and `list` (with sub-fields).
   - The same module renders values into the HTML and extracts the current values out of it.
5. **The HTML is the default.** A script (`npm run pages`) extracts the defaults into a JSON file for the admin. It must also check that writing the defaults back into each page gives a byte-identical file. Adjust the markup until it does.
6. Save only the fields that differ from the default. That way text the owner never touches keeps following the code.
7. The Edge Function fetches the stored overrides and writes them into the page before it's served. No flash of old text, and search engines see the edits. If anything fails, serve the page unchanged.

## Admin screens

- **Dashboard:** counts per collection (live vs draft), recently edited items, quick-add buttons.
- **One section per collection:** list with search, publish/unpublish toggle, reorder arrows, edit, delete with confirmation.
  - Editor with a sticky save bar: Publish / Save as draft / Unpublish, plus a link to view the page.
  - A **Duplicate** button.
  - Warn about unsaved changes when leaving the page.
- **Page text:** one screen per page, with fields grouped by page section in plain labels.
  - List items fold into one-line rows that expand on click, with up/down/remove buttons and an add button.
  - Each changed field shows "Changed · Put back the original". There's also a "put back all original text" button per page.
- **SEO** (if the site doesn't have it yet): per-page title, description and share image, plus a site-wide default. The Edge Function injects meta tags, canonical, Open Graph and JSON-LD. Add a sitemap and robots.txt.
- Plain, warm copy everywhere, with no jargon. Hints under fields say what the field does on the page.
- Must work on a phone: 44px touch targets and no horizontal scrolling at 390px.

## How to check your work

- Unit tests (`node --test`):
  - schemas accept the seed data and reject bad input
  - page defaults match the HTML, and writing them back changes nothing
  - edited text, lists, links and images render correctly, with unsafe links stripped
  - only changed fields are stored
- Run the site locally with a small Node server that serves the functions, the edge function and a local Blobs server. Drive it with Playwright:
  - sign in
  - create, edit, reorder, duplicate, publish and delete items
  - edit page text and confirm it shows on the public page
  - put the original text back
  - try a bad link and confirm it's refused
- Screenshot every public page and the admin at 1280px and 390px. Look at them, and fix overflow, console errors and anything that doesn't match the design.
- Report honestly what you tested and what you didn't.

## Deliverables

- The code, committed and pushed to the branch I name.
- A README section on how the content pipeline works, how to add a new editable field or collection, and how seeding works.
- A short plain-language HANDOVER.md for the owner: how to sign in, what they can change, and what still needs a developer.
- A list of anything you found missing or uncertain on the site (placeholder text, dead links, missing images). Don't invent content to fill the gaps. Ask.
