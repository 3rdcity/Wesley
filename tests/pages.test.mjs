import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PAGES, PAGE_FILES, extractPage, applyPage } from "../netlify/lib/pages.js";
import { cleanPage } from "../netlify/lib/schema.mjs";
import DEFAULTS from "../netlify/lib/page-defaults.json" with { type: "json" };

const read = (key) => readFileSync(new URL(`../public/${PAGE_FILES[key]}`, import.meta.url), "utf8");

test("every page field has a marker, and the defaults file matches the HTML", () => {
  for (const p of PAGES) {
    const { values, missing } = extractPage(read(p.key), p.key);
    assert.deepEqual(missing, [], p.key);
    assert.deepEqual(values, DEFAULTS[p.key], `${p.key}: run npm run pages`);
  }
});

test("writing the defaults back in leaves every page unchanged", () => {
  for (const p of PAGES) {
    const html = read(p.key);
    assert.equal(applyPage(html, p.key, DEFAULTS[p.key]), html, p.key);
  }
});

test("edited text, lists, links and images reach the page", () => {
  const html = read("about");
  const out = applyPage(html, "about", {
    bio_heading: "New <heading> & more",
    bio: "First *para* with [a link](https://example.org).\n\nSecond [bad](javascript:alert(1)).",
    video_url: "",
    portrait: "/media/abc.jpg",
    education: [{ years: "2030", title: "LLD", org: "Somewhere", note: "" }],
  });
  assert.match(out, /New &lt;heading&gt; &amp; more/);
  assert.match(out, /<em>para<\/em> with <a href="https:\/\/example.org" target="_blank" rel="noopener"/);
  assert.doesNotMatch(out, /javascript:/);
  assert.match(out, /<p hidden data-wm-if="about.video_url"/);
  assert.match(out, /--wm-img:url\(&quot;\/media\/abc.jpg&quot;\)/);
  const edu = extractPage(out, "about").values.education;
  assert.deepEqual(edu, [{ years: "2030", title: "LLD", org: "Somewhere", note: "" }]);
  // untouched fields keep the file's text
  assert.equal(extractPage(out, "about").values.languages, DEFAULTS.about.languages);
});

test("list numbering and only the first fold-out open", () => {
  const out = applyPage(read("pluricarb"), "pluricarb", { objectives: [{ title: "A", text: "a" }, { title: "B", text: "b" }] });
  assert.match(out, /<!--wm:\.title-->B<!--\/wm:\.title-->.*<!--wm:\.n-->02</);
  const home = applyPage(read("home"), "home", { project_points: [{ title: "A", text: "a" }, { title: "B", text: "b" }] });
  assert.equal((home.match(/<details class="acc" open>/g) || []).length, 1);
});

test("only changed fields are stored, and input is checked", () => {
  const d = DEFAULTS.about;
  assert.deepEqual(cleanPage("about", { ...d }, d), {});
  assert.deepEqual(cleanPage("about", { ...d, languages: "English" }, d), { languages: "English" });
  assert.throws(() => cleanPage("about", { video_url: "javascript:x" }, d), /must start with/);
  assert.throws(() => cleanPage("about", { education: "x" }, d), /must be a list/);
  assert.throws(() => cleanPage("nope", {}, {}), /Unknown page/);
  assert.equal(cleanPage("home", { hero_title: "A\nB" }, DEFAULTS.home).hero_title, "A B");
});
