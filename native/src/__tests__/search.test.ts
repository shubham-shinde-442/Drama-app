import { readFileSync } from "fs";
import { join } from "path";
import assert from "../testing/assert";
import { validateCatalog } from "../core/catalog";
import { searchAll, normQuery, SEARCH_MAX } from "../core/search";
import type { CatalogV3 } from "../core/types";

const f = JSON.parse(readFileSync(join(__dirname, "../../../shared/contract/search.cases.json"), "utf8"));
const shipped = JSON.parse(readFileSync(join(__dirname, "../data/catalog.json"), "utf8"));
const valid = (c: unknown): CatalogV3 => { const r = validateCatalog(c); assert.equal(r.ok, true, JSON.stringify(r.errors)); return r.catalog!; };
const catOf = (name: string) => valid(name === "shipped" ? shipped : f.catalogs[name]);
const byFn = (fn: string): any[] => f.cases.filter((k: any) => k.fn === fn);
const run = (k: any) => ("now" in k ? searchAll(catOf(k.catalog), k.q, k.now) : searchAll(catOf(k.catalog), k.q));

test("shared contract: search.cases.json has >= 20 cases and every fn is known", () => {
  assert.ok(f.cases.length >= 20);
  for (const k of f.cases) assert.ok(["normQuery", "searchAll"].includes(k.fn), k.name);
});
test("shared contract: normQuery", () => {
  for (const k of byFn("normQuery")) assert.equal(normQuery(k.input), k.expect, k.name);
});
test("shared contract: searchAll", () => {
  for (const k of byFn("searchAll")) assert.deepEqual(run(k), k.expect, k.name);
});
test("match range points at the query text in the original title", () => {
  for (const k of byFn("searchAll")) for (const e of k.expect.episodes) {
    const part = e.title.slice(e.match[0], e.match[1]).replace(/\s+/g, " ").toLowerCase();
    assert.equal(part, k.expect.q, k.name);
  }
});
test("unreleased episode titles never match, on any query", () => {
  const c = catOf("multi");
  for (const q of ["key", "witness", "key witness", "coming"]) assert.ok(searchAll(c, q, 0).episodes.every((e) => !(e.seriesId === "night-shift" && e.n === 3)), q);
});
test("query longer than SEARCH_MAX is cut before matching", () => {
  assert.equal(SEARCH_MAX, 100);
  assert.equal(searchAll(catOf("shipped"), "key" + " ".repeat(5) + "x".repeat(200), 0).q.length, SEARCH_MAX);
});
test("pure: catalog not mutated, same input same output", () => {
  const c = catOf("multi"), before = JSON.stringify(c);
  assert.deepEqual(searchAll(c, "key", 1), searchAll(c, "key", 1));
  assert.equal(JSON.stringify(c), before);
});
test("no catalog -> empty result, no throw (selectors take validateCatalog output)", () => {
  for (const c of [null, undefined, {}, { series: null }]) assert.deepEqual(searchAll(c as any, "key", 0), { q: "key", episodes: [], series: [], total: 0 });
});
