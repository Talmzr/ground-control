import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createGame, barPosition } from "./game.js";
import { createBots } from "./bots.js";
import { createShip } from "./public/ship/ship-map.js";

const ship = createShip(JSON.parse(readFileSync(new URL("./public/ship/ship-map.json", import.meta.url))));

// A fixed random sequence, so a failing test fails the same way every time.
function seeded(seed) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

function lobby(n, seed = 1, config) {
  const random = seeded(seed);
  const game = createGame({ ship, random, config });
  for (let i = 0; i < n; i++) game.join(`bot${i}`, { bot: true });
  return { game, bots: createBots(game, ship, random) };
}

test("31 players are dealt into 3 teams of 11, 10, 10 with one mole each, in a ring", () => {
  const { game } = lobby(31);
  game.start();
  const all = [...game.players.values()];
  const sizes = game.teams.map((t) => all.filter((p) => p.team === t.id).length).sort();
  assert.deepEqual(sizes, [10, 10, 11]);
  const moles = all.filter((p) => p.mole);
  assert.equal(moles.length, 3);
  assert.deepEqual(moles.map((p) => p.team).sort(), ["blue", "green", "red"]);
  assert.deepEqual(moles.map((p) => p.forTeam).sort(), ["blue", "green", "red"]);
  for (const m of moles) assert.notEqual(m.team, m.forTeam);
});

test("teams smaller than 4 get no mole", () => {
  const { game } = lobby(9);
  game.start();
  assert.equal([...game.players.values()].filter((p) => p.mole).length, 0);
});

test("30 bots play a whole game: every team builds its base inside 5 minutes, and no screen learns the moles", () => {
  const { game, bots } = lobby(30, 7);
  game.start();
  let leaked = false;
  for (let t = 0; t < 3000 && game.phase === "running"; t++) {
    bots.step(0.1);
    game.tick(0.1);
    if (/mole|forTeam/.test(JSON.stringify(game.snapshot()))) leaked = true;
  }
  assert.equal(game.phase, "over");
  assert.equal(leaked, false);
  const { podium, moles } = game.result();
  assert.deepEqual(podium.map((p) => p.place), [1, 2, 3]);
  for (const p of podium) assert.ok(p.finish !== null && p.finish <= game.cfg.total, `${p.team} finished at ${p.finish}`);
  assert.equal(moles.length, 3);
});

test("sabotage drains fuel, then needs 20 seconds to recharge; crew cannot sabotage", () => {
  const { game } = lobby(12);
  game.start();
  game.tick(15.1); // through the team draw
  const mole = [...game.players.values()].find((p) => p.mole);
  const team = game.teams.find((t) => t.id === mole.team);
  const crew = [...game.players.values()].find((p) => p.team === team.id && !p.mole);
  team.fuel = 50;
  game.input(crew.id, { type: "sabotage" });
  assert.equal(team.fuel, 50);
  game.input(mole.id, { type: "sabotage" });
  assert.equal(team.fuel, 35);
  game.input(mole.id, { type: "sabotage" });
  assert.equal(team.fuel, 35);
  game.tick(20);
  game.input(mole.id, { type: "sabotage" });
  assert.equal(team.fuel, 20);
});

test("a right verdict switches the mole off; a wrong one freezes the innocent player", () => {
  for (const guessRight of [true, false]) {
    const { game } = lobby(12);
    game.start();
    game.tick(15.1);
    const team = game.teams[0];
    const crew = [...game.players.values()].filter((p) => p.team === team.id);
    const mole = crew.find((p) => p.mole);
    const target = guessRight ? mole : crew.find((p) => !p.mole);
    for (const p of crew.filter((p) => p !== target).slice(0, 3)) game.input(p.id, { type: "suspect", playerId: target.id });
    const verdict = game.drain().find((e) => e.type === "verdict");
    assert.equal(verdict.right, guessRight);
    team.fuel = 50;
    game.input(mole.id, { type: "sabotage" });
    assert.equal(team.fuel, guessRight ? 50 : 35);
    assert.equal(game.snapshot().players.find((p) => p.id === target.id).frozen, !guessRight);
  }
});

test("the server times the brake itself, and counts at most one shake per 0.08 s", () => {
  assert.equal(barPosition(0.4), 0.5);
  const { game } = lobby(3);
  game.start();
  game.tick(15.1);
  const p = [...game.players.values()][0];
  const team = game.teams.find((t) => t.id === p.team);
  for (let i = 0; i < 50; i++) game.input(p.id, { type: "shake", power: 99 });
  assert.ok(team.fuel > 0 && team.fuel <= 100 / game.cfg.shakesToFill + 1e-9, `fuel ${team.fuel}: one shake counted`);
});

