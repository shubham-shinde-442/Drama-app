import assert from "../testing/assert";
import catalogJson from "../data/catalog.json";
import copyJson from "../data/copy.json";
import { mediaModule } from "../data/media";
import { t } from "../data/copy";

test("native: every playable catalog episode has video, poster and captions bundled", () => {
  for (const e of catalogJson.episodes as { n: number; video?: string; poster?: string; captions?: string }[]) {
    if (!e.video) continue;
    for (const p of [e.video, e.poster, e.captions]) assert.ok(mediaModule(p) !== null, `ep ${e.n}: ${p}`);
  }
});
test("native: copy lookup substitutes variables and falls back to the key", () => {
  assert.equal(t("home_cta_continue", { n: 3 }), "Continue episode 3");
  assert.equal(t("no_such_key"), "no_such_key");
  assert.equal((copyJson as Record<string, string>).paywall_close, "Maybe later");
});
