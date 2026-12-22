/* Fills the public pages with live publications and news from /api/public.
 * Every page keeps its static markup as a fallback: if the API can't be
 * reached, nothing here changes the page. Text is always inserted as text;
 * only article bodies (Markdown) go through DOMPurify. */
(function () {
  "use strict";

  var ACCENT = "#7f6136", MUTED = "#57524a", FAINT = "#6b665d", RULE = "rgba(20,20,18,.14)";
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === "text") el.textContent = v;
      else el.setAttribute(k, v === true ? "" : v);
    });
    for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  function add(el, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) return c.forEach(function (x) { add(el, x); });
    el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  function fill(el, nodes) { while (el.firstChild) el.removeChild(el.firstChild); add(el, nodes); }
  function $(sel) { return document.querySelector(sel); }

  function fmtDate(iso, short) {
    if (!iso) return "";
    var p = iso.split("-");
    var m = MONTHS[Number(p[1]) - 1] || "";
    return Number(p[2]) + " " + (short ? m.slice(0, 3) : m) + " " + p[0];
  }

  // Images sit in a fixed-height frame. No image: the site's hatched placeholder.
  function frame(src, alt, height, radius) {
    var style = "height:" + height + ";overflow:hidden;" + (radius ? "border-radius:" + radius + ";" : "");
    if (!src) return h("div", { class: "ph", "aria-hidden": "true", style: style });
    return h("div", { class: "ph", style: style + "padding:0" },
      h("img", { src: src, alt: alt || "", loading: "lazy", style: "width:100%;height:100%;object-fit:cover" }));
  }

  function link(href, text, style) {
    var ext = /^https?:/i.test(href);
    return h("a", { href: href, target: ext ? "_blank" : null, rel: ext ? "noopener" : null, style: style || null }, text);
  }

  function articleHref(a) { return a.external_url || "/news/" + encodeURIComponent(a.slug); }

  // ---------- publications page ----------

  function publicationRow(p) {
    var venue = p.venue ? h("em", null, p.venue) : null;
    var ws = p.kind === "workshop";
    var byline = h("p", { style: "margin:6px 0 0;font-size:14px;color:" + MUTED });
    (ws ? [venue, p.details, p.city] : [p.authors, venue, p.details]).filter(Boolean).forEach(function (x, i) { if (i) add(byline, " · "); add(byline, x); });
    var links = h("div", { style: "display:flex;flex-wrap:wrap;gap:8px 20px;margin-top:14px;font-size:13px" },
      p.url ? link(p.url, ws ? (/\.pdf($|[?#])/i.test(p.url) ? "Programme (PDF)" : "Event page") : p.kind === "publication" && !/nva\.sikt\.no/.test(p.url) ? (/policy brief/i.test(p.type || "") ? "Read the brief (PDF)" : /public writing|blog|op-ed|commentary/i.test(p.type || "") ? "Read the piece" : "Read the article") : "More details", "color:" + ACCENT + ";border-bottom:1px solid currentColor") : null,
      p.pdf_url ? link(p.pdf_url, "PDF", "color:" + MUTED + ";border-bottom:1px solid currentColor") : null,
      p.doi ? h("span", { style: "color:" + FAINT }, "DOI " + p.doi) : null);
    return h("article", { style: "display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:10px 48px;padding:28px 0;border-top:1px solid " + RULE },
      h("div", null,
        h("div", { class: "disp", style: "font-size:22px;line-height:1" }, p.when || String(p.year)),
        // Skip the type when the date label already says it ("Under review").
        p.type && (p.when || "").toLowerCase().indexOf(p.type.toLowerCase()) === -1
          ? h("div", { style: "margin-top:8px;font-size:12px;text-transform:uppercase;letter-spacing:.1em;color:" + FAINT }, p.type) : null),
      h("div", { style: "grid-column:span 3" },
        h("h3", { style: "margin:0;font-size:21px;font-weight:500;line-height:1.35" }, p.url ? link(p.url, p.title) : p.title),
        byline.childNodes.length ? byline : null,
        p.summary ? h("p", { style: "margin:12px 0 0;max-width:760px;font-size:15px;color:" + MUTED }, p.summary) : null,
        links.childNodes.length ? links : null));
  }

  // Talks read "Month YYYY · City" (or the year alone when that's all we know).
  function talkCard(t) {
    var meta = [t.when || t.year, t.city].filter(Boolean).join(" · ");
    var more = h("div", { style: "display:flex;flex-wrap:wrap;gap:8px 20px;margin-top:10px;font-size:13px" },
      t.recording_url ? link(t.recording_url, "Watch the recording", "color:" + ACCENT + ";border-bottom:1px solid currentColor") : null);
    // No photo: skip the empty frame and draw a rule above the text instead.
    return h("article", t.image ? null : { style: "border-top:1px solid " + RULE + ";padding-top:4px" },
      t.image ? frame(t.image, t.image_alt, "220px") : null,
      h("p", { style: "margin:16px 0 0;font-size:12px;text-transform:uppercase;letter-spacing:.1em;color:" + FAINT }, meta),
      h("h3", { style: "margin:6px 0 0;font-size:18px;font-weight:500" }, t.url ? link(t.url, t.title) : t.title),
      t.venue ? h("p", { style: "margin:4px 0 0;font-size:14px;color:" + MUTED }, t.venue) : null,
      t.summary ? h("p", { style: "margin:8px 0 0;font-size:14px;color:" + MUTED }, t.summary) : null,
      more.childNodes.length ? more : null);
  }

  // Publications are grouped under headings by their type, in this order.
  var PUB_GROUPS = [
    ["Peer-reviewed articles", /journal article|peer.?review/i],
    ["Book reviews", /book review/i],
    ["Books and book chapters", /^book$|book chapter/i],
    ["Doctoral thesis", /phd|doctoral/i],
    // [heading, type pattern, optional intro line]
    ["Policy briefs", /policy brief/i, ["Three briefs for the Habitable Air project, launched at the UN High-Level Political Forum, New York, July 2025. Each links to its PDF at the University of Bergen."]],
    ["Forthcoming and work in progress", /forthcoming|under review|in preparation|in press|accepted/i],
    ["Working paper", /working paper/i],
    ["Reports", /report/i],
    ["Public writing", /public writing|op-ed|blog|media|news|commentary/i],
    ["Theses", /thesis|dissertation/i],
  ];

  function groupFor(p) {
    for (var i = 0; i < PUB_GROUPS.length; i++) if (PUB_GROUPS[i][1].test(p.type || "")) return i;
    return PUB_GROUPS.length; // "Other publications"
  }

  function renderPublicationList(list, pubs) {
    var buckets = {};
    pubs.forEach(function (p) { var g = groupFor(p); (buckets[g] = buckets[g] || []).push(p); });
    var out = [];
    Object.keys(buckets).map(Number).sort(function (a, b) { return a - b; }).forEach(function (g) {
      var def = PUB_GROUPS[g] || ["Other publications"];
      var head = h("div", { style: "margin-top:" + (out.length ? "64px" : "0") },
        h("h3", { style: "margin:0;font-size:12px;font-weight:500;text-transform:uppercase;letter-spacing:.12em;color:" + FAINT }, def[0]));
      if (def[2]) add(head, h("p", { style: "margin:10px 0 0;font-size:14px;color:" + MUTED }, def[2][0], def[2][1] ? link(def[2][1], def[2][2], "color:" + ACCENT + ";border-bottom:1px solid currentColor") : null));
      out.push(head);
      buckets[g].forEach(function (p) { out.push(publicationRow(p)); });
      out.push(h("div", { style: "border-top:1px solid " + RULE }));
    });
    fill(list, out);
  }

  function renderPublicationsPage(items) {
    var pubs = items.filter(function (x) { return x.kind === "publication"; });
    var talks = items.filter(function (x) { return x.kind === "talk" || x.kind === "workshop"; }); // workshops were folded into talks
    // Newest first: by year, then by month where "when" names one; year-only talks close their year.
    function month(t) { var m = MONTHS.indexOf(String(t.when || "").split(" ")[0]); return m; }
    talks = talks.map(function (t, i) { return [t, i]; }).sort(function (a, b) {
      return (b[0].year || 0) - (a[0].year || 0) || month(b[0]) - month(a[0]) || a[1] - b[1];
    }).map(function (x) { return x[0]; });
    var teaching = items.filter(function (x) { return x.kind === "teaching"; });
    var list = $('[data-wm-render="publications"]');
    if (list) renderPublicationList(list, pubs);
    [["talks", talks, talkCard], ["teaching", teaching, publicationRow]].forEach(function (s) {
      var section = $('[data-wm-section="' + s[0] + '"]');
      if (!section) return;
      section.hidden = !s[1].length;
      if (!s[1].length) return;
      fill($('[data-wm-render="' + s[0] + '"]'), s[1].map(s[2]));
      if (s[0] === "teaching") add($('[data-wm-render="teaching"]'), h("div", { style: "border-top:1px solid " + RULE }));
    });
    numberSections();
  }

  // Section numbers (01, 02…) follow whichever sections are showing.
  function numberSections() {
    var n = 0;
    document.querySelectorAll("[data-wm-num]").forEach(function (el) {
      var sec = el.closest("section");
      if (sec && sec.hidden) return;
      n++; el.textContent = ("0" + n).slice(-2);
    });
  }

  // ---------- home page ----------

  var KIND_FILTER = { publication: "pub", talk: "talk", teaching: "teach" };

  function homeWorkCard(w) {
    var meta = w.kind === "publication" ? [w.venue, w.year] : [w.kind === "talk" ? w.type || "Talk" : "Teaching", w.kind === "talk" ? w.city || w.when : w.when || w.year];
    return h("article", { class: "work", "data-type": KIND_FILTER[w.kind], style: "display:flex;flex-direction:column" },
      frame(w.image, w.image_alt, "260px", "22px"),
      h("p", { style: "margin:18px 0 0;font-size:12px;color:" + FAINT + ";text-transform:uppercase;letter-spacing:.08em" }, meta.filter(Boolean).join(" · ")),
      h("h3", { style: "margin:6px 0 0;font-size:19px;font-weight:500;line-height:1.35" }, link(w.url || "/publications", w.title)));
  }

  function renderHomeWork(items) {
    var box = $('[data-wm-render="home-work"]');
    if (!box) return;
    items = items.filter(function (x) { return KIND_FILTER[x.kind]; });
    var shown = items.filter(function (x) { return x.home; });
    if (!shown.length) shown = items.slice(0, 3);
    fill(box, shown.map(homeWorkCard));
    // Hide filter tabs that would show nothing, and start on "All" (3 cards max).
    document.querySelectorAll(".tab[data-filter]").forEach(function (b) {
      var f = b.getAttribute("data-filter");
      b.hidden = f !== "all" && !box.querySelector('.work[data-type="' + f + '"]');
      b.setAttribute("aria-pressed", f === "all" ? "true" : "false");
    });
    box.querySelectorAll(".work").forEach(function (c, i) { c.hidden = i >= 3; });
  }

  function homeNewsCard(a) {
    return h("a", { href: articleHref(a), target: a.external_url ? "_blank" : null, rel: a.external_url ? "noopener" : null,
      style: "background:#ece7de;border-radius:24px;padding:28px;min-height:380px;box-sizing:border-box;display:flex;flex-direction:column" },
      h("span", { style: "align-self:flex-start;display:inline-flex;padding:6px 14px;border-radius:999px;background:#f5f2ec;font-size:13px" }, a.category),
      h("div", { "aria-hidden": "true", style: "margin-top:32px;font-size:44px;line-height:.6;color:" + ACCENT + ";font-family:Georgia,serif" }, "“"),
      h("h3", { style: "margin:12px 0 0;font-size:26px;font-weight:400;line-height:1.25" }, a.title),
      h("div", { style: "margin-top:auto;padding-top:28px" },
        h("div", { style: "font-size:14px;font-weight:500" }, fmtDate(a.date)),
        a.source ? h("div", { style: "font-size:13px;color:" + FAINT }, a.source) : null));
  }

  function featuredFirst(articles) {
    var f = articles.filter(function (a) { return a.featured; });
    return f.concat(articles.filter(function (a) { return !a.featured; }));
  }

  function renderHomeNews(articles) {
    var box = $('[data-wm-render="home-news"]');
    if (box && articles.length) fill(box, featuredFirst(articles).slice(0, 2).map(homeNewsCard));
  }

  // ---------- news page ----------

  function newsCard(a, height, size) {
    return h("article", null,
      frame(a.image, a.image_alt, height),
      h("p", { style: "margin:16px 0 0;font-size:12px;text-transform:uppercase;letter-spacing:.1em;color:" + FAINT },
        [fmtDate(a.date, true), a.category].filter(Boolean).join(" · ")),
      h("h3", { style: "margin:6px 0 0;font-size:" + size + ";font-weight:500;line-height:1.35" }, link(articleHref(a), a.title)));
  }

  function renderFeatured(articles) {
    var box = $('[data-wm-render="featured"]');
    if (!box) return;
    var a = featuredFirst(articles)[0];
    if (!a) { box.hidden = true; return; }
    var ext = Boolean(a.external_url);
    fill(box, h("article", { style: "display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,480px),1fr));gap:40px 64px;align-items:center" },
      frame(a.image, a.image_alt, "420px"),
      h("div", null,
        h("p", { style: "margin:0;font-size:12px;text-transform:uppercase;letter-spacing:.14em;color:" + ACCENT }, ["Featured", fmtDate(a.date)].filter(Boolean).join(" · ")),
        h("h2", { style: "margin:14px 0 0;font-size:clamp(28px,3vw,40px);font-weight:400;line-height:1.2" }, a.title),
        a.excerpt ? h("p", { style: "margin:18px 0 0;color:" + MUTED + ";font-size:16px" }, a.excerpt) : null,
        h("a", { href: articleHref(a), target: ext ? "_blank" : null, rel: ext ? "noopener" : null,
          style: "display:inline-flex;align-items:center;gap:10px;min-height:48px;margin-top:28px;padding:0 24px;background:" + ACCENT + ";color:#f5f2ec;font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:.1em" },
          ext ? "Read it at the source" : "Read the story"))));
  }

  function renderNewsGrid(articles) {
    var box = $('[data-wm-render="news"]');
    if (!box) return;
    var filter = $("[data-wm-news-filter]");
    function show(cat) {
      var list = articles.filter(function (a) { return !cat || a.category === cat; });
      fill(box, list.length ? list.map(function (a) { return newsCard(a, "230px", "19px"); })
        : h("p", { style: "margin:0;color:" + MUTED }, "Nothing here yet."));
      if (filter) filter.querySelectorAll("a").forEach(function (l) {
        var on = l.getAttribute("data-cat") === cat;
        l.style.color = on ? ACCENT : MUTED;
        if (on) l.setAttribute("aria-current", "true"); else l.removeAttribute("aria-current");
      });
    }
    var fromHash = { "#announcements": "Announcement", "#media": "Media", "#events": "Event" }[location.hash] || "";
    show(fromHash);
    if (filter) filter.addEventListener("click", function (e) {
      var l = e.target.closest("a[data-cat]");
      if (!l) return;
      e.preventDefault();
      history.replaceState(null, "", l.getAttribute("href"));
      show(l.getAttribute("data-cat"));
    });
  }

  // ---------- single article (/news/<slug>) ----------

  function readTime(text) {
    var words = (text || "").split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.round(words / 220)) + " min read";
  }

  function renderArticle(a, others) {
    var main = $("[data-wm-article]");
    if (!a) {
      fill(main.querySelector("[data-wm-status]"), ["We couldn't find that story. ", link("/news", "See all news", "color:" + ACCENT + ";border-bottom:1px solid currentColor"), "."]);
      document.title = "Story not found — Wesley Maraire";
      return;
    }
    if (!document.querySelector('meta[name="wm-meta"]')) {
      document.title = (a.seo_title || a.title) + " — Wesley Maraire";
      var d = document.querySelector('meta[name="description"]');
      if (d && (a.seo_description || a.excerpt)) d.setAttribute("content", a.seo_description || a.excerpt);
    }
    var body = h("div", { class: "prose" });
    if (a.body && window.marked && window.DOMPurify) {
      body.innerHTML = window.DOMPurify.sanitize(window.marked.parse(a.body), { USE_PROFILES: { html: true } });
      body.querySelectorAll('a[href^="http"]').forEach(function (l) { l.target = "_blank"; l.rel = "noopener"; });
    } else if (a.body) {
      a.body.split(/\n{2,}/).forEach(function (p) { add(body, h("p", null, p)); });
    }
    if (a.tags && a.tags.length) add(body, h("div", { style: "display:flex;flex-wrap:wrap;gap:8px;margin-top:16px" },
      a.tags.map(function (t) { return h("span", { style: "padding:4px 12px;border:1px solid rgba(20,20,18,.25);font-size:12px;color:#141412" }, t); })));
    add(body, h("div", { style: "display:flex;flex-wrap:wrap;justify-content:space-between;gap:16px;margin-top:24px;padding-top:24px;border-top:1px solid " + RULE + ";font-size:14px" },
      h("a", { href: "/news", style: "display:inline-flex;align-items:center;min-height:44px;color:#141412;border:0" }, "← Back to News"),
      h("a", { href: "/pluricarb", style: "display:inline-flex;align-items:center;min-height:44px;color:" + ACCENT + ";border:0" }, "About the project →")));

    fill(main, h("article", null,
      h("header", { style: "max-width:880px;margin:0 auto;padding:88px 32px 48px" },
        h("p", { style: "margin:0;font-size:13px;color:" + FAINT },
          h("a", { href: "/", style: "color:" + FAINT }, "Home"), " / ", h("a", { href: "/news", style: "color:" + FAINT }, "News"), " / " + a.category),
        h("p", { style: "margin:32px 0 0;font-size:12px;text-transform:uppercase;letter-spacing:.14em;color:" + ACCENT }, [a.category, fmtDate(a.date)].filter(Boolean).join(" · ")),
        h("h1", { style: "margin:14px 0 0;font-size:clamp(32px,4.4vw,56px);font-weight:400;line-height:1.12" }, a.title),
        a.excerpt ? h("p", { style: "margin:24px 0 0;font-size:20px;color:" + MUTED + ";line-height:1.5" }, a.excerpt) : null,
        h("div", { style: "display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:16px;margin-top:32px;padding-top:20px;border-top:1px solid " + RULE + ";font-size:13px;color:" + FAINT },
          h("span", null, a.source ? "Source: " + a.source : ""),
          h("span", null, readTime(a.body)))),
      a.image ? h("div", { style: "max-width:1280px;margin:0 auto;padding:0 32px" },
        h("img", { src: a.image, alt: a.image_alt || "", style: "width:100%;height:clamp(240px,34vw,500px);object-fit:cover" }),
        a.caption ? h("p", { style: "margin:10px 0 0;font-size:13px;color:" + FAINT }, a.caption) : null) : null,
      body));

    var more = others.filter(function (x) { return x.slug !== a.slug; }).slice(0, 3);
    var section = $("[data-wm-more]");
    if (section && more.length) {
      section.hidden = false;
      fill($('[data-wm-render="more-news"]'), more.map(function (x) { return newsCard(x, "220px", "18px"); }));
    }
  }

  // ---------- boot ----------

  // ---------- research strands + communities ----------
  var ARROW = '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 17L17 7M8 7h9v9"></path></svg>';
  function arrow() { var s = h("span"); s.innerHTML = ARROW; return s.firstChild; }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function cssUrl(src) { return "url(\"" + String(src).replace(/["\\\n]/g, "") + "\")"; }
  function strandImage(s, style) {
    if (!s.image) return h("div", { class: "ph", "aria-hidden": "true", style: style });
    return h("div", { class: "ph", role: "img", "aria-label": s.image_alt || s.title,
      style: style + ";background-image:" + cssUrl(s.image) + ";background-size:cover;background-position:center" });
  }

  function strandArticle(s, i) {
    var tag = "padding:4px 12px;border:1px solid rgba(20,20,18,.25);font-size:12px";
    var text = h("div", null,
      s.summary ? h("p", { style: "margin:0;color:" + MUTED + ";font-size:16px" }, s.summary) : null,
      (s.tags || []).length ? h("div", { style: "display:flex;gap:8px;flex-wrap:wrap;margin-top:20px" },
        s.tags.map(function (t) { return h("span", { style: tag }, t); })) : null,
      s.link_url ? link(s.link_url, s.link_label || "Read more", "display:inline-block;margin-top:20px;font-size:13px;color:" + ACCENT + ";border-bottom:1px solid currentColor") : null,
      (s.related || []).length ? h("div", { style: "margin-top:24px;display:flex;flex-direction:column;gap:10px;font-size:14px" },
        h("span", { style: "color:" + FAINT + ";font-size:12px;text-transform:uppercase;letter-spacing:.1em" }, s.related_label || "Related publications"),
        s.related.map(function (r) {
          return [r.url ? link(r.url, r.title, "color:" + ACCENT + ";text-decoration:underline;text-underline-offset:3px") : h("span", null, r.title),
            r.note ? h("span", { style: "margin-top:-6px;color:" + FAINT + ";font-size:13px" }, r.note) : null];
        })) : null);
    // No image (the default since Dec 2026): the text runs on its own.
    var img = s.image ? strandImage(s, "height:340px;border-radius:22px") : null;
    if (!img) text.style.maxWidth = "820px";
    return h("article", { id: "area-" + (i + 1) },
      h("div", { style: "display:flex;justify-content:space-between;align-items:baseline;gap:16px;padding-bottom:20px;border-bottom:1px solid " + RULE },
        h("h2", { style: "margin:0;font-size:clamp(28px, 3vw, 40px);font-weight:400" }, s.title),
        h("span", { class: "disp", style: "font-size:24px" }, pad2(i + 1))),
      img ? h("div", { style: "display:grid;grid-template-columns:repeat(auto-fit, minmax(min(100%, 420px), 1fr));gap:40px 64px;margin-top:40px;align-items:center" },
        i % 2 ? [text, img] : [img, text]) : h("div", { style: "margin-top:32px" }, text));
  }

  function renderStrands(strands) {
    var box = $('[data-wm-render="strands"]');
    if (!box || !strands.length) return;
    fill(box, strands.map(strandArticle));
    var links = $('[data-wm-render="strand-links"]');
    if (links) fill(links, strands.map(function (s, i) {
      return h("a", { href: "#area-" + (i + 1), style: "display:inline-flex;align-items:center;min-height:44px;padding:0 18px;border:1px solid rgba(20,20,18,.25);font-size:13px" }, pad2(i + 1) + " " + s.title);
    }));
    // The page may have opened on #area-N before the strands were drawn.
    if (/^#area-\d+$/.test(location.hash)) { var t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }
  }

  // Home research cards: number, title and a one-line summary. No photos.
  function renderHomeStrands(strands) {
    var box = $('[data-wm-render="home-strands"]');
    if (!box || !strands.length) return;
    fill(box, strands.map(function (s, i) {
      return h("a", { href: "/research#area-" + (i + 1), class: "strand-card" },
        h("span", { class: "disp strand-card-n" }, pad2(i + 1)),
        h("span", { class: "strand-card-t" }, s.title),
        s.teaser ? h("span", { class: "strand-card-s" }, s.teaser) : null,
        h("span", { class: "strand-card-a" }, arrow()));
    }));
  }

  // "Four connected strands…" follows the number of live strands.
  var NUMS = ["One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
  function strandCount(n) {
    document.querySelectorAll("[data-wm-strand-count]").forEach(function (el) {
      el.textContent = el.textContent.replace(/^\w+ connected strands?/, n === 1 ? "One strand" : (NUMS[n - 1] || n) + " connected strands");
    });
  }

  function renderCommunities(list) {
    var box = $('[data-wm-render="communities"]');
    if (!box) return;
    var band = box.closest("section");
    if (!list.length) { if (band) band.hidden = true; return; }
    if (band) band.hidden = false;
    var line = "1px solid rgba(20,20,18,.25)";
    fill(box, list.map(function (c, i) {
      return h("div", { style: "padding:18px 0;border-top:" + line + ";" + (i === list.length - 1 ? "border-bottom:" + line + ";" : "") },
        h("div", { style: "font-size:17px;font-weight:500" }, c.url ? link(c.url, c.name, "border-bottom:1px solid currentColor") : c.name),
        c.full_name ? h("div", { style: "font-size:14px;color:#4d4438" }, c.full_name) : null,
        c.role ? h("div", { style: "margin-top:4px;font-size:13px;color:#5e5040" }, c.role) : null);
    }));
  }

  function get(url) {
    return fetch(url, { headers: { accept: "application/json" } }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    });
  }

  var path = location.pathname.replace(/\/+$/, "");
  var articleMatch = path.match(/^\/news\/([^/]+)$/);

  if (articleMatch && $("[data-wm-article]")) {
    var slug = decodeURIComponent(articleMatch[1]);
    get("/api/public?include=articles&article=" + encodeURIComponent(slug))
      .then(function (d) { renderArticle(d.article, d.articles || []); })
      .catch(function () {
        var s = document.querySelector("[data-wm-status]");
        if (s) s.textContent = "This story couldn't load just now. Please try again in a moment.";
      });
    return;
  }

  if (!document.querySelector("[data-wm-render]")) return;
  var want = ["publications", "articles"];
  if ($('[data-wm-render="strands"]') || $('[data-wm-render="home-strands"]')) want.push("strands");
  if ($('[data-wm-render="communities"]')) want.push("communities");
  get("/api/public?include=" + want.join(",")).then(function (d) {
    var pubs = d.publications || [], articles = d.articles || [];
    if (d.strands && d.strands.length) { renderStrands(d.strands); renderHomeStrands(d.strands); strandCount(d.strands.length); }
    if (d.communities) renderCommunities(d.communities);
    renderPublicationsPage(pubs);
    renderHomeWork(pubs);
    renderHomeNews(articles);
    renderFeatured(articles);
    renderNewsGrid(articles);
  }).catch(function () { /* keep the static markup */ });
})();