test("a player who joins late lands in the smallest team", () => {
  const { game } = lobby(10);
  game.start();
  const late = game.join("late");
  const sizes = game.teams.map((t) => [...game.players.values()].filter((p) => p.team === t.id).length);
  assert.deepEqual(sizes.sort(), [3, 4, 4]);
  assert.ok(late.team);
});

test("director events: a wave adds clamped asteroids only to teams in flight; room events are announced", async () => {
  // Flight is no longer in the race (the voyage replaced it); this still checks flight.js while it exists.
  const { default: flight } = await import("./stages/flight.js");
  const { STAGES } = await import("./stages/index.js");
  const game = createGame({ ship, random: seeded(1), stages: STAGES.map((s) => (s.id === "voyage" ? flight : s)) });
  for (let i = 0; i < 9; i++) game.join(`bot${i}`, { bot: true });
  assert.equal(game.directorEvent({ waves: { red: 3 } }), false); // lobby: ignored
  game.start();
  game.tick(15.1);
  const [red, blue] = game.teams;
  red.stage = "flight";
  game.drain();
  assert.equal(game.directorEvent({ waves: { red: 99, blue: 3 }, room: "flare" }), true);
  assert.equal(red.asteroids.length, 6);
  assert.equal(blue.asteroids.length, 0); // blue is still in launch
  for (const a of red.asteroids) assert.ok(a.x >= 0.1 && a.x <= 0.9 && a.y === 0);
  assert.deepEqual(game.drain().map((e) => e.type), ["wave", "room"]);
  assert.equal(game.directorEvent({ waves: { red: "x" }, room: "party" }), false);
});

test("stages are plug-in: the race still finishes with the voyage stage taken out", async () => {
  const { STAGES } = await import("./stages/index.js");
  const random = seeded(3);
  const game = createGame({ ship, random, stages: STAGES.filter((s) => s.id !== "voyage") });
  for (let i = 0; i < 12; i++) game.join(`bot${i}`, { bot: true });
  const bots = createBots(game, ship, random);
  game.start();
  const seen = new Set();
  for (let i = 0; i < 3100 && game.phase !== "over"; i++) {
    bots.step(0.1);
    game.tick(0.1);
    for (const e of game.drain()) if (e.type === "stage") seen.add(e.stage);
  }
  assert.deepEqual([...seen], ["draw", "launch", "landing", "base", "done"]);
  assert.ok(game.result().podium.every((t) => t.finish !== null));
});

test("ship map: every station can be walked to from spawn, the gun console at the bottom of Commons too", () => {
  // unreachable() floods the floor from the first spawn point; a station counts once a player stands within its range.
  // (28 Nov: two stool collisions sealed the lower Commons, so the gun console could not be reached.)
  const gun = ship.data.stations.find((s) => s.id === "commons-station");
  assert.equal(gun.name, "Gun console");
  assert.equal(ship.roomAt(gun.x, gun.y), "commons", "a station must sit inside its room");
  assert.deepEqual(ship.unreachable(), { rooms: [], stations: [] });
});

test("points decide the winner: leaving a race stage 1st, 2nd, 3rd pays 10, 5, 0", () => {
  const { game } = lobby(9);
  game.start();
  game.tick(15.1); // the draw is over: everyone is in launch
  const [red, blue, green] = game.teams;
  for (const team of [blue, red, green]) team.fuel = 100, game.tick(0.1); // blue launches first, then red, then green
  assert.deepEqual([red.points, blue.points, green.points], [5, 10, 0]);
  assert.deepEqual(game.drain().filter((e) => e.type === "bonus").map((e) => [e.team, e.place, e.points]),
    [["blue", 1, 10], ["red", 2, 5], ["green", 3, 0]]);
  red.points += 20; // say red did more tasks
  assert.deepEqual(game.result().podium.map((p) => [p.team, p.points]), [["red", 25], ["blue", 10], ["green", 0]]);
  assert.equal(game.snapshot().teams.find((t) => t.id === "red").points, 25);
});

test("the host chooses 1, 2 or 3 teams in the lobby; one team plays a whole game without a mole", () => {
  const { game, bots } = lobby(6, 5);
  assert.equal(game.setTeams(1), true);
  assert.deepEqual(game.teams.map((t) => t.id), ["red"]);
  game.start();
  assert.equal(game.setTeams(3), false, "not once the game runs");
  assert.ok([...game.players.values()].every((p) => p.team === "red" && !p.mole));
  for (let t = 0; t < 3000 && game.phase === "running"; t++) {
    bots.step(0.1);
    game.tick(0.1);
  }
  assert.equal(game.phase, "over");
  const [only] = game.result().podium;
  assert.equal(only.place, 1);
  assert.ok(only.points >= 30, "first out of launch, landing and base, plus tasks");
});
