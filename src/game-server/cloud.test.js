import { test } from "node:test";
import assert from "node:assert/strict";
import { createGame } from "./game.js";
import { createCloud, summary, missionEnded } from "./cloud.js";

test("cloud: off without Azure settings; the director's summary never names players or moles", async () => {
  assert.equal(await createCloud({ env: {} }), null);
  const game = createGame();
  for (let i = 0; i < 12; i++) game.join(`p${i}`);
  game.start();
  game.tick(1);
  const s = summary(game, "m1", null);
  assert.deepEqual(Object.keys(s.teams[0]), ["id", "stage", "progress", "hull"]);
  assert.doesNotMatch(JSON.stringify(s), /mole|forTeam|name/);
  const ended = missionEnded(game, "m1", game.result(), new Set(["p1"]));
  assert.equal(ended.players.length, 12);
  assert.equal(ended.players.find((p) => p.id === "p1").face, true);
  assert.ok(JSON.stringify(ended).length < 48 * 1024, "fits in one queue message");
});
