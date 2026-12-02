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
