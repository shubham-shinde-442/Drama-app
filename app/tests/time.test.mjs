import test from "node:test";
import assert from "node:assert/strict";
import { formatTime, seekValueText, clamp, seekTarget, seekKeyTarget } from "../core/time.js";

test("formatTime basics", () => {
  assert.equal(formatTime(0), "0:00");
  assert.equal(formatTime(5), "0:05");
  assert.equal(formatTime(23.9), "0:23");
  assert.equal(formatTime(72), "1:12");
  assert.equal(formatTime(600), "10:00");
  assert.equal(formatTime(3600), "1:00:00");
  assert.equal(formatTime(3725), "1:02:05");
});
test("formatTime bad input -> 0:00", () => {
  for (const v of [NaN, -3, Infinity, -Infinity, null, undefined, "x", {}]) assert.equal(formatTime(v), "0:00");
});
test("seekValueText", () => {
  assert.equal(seekValueText(23, 72), "0:23 of 1:12");
  assert.equal(seekValueText(12, 65), "0:12 of 1:05");
  assert.equal(seekValueText(100, 72), "1:12 of 1:12", "clamped to duration");
  assert.equal(seekValueText(-5, 72), "0:00 of 1:12");
  assert.equal(seekValueText(10, NaN), "0:10", "unknown duration");
  assert.equal(seekValueText(10, 0), "0:10");
});
test("clamp", () => {
  assert.equal(clamp(5, 0, 10), 5);
  assert.equal(clamp(-1, 0, 10), 0);
  assert.equal(clamp(11, 0, 10), 10);
  assert.equal(clamp(NaN, 0, 10), 0);
});
test("seekTarget clamps into 0..duration", () => {
  assert.equal(seekTarget(10, 5, 60), 15);
  assert.equal(seekTarget(10, -5, 60), 5);
  assert.equal(seekTarget(2, -5, 60), 0);
  assert.equal(seekTarget(58, 10, 60), 60);
  assert.equal(seekTarget(10, 5, NaN), 10, "unknown duration: no move");
});

test("seekKeyTarget: arrows, shift, page keys, Home/End, clamp, unknown key", () => {
  assert.equal(seekKeyTarget("ArrowRight", false, 10, 60), 15);
  assert.equal(seekKeyTarget("ArrowLeft", false, 10, 60), 5);
  assert.equal(seekKeyTarget("ArrowRight", true, 10, 60), 20);
  assert.equal(seekKeyTarget("PageUp", false, 10, 60), 20);
  assert.equal(seekKeyTarget("PageDown", false, 5, 60), 0);
  assert.equal(seekKeyTarget("Home", false, 10, 60), 0);
  assert.equal(seekKeyTarget("End", false, 10, 60), 60);
  assert.equal(seekKeyTarget("a", false, 10, 60), null);
  assert.equal(seekKeyTarget("ArrowRight", false, 10, 0), null, "unknown duration");
});
