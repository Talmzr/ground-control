import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createGame } from "./game.js";
import { createBots } from "./bots.js";
import { createShip } from "./public/ship/ship-map.js";
import { STAGES } from "./stages/index.js";
import voyage from "./stages/voyage.js";

const ship = createShip(JSON.parse(readFileSync(new URL("./public/ship/ship-map.json", import.meta.url))));

function seeded(seed) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

/** Six players (three teams of two, no moles), every team already in the voyage. n = 9 gives teams of three. */
function inVoyage(n = 6) {
  const game = createGame({ ship, random: seeded(3), stages: [voyage, ...STAGES.filter((s) => ["landing", "base"].includes(s.id))], config: { caps: { draw: 0.1 } } });
  for (let i = 0; i < n; i++) game.join(`p${i}`);
  game.start();
  game.tick(0.2);
  const team = game.teams[0];
  const [a, b, c] = [...game.players.values()].filter((p) => p.team === team.id);
  game.drainPrivate();
  game.drain();
  return { game, team, a, b, c };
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
  assert.equal(a.task, "commons", "no cooldown at the gun (B5): sit down again at once");
});

test("voyage: at the gun, from a player's 3rd hit in a row each hit pays half; a teammate's hit restarts the run", () => {
  const { game, team, a, b } = inVoyage();
  at(a, "commons");
  at(b, "commons");
  game.input(a.id, { type: "task", room: "commons" });
  game.input(b.id, { type: "task", room: "commons" });
  const hit = (p) => {
    for (let i = 0; i < 40 && !team.rocks.length; i++) game.tick(0.1);
    const rock = team.rocks[0];
    game.input(p.id, { type: "aim", x: rock.x, y: rock.y });
    game.tick(0.3); // past the 0.25 s between shots
    const before = team.points;
    game.input(p.id, { type: "fire" });
    return team.points - before;
  };
  assert.deepEqual([hit(a), hit(a), hit(a), hit(a), hit(b), hit(a)], [2, 2, 1, 1, 2, 2]);
});

test("voyage: points have no ceiling; 6, 30 and 120 bots play a whole game on time", () => {
  for (const n of [6, 30, 120]) {
    const random = seeded(n);
    const game = createGame({ ship, random, stages: STAGES, config: { total: 305, shakesToFill: 22, caps: { launch: 15, landing: 10 } } });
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
    assert.ok(game.clock <= 305 + 0.1, `${n} bots: the game ends on time`);
    const podium = game.result().podium;
    assert.equal(podium.length, 3);
    for (const t of podium) assert.ok(t.points > 0, `${n} bots: team ${t.team} scored`);
    if (n === 30) assert.ok(podium.some((t) => t.points > 100), "no ceiling at 100");
  }
});

/** A spot in a corridor: on the floor, in no room. */
const corridor = (() => {
  for (let x = 0; x < ship.data.size.width; x += 10) for (let y = 0; y < ship.data.size.height; y += 10) if (ship.canStand(x, y) && !ship.roomAt(x, y)) return { x, y };
})();
const types = (game) => game.drain().map((e) => e.type);

test("voyage sabotage: the mole breaks the room it stands in; a corridor does nothing; a teammate repairs it in 2 s", () => {
  const { game, team, a, b } = inVoyage();
  a.mole = true;
  Object.assign(a, corridor);
  game.input(a.id, { type: "sabotage" });
  assert.equal(team.broken.size, 0, "a corridor breaks nothing");
  assert.equal(a.stats.sabotages, 0, "and keeps the recharge");
  at(b, "bridge");
  game.input(b.id, { type: "task", room: "bridge" });
  replies(game, b);
  at(a, "bridge");
  game.input(a.id, { type: "sabotage" });
  assert.deepEqual([...team.broken], ["bridge"]);
  assert.equal(b.task, null, "the task running there is cancelled");
  assert.equal(replies(game, b).at(-1).why, "broke");
  assert.deepEqual(game.snapshot().teams[0].voyage.stations.bridge, { broken: true });
  game.input(b.id, { type: "task", room: "bridge" });
  assert.equal(replies(game, b)[0].why, "broken");
  at(a, "lookout");
  game.input(a.id, { type: "sabotage" });
  assert.equal(team.broken.size, 1, "20 s recharge");

  const points = team.points;
  game.input(b.id, { type: "hold", targetId: "bridge-station" });
  run(game, 1.5);
  assert.equal(team.broken.size, 1);
  run(game, 0.6);
  assert.equal(team.broken.size, 0, "repaired after 2 s");
  assert.equal(b.stats.fixes, 1);
  assert.equal(b.holding, null);
  assert.equal(team.points, points, "a repair pays no points");
  assert.ok(types(game).includes("repaired"));
  game.input(b.id, { type: "task", room: "bridge" });
  assert.equal(b.task, "bridge");
});

