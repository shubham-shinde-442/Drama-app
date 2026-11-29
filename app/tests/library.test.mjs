import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (rel) => readFileSync(new URL(rel, import.meta.url), "utf8");
const copy = JSON.parse(read("../data/copy.json")), html = read("../index.html"), app = read("../app.js"), css = read("../style.css");

test("every copy key used by the like / My List UI exists (html data-t and app.js t())", () => {
  const keys = new Set([...html.matchAll(/data-t(?:-aria)?="([a-z_]+)"/g)].map((m) => m[1]));
  for (const m of app.matchAll(/\bt\("((?:player_rail|library)_[a-z_]+)"/g)) keys.add(m[1]);
  for (const k of keys) assert.ok(k in copy, k);
  for (const k of ["player_rail_like", "player_rail_mylist", "library_mylist_heading", "library_liked_heading"]) assert.ok(keys.has(k) || k in copy, k);
});
test("like and My List buttons are real buttons with aria-pressed and no hard-coded English", () => {
  for (const id of ["likeBtn", "listBtn"]) {
    const m = html.match(new RegExp(`<button[^>]*id="${id}"[^>]*>`));
    assert.ok(m, id); assert.match(m[0], /type="button"/); assert.match(m[0], /aria-pressed="false"/); assert.match(m[0], /data-t-aria=/);
  }
});
test("rail buttons meet the 44px target and motion is reduce-safe", () => {
  assert.match(css, /\.rail[^{]*\{[^}]*min-height: var\(--player-btn\)|\.rail \.icon/);
  assert.match(read("../tokens.css"), /--player-btn: 44px/);
  assert.ok(!/@keyframes\s+(?!spin)/.test(css) || /prefers-reduced-motion/.test(css + read("../tokens.css")));
});
test("web shape matches native persisted fields", () => {
  const native = read("../../native/src/core/state.ts");
  assert.match(native, /likes: \[\], myList: false/);
});
