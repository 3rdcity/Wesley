# wmaraire.com: technical notes and handover

Answers to the questions in the additional content brief (11 Dec 2026) and the feedback of 20 Dec 2026.

## What it's built on

- **No template or page builder.** The pages started as a custom design exported as plain HTML and CSS. There's no WordPress, Wix or theme underneath, and the placeholder text from that export has been replaced or removed.
- **Hosting: Netlify.** The public pages are static files in `public/`. A small set of Netlify Functions (in `netlify/functions/`) serves the content and runs the admin. Content is stored in Netlify Blobs, Netlify's built-in storage, so there's no separate database to look after.
- **Code: GitHub**, in the repository `3rdcity/wesley`. Every change is a commit, so any version can be restored.

## How you update content yourself

Go to **wmaraire.com/admin** and sign in with the admin password. From there you can:

- add, edit, reorder, publish or unpublish publications, talks (workshop papers and panels you chaired go here too) and teaching (the **Type** you choose decides which heading a publication appears under), or duplicate one as a starting point
- manage the Research page: add, edit, reorder or hide research strands (text, one-line summary for the homepage card, tags, an optional photo, related publications, an optional button) and the research communities listed at the bottom. The homepage cards follow the same list
- fill a publication in from its DOI
- upload images
- edit the title and description search engines show for each page, and your profile links (ORCID, LinkedIn, Google Scholar)

- change the words and photos on Home, About and PluriCarb, and the text on Research, Publications and Contact (**Page text** in the menu). Lists like positions, education, key facts and outputs can be added to and reordered, and any field can be put back to its original text

- download a backup of all the content (Dashboard → **Download a backup**)

Changes go live straight away. No code is needed. Adding a whole new section to a page, or changing the layout, is still a code change. The email addresses are written into the pages in an encoded form that keeps spam robots out, so changing them is a code change too.

## Metadata, accessibility and privacy

- **Metadata:** every page gets its title, description, social-sharing tags and structured data for Google (your person profile and the publication list) written on the server. There's a sitemap at `/sitemap.xml`.
- **Accessibility:** the site aims for WCAG 2.2 AA. Keyboard focus outlines, text descriptions on images, one main heading per page, 44-pixel touch targets, text contrast of at least 4.5:1, layouts that work at phone width, and animation switched off for people who ask for reduced motion. An automated axe scan of every page (desktop and phone) found no problems on 22 Dec 2026. That isn't a full manual audit. Run PageSpeed Insights or WAVE on the live site after each big change.
- **Privacy:** no contact form, no analytics, no tracking and no cookies on the public site. Fonts are served from the site itself, not Google. Podcast players only load when a visitor presses play. `/privacy` is Wesley's text of 22 Dec 2026.
- **Security headers** (in `netlify.toml`): Strict-Transport-Security, X-Content-Type-Options (nosniff), Referrer-Policy (strict-origin-when-cross-origin), Permissions-Policy, X-Frame-Options (SAMEORIGIN), and a Content-Security-Policy that allows only the site's own files plus the Apple Podcasts and YouTube players. The admin has its own stricter policy.

## Hosting, admin panel and backups (feedback of 20 Dec 2026)

- **Where it runs:** Netlify. The admin panel and the content store need Netlify Functions and Netlify Blobs, which a Namecheap cPanel plan can't run, so the working site is the Netlify one. The ACME files in `public/.well-known/` were only there to prove domain ownership for an SSL certificate. Check in Namecheap where `wmaraire.com` points: if its DNS points at Netlify, the Namecheap *hosting* plan isn't used and can be cancelled (keep the domain registration). If it points at the cPanel hosting, visitors get a copy without the admin, and the DNS should be moved to Netlify first.
- **Admin panel:** a small custom panel in this repository (`public/admin/`, `netlify/functions/`). Content lives in Netlify Blobs on the same Netlify site.
- **Login:** served only over HTTPS (Netlify certificate, plus the HSTS header). There's one admin password, stored as the `ADMIN_PASSWORD` environment variable in Netlify, not in the code or the content store. Sessions are signed, HttpOnly cookies that last 12 hours. Failed logins are rate-limited (8 tries per 15 minutes per IP). There's **no two-factor authentication** on the panel itself. Turn on 2FA for the Netlify and GitHub accounts, since those control everything else.
- **Backups:** the code is in GitHub, so every version of the code and of the starting content can be restored from there. The content entered in the admin lives in Netlify Blobs, which Netlify doesn't snapshot for you. Use **Dashboard → Download a backup** now and then, and before big changes. It saves one JSON file with all the content, page text and SEO settings, and lists uploaded photos by address.
- **Restoring:** a developer can put a backup back with the Netlify CLI: for each entry under `content` in the file, `netlify blobs:set content <name> --input <file-with-that-entry>`. Uploaded photos are separate files in the `media` store.

## Handover

1. **Code:** transfer the GitHub repository `3rdcity/wesley` to your own GitHub account (Settings → Transfer ownership), or we add you as an owner.
2. **Hosting:** transfer the Netlify site to your Netlify team (Site configuration → General → Transfer site). Your content in Netlify Blobs moves with the site.
3. **Admin access:** set your own password as the `ADMIN_PASSWORD` environment variable in Netlify (Site configuration → Environment variables), then redeploy. Whoever knows the old password loses access.
4. **Domain:** point `wmaraire.com` at the Netlify site from your domain registrar, if it isn't already. Netlify issues the HTTPS certificate automatically.
5. **Old contact form messages:** the form was removed on 22 Dec 2026. Messages it collected are kept by Netlify under the site's **Forms** page (form name "contact"). Delete them there, then turn off form detection on the same page.
6. **Accounts:** put the Netlify site and the GitHub repository in accounts in your name, add the developer as a collaborator, and turn on two-factor authentication for both.
7. **A full copy:** the GitHub repository is the full copy of the site files. Add a fresh backup file from the admin for the content.

The README covers the code in more detail, including how to run the site locally.