test("voyage director: breaks are validated, one per team per event, at most 2, never the gun; it looks like a mole's", () => {
  const { game, team, a } = inVoyage();
  const [, blue] = game.teams;
  assert.equal(game.directorEvent({ breaks: { [team.id]: "bridge" } }), false);
  assert.equal(game.directorEvent({ breaks: { [team.id]: ["__proto__", "commons", "nowhere"] } }), false);
  assert.equal(game.directorEvent({ breaks: { [team.id]: ["bridge", "lookout"] } }), true);
  assert.deepEqual([...team.broken], ["bridge"]);
  assert.equal(blue.broken.size, 0);
  const fromDirector = game.drain();
  game.directorEvent({ breaks: { [team.id]: ["lookout"] } });
  assert.equal(game.directorEvent({ breaks: { [team.id]: ["power-bay"] } }), false, "never above 2");
  assert.deepEqual([...team.broken], ["bridge", "lookout"]);
  game.drain();

  // A mole's break and the director's send the same events with the same fields: nothing tells them apart.
  a.mole = true;
  at(a, "hydroponics");
  team.broken.clear();
  game.input(a.id, { type: "sabotage" });
  const fromMole = game.drain();
  const shape = (evs) => evs.map((e) => [e.type, Object.keys(e).sort().join()]);
  assert.deepEqual(shape(fromMole), shape(fromDirector));
  assert.deepEqual(fromMole.map((e) => e.type), ["broke", "sabotaged"]);
  assert.doesNotMatch(JSON.stringify(game.snapshot()), /mole|forTeam|lastSabotage|where/);
});

test("voyage: a wrong verdict freezes 15 s; Sick Bay unfreezes the team; a right verdict pays +50 % for 5 s", () => {
  const { game, team, a, b, c } = inVoyage(9);
  game.input(a.id, { type: "suspect", playerId: c.id });
  game.input(b.id, { type: "suspect", playerId: c.id });
  assert.ok(c.frozenUntil - game.clock > 14.9, "15 s in the voyage");
  at(a, "sick-bay");
  game.input(a.id, { type: "task", room: "sick-bay" });
  run(game, 3.1);
  game.input(a.id, { type: "taskDone", room: "sick-bay" });
  assert.equal(game.snapshot().players.find((p) => p.id === c.id).frozen, false);
  team.boostUntil = game.clock + 5;
  at(b, "power-bay");
  game.input(b.id, { type: "task", room: "power-bay" });
  run(game, 1.1);
  const before = team.points;
  game.input(b.id, { type: "taskDone", room: "power-bay" });
  assert.equal(team.points - before, 15);
});

test("voyage: Watch Room sends one phone a clue: the room a mole broke and who stood where", () => {
  const { game, team, a, b } = inVoyage();
  at(a, "watch-room");
  at(b, "bridge");
  game.input(a.id, { type: "task", room: "watch-room" });
  let [clue, ok] = replies(game, a);
  assert.equal(clue.type, "clue");
  assert.equal(clue.room, null, "no sabotage yet: where everyone is now");
  assert.equal(clue.feeds.length, 4);
  assert.deepEqual(clue.feeds.find((f) => f.room === "bridge").players.map((p) => p.id), [b.id]);
  assert.equal(ok.ok, true);
  game.input(a.id, { type: "taskCancel" });
  replies(game, a);

  b.mole = true;
  at(b, "power-bay");
  game.input(b.id, { type: "sabotage" });
  at(b, "lookout"); // walks away afterwards: the clue shows where it stood
  game.input(a.id, { type: "task", room: "watch-room" });
  const sent = game.drainPrivate();
  assert.ok(sent.every(([id]) => id === a.id), "only the player at the Watch Room hears it");
  [clue] = sent.map(([, m]) => m);
  assert.equal(clue.room, "power-bay");
  assert.equal(new Set(clue.feeds.map((f) => f.room)).size, 4);
  assert.deepEqual(clue.feeds.find((f) => f.room === "power-bay").players.map((p) => p.id), [b.id]);
  assert.deepEqual(clue.feeds.find((f) => f.room === "watch-room").players.map((p) => p.id), [a.id]);
});

test("voyage: after Lookout the team's rocks fall 30 % slower for 20 s", () => {
  const fall = (lookout) => {
    const { game, team, a, b } = inVoyage();
    if (lookout) {
      at(a, "lookout");
      game.input(a.id, { type: "task", room: "lookout" });
      run(game, 0.6);
      game.input(a.id, { type: "taskDone", room: "lookout" });
    }
    at(b, "commons");
    game.input(b.id, { type: "task", room: "commons" });
    run(game, 0.6);
    const rock = team.rocks[0];
    const y0 = rock.y;
    run(game, 1);
    return rock.y - y0;
  };
  assert.ok(Math.abs(fall(false) - 0.25) < 0.01);
  assert.ok(Math.abs(fall(true) - 0.175) < 0.01);
});

test("voyage: doing every task does not end the voyage; teams keep collecting points until the cap (Tal, 29 Nov)", () => {
  const { game } = inVoyage();
  const rooms = ship.data.stations.map((s) => s.room).filter((r, i, a) => a.indexOf(r) === i);
  for (const t of game.teams) for (const r of rooms) t.doneRooms.add(r);
  game.tick(0.1);
  assert.deepEqual(game.teams.map((t) => t.stage), ["voyage", "voyage", "voyage"]);
});
