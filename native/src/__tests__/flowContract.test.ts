import { readFileSync } from "fs";
import { join } from "path";
import assert from "../testing/assert";
import { nextActionFor, targetFor } from "../core/episodes";
import { resetProgressOnly } from "../core/homeView";
import { defaultState } from "../core/state";

const f = JSON.parse(readFileSync(join(__dirname, "../../../shared/contract/flow.cases.json"), "utf8"));

test("shared contract: flow.cases.json (nextActionFor / targetFor / resetProgressOnly)", () => {
  assert.ok(f.cases.length >= 100);
  for (const k of f.cases) {
    const catalog = JSON.parse(JSON.stringify(f.catalog)); if (k.monetization) catalog.series.monetization = k.monetization;
    for (let n = 0; n <= 6; n++) assert.deepEqual(nextActionFor({ catalog, currentN: n, entitlements: k.state.entitlements, now: f.now }), k.expect.nextAction[n], `${k.name} next(${n})`);
    assert.deepEqual(targetFor(catalog, { ...defaultState(), ...k.state }, f.now), k.expect.homeTarget, `${k.name} target`);
  }
  for (const k of f.resetCases) assert.deepEqual(resetProgressOnly(k.state), k.expect, k.name);
});
