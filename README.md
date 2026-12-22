# wmaraire.com

The public site plus an admin panel at `/admin` for managing publications, talks, teaching and news articles. It runs entirely on Netlify: static pages, Netlify Functions for the API, Netlify Blobs for storage. No database or other service to sign up for.

## Setting it up on Netlify

1. Create a new Netlify site from this repository (Add new site → Import an existing project). Leave the base directory and build command empty. `netlify.toml` sets the publish folder (`public`), functions and edge functions.
2. Add environment variables (Site configuration → Environment variables):
   - `ADMIN_PASSWORD` (required). The password for `/admin`. Use something long.
   - `SESSION_SECRET` (optional). A random string of 32+ characters. Without it, one is derived from the password, so changing the password signs everyone out.
3. Deploy, then open `https://<your-site>/admin/` and sign in.
4. Point `wmaraire.com` at the site under Domain settings.
5. Once it's live, add the site to Google Search Console, paste the verification code into Admin → SEO, and submit `/sitemap.xml`.

On the first request the content store is seeded from `public/content/*.json`. After that the admin is the source of truth: edits to existing items in those files won't reach the live site. New items (new `id`s) added to the JSON later are merged in once on the next read, so a store that's already live picks them up. Ids already offered are remembered in `_seeded/<name>`, so anything you delete in the admin stays deleted.

The talks, teaching, theses and the BusinessTech piece came from Wesley's NVA research profile (nva.sikt.no/research-profile/1492487). Their links point to the NVA records. None have photos yet.

## What the admin does

| Section | What you can do |
| --- | --- |
| Dashboard | Counts of publications, talks, teaching, research strands and news (live vs draft), recently edited items, quick-add buttons, and **Download a backup** (`GET /api/admin/backup`: every content document plus the list of uploads, as one JSON file). |
| Publications & talks | Publications, talks and teaching in one list, with tabs and search. Add, edit, publish/unpublish, delete. **Fill from DOI** pulls title, authors, journal, volume and year from Crossref. Fields: type, title, authors, journal/host/institution, details, year, date or term, city, summary, link, open-access PDF, DOI, image + alt text. Arrows reorder items within the same year. **Duplicate** copies an item into a new draft. The Type decides which heading a publication sits under on the Publications page. |
| Page text | The words, photos and lists on Home, About and PluriCarb, plus the intros of Research and Publications, and the Contact text and list. Fields are grouped by section of the page. Lists (positions, education, key facts, outputs, buttons…) can be added to, reordered and removed. Each changed field shows **Changed** with a **Put back the original** link. Text fields accept `*italics*`, `[links](https://…)` and, where noted, `==highlighted words==`. |
| Research | **Strands** (collection `strands`): title, one-line summary for the homepage card (`teaser`), summary, tags, optional photo + alt text (without one, the text runs on its own; Wesley asked for no stock photos), a list of related work (typed in, or picked from Publications), an optional button. Their order sets the numbering (01, 02…) and the `#area-N` anchors on `/research`, the anchor buttons, and the homepage cards. **Communities** (collection `communities`): short name, full name, role, link, for the band at the bottom of `/research` (hidden when none are live). |
| News articles | Headline, web address, summary, category (Announcement / Media / Event), date, source, Markdown story with preview, tags, lead image with alt text and caption, an optional external link for coverage on other sites, search title/description with a Google preview. The star marks the one featured story. |

| SEO | Health check (missing or over-long descriptions, profile links not set, publications without a DOI or summary). Site settings: site name, title style, default description and share image, main domain, Google and Bing verification codes, a switch to hide the whole site from search. Wesley's profile (name, job title, affiliation, research topics, portrait) and profile links (ORCID, Google Scholar, LinkedIn, CV). Title, description, share image and "hide from search" for each page, with a Google preview. Links to the sitemap and robots.txt. |

News articles also have their own search title, description, share image and "hide from search" option.

Everything starts as a draft until you press **Publish**. Images are resized in the browser (max 2000px) and stored in Netlify Blobs, served from `/media/...`.

## How the public pages get their content

Each page keeps its original static HTML. `public/js/site.js` fetches `/api/public` and swaps in live content wherever an element has `data-wm-render`:

