import { test } from "node:test";
import assert from "node:assert/strict";

// A stand-in Web Audio that only counts the sounds started, so the page code runs under Node.
let started = 0;
const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {} });
const node = () => ({
  connect: (next) => next, start: () => started++, stop() {},
  frequency: param(), gain: param(), detune: param(), buffer: null, loop: false, type: "",
});
globalThis.AudioContext = class {
  currentTime = 0;
  state = "running";
  sampleRate = 8000;
  destination = node();
  resume() { return Promise.resolve(); }
  createGain() { return node(); }
  createOscillator() { return node(); }
  createBiquadFilter() { return node(); }
  createBufferSource() { return node(); }
  createBuffer(channels, length) { return { getChannelData: () => new Float32Array(length) }; }
};
const { play, setup, toggleMute, unlock, soundOn } = await import("./public/screen/sound.js");

test("sound: 30 players at once stay a few sounds; mute stops them", () => {
  setup({ volume: 0.1 }); // no muteKey: nothing is stored (Node has no localStorage)
  unlock();
  assert.equal(soundOn(), true);
  started = 0;
  for (let i = 0; i < 30; i++) play("coin", 0); // two notes each
  assert.equal(started, 2 * 5, "at most 5 effects in half a second");
  started = 0;
  play("tap"); // the budget is spent until the clock moves on
  assert.equal(started, 0);
  toggleMute();
  assert.equal(soundOn(), false);
  started = 0;
  play("nothing-like-this");
  play("tap");
  assert.equal(started, 0, "muted, and unknown names are ignored");
  toggleMute();
});
