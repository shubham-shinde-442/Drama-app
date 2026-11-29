import { readFileSync } from "fs";
import { join } from "path";
import assert from "../testing/assert";
import { isLastPlayable } from "../core/episodes";
import { tm, t } from "../data/copy";
import copyJson from "../data/copy.json";
import { sampleCatalog } from "../testing/helpers";

const cat = sampleCatalog() as any;
const NOW = 1_700_000_000_000;
const none = { weeklyUntil: 0, episodes: [] };
const withMode = (m: string): any => ({ ...cat, series: { ...cat.series, monetization: m } });

test("isLastPlayable: hides Next only when nothing playable follows (soon or end); a locked next is not a dead end", () => {
  const off = withMode("off");
  assert.equal(isLastPlayable({ catalog: off, currentN: 1, entitlements: none, now: NOW }), false);
  assert.equal(isLastPlayable({ catalog: off, currentN: 3, entitlements: none, now: NOW }), true);
  assert.equal(isLastPlayable({ catalog: off, currentN: 5, entitlements: none, now: NOW }), true);
  assert.equal(isLastPlayable({ catalog: withMode("demo"), currentN: 2, entitlements: none, now: NOW }), false);
});

test("free promise line: only in off mode, honest wording", () => {
  assert.equal(tm("home_free_line", "off"), "Free to watch for now.");
  assert.equal(tm("home_free_line", "demo"), "");
  assert.equal(tm("home_free_line", undefined), "");
});

test("native copy matches web copy for disclosure, age note and catalog error", () => {
  const web = JSON.parse(readFileSync(join(__dirname, "../../../app/data/copy.json"), "utf8"));
  const nat = copyJson as Record<string, string>;
  for (const k of ["ai_footer", "age_note", "ai_badge", "ai_badge_series", "home_free_line", "home_free_line_free", "error_catalog_title", "error_catalog_body", "end_title", "end_body", "error_retry"]) assert.equal(nat[k], web[k], k);
  assert.ok(/No age rating has been reviewed yet\./.test(t("age_note")));
  assert.ok(!/^For ages 16/.test(t("age_note")));
});

test("catalog error offers Retry and the offline-friendly line", () => {
  assert.ok(t("error_retry").length > 0);
  assert.ok(/connection/i.test(t("error_catalog_body")));
});
