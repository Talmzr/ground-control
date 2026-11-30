// The state message made small (pack.js): numbers rounded to 3 decimals, then deflated; unpacking gives the text back.
import { test } from "node:test";
import assert from "node:assert/strict";
import { inflateRawSync } from "node:zlib";
import { pack, stateText } from "./pack.js";

test("numbers are rounded to 3 decimals; whole numbers, strings and nesting are untouched", () => {
  const msg = { type: "state", clock: 3.800000000000002, players: [{ x: 1030.6957159892277, y: 12, aim: { x: 0.19075 } }], room: "K7QM" };
  assert.deepEqual(JSON.parse(stateText(msg)), { type: "state", clock: 3.8, players: [{ x: 1030.696, y: 12, aim: { x: 0.191 } }], room: "K7QM" });
});

test("pack deflates the text and inflating gives it back exactly, much smaller", () => {
  const players = Array.from({ length: 60 }, (_, i) => ({ id: `p${i}`, x: 100 + i * 1.234567, y: 200.5, team: "red", stats: { points: i } }));
  const text = stateText({ type: "state", players });
  const packed = pack(text);
  assert.equal(inflateRawSync(packed).toString(), text);
  assert.ok(packed.length * 4 < text.length, `${packed.length} vs ${text.length} bytes`);
});
