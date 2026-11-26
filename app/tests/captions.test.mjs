import test from "node:test";
import assert from "node:assert/strict";
import { captionsMode, episodeCaptionsSource } from "../core/captions.js";
import { defaultState, setSetting } from "../core/state.js";

test("captions setting defaults to ON", () => assert.equal(defaultState().settings.captions, true));
test("captionsMode: vtt episode follows the setting", () => {
  assert.equal(captionsMode({ captions: "media/a.vtt" }, true, false), "on");
  assert.equal(captionsMode({ captions: "media/a.vtt" }, false, false), "off");
});
test("captionsMode: burned or vtt failure -> unavailable regardless of setting", () => {
  assert.equal(captionsMode({ captions: "burned" }, true, false), "unavailable");
  assert.equal(captionsMode({ captions: "media/a.vtt" }, true, true), "unavailable");
  assert.equal(captionsMode({}, true, false), "unavailable");
  assert.equal(captionsMode(null, true, false), "unavailable");
});
test("toggle keeps episode availability independent", () => {
  const off = setSetting(defaultState(), "captions", false);
  assert.equal(captionsMode({ captions: "media/a.vtt" }, off.settings.captions, false), "off");
});
test("episodeCaptionsSource", () => {
  assert.equal(episodeCaptionsSource({ captions: "media/a.vtt" }), "media/a.vtt");
  assert.equal(episodeCaptionsSource({ captions: "burned" }), null);
  assert.equal(episodeCaptionsSource(null), null);
});
