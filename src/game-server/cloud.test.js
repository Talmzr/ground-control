import { test } from "node:test";
import assert from "node:assert/strict";
import { createGame } from "./game.js";
import { createCloud, summary, missionEnded, retry } from "./cloud.js";

test("cloud: off without Azure settings; the director's summary never names players or moles", async () => {
  assert.equal(await createCloud({ env: {} }), null);
  const game = createGame();
  for (let i = 0; i < 12; i++) game.join(`p${i}`);
  game.start();
  game.tick(1);
  const s = summary(game, "m1");
  assert.deepEqual(Object.keys(s.teams[0]), ["id", "stage", "stageTime", "progress", "points", "perPlayer", "broken", "open"]);
  assert.deepEqual([s.teams[0].broken, s.teams[0].open], [[], []], "only a team in the voyage has rooms that can break");
  assert.doesNotMatch(JSON.stringify(s), /mole|forTeam|name/);
  assert.ok(JSON.stringify(s).length < 2048, "a game-tick message stays tiny");
  const ended = missionEnded(game, "m1", game.result());
  assert.equal(ended.players.length, 12);
  assert.ok(JSON.stringify(ended).length < 48 * 1024, "fits in one queue message");
});

test("cloud: the 120-player result still fits in one 64 KB queue message", () => {
  const game = createGame();
  for (let i = 0; i < 120; i++) game.join(`Player ${i}`.padEnd(12, "x"));
  game.start();
  for (const p of game.players.values()) Object.assign(p.stats, { shakes: 123.456789012345, hits: 99, fixes: 99, carried: 99 });
  assert.ok(JSON.stringify(missionEnded(game, crypto.randomUUID(), game.result())).length < 48 * 1024);
});

test("cloud: retry gives up only after the last try", async () => {
  let calls = 0;
  assert.equal(await retry(async () => (++calls < 3 ? Promise.reject(new Error("busy")) : "sent"), 3, 1), "sent");
  calls = 0;
  await assert.rejects(retry(async () => { calls++; throw new Error("down"); }, 2, 1), /down/);
  assert.equal(calls, 2);
});