- **Home**: the "From the project" news cards (hidden with News). The three "Selected publications" and the public engagement links are written into `index.html`, as the content brief specified them.
- **Publications**: publications grouped under headings by their **Type** (Peer-reviewed articles, Book reviews, Doctoral thesis, Policy briefs, Forthcoming and work in progress, Working paper, Public writing; the order and the matching words are in `PUB_GROUPS` in `site.js`), then Selected talks (newest first, by month where the date names one; talks have an optional `recording_url`) and Teaching. Workshops were folded into talks in Dec 2026: `/workshops` redirects to `/publications#talks`, and any old `kind: "workshop"` item is shown and edited as a talk. Policy engagement and Podcasts are written into the page. Section numbers follow whichever sections show.
- **News** (hidden for now): the featured story, and the "All updates" grid with working category filters.
- **`/news/<slug>`**: one template (`article.html`) for every story. Its SEO tags are written server-side (see "How SEO works"). Unknown slugs return a real 404.
- `/sitemap.xml` and `/robots.txt` are generated (see "How SEO works").

If the API is down, the built-in markup stays. The built-in lists on Publications and Research are a snapshot of the seed content, so they read correctly before the script runs.

### Pushing content changes to the live site

The live site keeps its own copy of the content in Netlify Blobs, so editing `public/content/*.json` doesn't change what's already live. Two exceptions, handled on the next page load after a deploy:

- **New items** (an `id` the site hasn't seen) are added once.
- **Corrected items**: raise the item's `"rev"` number and the live copy is replaced by the one in the file, once. Anything deleted in the admin stays deleted. Edits made in the admin after that are kept.
- **Retired items**: replace the item with `{ "id": "…", "removed": true, "rev": <higher> }`. The live copy is deleted once, and a fresh store never gets it.
- **Page text**: if new wording in the HTML has to show even where someone changed that field in the admin, list the fields under a new id in `PAGE_RESETS` (`netlify/lib/core.mjs`). Those stored overrides are dropped once.

SEO settings work the same way: a stored value that still equals an old default (listed in `OLD_DEFAULTS` in `netlify/lib/seo.js`) picks up the new default. Anything changed in Admin → SEO is left alone.

## How page text works

Editable text in the HTML files is wrapped in comment markers, for example `<!--wm:about.bio_heading-->…<!--/wm:about.bio_heading-->`. Links and photos use `data-wm-attr="href:about.video_url"`, and lists hold `<!--item-->…<!--/item-->` blocks where the first one is the template. The fields themselves are defined in `netlify/lib/pages.js`.

The text in the HTML files is the default. When Wesley saves a page in the admin, only fields that differ from the default are stored (Blobs doc `pages`). The edge function (`netlify/edge-functions/seo.js`) writes them into the page before it leaves Netlify, so visitors and search engines see the edited text straight away, with no flicker. Fields never touched keep following the HTML, so a later code change to them still shows.

After changing text inside a marker in the HTML, run `npm run pages`. It refreshes `netlify/lib/page-defaults.json` (what the admin shows as the original) and checks that every page reads back exactly. `npm test` fails if the two have drifted.

To make something new editable: wrap it in a marker, add the field to `PAGES` in `netlify/lib/pages.js`, run `npm run pages`.

## How SEO works

- `netlify/edge-functions/seo.js` runs in front of every public page and writes the title, description, canonical link, Open Graph and Twitter tags, robots tag, verification codes and schema.org data into the HTML before it's sent. Google and link previews see them without running JavaScript. If anything goes wrong, the page is served unchanged.
- The schema.org data describes Wesley as a researcher (Person with job title, affiliation, research topics and `sameAs` links to ORCID, Google Scholar and LinkedIn), so Google can tie his profiles together. The Publications page lists each publication as a ScholarlyArticle, Chapter or Book with authors, journal, year and DOI.
- The profile links set in Admin → SEO also power the `#orcid`, `#scholar`, `#linkedin` and `#cv` buttons on the site (`public/js/nav.js`). Until they're set, the buttons stay as they were.
- `/sitemap.xml` and `/robots.txt` come from `netlify/functions/sitemap.mjs`. Pages hidden from search are left out, and robots.txt blocks everything when the whole site is hidden.
- The thank-you and 404 pages are always `noindex`.
- Shared logic is in `netlify/lib/seo.js` (no imports, so it runs in both Deno and Node) and is covered by `tests/seo.test.mjs`.

## News is hidden for now

The News page and every story redirect to the homepage, News is out of the menu and footer, and the homepage's "From the project" section is hidden. The admin still lets you write and publish articles, ready for when it comes back.

### Turning News back on

1. `netlify.toml`: delete the two redirect rules under "NEWS IS HIDDEN FOR NOW".
2. `netlify/functions/sitemap.mjs`: set `NEWS_ENABLED` to `true`.
3. Every page's menu (`<div class="nav-links">`): add `<a href="/news" style="color: #57524a">News</a>` after Publications, and `<a href="/news">News</a>` after Publications in the footer links.
4. `public/index.html`: remove `hidden` from `<section id="news" hidden …>`.
5. `public/admin/admin.js`: remove the "News page is hidden" notice in `listArticles`.

## Phones and tablets

`public/css/site.css` holds the small-screen fixes shared by every page (the pages themselves use inline styles from the design export). Under 760px the menu collapses behind a Menu button (`public/js/nav.js`), big titles shrink to fit, section spacing tightens and tap targets are at least 44px. Without JavaScript the full menu stays visible.

## Animations

Also in `public/css/site.css` and `public/js/nav.js`:

- Every page fades in as it opens, and big titles rise in.
- Sections and cards fade up as they scroll into view, with cards in a row arriving one after another. Anything already on screen when the page opens is left alone, so nothing flickers.
- **Home hero:** the portrait eases in from a slight zoom on load, then slowly drifts in and out. Scrolling past it adds a little more zoom. Only the photo moves, never the text. The headline, line and button rise in one after another.
- Buttons lift slightly on hover. Research cards lift, and photos in cards zoom a touch.
- Everything is switched off for people whose device is set to reduce motion. They get the original static page.

## Contact

There's no contact form (removed on Wesley's request, Dec 2026) and no newsletter. Both email addresses are written into the HTML as character entities (`&#119;&#101;…`), which keeps simple spam harvesters out while the links display and work normally. Messages the old Netlify form collected are under the site's **Forms** page in Netlify; delete them there and turn off form detection.

