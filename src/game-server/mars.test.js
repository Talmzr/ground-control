import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createGame } from "./game.js";
import { createBots } from "./bots.js";
import { createShip } from "./public/ship/ship-map.js";
import { STAGES } from "./stages/index.js";
import mars, { padOf } from "./stages/mars.js";

const ship = createShip(JSON.parse(readFileSync(new URL("./public/ship/ship-map.json", import.meta.url))));
const WITH_MARS = STAGES.map((s) => (s.id === "base" ? mars : s));

function seeded(seed) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

/** Six players (three teams of two, no moles), every team already on Mars (site: plain). */
function onMars() {
  const game = createGame({ ship, random: seeded(4), stages: [mars], config: { caps: { draw: 0.1 } } });
  for (let i = 0; i < 6; i++) game.join(`p${i}`);
  game.start();
  game.tick(0.2);
  const team = game.teams[0];
  const [a, b] = [...game.players.values()].filter((p) => p.team === team.id);
  game.drainPrivate();
  return { game, team, a, b };
}
const go = (p, spot) => Object.assign(p, { x: spot.x, y: spot.y });
const run = (game, seconds) => { for (let t = 0; t < seconds - 1e-9; t += 0.1) game.tick(0.1); };
const kind = (team, k) => team.modules.find((m) => m.kind === k);
/** Carry a module to a free plot and start it with its task. */
function build(game, team, p, k) {
  const m = kind(team, k);
  go(p, m);
  game.input(p.id, { type: "hold", targetId: m.id });
  go(p, team.plots.find((pl) => pl.module === null));
  game.input(p.id, { type: "release" });
  game.input(p.id, { type: "task", room: k });
  run(game, game.cfg.mars.tasks[k].minSeconds + 0.1);
  game.input(p.id, { type: "taskDone", room: k });
  return m;
}

test("mars: carry a module to a plot (+5), then anyone starts it with its task (+10)", () => {
  const { game, team, a, b } = onMars();
  assert.equal(team.stage, "base");
  assert.equal(team.plots[0].y, 1000, "the plots are close to the lander");
  const m = kind(team, "solar");
  go(a, m);
  game.input(a.id, { type: "hold", targetId: m.id });
  assert.equal(m.state, "carried");
  assert.equal(a.carrying, m.id);
  go(a, team.plots[2]);
  game.input(a.id, { type: "release" });
  assert.equal(m.state, "placed");
  assert.equal(team.points, 5);
  game.input(b.id, { type: "task", room: "solar" });
  assert.equal(game.drainPrivate().find(([id]) => id === b.id)[1].why, "far");
  go(b, m);
  game.input(b.id, { type: "task", room: "solar" });
  game.input(b.id, { type: "taskDone", room: "solar" }); // too fast
  assert.equal(m.state, "placed");
  run(game, 4.1);
  game.input(b.id, { type: "taskDone", room: "solar" });
  assert.equal(m.state, "running");
  assert.equal(team.points, 15);
  assert.equal(team.stage, "base", "Mars goes on until the game ends");
});

test("mars: drill ice, solar batteries, greenhouse grows food, food at the habitat; garage makes the team faster", () => {
  const { game, team, a } = onMars();
  for (const k of ["solar", "greenhouse", "habitat"]) build(game, team, a, k);
  assert.equal(team.points, 45);
  // Drill: the block goes straight into your hands.
  go(a, team.drills[0]);
  game.input(a.id, { type: "task", room: "drill" });
  run(game, 2.6);
  game.input(a.id, { type: "taskDone", room: "drill" });
  assert.equal(team.points, 47);
  const ice = team.items.find((i) => i.id === a.carrying);
  assert.equal(ice.kind, "ice");
  go(a, kind(team, "greenhouse"));
  game.input(a.id, { type: "release" });
  assert.equal(team.points, 52);
  assert.equal(team.greenhouse.ice, true);
  // Solar has made a battery on its pad by now (one every 8 s).
  run(game, 8.1);
  const battery = team.items.find((i) => i.kind === "battery");
  assert.ok(battery);
  const pad = padOf(kind(team, "solar"));
  assert.ok(Math.hypot(battery.x - pad.x, battery.y - pad.y) < 20);
  go(a, battery);
  game.input(a.id, { type: "hold", targetId: battery.id });
  go(a, kind(team, "greenhouse"));
  game.input(a.id, { type: "release" });
  assert.equal(team.points, 57);
  assert.equal(team.greenhouse.grow, 10);
  run(game, 10.1);
  const food = team.items.find((i) => i.kind === "food");
  assert.ok(food, "food grown");
  go(a, food);
  game.input(a.id, { type: "hold", targetId: food.id });
  go(a, kind(team, "habitat"));
  game.input(a.id, { type: "release" });
  assert.equal(team.points, 72, "food +15 (no antenna yet)");
  assert.ok(team.items.filter((i) => i.kind === "battery").length <= 2, "at most two batteries wait");
});

test("mars: every module running sends the base-built events (no raw bonus now); the team keeps scoring", () => {
  const { game, team, a } = onMars();
  for (const k of ["habitat", "solar", "greenhouse", "antenna", "garage"]) build(game, team, a, k);
  const events = game.drain();
  assert.deepEqual(events.filter((e) => e.type === "bonus").map((e) => [e.stage, e.place, e.points]), [["base", 1, 0]]);
  assert.ok(events.some((e) => e.type === "finished"));
  assert.equal(team.points, 5 * 15);
  assert.equal(team.stage, "base");
});

test("mars: loose bolts stop the nearest running module; starting it again pays nothing", () => {
  const { game, team, a, b } = onMars();
  const m = build(game, team, a, "habitat");
  b.mole = true;
  b.forTeam = "blue";
  go(b, m);
  game.input(b.id, { type: "sabotage" });
  assert.equal(m.state, "placed");
  const before = team.points;
  go(a, m);
  game.input(a.id, { type: "task", room: "habitat" });
  run(game, 4.1);
  game.input(a.id, { type: "taskDone", room: "habitat" });
  assert.equal(m.state, "running");
  assert.equal(team.points, before);
});

test("mars: bots play whole games (6, 30 and 120 players) with the new base; no screen learns the moles", () => {
  for (const n of [6, 30, 120]) {
    const random = seeded(n + 1);
    const game = createGame({ ship, random, stages: WITH_MARS });
    for (let i = 0; i < n; i++) game.join(`bot${i}`, { bot: true });
    const bots = createBots(game, ship, random);
    game.start();
    while (game.phase === "running") {
      bots.step(0.1);
      game.tick(0.1);
      assert.doesNotMatch(JSON.stringify(game.snapshot()), /mole|forTeam/);
    }
    assert.ok(game.clock <= game.cfg.total + 0.1);
    const running = game.teams.map((t) => t.modules.filter((m) => m.state === "running").length);
    assert.ok(running.every((r) => r >= 1), `${n} bots: every team started modules (${running})`);
    assert.ok(game.result().podium.every((t) => t.points > 0));
  }
});
