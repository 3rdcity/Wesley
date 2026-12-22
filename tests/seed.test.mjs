import test from "node:test";
import assert from "node:assert/strict";
import pubs from "../public/content/publications.json" with { type: "json" };
import strands from "../public/content/strands.json" with { type: "json" };

test("retired seed items are tombstones with a rev", () => {
  for (const x of pubs.filter((p) => p.removed)) {
    assert.ok(x.rev > 0, x.id);
    assert.deepEqual(Object.keys(x).sort(), ["id", "removed", "rev"]);
  }
  const ids = pubs.filter((p) => p.removed).map((p) => p.id);
  assert.ok(ids.includes("teach-uped-2025"));
  assert.ok(ids.includes("ws-gnts-voss-2026"));
});

test("no workshops left; talks use Month YYYY", () => {
  assert.equal(pubs.filter((p) => p.kind === "workshop").length, 0);
  for (const t of pubs.filter((p) => p.kind === "talk" && p.when)) assert.match(t.when, /^(January|February|March|April|May|June|July|August|September|October|November|December) \d{4}$/, t.id);
  assert.ok(pubs.filter((p) => p.kind === "teaching").every((t) => !t.authors));
});

test("strands have teasers and no stock photos", () => {
  for (const s of strands) { assert.ok(s.teaser, s.title); assert.equal(s.image, ""); }
  assert.equal(strands[2].title, "Legal Pluralism, Decolonial & Deimperial Theory");
});