## Running it locally

```bash
npm install
```

```bash
echo "ADMIN_PASSWORD=pick-a-local-password" > .env
```

```bash
npx netlify-cli dev
```

Then open http://localhost:8888 and http://localhost:8888/admin/. Tests for the validation rules:

```bash
npm test
```

## Layout

```
public/                 Everything that gets published
  *.html                Pages (index, about, research, pluricarb, publications, news, contact, …)
  article.html          Template for /news/<slug>
  admin/                Admin panel (index.html, admin.js, admin.css)
  js/site.js            Renders live content into the public pages
  js/nav.js             Phone menu
  css/site.css          Shared phone/tablet styles
  js/vendor/            marked + DOMPurify, for Markdown articles
  content/*.json        Seed content (new ids merge in once): publications, articles, strands, communities
  images/               Site photography
netlify/functions/      API: public, auth, admin (incl. DOI lookup), upload, media, sitemap
netlify/edge-functions/ seo.js: writes SEO tags into every page
netlify/lib/            Shared code: storage, sessions, validation, SEO
tests/                  Unit tests for validation and SEO
```

## Security notes

- Admin sessions are signed HttpOnly, SameSite=Strict cookies that last 12 hours. Every write also needs a custom request header, which blocks cross-site form attacks.
- Login is rate-limited (8 tries per 15 minutes per IP).
- Uploads must be real JPG/PNG/WebP/GIF files under 4.5MB. SVG isn't accepted.
- Everything is validated on the server. Links only allow `/…`, `https://`, `mailto:` and `tel:`. Article Markdown is sanitised with DOMPurify before it's shown.
- `/admin` is `noindex`, disallowed in robots.txt and has a strict Content Security Policy.
- Every page sends HSTS, nosniff, Referrer-Policy, Permissions-Policy, X-Frame-Options and a Content-Security-Policy (`netlify.toml`). The public CSP allows scripts only from the site itself, so don't add inline `<script>` blocks; put code in `public/js/`. Embeds need their host in `frame-src`.

## Privacy

- Fonts (Archivo, Outfit) are self-hosted from `public/fonts/` with `public/css/fonts.css`. No page loads anything from Google.
- Podcast players are click-to-load: a `data-wm-embed` box shows a "Load the player" button and only then loads the third-party iframe (`nav.js`).
- There's no analytics and the public site sets no cookies. `/privacy` and `/accessibility` describe this. Review both before launch.

## Still to fill in

- The Zenodo deposit's final title and DOI (PluriCarb → outputs shows it as forthcoming, without a link)
- The Climate Show episode link, once published
- The Future Earth recording plays on YouTube. It's linked; a click-to-load player can go in once the exact video is confirmed
- A page for the three policy briefs together. The University of Bergen announcement page now returns "not found", so each brief links straight to its PDF
- The ISC copy of "Climate Inequality: The Stark Realities…". It links to the GRIP copy for now
- Google Scholar profile, if there is one (Admin → SEO → Profile links). The Scholar link stays hidden until it's set
- Wesley's own photographs, to replace the stock images that were removed
- The official "Funded by the European Union" emblem file. Home and PluriCarb have a drawn EU flag with the text beside it. Swap in the official artwork from the EU's download page if preferred
- A lead image for the CLIMA fellowship story (News is hidden, so not urgent)
