/* Admin panel for wmaraire.com. Vanilla JS, no build step.
 * Talks to /api/admin/*, /api/upload and /api/auth/* (Netlify Functions). */
(function () {
  "use strict";

  // ---------- tiny DOM helper (text is always set as text) ----------

  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === "class") el.className = v;
      else if (k.slice(0, 2) === "on" && typeof v === "function") el.addEventListener(k.slice(2), v);
      else if (k === "value") el.value = v;
      else if (k === "checked") el.checked = Boolean(v);
      else if (k === "html") el.innerHTML = v; // only ever used with the static icon SVG below
      else el.setAttribute(k, v === true ? "" : v);
    });
    for (var i = 2; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  }
  function append(el, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) return c.forEach(function (x) { append(el, x); });
    el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }

  var ICONS = {
    home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    pubs: '<path d="M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5M8 7h6"/>',
    news: '<path d="M4 5h13v14H6a2 2 0 0 1-2-2z"/><path d="M17 9h3v8a2 2 0 0 1-2 2M8 9h5M8 13h5"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
    out: '<path d="M14 4h6v16h-6M10 8l-4 4 4 4M6 12h10"/>',
    ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    homeflag: '<path d="M3 11l9-7 9 7"/><path d="M6 10v10h12V10"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    file: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
    mic: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M8 2v4M16 2v4"/>',
    eyeoff: '<path d="M3 3l18 18M10.6 6.1A10 10 0 0 1 12 6c6 0 10 6 10 6a17 17 0 0 1-3.2 3.8M6.6 6.6C3.8 8.4 2 12 2 12s4 7 10 7a9.6 9.6 0 0 0 4.4-1.1"/>',
  };
  function icon(name, size) {
    var s = size || 18;
    return h("span", { "aria-hidden": "true", style: "display:inline-flex",
      html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="' + s + '" height="' + s + '">' + ICONS[name] + "</svg>" });
  }

  function toast(msg, isError) {
    var t = h("div", { class: "toast" + (isError ? " error" : "") }, msg);
    document.getElementById("toasts").appendChild(t);
    setTimeout(function () { t.remove(); }, isError ? 6000 : 3000);
  }

  function fmtDate(iso) {
    if (!iso) return "";
    var d = new Date(iso.length === 10 ? iso + "T12:00:00" : iso);
    return isNaN(d) ? "" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  }
  function relTime(iso) {
    var s = (Date.now() - new Date(iso)) / 1000;
    if (!(s >= 0)) return "";
    if (s < 60) return "just now";
    if (s < 3600) return Math.floor(s / 60) + " min ago";
    if (s < 86400) return Math.floor(s / 3600) + " h ago";
    if (s < 86400 * 7) return Math.floor(s / 86400) + " d ago";
    return fmtDate(iso);
  }
  function slugify(t) {
    return String(t || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase()
      .replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
  }
  function today() { return new Date().toISOString().slice(0, 10); }

  // ---------- API ----------

  function api(method, path, body) {
    var opts = { method: method, credentials: "same-origin", headers: { Accept: "application/json", "X-WM-Admin": "1" } };
    if (body instanceof FormData) opts.body = body;
    else if (body !== undefined) { opts.body = JSON.stringify(body); opts.headers["Content-Type"] = "application/json"; }
    return fetch(path, opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) {
        if (r.status === 401 && path.indexOf("/api/auth/") !== 0) { state.admin = false; dirty = false; renderLogin("Your session ended. Please sign in again."); }
        if (!r.ok) { var e = new Error(data.error || "Request failed (" + r.status + ")"); e.status = r.status; throw e; }
        return data;
      });
    });
  }
  function fail(err) { toast(err.message || "Something went wrong.", true); }

  // ---------- content types ----------

  var KINDS = [
    { id: "publication", label: "Publication", plural: "Publications" },
    { id: "talk", label: "Talk", plural: "Talks" },
    { id: "teaching", label: "Teaching", plural: "Teaching" },
  ];
  // Workshops were folded into talks (Dec 2026). Old "workshop" items open as talks.
  var WORK_TYPES = {
    publication: ["Journal article", "Book", "Book chapter", "Policy brief", "Report", "Working paper", "PhD thesis", "Master's dissertation", "Media article", "Op-ed", "Blog post"],
    talk: ["Talk", "Conference talk", "Workshop talk", "Panel chair", "Keynote", "Panel", "Webinar", "Public lecture", "Podcast", "Interview"],
    teaching: ["Course", "Seminar", "Guest lecture", "Supervision"],
    workshop: ["Paper", "Panel chair", "Discussant", "Keynote", "Organiser"],
  };
  var CATEGORIES = ["Announcement", "Media", "Event"];
  var BUNDLED = ["wesley-portrait.jpg", "share-portrait.jpg", "north-sea.jpg"]
    .map(function (f) { return "/images/" + f; });

  // ---------- state & routing ----------

  var state = { admin: false, counts: null, draft: null };
  var dirty = false;
  var app = document.getElementById("app");
  var lastHash = location.hash;

  window.addEventListener("beforeunload", function (e) { if (dirty) { e.preventDefault(); e.returnValue = ""; } });
  window.addEventListener("hashchange", function () {
    if (dirty && !confirm("You have unsaved changes. Leave without saving?")) {
      history.replaceState(null, "", lastHash || "#/");
      return;
    }
    dirty = false;
    lastHash = location.hash;
    route();
  });
  function go(hash) {
    dirty = false;
    history.replaceState(null, "", hash);
    lastHash = hash;
    refreshCounts().catch(function () {}).then(route); // keeps the menu counts current
  }
  var onDirty = null;
  function markDirty() {
    dirty = true;
    var s = document.querySelector(".savebar .status-text");
    if (s) s.textContent = "Unsaved changes";
    if (onDirty) onDirty();
  }

  var SECTIONS = [
    { id: "", label: "Dashboard", icon: "home" },
    { id: "publications", label: "Publications & talks", icon: "pubs", count: "work" },
    { id: "research", label: "Research", icon: "layers", count: "strands" },
    { id: "pages", label: "Page text", icon: "file" },
    { id: "articles", label: "News articles", icon: "news", count: "articles" },
    { id: "seo", label: "SEO", icon: "globe" },
  ];

  function shell(active) {
    var side = h("aside", { class: "side" });
    function navLinks() {
      return h("nav", { class: "nav", "aria-label": "Admin" }, SECTIONS.map(function (s) {
        var c = state.counts && s.count ? state.counts[s.count] : null;
        return h("a", { href: "#/" + s.id, "aria-current": s.id === active ? "page" : null, onclick: function () { side.classList.remove("open"); } },
          icon(s.icon), s.label, c !== null && c !== undefined ? h("span", { class: "count" }, c) : null);
      }));
    }
    function brand() {
      return h("a", { class: "brand", href: "#/" }, h("span", { class: "mark disp" }, "WM"),
        h("span", null, h("b", null, "Wesley Maraire"), h("small", null, "Site admin")));
    }
    append(side, [
      h("div", { style: "display:flex;justify-content:space-between;align-items:flex-start" }, brand(),
        h("button", { class: "icon-btn close-nav", type: "button", "aria-label": "Close menu", style: "color:#f5f2ec", onclick: function () { side.classList.remove("open"); } }, icon("x"))),
      navLinks(),
      h("div", { class: "foot nav" },
        h("a", { href: "/", target: "_blank", rel: "noopener" }, icon("ext"), "View the site"),
        h("a", { href: "#", onclick: function (e) { e.preventDefault(); logout(); } }, icon("out"), "Sign out")),
    ]);
    var main = h("main", { class: "main", id: "main" });
    var top = h("div", { class: "topbar" }, brand(),
      h("button", { class: "icon-btn", type: "button", "aria-label": "Open menu", onclick: function () { side.classList.add("open"); } }, icon("menu", 22)));
    clear(app).appendChild(h("div", null, top, h("div", { class: "layout" }, side, main)));
    window.scrollTo(0, 0);
    return main;
  }

  function pageHead(title, eyebrow, actions) {
    return h("div", { class: "page-head" },
      h("div", null, eyebrow ? (typeof eyebrow === "string" ? h("p", { class: "eyebrow" }, eyebrow) : eyebrow) : null, h("h1", { class: "disp" }, title)),
      actions ? h("div", { class: "actions" }, actions) : null);
  }

  function route() {
    if (!state.admin) return renderLogin();
    var parts = (location.hash.replace(/^#\/?/, "") || "").split("/");
    var section = parts[0], id = parts[1];
    onDirty = null;
    if (section === "publications") return id ? editPublication(id, parts[2]) : listPublications(parts[2] || "all");
    if (section === "workshops") { location.replace(id ? "#/publications/" + id : "#/publications//talk"); return; }
    if (section === "research") {
      if (id === "strand") return editStrand(parts[2]);
      if (id === "community") return editCommunity(parts[2]);
      return listResearch();
    }
    if (section === "articles") return id ? editArticle(id) : listArticles();
    if (section === "seo") return seoPage();
    if (section === "pages") return id ? editPage(id) : listPages();
    return dashboard();
  }

  function refreshCounts() {
    return api("GET", "/api/admin/summary").then(function (s) {
      state.counts = { work: s.publications.total + s.talks.total + s.teaching.total + s.workshops.total,
        strands: s.strands.total, articles: s.articles.total };
      return s;
    });
  }

  // ---------- auth ----------

  function renderLogin(notice, configured) {
    var pw = h("input", { class: "input", id: "pw", type: "password", autocomplete: "current-password", required: true });
    var err = h("p", { role: "alert", style: "color:var(--danger);font-size:14px", hidden: true });
    var btn = h("button", { class: "btn dark", type: "submit" }, "Sign in");
    var form = h("form", { class: "login-card", onsubmit: function (e) {
      e.preventDefault();
      btn.disabled = true; err.hidden = true;
      api("POST", "/api/auth/login", { password: pw.value })
        .then(function () { state.admin = true; return refreshCounts().catch(function () {}); })
        .then(function () { route(); })
        .catch(function (e2) { err.textContent = e2.message; err.hidden = false; btn.disabled = false; pw.select(); });
    } },
      h("span", { class: "brand" }, h("span", { class: "mark disp" }, "WM"), h("span", null, h("b", null, "Wesley Maraire"), h("small", { style: "color:var(--faint)" }, "Site admin"))),
      h("h1", { class: "disp" }, "Sign in"),
      h("p", null, notice || "Add and edit publications, talks, teaching and news."),
      configured === false ? h("div", { class: "notice warn" }, "No admin password is set yet. In Netlify, add an environment variable called ADMIN_PASSWORD, then redeploy.") : null,
      h("div", { class: "field" }, h("label", { for: "pw" }, "Password"), pw),
      err, btn);
    clear(app).appendChild(h("div", { class: "login" }, form));
    pw.focus();
  }

  function logout() {
    if (dirty && !confirm("You have unsaved changes. Sign out anyway?")) return;
    dirty = false;
    api("POST", "/api/auth/logout").finally(function () { state.admin = false; renderLogin("You're signed out."); });
  }

  // ---------- form helpers (bound to a model object) ----------

  var uid = 0;
  function fid() { return "f" + (++uid); }
  function field(label, control, hint, id, extra) {
    return h("div", { class: "field" }, h("label", { for: id }, label), control, extra || null, hint ? h("span", { class: "hint" }, hint) : null);
  }
  function text(model, key, label, opts) {
    opts = opts || {};
    var id = fid();
    var counter = opts.count ? h("span", { class: "counter" }) : null;
    function count() { if (counter) { var n = (input.value || "").length; counter.textContent = n + " / " + opts.count; counter.classList.toggle("over", n > opts.count); } }
    var input = h("input", {
      class: "input" + (opts.big ? " big" : ""), id: id, type: opts.type || "text", value: model[key] === null || model[key] === undefined ? "" : model[key],
      placeholder: opts.placeholder, maxlength: opts.max, required: opts.required, list: opts.list, autocomplete: "off", inputmode: opts.inputmode,
      oninput: function () { model[key] = input.value; count(); markDirty(); if (opts.onInput) opts.onInput(input.value); },
    });
    count();
    var f = field(label, input, opts.hint, id, counter);
    f.input = input;
    return f;
  }
  function area(model, key, label, opts) {
    opts = opts || {};
    var id = fid();
    var counter = opts.count ? h("span", { class: "counter" }) : null;
    function count() { if (counter) { var n = (ta.value || "").length; counter.textContent = n + " / " + opts.count; counter.classList.toggle("over", n > opts.count); } }
    var ta = h("textarea", { class: "textarea" + (opts.mono ? " mono" : ""), id: id, rows: opts.rows || 3, maxlength: opts.max, placeholder: opts.placeholder,
      oninput: function () { model[key] = ta.value; count(); markDirty(); } });
    ta.value = model[key] || "";
    count();
    var f = field(label, ta, opts.hint, id, counter);
    f.input = ta;
    return f;
  }
  function select(model, key, label, options, opts) {
    opts = opts || {};
    var id = fid();
    var sel = h("select", { class: "select", id: id, onchange: function () { model[key] = sel.value; markDirty(); } },
      options.map(function (o) { return h("option", { value: o }, o); }));
    sel.value = model[key] || options[0];
    model[key] = sel.value;
    return field(label, sel, opts.hint, id);
  }
  function check(model, key, label, hint) {
    var input = h("input", { type: "checkbox", checked: model[key], onchange: function () { model[key] = input.checked; markDirty(); } });
    return h("label", { class: "check" }, input, h("span", null, label, hint ? h("small", null, hint) : null));
  }

  // Image picker: upload (resized in the browser), choose from library, or remove.
  function imageField(model, key, altKey, label, hint) {
    var preview = h("div", { class: "preview" });
    var fileInput = h("input", { type: "file", accept: "image/jpeg,image/png,image/webp,image/gif", hidden: true,
      onchange: function () { if (fileInput.files[0]) doUpload(fileInput.files[0]); fileInput.value = ""; } });
    var removeBtn = h("button", { type: "button", class: "btn small danger", onclick: function () { set(""); } }, "Remove");
    function paint() {
      clear(preview);
      preview.classList.toggle("has", Boolean(model[key]));
      append(preview, model[key] ? h("img", { src: model[key], alt: "" }) : h("span", { style: "padding:16px" }, "No image. Upload one or drop it here."));
      removeBtn.hidden = !model[key];
    }
    function set(url) { model[key] = url; markDirty(); paint(); }
    function doUpload(file) {
      clear(preview).appendChild(h("span", null, "Uploading…"));
      uploadImage(file).then(function (url) { set(url); toast("Image uploaded"); }).catch(function (e) { paint(); fail(e); });
    }
    preview.addEventListener("dragover", function (e) { e.preventDefault(); preview.classList.add("drag"); });
    preview.addEventListener("dragleave", function () { preview.classList.remove("drag"); });
    preview.addEventListener("drop", function (e) {
      e.preventDefault(); preview.classList.remove("drag");
      var f = e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) doUpload(f);
    });
    paint();
    var altId = fid();
    return h("div", { class: "field" },
      h("span", { class: "label" }, label),
      h("div", { class: "imgfield" }, preview,
        h("div", { class: "btns" },
          h("button", { type: "button", class: "btn small", onclick: function () { fileInput.click(); } }, "Upload"),
          h("button", { type: "button", class: "btn small secondary", onclick: function () { openLibrary(set); } }, "Choose existing"),
          removeBtn),
        fileInput),
      hint ? h("span", { class: "hint" }, hint) : null,
      !altKey ? null : h("div", { class: "field", style: "margin-top:8px" },
        h("label", { for: altId }, "Alt text"),
        h("input", { class: "input", id: altId, value: model[altKey] || "", maxlength: 300, placeholder: "Describe the picture in a few words",
          oninput: function (e) { model[altKey] = e.target.value; markDirty(); } }),
        h("span", { class: "hint" }, "Read aloud by screen readers. Leave empty if the image is only decoration.")));
  }

  function uploadImage(file) {
    if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) return Promise.reject(new Error("Please choose a JPG, PNG, WebP or GIF image."));
    return resize(file).then(function (blob) {
      if (blob.size > 4.5 * 1024 * 1024) throw new Error("That image is still too big after resizing. Try a smaller one.");
      var fd = new FormData();
      fd.append("file", blob, file.name.replace(/\.[^.]+$/, "") + (blob.type === "image/jpeg" ? ".jpg" : "." + blob.type.split("/")[1]));
      return api("POST", "/api/upload", fd).then(function (r) { return r.url; });
    });
  }
  // Shrinks big photos before upload (max 2000px on the long side).
  function resize(file) {
    var MAX = 2000;
    if (file.type === "image/gif") return Promise.resolve(file);
    return new Promise(function (resolve) {
      var url = URL.createObjectURL(file);
      var im = new Image();
      im.onload = function () {
        URL.revokeObjectURL(url);
        var scale = Math.min(1, MAX / Math.max(im.naturalWidth, im.naturalHeight));
        if (scale === 1 && file.size < 1.5 * 1024 * 1024) return resolve(file);
        var c = document.createElement("canvas");
        c.width = Math.round(im.naturalWidth * scale);
        c.height = Math.round(im.naturalHeight * scale);
        var ctx = c.getContext("2d");
        var keepAlpha = file.type === "image/png";
        if (!keepAlpha) { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); }
        ctx.drawImage(im, 0, 0, c.width, c.height);
        c.toBlob(function (b) { resolve(b || file); }, keepAlpha ? "image/png" : "image/jpeg", 0.86);
      };
      im.onerror = function () { URL.revokeObjectURL(url); resolve(file); };
      im.src = url;
    });
  }

  function openLibrary(onPick) {
    var grid = h("div", null, h("p", { class: "hint" }, "Loading…"));
    function close() { back.remove(); document.removeEventListener("keydown", onKey); }
    function onKey(e) { if (e.key === "Escape") close(); }
    function tiles(urls) {
      return h("div", { class: "media-grid" }, urls.map(function (u) {
        return h("button", { type: "button", title: u, onclick: function () { onPick(u); close(); } }, h("img", { src: u, alt: "", loading: "lazy" }));
      }));
    }
    var back = h("div", { class: "modal-back", onclick: function (e) { if (e.target === back) close(); } },
      h("div", { class: "modal", role: "dialog", "aria-modal": "true", "aria-label": "Choose an image" },
        h("div", { class: "modal-head" }, h("h2", null, "Choose an image"),
          h("button", { class: "icon-btn", type: "button", "aria-label": "Close", onclick: close }, icon("x"))),
        grid));
    document.body.appendChild(back);
    document.addEventListener("keydown", onKey);
    function show(uploaded) {
      clear(grid);
      if (uploaded.length) grid.appendChild(h("div", { style: "margin-bottom:24px" }, h("h3", { class: "media-section" }, "Uploaded"), tiles(uploaded)));
      grid.appendChild(h("div", null, h("h3", { class: "media-section" }, "Site photos"), tiles(BUNDLED)));
    }
    api("GET", "/api/upload").then(function (r) { show(r.items.map(function (i) { return i.url; })); })
      .catch(function (e) { show([]); fail(e); });
  }

  // Save / publish panel shared by both editors.
  function saveBar(model, opts) {
    var statusPill = h("span", { class: "pill " + model.status }, model.status === "published" ? "Published" : "Draft");
    var statusText = h("span", { class: "status-text" }, opts.isNew ? "Not saved yet" : "Saved " + relTime(model.updated_at || model.created_at));
    var primary = h("button", { class: "btn", type: "button" });
    var secondary = h("button", { class: "btn secondary", type: "button" });
    function paint() {
      statusPill.className = "pill " + model.status;
      statusPill.textContent = model.status === "published" ? "Published" : "Draft";
      if (model.status === "published") {
        primary.textContent = opts.isNew ? "Publish" : "Save changes";
        secondary.textContent = "Unpublish (back to draft)";
        secondary.hidden = opts.isNew;
      } else {
        primary.textContent = "Publish";
        secondary.textContent = "Save as draft";
        secondary.hidden = false;
      }
    }
    function busy(b) { primary.disabled = secondary.disabled = b; }
    primary.addEventListener("click", function () {
      var prev = model.status;
      model.status = "published";
      busy(true);
      opts.save().catch(function (e) { model.status = prev; fail(e); }).finally(function () { busy(false); paint(); });
    });
    secondary.addEventListener("click", function () {
      var prev = model.status;
      model.status = "draft";
      busy(true);
      opts.save().catch(function (e) { model.status = prev; fail(e); }).finally(function () { busy(false); paint(); });
    });
    paint();
    var del = opts.isNew ? null : h("button", { class: "btn danger small", type: "button", onclick: function () {
      if (!confirm("Delete “" + (model.title || "this item") + "”? This can't be undone.")) return;
      opts.remove().catch(fail);
    } }, icon("trash", 16), "Delete");
    return h("div", { class: "savebar" }, h("div", { class: "card" },
      h("div", { class: "state" }, statusPill, statusText),
      primary, secondary,
      h("div", { class: "links" }, opts.links || null, del)));
  }

  function loadError(main, e) {
    clear(main).appendChild(h("div", { class: "panel" }, h("p", null, e.message || "Couldn't load this."), h("a", { href: "#/", class: "btn secondary" }, "Back to dashboard")));
  }

  // ---------- dashboard ----------

  function dashboard() {
    var main = shell("");
    main.appendChild(pageHead("Dashboard", "Welcome back"));
    var body = h("div", null, h("p", { class: "hint" }, "Loading…"));
    main.appendChild(body);
    refreshCounts().then(function (s) {
      shell(""); // repaint the side menu with counts
      var m = document.getElementById("main");
      m.appendChild(pageHead("Dashboard", "Welcome back", [
        h("a", { class: "btn", href: "#/publications/new/publication" }, "Add a publication"),
        h("a", { class: "btn dark", href: "#/articles/new" }, "Write a news article"),
      ]));
      function stat(n, label, sub, href) {
        return h("a", { class: "stat", href: href }, h("span", { class: "n disp" }, n), h("span", { class: "l" }, label), h("span", { class: "s" }, sub));
      }
      function pub(c) { return c.published + " live · " + (c.total - c.published) + " draft"; }
      m.appendChild(h("div", { class: "stats" },
        stat(s.publications.total, "Publications", pub(s.publications), "#/publications//publication"),
        stat(s.talks.total, "Talks & events", pub(s.talks), "#/publications//talk"),
        stat(s.teaching.total, "Teaching", pub(s.teaching), "#/publications//teaching"),
        stat(s.strands.total, "Research strands", pub(s.strands), "#/research"),
        stat(s.articles.total, "News articles", pub(s.articles), "#/articles")));
      var recent = h("div", { class: "recent" });
      if (!s.recent.length) recent.appendChild(h("p", { class: "hint" }, "Nothing yet."));
      s.recent.forEach(function (r) {
        var href = r.collection === "articles" ? "#/articles/" + r.id
          : r.collection === "strands" ? "#/research/strand/" + r.id
          : r.collection === "communities" ? "#/research/community/" + r.id
          : "#/publications/" + r.id;
        var label = r.collection === "articles" ? "News" : r.collection === "strands" ? "Research"
          : r.collection === "communities" ? "Community" : (KINDS.filter(function (k) { return k.id === (r.kind === "workshop" ? "talk" : r.kind); })[0] || KINDS[0]).label;
        recent.appendChild(h("a", { href: href },
          h("span", { class: "pill accent" }, label), h("span", { class: "t" }, r.title),
          h("span", { class: "pill " + r.status }, r.status === "published" ? "Live" : "Draft"),
          h("span", { class: "w" }, relTime(r.updated_at))));
      });
      m.appendChild(h("div", { class: "panel" }, h("h2", null, "Recently edited"), recent));
      m.appendChild(h("div", { class: "panel" }, h("h2", null, "Quick add"), h("div", { class: "quick" },
        h("a", { class: "btn secondary", href: "#/publications/new/publication" }, "Publication"),
        h("a", { class: "btn secondary", href: "#/publications/new/talk" }, "Talk or event"),
        h("a", { class: "btn secondary", href: "#/publications/new/teaching" }, "Teaching"),
        h("a", { class: "btn secondary", href: "#/research/strand/new" }, "Research strand"),
        h("a", { class: "btn secondary", href: "#/pages" }, "Edit page text"),
        h("a", { class: "btn secondary", href: "#/articles/new" }, "News article"))));
      m.appendChild(h("div", { class: "panel" }, h("h2", null, "Backup"),
        h("p", { class: "hint", style: "margin:0 0 14px" }, "Download everything you've entered here (publications, talks, research, page text, SEO settings) as one file. Keep a copy somewhere safe now and then, and before big changes. Uploaded photos are listed in it by address."),
        h("a", { class: "btn secondary", href: "/api/admin/backup", download: "" }, "Download a backup")));
    }).catch(function (e) { loadError(main, e); });
  }

  // ---------- shared list bits ----------

  function searchBox(onInput) {
    var id = fid();
    return h("div", { class: "search" }, h("label", { for: id, class: "hint", style: "position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)" }, "Search"),
      icon("search", 16), h("input", { id: id, type: "search", placeholder: "Search", oninput: function (e) { onInput(e.target.value.toLowerCase()); } }));
  }

  function togglePublish(collection, item, after) {
    var next = Object.assign({}, item, { status: item.status === "published" ? "draft" : "published" });
    return api("PUT", "/api/admin/" + collection + "/" + item.id, next).then(function (r) {
      toast(r.item.status === "published" ? "Published" : "Moved to drafts");
      after(r.item);
    }).catch(fail);
  }

  function thumb(item, fallback) {
    if (item.image) return h("div", { class: "thumb" }, h("img", { src: item.image, alt: "", loading: "lazy" }));
    return h("div", { class: "thumb year disp" }, fallback || "");
  }

  // ---------- publications, talks & teaching ----------

  function sortWork(items) {
    return items.slice().sort(function (a, b) { return (b.year || 0) - (a.year || 0) || (a.order || 0) - (b.order || 0); });
  }

  // Publications, talks and teaching share one list. Workshops get their own
  // menu entry (wsMode) but live in the same collection.
  function listPublications(filter, wsMode) {
    var main = shell(wsMode ? "workshops" : "publications");
    var base = wsMode ? "#/workshops" : "#/publications";
    var kinds = KINDS.filter(function (k) { return wsMode ? k.id === "workshop" : k.id !== "workshop"; });
    if (filter === "workshop") filter = "talk";
    var newKind = filter === "all" ? "publication" : filter;
    function newHref() { return wsMode ? "#/workshops/new" : "#/publications/new/" + newKind; }
    main.appendChild(pageHead(wsMode ? "Workshops" : "Publications & talks", wsMode ? "Events" : "Work", [
      h("a", { class: "btn", href: newHref() }, "Add " + (KINDS.filter(function (k) { return k.id === newKind; })[0] || KINDS[0]).label.toLowerCase()),
    ]));
    var items = [], q = "";
    var tabs = h("div", { class: "tabs", role: "group", "aria-label": "Show" });
    var list = h("div", { class: "list" }, h("p", { class: "empty" }, "Loading…"));
    main.appendChild(h("div", { class: "toolbar" }, wsMode ? h("span") : tabs, searchBox(function (v) { q = v; paint(); })));
    main.appendChild(list);
    main.appendChild(h("p", { class: "hint", style: "margin-top:14px" }, wsMode
      ? "These appear on the Workshops page, newest year first. Use the arrows to change the order within a year. The same entries feed the site's search data, so a short description helps."
      : "The site lists everything newest year first. Use the arrows to change the order of items from the same year. Workshop papers and panels you chaired go under Talks."));

    function paintTabs() {
      clear(tabs);
      [{ id: "all", plural: "All" }].concat(kinds).forEach(function (k) {
        var n = items.filter(function (x) { return k.id === "all" || (x.kind === "workshop" ? "talk" : x.kind) === k.id; }).length;
        tabs.appendChild(h("button", { type: "button", class: "tab", "aria-pressed": String(filter === k.id), onclick: function () {
          filter = k.id; history.replaceState(null, "", "#/publications//" + k.id); lastHash = location.hash; paintTabs(); paint();
        } }, k.plural, h("span", { class: "c" }, n)));
      });
    }

    function move(sorted, i, dir) {
      var a = sorted[i], b = sorted[i + dir];
      sorted[i] = b; sorted[i + dir] = a;
      var all = sortWork(items).filter(function (x) { return sorted.indexOf(x) === -1; });
      var ids = sorted.map(function (x) { return x.id; }).concat(all.map(function (x) { return x.id; }));
      api("POST", "/api/admin/publications/reorder", { ids: ids }).then(function (r) { items = r.items; paint(); }).catch(fail);
    }

    function paint() {
      var sorted = sortWork(items).filter(function (x) {
        var kind = x.kind === "workshop" ? "talk" : x.kind;
        if (filter !== "all" && kind !== filter) return false;
        return !q || [x.title, x.venue, x.authors, x.type, String(x.year)].join(" ").toLowerCase().indexOf(q) !== -1;
      });
      clear(list);
      if (!sorted.length) {
        list.appendChild(h("div", { class: "empty" }, h("p", null, q ? "Nothing matches that search." : "Nothing here yet."),
          q ? null : h("a", { class: "btn", href: newHref() }, "Add the first one")));
        return;
      }
      sorted.forEach(function (x, i) {
        var meta = [x.type, x.venue, x.when || x.year].filter(Boolean).join(" · ");
        var sameUp = i > 0 && sorted[i - 1].year === x.year;
        var sameDown = i < sorted.length - 1 && sorted[i + 1].year === x.year;
        list.appendChild(h("div", { class: "row" },
          thumb(x, x.year),
          h("div", { style: "min-width:0" },
            h("a", { class: "title", href: base + "/" + x.id }, x.title),
            h("div", { class: "meta" }, meta)),
          h("div", { class: "acts" },
            h("span", { class: "pill " + x.status, style: "margin-right:6px" }, x.status === "published" ? "Live" : "Draft"),
            h("button", { class: "icon-btn", type: "button", title: x.status === "published" ? "Unpublish" : "Publish",
              onclick: function () { togglePublish("publications", x, function (it) { Object.assign(x, it); paint(); }); } }, icon(x.status === "published" ? "eyeoff" : "eye")),
            h("button", { class: "icon-btn", type: "button", title: "Move up", disabled: !sameUp, onclick: function () { move(sorted, i, -1); } }, icon("up")),
            h("button", { class: "icon-btn", type: "button", title: "Move down", disabled: !sameDown, onclick: function () { move(sorted, i, 1); } }, icon("down")),
            h("a", { class: "icon-btn", href: base + "/" + x.id, title: "Edit" }, icon("edit")))));
      });
    }

    api("GET", "/api/admin/publications").then(function (r) { items = r.items; paintTabs(); paint(); }).catch(function (e) { loadError(list, e); });
    paintTabs();
  }

  function editPublication(id, kindHint, wsMode) {
    var isNew = id === "new";
    var main = shell(wsMode ? "workshops" : "publications");
    var draft = isNew && state.draft;
    state.draft = null;
    var load = draft ? Promise.resolve({ item: draft }) : isNew ? Promise.resolve({ item: {
      kind: KINDS.some(function (k) { return k.id === kindHint; }) ? kindHint : "publication",
      title: "", authors: "Wesley Maraire", venue: "", details: "", year: new Date().getFullYear(), when: "", city: "",
      summary: "", url: "", pdf_url: "", doi: "", image: "", image_alt: "", home: false, status: "draft", type: "",
    } }) : api("GET", "/api/admin/publications/" + id);

    load.then(function (r) {
      var m = r.item;
      if (m.kind === "workshop") m.kind = "talk"; // saved as a talk from now on
      if (!m.type) m.type = WORK_TYPES[m.kind][0];
      var kindLabel = function () { return (KINDS.filter(function (k) { return k.id === m.kind; })[0] || KINDS[0]).label; };

      function base() { return m.kind === "workshop" ? "#/workshops" : "#/publications"; }
      var head = pageHead(isNew ? "New " + kindLabel().toLowerCase() : "Edit " + kindLabel().toLowerCase(),
        h("a", { class: "crumb", href: wsMode ? "#/workshops" : "#/publications" }, wsMode ? "← Workshops" : "← Publications & talks"));
      var form = h("div", { class: "stack" });
      var cite = h("div", { class: "cite" });
      main.appendChild(head);

      function save() {
        var payload = Object.assign({}, m);
        return (isNew ? api("POST", "/api/admin/publications", payload) : api("PUT", "/api/admin/publications/" + m.id, payload)).then(function (res) {
          dirty = false;
          toast(res.item.status === "published" ? "Saved. It's live on the site." : "Saved as a draft.");
          go(base() + "/" + res.item.id);
        });
      }
      function remove() {
        return api("DELETE", "/api/admin/publications/" + m.id).then(function () { toast("Deleted"); go(base()); });
      }
      // Copy into a new unsaved draft, e.g. the next paper at the same workshop.
      function duplicate() {
        if (dirty && !confirm("Duplicate without saving your changes first? The copy will include them, the original won't.")) return;
        var copy = Object.assign({}, m, { status: "draft", title: m.title ? m.title + " (copy)" : "" });
        ["id", "created_at", "updated_at", "order", "rev"].forEach(function (k) { delete copy[k]; });
        state.draft = copy;
        dirty = false;
        location.hash = m.kind === "workshop" ? "#/workshops/new" : "#/publications/new/" + m.kind;
        toast("Copy made. Change what's different, then save.");
      }

      function paintCite() {
        clear(cite);
        var bits = [m.authors, m.year ? "(" + (m.when || m.year) + ")" : ""].filter(Boolean).join(" ");
        append(cite, [bits ? bits + ". " : "", h("strong", null, m.title || "Title"), ". "]);
        if (m.venue) append(cite, [h("em", null, m.venue), m.details ? ", " + m.details : "", ". "]);
        if (m.city) append(cite, m.city + ". ");
        if (m.doi) append(cite, "https://doi.org/" + m.doi);
      }
      onDirty = paintCite;

      function paintForm() {
        clear(form);
        var seg = h("div", { class: "segmented", role: "group", "aria-label": "Kind" }, KINDS.map(function (k) {
          return h("button", { type: "button", "aria-pressed": String(m.kind === k.id), onclick: function () {
            if (m.kind === k.id) return;
            var oldTypes = WORK_TYPES[m.kind];
            m.kind = k.id;
            if (!m.type || oldTypes.indexOf(m.type) !== -1) m.type = WORK_TYPES[k.id][0];
            head.querySelector("h1").textContent = (isNew ? "New " : "Edit ") + kindLabel().toLowerCase();
            markDirty(); paintForm();
          } }, k.label);
        }));
        var isPub = m.kind === "publication", isTalk = m.kind === "talk", isWs = m.kind === "workshop", isEvent = isTalk || isWs;
        var listId = fid();
        var types = h("datalist", { id: listId }, WORK_TYPES[m.kind].map(function (t) { return h("option", { value: t }); }));

        // DOI lookup (publications only)
        var doiBox = null;
        if (isPub) {
          var doiInput = h("input", { class: "input", placeholder: "10.1017/S0021855324000251 or a doi.org link", value: m.doi || "" });
          var doiBtn = h("button", { class: "btn dark", type: "button", onclick: function () {
            if (!doiInput.value.trim()) { doiInput.focus(); return; }
            doiBtn.disabled = true; doiBtn.textContent = "Looking up…";
            api("GET", "/api/admin/doi?doi=" + encodeURIComponent(doiInput.value.trim())).then(function (res) {
              var f = res.fields, filled = 0;
              Object.keys(f).forEach(function (k) {
                if (!f[k]) return;
                if (k === "type" && WORK_TYPES.publication.indexOf(f[k]) === -1) return;
                m[k] = f[k]; filled++;
              });
              markDirty(); paintForm();
              toast("Filled in " + filled + " fields from Crossref. Check them before publishing.");
            }).catch(fail).finally(function () { doiBtn.disabled = false; doiBtn.textContent = "Fill from DOI"; });
          } }, "Fill from DOI");
          doiBox = h("div", { class: "card" }, h("h2", null, "Start from a DOI"),
            h("p", { class: "sub" }, "Paste the DOI and we'll fill in the title, authors, journal and year from Crossref. You can edit everything after."),
            h("div", { class: "doi-row" }, doiInput, doiBtn));
        }

        append(form, [
          h("div", { class: "card" }, h("div", { class: "field" }, h("span", { class: "label" }, "What is it?"), seg)),
          doiBox,
          h("div", { class: "card" }, h("div", { class: "stack" },
            text(m, "title", "Title", { big: true, required: true, max: 300 }),
            h("div", { class: "grid2" },
              text(m, "type", "Type", { list: listId, max: 40, hint: "Pick from the list or type your own." }),
              text(m, "year", "Year", { type: "number", inputmode: "numeric", hint: "Used for sorting, newest first." })),
            types,
            isPub ? text(m, "authors", "Authors", { max: 500, placeholder: "Wesley Maraire, Co-author Name" }) : null,
            h("div", { class: "grid2" },
              text(m, "venue", isPub ? "Journal or publisher" : isWs ? "Workshop or conference" : isTalk ? "Conference or host" : "University or institution", { max: 200 }),
              isPub ? text(m, "details", "Volume, issue, pages, publisher", { max: 200, placeholder: "vol. 20, no. 2" })
                : isEvent ? text(m, "city", "City", { max: 80 }) : text(m, "details", "Level or programme", { max: 200, placeholder: "Master's, LLM" })),
            isWs ? text(m, "details", "Panel or session", { max: 200, placeholder: "Panel 2: Universities and Knowledge Production" }) : null,
            !isPub ? text(m, "when", isEvent ? "Date" : "Term", { max: 60, placeholder: isEvent ? "12 May 2026" : "Spring 2026", hint: "Shown instead of the year, if you fill it in." }) : null,
            area(m, "summary", isPub ? "Abstract or short summary" : "Short description", { rows: 5, count: 600, max: 2000, hint: "A few plain sentences. Shown under the title." }))),
          h("div", { class: "card" }, h("h2", null, "Links"), h("p", { class: "sub" }, "Where people can read or watch it."), h("div", { class: "stack" },
            text(m, "url", isPub ? "Link to the article" : isWs ? "Link to the programme or event page" : "Link (event page, programme, course page)", { max: 500, placeholder: "https://" }),
            isTalk ? text(m, "recording_url", "Recording", { max: 500, placeholder: "https://", hint: "Optional. Shown as “Watch the recording”. A YouTube link also gets a player that loads only when someone clicks it." }) : null,
            isPub ? text(m, "pdf_url", "Open-access PDF", { max: 500, placeholder: "https://", hint: "Optional. Shown as a separate “PDF” link." }) : null,
            isPub ? text(m, "doi", "DOI", { max: 200, placeholder: "10.xxxx/xxxxx" }) : null)),
          isWs ? null : h("div", { class: "card" }, h("h2", null, "Image"), h("p", { class: "sub" }, isTalk ? "An event photo. Talks without one show as text only." : "Optional. Not shown on the public pages at the moment."),
            imageField(m, "image", "image_alt", "Photo")),
          h("div", { class: "card" }, h("h2", null, "How it reads"), h("p", { class: "sub" }, "A citation-style preview."), cite),
        ]);
        paintCite();
      }
      paintForm();

      main.appendChild(h("div", { class: "editor" }, form, saveBar(m, {
        isNew: isNew, save: save, remove: remove,
        links: [
          isNew ? null : h("button", { class: "btn small secondary", type: "button", onclick: duplicate }, icon("copy", 16), "Duplicate"),
          h("a", { href: m.kind === "workshop" ? "/workshops" : "/publications", target: "_blank", rel: "noopener" }, m.kind === "workshop" ? "Open the Workshops page ↗" : "Open the Publications page ↗"),
        ],
      })));
    }).catch(function (e) { loadError(main, e); });
  }

  // ---------- research strands & communities ----------

  // One ordered list with publish, move and edit buttons. Used for both research collections.
  function orderedList(collection, items, opts) {
    var list = h("div", { class: "list" });
    function paint() {
      clear(list);
      if (!items.length) {
        list.appendChild(h("div", { class: "empty" }, h("p", null, "Nothing here yet."), h("a", { class: "btn", href: opts.newHref }, opts.addLabel)));
        return;
      }
      items.forEach(function (x, i) {
        list.appendChild(h("div", { class: "row" },
          opts.thumb(x, i),
          h("div", { style: "min-width:0" },
            h("a", { class: "title", href: opts.href(x) }, opts.title(x)),
            h("div", { class: "meta" }, opts.meta(x))),
          h("div", { class: "acts" },
            h("span", { class: "pill " + x.status, style: "margin-right:6px" }, x.status === "published" ? "Live" : "Draft"),
            h("button", { class: "icon-btn", type: "button", title: x.status === "published" ? "Unpublish" : "Publish",
              onclick: function () { togglePublish(collection, x, function (it) { Object.assign(x, it); paint(); }); } }, icon(x.status === "published" ? "eyeoff" : "eye")),
            h("button", { class: "icon-btn", type: "button", title: "Move up", disabled: i === 0, onclick: function () { move(i, -1); } }, icon("up")),
            h("button", { class: "icon-btn", type: "button", title: "Move down", disabled: i === items.length - 1, onclick: function () { move(i, 1); } }, icon("down")),
            h("a", { class: "icon-btn", href: opts.href(x), title: "Edit" }, icon("edit")))));
      });
    }
    function move(i, dir) {
      var ids = items.map(function (x) { return x.id; });
      var t = ids[i]; ids[i] = ids[i + dir]; ids[i + dir] = t;
      api("POST", "/api/admin/" + collection + "/reorder", { ids: ids }).then(function (r) {
        items.length = 0; Array.prototype.push.apply(items, r.items); paint();
      }).catch(fail);
    }
    paint();
    return list;
  }

  function listResearch() {
    var main = shell("research");
    main.appendChild(pageHead("Research", "Research page", [
      h("a", { class: "btn", href: "#/research/strand/new" }, "Add a strand"),
      h("a", { class: "btn dark", href: "#/research/community/new" }, "Add a community"),
    ]));
    var strandsBox = h("div", null, h("p", { class: "hint" }, "Loading…"));
    var commBox = h("div", null, h("p", { class: "hint" }, "Loading…"));
    main.appendChild(h("div", { class: "panel" }, h("h2", null, "Research strands"),
      h("p", { class: "hint", style: "margin:0 0 14px" }, "Each strand is a numbered section on the Research page and a tile on the homepage. The order here is the order on the site, and the numbers (01, 02…) follow it."),
      strandsBox));
    main.appendChild(h("div", { class: "panel" }, h("h2", null, "Research communities"),
      h("p", { class: "hint", style: "margin:0 0 14px" }, "Centres and networks listed in the band at the bottom of the Research page. If none are live, the band is hidden."),
      commBox));
    api("GET", "/api/admin/strands").then(function (r) {
      var items = r.items.slice().sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
      clear(strandsBox).appendChild(orderedList("strands", items, {
        newHref: "#/research/strand/new", addLabel: "Add the first strand",
        href: function (x) { return "#/research/strand/" + x.id; },
        title: function (x) { return x.title; },
        meta: function (x) { return (x.tags || []).join(" · ") || "No tags"; },
        thumb: function (x) { return thumb(x, ""); },
      }));
    }).catch(function (e) { loadError(strandsBox, e); });
    api("GET", "/api/admin/communities").then(function (r) {
      var items = r.items.slice().sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
      clear(commBox).appendChild(orderedList("communities", items, {
        newHref: "#/research/community/new", addLabel: "Add the first community",
        href: function (x) { return "#/research/community/" + x.id; },
        title: function (x) { return x.name; },
        meta: function (x) { return [x.role, x.full_name].filter(Boolean).join(" · "); },
        thumb: function (x) { return h("div", { class: "thumb year disp" }, (x.name || "?").slice(0, 2).toUpperCase()); },
      }));
    }).catch(function (e) { loadError(commBox, e); });
  }

  // Tags typed one per line or separated by commas.
  function tagsField(model, key, label, hint) {
    var id = fid();
    var input = h("input", { class: "input", id: id, value: (model[key] || []).join(", "), maxlength: 500, autocomplete: "off",
      oninput: function () { model[key] = input.value.split(/[,\n]/).map(function (t) { return t.trim(); }).filter(Boolean); markDirty(); } });
    return field(label, input, hint, id);
  }

  function editStrand(id) {
    var isNew = !id || id === "new";
    var main = shell("research");
    var load = isNew ? Promise.resolve({ item: { title: "", teaser: "", summary: "", tags: [], image: "", image_alt: "", related_label: "Related publications",
      related: [], link_url: "", link_label: "", status: "draft" } }) : api("GET", "/api/admin/strands/" + id);
    load.then(function (r) {
      var m = r.item;
      m.related = (m.related || []).map(function (x) { return Object.assign({}, x); });
      main.appendChild(pageHead(isNew ? "New research strand" : "Edit research strand", h("a", { class: "crumb", href: "#/research" }, "← Research")));

      function save() {
        var payload = Object.assign({}, m, { related: m.related.filter(function (x) { return (x.title || "").trim(); }) });
        return (isNew ? api("POST", "/api/admin/strands", payload) : api("PUT", "/api/admin/strands/" + m.id, payload)).then(function (res) {
          dirty = false;
          toast(res.item.status === "published" ? "Saved. It's live on the site." : "Saved as a draft.");
          go("#/research/strand/" + res.item.id);
        });
      }
      function remove() {
        return api("DELETE", "/api/admin/strands/" + m.id).then(function () { toast("Deleted"); go("#/research"); });
      }

      var relBox = h("div", { class: "stack" });
      function paintRelated() {
        clear(relBox);
        if (!m.related.length) relBox.appendChild(h("p", { class: "hint", style: "margin:0" }, "No related items. The list is left off the page."));
        m.related.forEach(function (r, i) {
          relBox.appendChild(h("div", { class: "card", style: "padding:16px;background:#fcfbf8" }, h("div", { class: "stack" },
            text(r, "title", "Title", { max: 300 }),
            h("div", { class: "grid2" },
              text(r, "note", "Small print under it", { max: 160, placeholder: "Journal of African Law, 2024" }),
              text(r, "url", "Link", { max: 500, placeholder: "https://" })),
            h("div", { style: "display:flex;gap:8px;flex-wrap:wrap" },
              h("button", { class: "btn small secondary", type: "button", disabled: i === 0, onclick: function () { swap(i, -1); } }, icon("up", 16), "Up"),
              h("button", { class: "btn small secondary", type: "button", disabled: i === m.related.length - 1, onclick: function () { swap(i, 1); } }, icon("down", 16), "Down"),
              h("button", { class: "btn small danger", type: "button", onclick: function () { m.related.splice(i, 1); markDirty(); paintRelated(); } }, icon("trash", 16), "Remove")))));
        });
        if (m.related.length < 10) relBox.appendChild(h("div", { style: "display:flex;gap:8px;flex-wrap:wrap" },
          h("button", { class: "btn small", type: "button", onclick: function () { m.related.push({ title: "", note: "", url: "" }); markDirty(); paintRelated(); } }, "Add an item"),
          h("button", { class: "btn small secondary", type: "button", onclick: pickWork }, "Add from Publications")));
      }
      function swap(i, dir) { var t = m.related[i]; m.related[i] = m.related[i + dir]; m.related[i + dir] = t; markDirty(); paintRelated(); }

      // Pick an existing publication or talk and copy its title, venue/year and link.
      function pickWork() {
        api("GET", "/api/admin/publications").then(function (res) {
          var items = sortWork(res.items);
          var q = "";
          var listEl = h("div", { class: "list" });
          function close() { back.remove(); document.removeEventListener("keydown", onKey); }
          function onKey(e) { if (e.key === "Escape") close(); }
          function paint() {
            clear(listEl);
            var shown = items.filter(function (x) { return !q || [x.title, x.venue, x.year].join(" ").toLowerCase().indexOf(q) !== -1; }).slice(0, 60);
            if (!shown.length) listEl.appendChild(h("p", { class: "empty" }, "Nothing matches that search."));
            shown.forEach(function (x) {
              listEl.appendChild(h("div", { class: "row" },
                thumb(x, x.year),
                h("div", { style: "min-width:0" }, h("span", { class: "title" }, x.title), h("div", { class: "meta" }, [x.type, x.venue].filter(Boolean).join(" · "))),
                h("div", { class: "acts" }, h("button", { class: "btn small", type: "button", onclick: function () {
                  m.related.push({ title: x.title, note: [x.venue, x.when || x.year].filter(Boolean).join(", "), url: x.url || (x.doi ? "https://doi.org/" + x.doi : "") });
                  markDirty(); close(); paintRelated();
                } }, "Add"))));
            });
          }
          var back = h("div", { class: "modal-back", onclick: function (e) { if (e.target === back) close(); } },
            h("div", { class: "modal", role: "dialog", "aria-modal": "true", "aria-label": "Add from Publications" },
              h("div", { class: "modal-head" }, h("h2", null, "Add from Publications"),
                h("button", { class: "icon-btn", type: "button", "aria-label": "Close", onclick: close }, icon("x"))),
              searchBox(function (v) { q = v; paint(); }), h("div", { style: "height:12px" }), listEl));
          document.body.appendChild(back);
          document.addEventListener("keydown", onKey);
          paint();
          var si = back.querySelector("input"); if (si) si.focus();
        }).catch(fail);
      }

      var form = h("div", { class: "stack" },
        h("div", { class: "card" }, h("div", { class: "stack" },
          text(m, "title", "Title", { big: true, required: true, max: 160, hint: "Also used on the homepage card and the buttons at the top of the Research page." }),
          text(m, "teaser", "One-line summary for the homepage card", { max: 200, count: 120 }),
          area(m, "summary", "What this strand is about", { rows: 5, count: 600, max: 1500, hint: "A few plain sentences." }),
          tagsField(m, "tags", "Tags", "Separate with commas. Up to 8."))),
        h("div", { class: "card" }, h("h2", null, "Image"), h("p", { class: "sub" }, "Optional. Shown next to the text on the Research page. Without one, the text runs across the page."),
          imageField(m, "image", "image_alt", "Photo")),
        h("div", { class: "card" }, h("h2", null, "Related work"), h("p", { class: "sub" }, "Links listed under the text. Optional."),
          h("div", { class: "stack" }, text(m, "related_label", "Heading", { max: 60, placeholder: "Related publications" }), relBox)),
        h("div", { class: "card" }, h("h2", null, "Button"), h("p", { class: "sub" }, "Optional link under the tags, for example to a project page."),
          h("div", { class: "grid2" },
            text(m, "link_label", "Button text", { max: 60, placeholder: "Go to PluriCarb" }),
            text(m, "link_url", "Link", { max: 500, placeholder: "/pluricarb or https://" }))));
      paintRelated();
      main.appendChild(h("div", { class: "editor" }, form, saveBar(m, {
        isNew: isNew, save: save, remove: remove,
        links: h("a", { href: "/research", target: "_blank", rel: "noopener" }, "Open the Research page ↗"),
      })));
    }).catch(function (e) { loadError(main, e); });
  }

  function editCommunity(id) {
    var isNew = !id || id === "new";
    var main = shell("research");
    var load = isNew ? Promise.resolve({ item: { name: "", full_name: "", role: "", url: "", status: "draft" } }) : api("GET", "/api/admin/communities/" + id);
    load.then(function (r) {
      var m = r.item;
      main.appendChild(pageHead(isNew ? "New research community" : "Edit research community", h("a", { class: "crumb", href: "#/research" }, "← Research")));
      function save() {
        return (isNew ? api("POST", "/api/admin/communities", m) : api("PUT", "/api/admin/communities/" + m.id, m)).then(function (res) {
          dirty = false;
          toast(res.item.status === "published" ? "Saved. It's live on the site." : "Saved as a draft.");
          go("#/research/community/" + res.item.id);
        });
      }
      function remove() {
        return api("DELETE", "/api/admin/communities/" + m.id).then(function () { toast("Deleted"); go("#/research"); });
      }
      var form = h("div", { class: "card" }, h("div", { class: "stack" },
        text(m, "name", "Short name", { big: true, required: true, max: 80, placeholder: "CLIMA" }),
        text(m, "full_name", "Full name", { max: 200, placeholder: "Centre for Climate Change Law and Governance, University of Copenhagen" }),
        text(m, "role", "My role", { max: 120, placeholder: "Fellow" }),
        text(m, "url", "Link", { max: 500, placeholder: "https://" })));
      main.appendChild(h("div", { class: "editor" }, form, saveBar(Object.defineProperty(m, "title", { get: function () { return m.name; }, enumerable: false, configurable: true }), {
        isNew: isNew, save: save, remove: remove,
        links: h("a", { href: "/research", target: "_blank", rel: "noopener" }, "Open the Research page ↗"),
      })));
    }).catch(function (e) { loadError(main, e); });
  }

  // ---------- page text (Home, About, PluriCarb, intros) ----------

  var pagesCache = null;
  function loadPages() {
    return api("GET", "/api/admin/pages").then(function (r) { pagesCache = r; return r; });
  }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

  function listPages() {
    var main = shell("pages");
    main.appendChild(pageHead("Page text", "Pages"));
    main.appendChild(h("p", { class: "hint", style: "margin:-8px 0 20px;max-width:640px" },
      "The words, photos and lists on each page. Lists of work (publications, workshops, research strands) are edited in their own sections."));
    var list = h("div", { class: "list" }, h("p", { class: "empty" }, "Loading…"));
    main.appendChild(list);
    loadPages().then(function (r) {
      clear(list);
      r.pages.forEach(function (p) {
        var n = Object.keys(r.overrides[p.key] || {}).length;
        list.appendChild(h("div", { class: "row" },
          h("div", { class: "thumb year" }, icon("file", 22)),
          h("div", { style: "min-width:0" },
            h("a", { class: "title", href: "#/pages/" + p.key }, p.label),
            h("div", { class: "meta" }, p.sections.map(function (sec) { return sec.title; }).join(" · "))),
          h("div", { class: "acts" },
            h("span", { class: "pill " + (n ? "published" : "draft"), style: "margin-right:6px" }, n ? n + (n === 1 ? " change" : " changes") : "Original text"),
            h("a", { class: "icon-btn", href: p.path, target: "_blank", rel: "noopener", title: "Open the page" }, icon("ext")),
            h("a", { class: "icon-btn", href: "#/pages/" + p.key, title: "Edit" }, icon("edit")))));
      });
    }).catch(function (e) { loadError(list, e); });
  }

  function editPage(key) {
    var main = shell("pages");
    loadPages().then(function (r) {
      var page = r.pages.filter(function (p) { return p.key === key; })[0];
      if (!page) throw new Error("That page doesn't exist.");
      var defaults = r.defaults[key] || {};
      var m = Object.assign(clone(defaults), clone(r.overrides[key] || {}));
      main.appendChild(pageHead(page.label, h("a", { class: "crumb", href: "#/pages" }, "← Page text")));
      var form = h("div", { class: "stack" });
      var badges = [];

      function control(model, f) {
        var hint = f.hint || null;
        if (f.type === "image") return imageField(model, f.key, null, f.label, hint);
        if (f.type === "list") return listControl(model, f);
        if (f.type === "paras") return area(model, f.key, f.label, { rows: 10, max: f.max, hint: hint });
        if (f.type === "rich" || f.long) return area(model, f.key, f.label, { rows: f.type === "rich" ? 4 : 3, max: f.max, hint: hint });
        return text(model, f.key, f.label, { max: f.type === "url" ? 500 : f.max, placeholder: f.type === "url" ? "https:// or /page" : null, hint: hint });
      }

      function listControl(model, f) {
        if (!Array.isArray(model[f.key])) model[f.key] = [];
        var items = model[f.key];
        var open = []; // items shown unfolded
        var box = h("div", { class: "li-list" });
        function paint() {
          clear(box);
          if (!items.length) box.appendChild(h("p", { class: "hint", style: "margin:0" }, "Nothing here. This part of the page will be empty."));
          items.forEach(function (it, i) {
            var short = f.fields.filter(function (sf) { return sf.type === "text" && !sf.long || sf.type === "url"; });
            var wide = f.fields.filter(function (sf) { return short.indexOf(sf) === -1; });
            var body = h("div", { class: "stack" },
              short.length > 1 ? h("div", { class: "grid2" }, short.map(function (sf) { return control(it, sf); })) : short.map(function (sf) { return control(it, sf); }),
              wide.map(function (sf) { return control(it, sf); }));
            var summary = f.fields.slice(0, 2).map(function (sf) { return String(it[sf.key] || "").replace(/[*=\[\]]|\(.*?\)/g, ""); }).filter(Boolean).join(" · ") || "New item";
            var isOpen = open.indexOf(it) !== -1;
            var details = h("div", { class: "li-body", hidden: !isOpen }, body);
            var toggle = h("button", { type: "button", class: "li-head", "aria-expanded": String(isOpen), onclick: function () {
              var o = details.hidden; details.hidden = !o; toggle.setAttribute("aria-expanded", String(o));
              if (o) { if (open.indexOf(it) === -1) open.push(it); } else open.splice(open.indexOf(it), 1);
            } }, h("span", { class: "li-n" }, String(i + 1)), h("span", { class: "li-t" }, summary), icon("edit", 16));
            box.appendChild(h("div", { class: "li" },
              h("div", { class: "li-row" }, toggle,
                h("div", { class: "li-acts" },
                  h("button", { class: "icon-btn", type: "button", title: "Move up", "aria-label": "Move up", disabled: i === 0, onclick: function () { swap(i, -1); } }, icon("up", 16)),
                  h("button", { class: "icon-btn", type: "button", title: "Move down", "aria-label": "Move down", disabled: i === items.length - 1, onclick: function () { swap(i, 1); } }, icon("down", 16)),
                  h("button", { class: "icon-btn", type: "button", title: "Remove", "aria-label": "Remove", onclick: function () { items.splice(i, 1); markDirty(); paint(); } }, icon("trash", 16)))),
              details));
          });
          if (items.length < (f.max_items || 30)) box.appendChild(h("div", null, h("button", { class: "btn small", type: "button", onclick: function () {
            var blank = {}; f.fields.forEach(function (sf) { blank[sf.key] = ""; });
            items.push(blank); open.push(blank); markDirty(); paint();
            var cards = box.querySelectorAll(".li"); var last = cards[cards.length - 1];
            if (last) { var inp = last.querySelector("input,textarea"); if (inp) inp.focus(); }
          } }, f.add || "Add")));
        }
        function swap(i, d) { var t = items[i]; items[i] = items[i + d]; items[i + d] = t; markDirty(); paint(); }
        paint();
        return h("div", { class: "field" }, h("span", { class: "label" }, f.label), f.hint ? h("span", { class: "hint", style: "margin:-2px 0 6px" }, f.hint) : null, box);
      }

      function fieldBlock(f) {
        var wrap = h("div", { class: "pf" });
        function paint() {
          clear(wrap);
          var badge = h("div", { class: "pf-edited", hidden: same(m[f.key], defaults[f.key]) },
            h("span", { class: "pill accent" }, "Changed"),
            h("button", { type: "button", class: "linkish", onclick: function () {
              if (!confirm("Put back the original text for “" + f.label + "”?")) return;
              m[f.key] = clone(defaults[f.key]); markDirty(); paint();
            } }, "Put back the original"));
          badges.push(function () { badge.hidden = same(m[f.key], defaults[f.key]); });
          append(wrap, [control(m, f), badge]);
        }
        paint();
        return wrap;
      }

      page.sections.forEach(function (sec) {
        form.appendChild(h("div", { class: "card" }, h("h2", null, sec.title),
          h("div", { class: "stack" }, sec.fields.map(fieldBlock))));
      });
      onDirty = function () { badges.forEach(function (b) { b(); }); };

      var status = h("span", { class: "status-text" }, "");
      function paintStatus() {
        var n = Object.keys(r.overrides[key] || {}).length;
        status.textContent = n ? n + (n === 1 ? " field differs" : " fields differ") + " from the original" : "Showing the original text";
      }
      paintStatus();
      var saveBtn = h("button", { class: "btn", type: "button", onclick: function () {
        saveBtn.disabled = true;
        api("PUT", "/api/admin/pages/" + key, m).then(function (res) {
          r.overrides[key] = res.overrides; dirty = false; paintStatus();
          toast("Saved. It's live on the site.");
        }).catch(fail).finally(function () { saveBtn.disabled = false; });
      } }, "Save changes");
      var resetAll = h("button", { class: "btn danger small", type: "button", onclick: function () {
        if (!confirm("Put back the original text for every field on " + page.label + "? Your changes on this page will be lost.")) return;
        api("PUT", "/api/admin/pages/" + key, {}).then(function () { toast("Original text restored"); go("#/pages/" + key); }).catch(fail);
      } }, "Put back all original text");
      main.appendChild(h("div", { class: "editor" }, form, h("div", { class: "savebar" }, h("div", { class: "card" },
        h("div", { class: "state" }, status), saveBtn,
        h("p", { class: "hint", style: "margin:0" }, "Changes go live as soon as you save. Fields you don't touch keep the original text."),
        h("div", { class: "links" }, h("a", { href: page.path, target: "_blank", rel: "noopener" }, "Open the page ↗"), resetAll)))));
    }).catch(function (e) { loadError(main, e); });
  }

  // ---------- news articles ----------

  function listArticles() {
    var main = shell("articles");
    main.appendChild(pageHead("News articles", "News", [h("a", { class: "btn", href: "#/articles/new" }, "Write an article")]));
    main.appendChild(h("div", { class: "notice warn", style: "margin-bottom:20px" },
      "The News page is hidden on the site for now. You can still write and publish articles here. They'll appear once News is switched back on."));
    var items = [], q = "", cat = "";
    var tabs = h("div", { class: "tabs", role: "group", "aria-label": "Category" });
    var list = h("div", { class: "list" }, h("p", { class: "empty" }, "Loading…"));
    main.appendChild(h("div", { class: "toolbar" }, tabs, searchBox(function (v) { q = v; paint(); })));
    main.appendChild(list);
    main.appendChild(h("p", { class: "hint", style: "margin-top:14px" },
      "The star marks the featured story: it leads the News page and the homepage. Only one can be featured. Articles are listed newest first by date."));

    function paintTabs() {
      clear(tabs);
      [""].concat(CATEGORIES).forEach(function (c) {
        var n = items.filter(function (x) { return !c || x.category === c; }).length;
        tabs.appendChild(h("button", { type: "button", class: "tab", "aria-pressed": String(cat === c), onclick: function () { cat = c; paintTabs(); paint(); } },
          c ? c + (c === "Media" ? "" : "s") : "All", h("span", { class: "c" }, n)));
      });
    }
    function sorted() {
      return items.slice().sort(function (a, b) {
        if (a.date !== b.date) { if (!a.date) return 1; if (!b.date) return -1; return a.date < b.date ? 1 : -1; }
        return (a.order || 0) - (b.order || 0);
      });
    }
    function paint() {
      var rows = sorted().filter(function (x) {
        if (cat && x.category !== cat) return false;
        return !q || [x.title, x.excerpt, x.source, (x.tags || []).join(" ")].join(" ").toLowerCase().indexOf(q) !== -1;
      });
      clear(list);
      if (!rows.length) {
        list.appendChild(h("div", { class: "empty" }, h("p", null, q ? "Nothing matches that search." : "No articles here yet."),
          q ? null : h("a", { class: "btn", href: "#/articles/new" }, "Write the first one")));
        return;
      }
      rows.forEach(function (x) {
        var meta = [x.category, x.date ? fmtDate(x.date) : "No date", x.external_url ? "Links out" : null].filter(Boolean).join(" · ");
        list.appendChild(h("div", { class: "row" },
          thumb(x, x.date ? ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][Number(x.date.slice(5, 7)) - 1] : "—"),
          h("div", { style: "min-width:0" },
            h("a", { class: "title", href: "#/articles/" + x.id }, x.title),
            h("div", { class: "meta" }, meta)),
          h("div", { class: "acts" },
            h("span", { class: "pill " + x.status, style: "margin-right:6px" }, x.status === "published" ? "Live" : "Draft"),
            h("button", { class: "icon-btn" + (x.featured ? " on" : ""), type: "button", title: x.featured ? "Featured story" : "Make this the featured story", "aria-pressed": String(Boolean(x.featured)),
              onclick: function () {
                api("PUT", "/api/admin/articles/" + x.id, Object.assign({}, x, { featured: !x.featured })).then(function (r) {
                  items.forEach(function (o) { if (r.item.featured && o.id !== x.id) o.featured = false; });
                  Object.assign(x, r.item);
                  toast(r.item.featured ? "Now the featured story" : "No longer featured");
                  paint();
                }).catch(fail);
              } }, icon("star")),
            h("button", { class: "icon-btn", type: "button", title: x.status === "published" ? "Unpublish" : "Publish",
              onclick: function () { togglePublish("articles", x, function (it) { Object.assign(x, it); paint(); }); } }, icon(x.status === "published" ? "eyeoff" : "eye")),
            x.status === "published" ? h("a", { class: "icon-btn", href: x.external_url || "/news/" + x.slug, target: "_blank", rel: "noopener", title: "View on the site" }, icon("ext")) : null,
            h("a", { class: "icon-btn", href: "#/articles/" + x.id, title: "Edit" }, icon("edit")))));
      });
    }
    api("GET", "/api/admin/articles").then(function (r) { items = r.items; paintTabs(); paint(); }).catch(function (e) { loadError(list, e); });
    paintTabs();
  }

  function editArticle(id) {
    var isNew = id === "new";
    var main = shell("articles");
    var load = isNew ? Promise.resolve({ item: {
      title: "", slug: "", category: "Announcement", date: today(), source: "", excerpt: "", image: "", image_alt: "", caption: "",
      body: "", tags: [], external_url: "", featured: false, seo_title: "", seo_description: "", seo_image: "", noindex: false, status: "draft",
    } }) : api("GET", "/api/admin/articles/" + id);

    load.then(function (r) {
      var m = r.item;
      var slugTouched = !isNew && Boolean(m.slug);
      var tagsModel = { tags: (m.tags || []).join(", ") };
      main.appendChild(pageHead(isNew ? "New article" : "Edit article", h("a", { class: "crumb", href: "#/articles" }, "← News articles")));

      function save() {
        var payload = Object.assign({}, m, { tags: tagsModel.tags.split(",").map(function (t) { return t.trim(); }).filter(Boolean) });
        return (isNew ? api("POST", "/api/admin/articles", payload) : api("PUT", "/api/admin/articles/" + m.id, payload)).then(function (res) {
          dirty = false;
          toast(res.item.status === "published" ? "Saved. It's live on the site." : "Saved as a draft.");
          go("#/articles/" + res.item.id);
        });
      }
      function remove() {
        return api("DELETE", "/api/admin/articles/" + m.id).then(function () { toast("Deleted"); go("#/articles"); });
      }

      // Title + web address
      var slugField = text(m, "slug", "Web address", { max: 80, onInput: function (v) { slugTouched = Boolean(v); paintUrl(); } });
      var urlHint = h("span", { class: "hint" });
      slugField.appendChild(urlHint);
      function paintUrl() { urlHint.textContent = "wmaraire.com/news/" + (slugify(m.slug || m.title) || "…"); }
      var titleField = text(m, "title", "Headline", { big: true, required: true, max: 200, onInput: function (v) {
        if (!slugTouched) { m.slug = slugify(v); slugField.input.value = m.slug; }
        paintUrl(); paintSerp();
      } });
      paintUrl();

      // Body with write / preview
      var bodyArea = area(m, "body", "Article", { rows: 18, mono: true, max: 100000, placeholder: "Write the story here. Leave a blank line between paragraphs." });
      var previewBox = h("div", { class: "md-preview", hidden: true });
      var writeBtn = h("button", { type: "button", "aria-pressed": "true" }, "Write");
      var prevBtn = h("button", { type: "button", "aria-pressed": "false" }, "Preview");
      function showPreview(on) {
        writeBtn.setAttribute("aria-pressed", String(!on)); prevBtn.setAttribute("aria-pressed", String(on));
        bodyArea.hidden = on; previewBox.hidden = !on;
        if (on) previewBox.innerHTML = window.DOMPurify && window.marked ? window.DOMPurify.sanitize(window.marked.parse(m.body || "*Nothing written yet.*")) : "";
      }
      writeBtn.addEventListener("click", function () { showPreview(false); });
      prevBtn.addEventListener("click", function () { showPreview(true); });

      // Search preview
      var serp = h("div", { class: "serp" });
      function paintSerp() {
        clear(serp);
        append(serp, [
          h("div", { class: "u" }, "wmaraire.com › news › " + (slugify(m.slug || m.title) || "…")),
          h("div", { class: "t" }, (m.seo_title || m.title || "Headline") + " — Wesley Maraire"),
          h("div", { class: "d" }, (m.seo_description || m.excerpt || "Add a summary so search engines have something to show.").slice(0, 160)),
        ]);
      }
      onDirty = paintSerp;
      paintSerp();

      var form = h("div", { class: "stack" },
        h("div", { class: "card" }, h("div", { class: "stack" },
          titleField,
          slugField,
          area(m, "excerpt", "Summary", { rows: 3, count: 220, max: 600, hint: "One or two sentences under the headline, and on the news cards." }),
          h("div", { class: "grid2" },
            select(m, "category", "Category", CATEGORIES, { hint: "Matches the filter buttons on the News page." }),
            text(m, "date", "Date", { type: "date" })),
          text(m, "source", "Source", { max: 160, placeholder: "CLIMA, University of Copenhagen", hint: "Optional. Who published it first, or where it appeared." }))),
        h("div", { class: "card" }, h("div", { class: "stack" },
          h("div", { class: "md-head" }, h("h2", { style: "margin:0" }, "Story"), h("div", { class: "md-tabs" }, writeBtn, prevBtn)),
          bodyArea, previewBox,
          h("p", { class: "md-help", style: "margin:0" },
            "Formatting: ", h("code", null, "## Heading"), "  ", h("code", null, "**bold**"), "  ", h("code", null, "*italic*"), "  ",
            h("code", null, "[link text](https://…)"), "  ", h("code", null, "> quote"), "  ", h("code", null, "- list item")),
          text(tagsModel, "tags", "Tags", { max: 500, placeholder: "PluriCarb, CLIMA, MSCA", hint: "Separate with commas." }))),
        h("div", { class: "card" }, h("h2", null, "Lead image"), h("p", { class: "sub" }, "Shown at the top of the article and on news cards."),
          h("div", { class: "stack" }, imageField(m, "image", "image_alt", "Photo"), text(m, "caption", "Caption and credit", { max: 300, placeholder: "Photo: …" }))),
        h("div", { class: "card" }, h("h2", null, "Linking out"), h("p", { class: "sub" }, "For media coverage that lives on another site."),
          text(m, "external_url", "External link", { max: 500, placeholder: "https://", hint: "If you fill this in, the news cards link straight there instead of to an article page." })),
        h("div", { class: "card" }, h("h2", null, "Search & sharing"), h("p", { class: "sub" }, "Optional. Leave empty to use the headline and summary."),
          h("div", { class: "stack" }, serp,
            text(m, "seo_title", "Search title", { max: 120, count: 60 }),
            area(m, "seo_description", "Search description", { rows: 2, max: 320, count: 160 }),
            imageField(m, "seo_image", null, "Share image", "Optional. Shown when the link is shared on social media. Leave empty to use the lead image."),
            check(m, "noindex", "Hide this article from search engines"))));

      main.appendChild(h("div", { class: "editor" }, form, h("div", null,
        saveBar(m, {
          isNew: isNew, save: save, remove: remove,
          links: !isNew && m.status === "published" ? h("a", { href: m.external_url || "/news/" + m.slug, target: "_blank", rel: "noopener" }, "View on the site ↗") : null,
        }),
        h("div", { class: "card", style: "margin-top:16px" }, check(m, "featured", "Featured story", "Leads the News page and the homepage. Featuring this one un-features the others.")))));
    }).catch(function (e) { loadError(main, e); });
  }

  // ---------- SEO ----------

  var SEO_PAGES = [
    { key: "home", label: "Home", path: "/" },
    { key: "about", label: "About", path: "/about" },
    { key: "research", label: "Research", path: "/research" },
    { key: "pluricarb", label: "PluriCarb", path: "/pluricarb" },
    { key: "publications", label: "Publications & Talks", path: "/publications" },
    { key: "news", label: "News", path: "/news", note: "The News page is hidden on the site for now, so this only matters once it's back." },
    { key: "contact", label: "Contact", path: "/contact" },
  ];
  var PROFILES = [
    { key: "orcid_url", label: "ORCID", placeholder: "https://orcid.org/0000-0000-0000-0000" },
    { key: "scholar_url", label: "Google Scholar", placeholder: "https://scholar.google.com/citations?user=…" },
    { key: "linkedin_url", label: "LinkedIn", placeholder: "https://www.linkedin.com/in/…" },
  ];

  function fmtTitle(m, title) {
    if (!title) return m.site_name;
    return String(m.title_format || "{site} — {title}").replace("{site}", m.site_name || "").replace("{title}", title);
  }

  function serpBox(get) {
    var box = h("div", { class: "serp" });
    function paint() {
      var d = get();
      clear(box);
      append(box, [
        h("div", { class: "u" }, d.url),
        h("div", { class: "t" }, d.title),
        h("div", { class: "d" }, d.desc ? (d.desc.length > 160 ? d.desc.slice(0, 157) + "…" : d.desc) : "No description yet. Google will pick some text from the page."),
      ]);
    }
    paint();
    box.paint = paint;
    return box;
  }

  function seoIssues(m, pubs, articles) {
    var issues = [], checked = 0;
    function add(where, href, problem) {
      var g = issues.filter(function (x) { return x.where === where; })[0];
      if (!g) { g = { where: where, href: href, problems: [] }; issues.push(g); }
      g.problems.push(problem);
    }
    SEO_PAGES.forEach(function (pg) {
      if (pg.key === "news") return; // hidden for now
      var conf = m.pages[pg.key] || {};
      if (conf.noindex) return;
      checked++;
      var title = fmtTitle(m, conf.title || pg.label);
      if (!conf.description && !m.default_description) add("Page: " + pg.label, "seo-page-" + pg.key, "No description.");
      if (title.length > 60) add("Page: " + pg.label, "seo-page-" + pg.key, "Title is " + title.length + " characters. Google usually shows about 60.");
      if (conf.description && conf.description.length > 160) add("Page: " + pg.label, "seo-page-" + pg.key, "Description is " + conf.description.length + " characters. Aim for 160 or fewer.");
    });
    checked++;
    if ((m.default_description || "").length > 160) add("Default description", "seo-site", "It's " + m.default_description.length + " characters. Google usually cuts off after about 160, so pages without their own description get trimmed.");
    if (!m.default_description) add("Default description", "seo-site", "Empty. Pages without their own description have nothing to show.");
    var missing = PROFILES.filter(function (p) { return p.key !== "cv_url" && !m.profiles[p.key]; }).map(function (p) { return p.label; });
    checked++;
    if (missing.length) add("Profile links", "seo-profiles", "Not set yet: " + missing.join(", ") + ". These buttons on the site go nowhere until you add them, and Google uses them to connect Wesley's profiles.");
    pubs.forEach(function (x) {
      if (x.status !== "published" || x.kind !== "publication") return;
      checked++;
      var where = "Publication: " + x.title;
      if (!x.doi && !x.url) add(where, "#/publications/" + x.id, "No DOI or link, so search engines can't connect it to the published version.");
      if (!x.summary) add(where, "#/publications/" + x.id, "No summary. A few sentences help it show up for the right searches.");
      if (x.image && !x.image_alt) add(where, "#/publications/" + x.id, "Image has no alt text.");
    });
    return { issues: issues, checked: checked };
  }

  function seoPage() {
    var main = shell("seo");
    main.appendChild(pageHead("SEO", "Search & sharing"));
    main.appendChild(h("p", { class: "hint", style: "margin:-12px 0 24px;font-size:14px;max-width:680px" },
      "How the site shows up on Google, Google Scholar and when links are shared. Changes go live as soon as you save."));
    var body = h("div", null, h("p", { class: "hint" }, "Loading…"));
    main.appendChild(body);

    Promise.all([api("GET", "/api/admin/seo"), api("GET", "/api/admin/publications"), api("GET", "/api/admin/articles")]).then(function (res) {
      var m = JSON.parse(JSON.stringify(res[0].settings));
      var health = seoIssues(res[0].settings, res[1].items, res[2].items);
      var previews = [];
      onDirty = function () { previews.forEach(function (p) { p.paint(); }); };
      clear(body);

      function card(title, sub, kids, id) {
        return h("section", { class: "card", id: id || null }, h("h2", null, title), sub ? h("p", { class: "sub" }, sub) : null, h("div", { class: "stack" }, kids));
      }
      function jump(id) {
        var t = document.getElementById(id);
        if (!t) return;
        if (t.tagName === "DETAILS") t.open = true;
        t.scrollIntoView({ behavior: "smooth", block: "start" });
      }

      // Health check
      var ok = health.checked - health.issues.length;
      var form = h("div", { class: "stack" });
      form.appendChild(h("section", { class: "card" },
        h("div", { style: "display:flex;justify-content:space-between;align-items:baseline;gap:12px;flex-wrap:wrap;margin-bottom:12px" },
          h("h2", { style: "margin:0" }, "Health check"),
          h("span", { class: "pill " + (health.issues.length ? "draft" : "published") }, ok + " of " + health.checked + " checks pass")),
        m.discourage_indexing ? h("div", { class: "notice warn", style: "margin-bottom:12px" }, h("strong", null, "Search engines are switched off. "), "The whole site is hidden from Google. Turn this off under Site settings when you're ready to be found.") : null,
        health.issues.length
          ? h("div", { class: "issues" }, health.issues.map(function (i) {
            var internal = i.href.charAt(0) !== "#";
            return h("div", { class: "issue" },
              h("div", { class: "body" }, h("strong", null, i.where), i.problems.map(function (pr) { return h("span", null, pr); })),
              h("a", { class: "btn small secondary", href: internal ? "#/seo" : i.href, onclick: internal ? function (e) { e.preventDefault(); jump(i.href); } : null }, "Fix"));
          }))
          : h("p", { class: "hint", style: "margin:0;font-size:14px" }, "Nothing to fix. Every page has a title and description, and the profile links are set.")));

      // Site settings
      var fmtId = fid();
      var fmtSel = h("select", { class: "select", id: fmtId, onchange: function () { m.title_format = fmtSel.value; markDirty(); } },
        ["{site} — {title}", "{title} — {site}", "{title} | {site}"].map(function (f) {
          return h("option", { value: f }, f.replace("{site}", "Wesley Maraire").replace("{title}", "Page name"));
        }));
      fmtSel.value = m.title_format;
      form.appendChild(card("Site settings", null, [
        h("div", { class: "grid2" }, text(m, "site_name", "Site name", { max: 80, required: true }), field("Page title style", fmtSel, "How titles appear in Google and browser tabs.", fmtId)),
        area(m, "default_description", "Default description", { rows: 3, max: 320, count: 160, hint: "Used by any page that doesn't have its own." }),
        imageField(m, "default_image", null, "Default share image", "Shown when a link without its own image is shared. Wide photos (about 1200 × 630) work best."),
        text(m, "site_url", "Main site address", { type: "url", placeholder: "https://wmaraire.com", hint: "So Google always links to this address, not the netlify.app one." }),
        h("details", { class: "more" }, h("summary", null, "Search console codes and X/Twitter"),
          h("div", { class: "stack", style: "margin-top:16px" },
            h("div", { class: "grid2" },
              text(m, "google_verification", "Google Search Console code", { placeholder: "Paste the code or the whole meta tag", hint: "Search Console → Add property → HTML tag." }),
              text(m, "bing_verification", "Bing Webmaster code", { placeholder: "Paste the code or the whole meta tag" })),
            text(m, "twitter_handle", "X / Twitter account", { placeholder: "handle", max: 40 }))),
        h("div", { class: "notice warn" }, check(m, "discourage_indexing", "Hide the whole site from search engines", "Only for while the site is being built. Leave it off once it's live.")),
      ], "seo-site"));

      // Person + profiles
      var topics = { topics: (m.person.topics || []).join(", ") };
      var topicsField = text(topics, "topics", "Research topics", { max: 600, hint: "Separate with commas. Tells Google what Wesley is an expert in." });
      topicsField.input.addEventListener("input", function () { m.person.topics = topics.topics.split(",").map(function (t) { return t.trim(); }).filter(Boolean); });
      form.appendChild(card("Wesley's profile", "Used for the researcher profile Google can show for searches on Wesley's name.", [
        h("div", { class: "grid2" }, text(m.person, "name", "Name", { max: 120 }), text(m.person, "job_title", "Job title", { max: 160 })),
        text(m.person, "affiliation", "Affiliation", { max: 300 }),
        topicsField,
        imageField(m.person, "image", null, "Portrait"),
      ]));
      form.appendChild(card("Profile links", "ORCID, Google Scholar and LinkedIn tell Google these profiles belong to the same person. They also make the icons on the site work.",
        PROFILES.map(function (p) { return text(m.profiles, p.key, p.label, { type: "url", placeholder: p.placeholder, max: 500,
          hint: p.key === "cv_url" ? "Powers the “Download CV” button on About." : null }); }), "seo-profiles"));

      // Pages
      var pagesWrap = h("div", { class: "stack" });
      SEO_PAGES.forEach(function (pg) {
        var pm = m.pages[pg.key];
        var preview = serpBox(function () {
          return { url: (m.site_url || "https://wmaraire.com").replace(/^https?:\/\//, "") + (pg.path === "/" ? "" : " › " + pg.path.slice(1)),
            title: fmtTitle(m, pm.title || pg.label), desc: pm.description || m.default_description };
        });
        previews.push(preview);
        pagesWrap.appendChild(h("details", { class: "page-seo", id: "seo-page-" + pg.key },
          h("summary", null, h("span", { class: "nm" }, pg.label), pm.noindex ? h("span", { class: "pill draft" }, "Hidden from search") : null, h("span", { class: "path" }, pg.path)),
          h("div", { class: "stack", style: "margin-top:16px" },
            pg.note ? h("p", { class: "hint", style: "margin:0" }, pg.note) : null,
            preview,
            text(pm, "title", "Page title", { max: 120, count: 45, placeholder: pg.label, hint: "The site name is added automatically." }),
            area(pm, "description", "Description", { rows: 2, max: 320, count: 160, hint: "Leave empty to use the default description." }),
            imageField(pm, "image", null, "Share image", "Leave empty to use the default share image."),
            check(pm, "noindex", "Hide this page from search engines"))));
      });
      form.appendChild(card("Pages", "Click a page to edit how it looks in Google.", [pagesWrap]));

      // Sitemap
      form.appendChild(card("Sitemap", null, [
        h("p", { style: "margin:0;font-size:14px;line-height:1.7" },
          "These update by themselves. To get found faster, add the sitemap in ",
          h("a", { href: "https://search.google.com/search-console", target: "_blank", rel: "noopener" }, "Google Search Console"),
          " under Sitemaps. Publications also carry scholarly-article data (authors, journal, year, DOI) that Google Scholar and Google Search can read."),
        h("div", { style: "display:flex;gap:10px;flex-wrap:wrap" },
          h("a", { class: "btn small secondary", href: "/sitemap.xml", target: "_blank", rel: "noopener" }, "View sitemap.xml"),
          h("a", { class: "btn small secondary", href: "/robots.txt", target: "_blank", rel: "noopener" }, "View robots.txt")),
      ]));

      // Save
      var statusText = h("span", { class: "status-text" }, "All saved");
      var saveBtn = h("button", { type: "button", class: "btn", onclick: function () {
        if (!String(m.site_name || "").trim()) { toast("Site name is required.", true); return; }
        saveBtn.disabled = true; statusText.textContent = "Saving…";
        api("PUT", "/api/admin/seo", m).then(function () {
          dirty = false; toast("SEO settings saved. They're live.");
          go("#/seo");
        }).catch(function (e) { saveBtn.disabled = false; statusText.textContent = "Not saved"; fail(e); });
      } }, "Save SEO settings");

      body.appendChild(h("div", { class: "editor" }, form,
        h("div", { class: "savebar" }, h("div", { class: "card" }, h("div", { class: "state" }, h("span", { class: "pill accent" }, "SEO"), statusText), saveBtn))));
    }).catch(function (e) { loadError(main, e); });
  }

  // ---------- boot ----------

  api("GET", "/api/auth/session").then(function (s) {
    state.admin = s.admin;
    if (!s.admin) return renderLogin(null, s.configured);
    return refreshCounts().catch(function () {}).then(route);
  }).catch(function () { renderLogin("Couldn't reach the server. Check your connection and reload."); });
})();
