/* Phone menu: collapses the main nav behind a Menu button on small screens.
 * Without JavaScript the full menu simply stays visible. */
(function () {
  "use strict";
  var nav = document.querySelector(".site-nav");
  var links = nav && nav.querySelector(".nav-links");
  if (!links) return;
  var btn = document.createElement("button");
  btn.type = "button";
  btn.className = "nav-toggle";
  btn.setAttribute("aria-controls", "nav-links");
  btn.setAttribute("aria-expanded", "false");
  btn.innerHTML = '<span class="nav-toggle-label">Menu</span><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path class="l1" d="M4 8h16"/><path class="l2" d="M4 16h16"/></svg>';
  nav.insertBefore(btn, links);
  nav.classList.add("js-nav");
  function set(open) {
    nav.classList.toggle("open", open);
    btn.setAttribute("aria-expanded", String(open));
    btn.querySelector(".nav-toggle-label").textContent = open ? "Close" : "Menu";
  }
  btn.addEventListener("click", function () { set(!nav.classList.contains("open")); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && nav.classList.contains("open")) { set(false); btn.focus(); } });
  window.matchMedia("(min-width: 761px)").addEventListener("change", function (m) { if (m.matches) set(false); });
})();

/* Profile links: the design's #orcid, #scholar, #linkedin and #cv placeholders
 * point at the real addresses once they're filled in under Admin → SEO.
 * Until then they stay as they are. */
(function () {
  "use strict";
  var MAP = { "#orcid": "orcid_url", "#scholar": "scholar_url", "#linkedin": "linkedin_url", "#cv": "cv_url" };
  var links = Array.prototype.filter.call(document.querySelectorAll("a[href^='#']"), function (a) { return MAP[a.getAttribute("href")]; });
  if (!links.length || !window.fetch) return;
  fetch("/api/public?include=none", { headers: { accept: "application/json" } })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      var p = d && d.profiles;
      if (!p) return;
      links.forEach(function (a) {
        var u = p[MAP[a.getAttribute("href")]];
        if (!u) return;
        a.href = u;
        if (/^https?:/.test(u)) { a.target = "_blank"; a.rel = "noopener"; }
      });
    })
    .catch(function () {});
})();

/* Motion: content fades up as it scrolls into view, and the home hero photo
 * zooms in a little as you scroll past it. Skipped when the device asks for
 * reduced motion. Anything already on screen when the page opens is left
 * alone, so nothing flickers. */
(function () {
  "use strict";
  if (!("IntersectionObserver" in window)) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  // ---- scroll reveal ----
  var targets = [];
  function isGrid(el) {
    var d = getComputedStyle(el).display;
    return (d === "grid" || d === "flex") && el.children.length > 1 && !el.hasAttribute("data-wm-render");
  }
  function collect(container, depth) {
    Array.prototype.forEach.call(container.children, function (child) {
      if (/^(SCRIPT|STYLE|INPUT|NAV)$/.test(child.tagName) || child.hidden || child.classList.contains("bg-hero")) return;
      if (child.hasAttribute("data-wm-render")) { targets.push([child, 0]); return; }
      // A row of cards: stagger each card. A wrapper: look one level inside.
      if (isGrid(child) && child.children.length <= 8) {
        Array.prototype.forEach.call(child.children, function (card, i) { targets.push([card, Math.min(i, 5) * 0.09]); });
      } else if (depth < 2 && child.children.length && child.tagName === "DIV" && !child.className) {
        collect(child, depth + 1);
      } else {
        targets.push([child, 0]);
      }
    });
  }
  document.querySelectorAll("body section, body footer").forEach(function (s) {
    if (s.parentElement && s.parentElement.closest("section, footer")) return; // only top-level blocks
    if (s.hidden || s.querySelector(".bg-hero")) { if (!s.hidden) collect(s, 1); return; }
    collect(s, 0);
  });

  var fold = window.innerHeight * 0.92;
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add("wm-in");
      io.unobserve(e.target);
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });

  // The last lines of a page can't scroll far enough to trigger, so show
  // everything that's left once the reader reaches the bottom.
  function atBottom() {
    if (window.innerHeight + window.scrollY < document.documentElement.scrollHeight - 4) return;
    document.querySelectorAll(".wm-reveal:not(.wm-in)").forEach(function (el) { el.classList.add("wm-in"); io.unobserve(el); });
  }
  window.addEventListener("scroll", atBottom, { passive: true });

  targets.forEach(function (t) {
    var el = t[0];
    if (el.getBoundingClientRect().top < fold) return; // already visible: don't hide it
    el.style.setProperty("--wm-delay", t[1] + "s");
    el.classList.add("wm-reveal");
    io.observe(el);
  });

  // ---- hero: extra zoom while scrolling past it ----
  var hero = document.querySelector(".bg-hero");
  if (!hero) return;
  var ticking = false;
  function update() {
    ticking = false;
    var r = hero.getBoundingClientRect();
    var progress = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height)));
    hero.style.setProperty("--wm-hero-scroll", (1 + progress * 0.12).toFixed(4));
  }
  window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  update();
})();
