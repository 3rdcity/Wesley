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
