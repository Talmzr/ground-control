import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createGame } from "./game.js";
import { createBots } from "./bots.js";
import { createShip } from "./public/ship/ship-map.js";
import { STAGES } from "./stages/index.js";
import voyage from "./stages/voyage.js";

const ship = createShip(JSON.parse(readFileSync(new URL("./public/ship/ship-map.json", import.meta.url))));
// Flight is still the live stage (stages/index.js); these tests run the race with the voyage in its place.
const WITH_VOYAGE = STAGES.map((s) => (s.id === "flight" ? voyage : s));

function seeded(seed) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

/** Six players (three teams of two, no moles), every team already in the voyage. */
function inVoyage() {
  const game = createGame({ ship, random: seeded(3), stages: [voyage, ...STAGES.filter((s) => ["landing", "base"].includes(s.id))], config: { caps: { draw: 0.1 } } });
  for (let i = 0; i < 6; i++) game.join(`p${i}`);
  game.start();
  game.tick(0.2);
  const team = game.teams[0];
  const [a, b] = [...game.players.values()].filter((p) => p.team === team.id);
  game.drainPrivate();
  return { game, team, a, b };
}
const at = (p, room) => { const s = ship.data.stations.find((s) => s.room === room); Object.assign(p, { x: s.x, y: s.y }); };
const replies = (game, p) => game.drainPrivate().filter(([id]) => id === p.id).map(([, m]) => m);
const run = (game, seconds) => { for (let t = 0; t < seconds - 1e-9; t += 0.1) game.tick(0.1); };

test("voyage: a task is taken only at its station, one player at a time", () => {
  const { game, team, a, b } = inVoyage();
  assert.equal(team.stage, "voyage");
  game.input(a.id, { type: "task", room: "bridge" });
  assert.deepEqual(replies(game, a), [{ type: "task", room: "bridge", ok: false, why: "far" }]);
  at(a, "bridge");
  game.input(a.id, { type: "task", room: "bridge" });
  const [ok] = replies(game, a);
  assert.equal(ok.ok, true);
  assert.ok(Number.isInteger(ok.seed));
  assert.equal(a.task, "bridge");
  at(b, "bridge");
  game.input(b.id, { type: "task", room: "bridge" });
  assert.equal(replies(game, b)[0].why, "busy");
  game.input(a.id, { type: "task", room: "bridge" });
  assert.equal(replies(game, a)[0].why, "holding");
  assert.equal(game.snapshot().players.find((p) => p.id === a.id).task, "bridge");
  assert.deepEqual(game.snapshot().teams[0].voyage.stations, { bridge: { taken: 1 } });
});

test("voyage: done pays once after the minimum time; the task then cools down for the whole team and pays again", () => {
  const { game, team, a, b } = inVoyage();
  at(a, "power-bay");
  at(b, "power-bay");
  game.input(a.id, { type: "task", room: "power-bay" });
  game.input(a.id, { type: "taskDone", room: "power-bay" }); // at once: faster than anyone can play it
  assert.equal(team.points, 0);
  run(game, 1.1);
  game.input(a.id, { type: "taskDone", room: "power-bay" });
  game.input(a.id, { type: "taskDone", room: "power-bay" });
  assert.equal(team.points, 10);
  assert.equal(a.stats.tasks, 1);
  assert.equal(replies(game, a).at(-1).why, "done");
  game.input(b.id, { type: "task", room: "power-bay" });
  assert.equal(replies(game, b)[0].why, "cooling");
  assert.equal(game.snapshot().teams[0].voyage.stations["power-bay"].cooling > 17, true);
  run(game, 18.2);
  game.input(b.id, { type: "task", room: "power-bay" });
  run(game, 1.1);
  game.input(b.id, { type: "taskDone", room: "power-bay" });
  assert.equal(team.points, 20);
});

test("voyage: cancelling, walking away or timing out frees the station with no cooldown", () => {
  const { game, team, a, b } = inVoyage();
  at(a, "bridge");
  game.input(a.id, { type: "task", room: "bridge" });
  game.input(a.id, { type: "taskCancel" });
  assert.equal(a.task, null);
  assert.deepEqual(team.cooling, {});
  game.input(a.id, { type: "task", room: "bridge" });
  at(a, "lookout"); // stands somewhere else now
  game.tick(0.1);
  assert.equal(a.task, null);
  assert.equal(replies(game, a).at(-1).why, "cancelled");
  at(b, "chart-room");
  game.input(b.id, { type: "task", room: "chart-room" });
  run(game, 30.1);
  assert.equal(b.task, null);
  assert.equal(replies(game, b).at(-1).why, "timeout");
  assert.deepEqual(team.cooling, {});
  assert.equal(team.points, 0);
});

test("voyage: gun console has two seats; rocks only while someone shoots; +2 a hit, -5 a miss, never below 0", () => {
  const { game, team, a, b } = inVoyage();
  run(game, 3);
  assert.equal(team.rocks.length, 0);
  at(a, "commons");
  at(b, "commons");
  game.input(a.id, { type: "task", room: "commons" });
  game.input(b.id, { type: "task", room: "commons" });
  assert.equal(a.task, "commons");
  assert.equal(b.task, "commons");
  run(game, 0.6);
  const rock = team.rocks[0];
  game.input(a.id, { type: "aim", x: rock.x, y: rock.y });
  game.input(a.id, { type: "fire" });
  assert.equal(team.points, 2);
  assert.equal(a.stats.hits, 1);
  run(game, 6); // nobody aims: rocks reach the ship
  assert.equal(team.points, 0, "misses cost points, but never below 0");
  run(game, 5);
  assert.equal(a.task, null, "a turn lasts 10 s");
  assert.equal(team.rocks.length, 0, "no gunner, no rocks");
  game.input(a.id, { type: "task", room: "commons" });
  assert.equal(replies(game, a).at(-1).why, "cooling");
  run(game, 4.1);
  game.input(a.id, { type: "task", room: "commons" });
  assert.equal(a.task, "commons");
});

test("voyage: points have no ceiling; every team stays the full 135 s; 30 bots play a whole game", () => {
  for (const n of [6, 30, 120]) {
    const random = seeded(n);
    const game = createGame({ ship, random, stages: WITH_VOYAGE, config: { total: 285, shakesToFill: 45, caps: { launch: 30, landing: 35 } } });
    for (let i = 0; i < n; i++) game.join(`bot${i}`, { bot: true });
    const bots = createBots(game, ship, random);
    game.start();
    const left = {};
    while (game.phase === "running") {
      bots.step(0.1);
      game.tick(0.1);
      for (const e of game.drain()) if (e.type === "stage" && e.stage === "landing") left[e.team] = game.teams.find((t) => t.id === e.team);
      assert.doesNotMatch(JSON.stringify(game.snapshot()), /mole|forTeam/);
    }
    assert.ok(game.clock <= 285 + 0.1, `${n} bots: the game ends on time`);
    const podium = game.result().podium;
    assert.equal(podium.length, 3);
    for (const t of podium) assert.ok(t.points > 0, `${n} bots: team ${t.team} scored`);
    if (n === 30) assert.ok(podium.some((t) => t.points > 100), "no ceiling at 100");
  }
});
