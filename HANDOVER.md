# wesleymaraire.com: technical notes and handover

Answers to the questions in the additional content brief (11 Dec 2026).

## What it's built on

- **No template or page builder.** The pages started as a custom design exported as plain HTML and CSS. There's no WordPress, Wix or theme underneath, and the placeholder text from that export has been replaced or removed.
- **Hosting: Netlify.** The public pages are static files in `public/`. A small set of Netlify Functions (in `netlify/functions/`) serves the content and runs the admin. Content is stored in Netlify Blobs, Netlify's built-in storage, so there's no separate database to look after.
- **Code: GitHub**, in the repository `3rdcity/wesley`. Every change is a commit, so any version can be restored.

## How you update content yourself

Go to **wesleymaraire.com/admin** and sign in with the admin password. From there you can:

- add, edit, reorder, publish or unpublish publications, talks, teaching and workshops (the **Type** you choose decides which heading a publication appears under), or duplicate one as a starting point
- manage the Research page: add, edit, reorder or hide research strands (text, tags, photo, related publications, an optional button) and the research communities listed at the bottom. The homepage tiles follow the same list
- fill a publication in from its DOI
- upload images
- edit the title and description search engines show for each page, and your profile links (ORCID, LinkedIn, Google Scholar)

- change the words and photos on Home, About and PluriCarb, and the introductions on Research, Publications, Workshops and Contact (**Page text** in the menu). Lists like positions, education, key facts and outputs can be added to and reordered, and any field can be put back to its original text

Changes go live straight away. No code is needed. Adding a whole new section to a page, or changing the layout, is still a code change.

## Metadata, accessibility and privacy

- **Metadata:** every page gets its title, description, social-sharing tags and structured data for Google (your person profile and the publication list) written on the server. There's a sitemap at `/sitemap.xml`.
- **Accessibility:** keyboard focus outlines, text descriptions on images, 44-pixel touch targets, readable contrast, layouts that work at phone width, and animation switched off for people who ask for reduced motion. `/accessibility` says this and how to report a problem. There hasn't been a formal audit.
- **Privacy:** no analytics, no tracking and no cookies on the public site. Fonts are served from the site itself, not Google. Podcast players only load when a visitor presses play. `/privacy` explains the contact form and hosting. **Please read both pages before launch.** They're drafted from how the site works, not reviewed by a lawyer.

## Handover

1. **Code:** transfer the GitHub repository `3rdcity/wesley` to your own GitHub account (Settings → Transfer ownership), or we add you as an owner.
2. **Hosting:** transfer the Netlify site to your Netlify team (Site configuration → General → Transfer site). Your content in Netlify Blobs moves with the site.
3. **Admin access:** set your own password as the `ADMIN_PASSWORD` environment variable in Netlify (Site configuration → Environment variables), then redeploy. Whoever knows the old password loses access.
4. **Domain:** point `wesleymaraire.com` at the Netlify site from your domain registrar, if it isn't already. Netlify issues the HTTPS certificate automatically.
5. **Contact form:** turn on email notifications for the "contact" form in Netlify (Forms → Form notifications), so messages reach your inbox.

The README covers the code in more detail, including how to run the site locally.
