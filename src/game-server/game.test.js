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

test("moles are off for now: nobody is a mole and no phone is told it is one", () => {
  const { game } = lobby(31);
  game.start();
  const all = [...game.players.values()];
  assert.equal(all.filter((p) => p.mole).length, 0);
  assert.ok(all.every((p) => game.secret(p.id).role === "crew"));
  assert.deepEqual(game.result().moles, []);
});

// The mole tests below switch moles back on (CONFIG.moles), so the dormant code stays checked.
const MOLES = { moles: true };

test("with moles on: 31 players are dealt into 3 teams of 11, 10, 10 with one mole each, in a ring", () => {
  const { game } = lobby(31, 1, MOLES);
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
  const { game } = lobby(9, 1, MOLES);
  game.start();
  assert.equal([...game.players.values()].filter((p) => p.mole).length, 0);
});

test("30 bots play a whole game: every team builds its base inside the 330 s game, and no screen learns the moles", () => {
  const { game, bots } = lobby(30, 7, MOLES);
  game.start();
  let leaked = false;
  for (let t = 0; t < 3400 && game.phase === "running"; t++) {
    bots.step(0.1);
    game.tick(0.1);
    if (/mole|forTeam/.test(JSON.stringify(game.snapshot()))) leaked = true;
  }
  assert.equal(game.phase, "over");
  assert.equal(leaked, false);
  const { podium, moles } = game.result();
  assert.deepEqual(podium.map((p) => p.place), [1, 2, 3]);
  for (const p of podium) assert.ok(p.points > 0 && p.score > 0 && p.score <= 500, `${p.team} scored`); // Mars runs to the end; "finish" = every module running
  assert.equal(moles.length, 3);
});

test("sabotage drains fuel, then needs 20 seconds to recharge; crew cannot sabotage", () => {
  const { game } = lobby(12, 1, { ...MOLES, caps: { launch: 30 } }); // a launch long enough for the 20 s recharge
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
    const { game } = lobby(12, 1, MOLES);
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

test("the server times the brake itself", () => {
  assert.equal(barPosition(0.4), 0.5);
});

test("shakes that arrive in the same tick all count, up to the burst; spam is held to the rate", () => {
  const { game } = lobby(3);
  game.start();
  game.tick(15.1);
  const p = [...game.players.values()][0];
  const team = game.teams.find((t) => t.id === p.team);
  const one = 100 / game.cfg.shakesToFill; // one full shake for a team of one
  // Three taps the network delivered together, inside one tick: all three count (the old rule kept one).
  for (let i = 0; i < 3; i++) game.input(p.id, { type: "shake", power: 1 });
  assert.ok(Math.abs(team.fuel - 3 * one) < 1e-9, `fuel ${team.fuel}: three taps counted`);
  // 50 more in the same tick: only what is left of the burst counts.
  for (let i = 0; i < 50; i++) game.input(p.id, { type: "shake", power: 1 });
  assert.ok(Math.abs(team.fuel - game.cfg.shakeBurst * one) < 1e-9, `fuel ${team.fuel}: capped at the burst`);
  // One second of spam (20 a tick): about shakeRate more, not 200.
  const before = team.fuel;
  for (let k = 0; k < 10; k++) {
    game.tick(0.1);
    for (let i = 0; i < 20; i++) game.input(p.id, { type: "shake", power: 1 });
  }
  const counted = (team.fuel - before) / one;
  assert.ok(Math.abs(counted - game.cfg.shakeRate) < 1.01, `${counted} shakes counted in 1 s of spam`);
});

test("a person tapping 10 times a second loses no taps, even when the taps arrive in pairs", () => {
  const { game } = lobby(3);
  game.start();
  game.tick(15.1);
  const p = [...game.players.values()][0];
  game.teams.find((t) => t.id === p.team).fuel = 0;
  for (let k = 0; k < 20; k++) { // 2 s; every second tick brings two taps at once
    game.tick(0.1);
    if (k % 2) for (let i = 0; i < 2; i++) game.input(p.id, { type: "shake", power: 1 });
  }
  assert.equal(p.stats.taps, 20);
});

test("a player who joins late lands in the smallest team", () => {
  const { game } = lobby(10);
  game.start();
  const late = game.join("late");
  const sizes = game.teams.map((t) => [...game.players.values()].filter((p) => p.team === t.id).length);
  assert.deepEqual(sizes.sort(), [3, 4, 4]);
  assert.ok(late.team);
});

test("stages are plug-in: the race still finishes with the voyage stage taken out", async () => {
  const { STAGES } = await import("./stages/index.js");
  const random = seeded(3);
  const game = createGame({ ship, random, stages: STAGES.filter((s) => s.id !== "voyage") });
  for (let i = 0; i < 12; i++) game.join(`bot${i}`, { bot: true });
  const bots = createBots(game, ship, random);
  game.start();
  const seen = new Set();
  for (let i = 0; i < 3400 && game.phase !== "over"; i++) {
    bots.step(0.1);
    game.tick(0.1);
    for (const e of game.drain()) if (e.type === "stage") seen.add(e.stage);
  }
  assert.deepEqual([...seen], ["draw", "launch", "landing", "base"]); // Mars runs until the game ends
  assert.equal(game.phase, "over");
});

test("ship map: every station can be walked to from spawn, the gun console at the bottom of Commons too", () => {
  // unreachable() floods the floor from the first spawn point; a station counts once a player stands within its range.
  // (28 Nov: two stool collisions sealed the lower Commons, so the gun console could not be reached.)
  const gun = ship.data.stations.find((s) => s.id === "commons-station");
  assert.equal(gun.name, "Gun console");
  assert.equal(ship.roomAt(gun.x, gun.y), "commons", "a station must sit inside its room");
  assert.deepEqual(ship.unreachable(), { rooms: [], stations: [] });
});

/** The whole crew shakes at full power, one shake each a tick, until the tank is full; returns the shakes sent. */
function shakeFull(game, team) {
  const crew = [...game.players.values()].filter((p) => p.team === team.id);
  let shakes = 0;
  for (let i = 0; i < 500 && team.fuel < 100; i++) {
    game.tick(0.1);
    for (const p of crew) game.input(p.id, { type: "shake", power: 1 }), shakes++;
  }
  return shakes;
}

test("launch: fastest full tank gets the whole 25, a slower one fastest/its time, an unfilled one half its fill", () => {
  const { game } = lobby(9);
  game.start();
  game.tick(15.1); // the draw is over: everyone is in launch
  const [red, blue, green] = game.teams;
  shakeFull(game, blue);
  for (let i = 0; i < 20; i++) game.tick(0.1); // red starts 2 s later
  shakeFull(game, red);
  assert.ok(game.teams.every((t) => t.stage === "launch"), "a full tank does not leave early");
  assert.ok(red.fillTime > blue.fillTime);
  green.fuel = 60; // never fills
  for (let i = 0; i < 400 && green.stage === "launch"; i++) game.tick(0.1);
  assert.ok(game.teams.every((t) => t.stage === "voyage" && t.stageTime < 0.1), "all teams lift off together");
  assert.deepEqual([blue.stages.launch, red.stages.launch, green.stages.launch], [25, Math.round(25 * blue.fillTime / red.fillTime), 8]); // 60 % full: 0.3 x 25 = 7.5
  assert.deepEqual(game.teams.map((t) => t.score), game.teams.map((t) => t.stages.launch));
});

test("stage share: best team gets the maximum, others measure / best; a best of 0 gives everyone 0", () => {
  const { game } = lobby(4, 1, { teams: ["red", "blue"] }); // 2 a team
  game.start();
  for (let i = 0; i < 302; i++) game.tick(0.1); // draw + launch (15 + 15 s): nobody shook, so launch banks 0 for both
  const [red, blue] = game.teams;
  assert.deepEqual([red.stages.launch, blue.stages.launch], [0, 0]);
  assert.equal(red.stage, "voyage");
  red.points += 120; // 60 a player
  blue.points += 30; // 15 a player
  for (let i = 0; i < 1810 && red.stage === "voyage"; i++) game.tick(0.1);
  assert.deepEqual([red.stages.voyage, blue.stages.voyage], [300, 75]);
  assert.deepEqual([red.score, blue.score], [300, 75]);
  assert.deepEqual(game.snapshot().teams.map((t) => t.score), [300, 75]);
});

test("fuel needed scales with team size: every player shakes the same number of times", () => {
  const { game } = lobby(7, 1, { teams: ["red", "blue"] }); // 4 and 3 players
  game.start();
  game.tick(15.1);
  for (const team of game.teams) {
    const crew = [...game.players.values()].filter((p) => p.team === team.id).length;
    assert.equal(shakeFull(game, team), crew * game.cfg.shakesToFill, `${team.id}: ${crew} players`);
  }
});

test("the winner has the highest score out of 500; the podium shows it per stage", () => {
  const { game } = lobby(7, 1, { teams: ["red", "blue"] });
  game.start();
  const [red, blue] = game.teams;
  Object.assign(red, { points: 900, score: 320, stages: { launch: 20, voyage: 300 } });
  Object.assign(blue, { points: 100, score: 350, stages: { launch: 50, voyage: 300 } });
  const { podium } = game.result();
  assert.deepEqual(podium.map((p) => [p.team, p.score, p.max]), [["blue", 350, 500], ["red", 320, 500]]);
  assert.deepEqual(podium[0].stages, { launch: 50, voyage: 300 });
});

test("landing runs its full 35 s for every team; its 50 are shared by brake accuracy", () => {
  const { game } = lobby(2, 1, { teams: ["red", "blue"] });
  game.start();
  for (let i = 0; i < 2200 && game.teams[0].stage !== "landing"; i++) game.tick(0.1); // draw, launch and voyage (210 s): nobody did anything
  const [red, blue] = game.teams;
  assert.ok(game.teams.every((t) => t.stage === "landing"));
  const pilot = (team) => [...game.players.values()].find((p) => p.team === team.id);
  while (red.landing !== "brake") game.tick(0.1);
  for (let i = 0; i < 100 && Math.abs(barPosition(red.stageTime - red.landingAt, game.cfg.barPeriod) - 0.5) > 0.05; i++) game.tick(0.05);
  game.input(pilot(red).id, { type: "brake" }); // a near-perfect brake; blue never brakes
  for (let i = 0; i < 200 && blue.landing !== "touchdown"; i++) game.tick(0.1);
  assert.ok(game.teams.every((t) => t.stage === "landing"), "landed teams wait for the cap");
  for (let i = 0; i < 400 && red.stage === "landing"; i++) game.tick(0.1);
  assert.equal(blue.stage, "base", "both reach Mars in the same tick");
  assert.deepEqual([red.stages.landing, blue.stages.landing], [50, 0]);
});

test("the host chooses 1, 2 or 3 teams in the lobby; one team plays a whole game without a mole", () => {
  const { game, bots } = lobby(6, 5);
  assert.equal(game.setTeams(1), true);
  assert.deepEqual(game.teams.map((t) => t.id), ["red"]);
  game.start();
  assert.equal(game.setTeams(3), false, "not once the game runs");
  assert.ok([...game.players.values()].every((p) => p.team === "red" && !p.mole));
  for (let t = 0; t < 3400 && game.phase === "running"; t++) {
    bots.step(0.1);
    game.tick(0.1);
  }
  assert.equal(game.phase, "over");
  const [only] = game.result().podium;
  assert.equal(only.place, 1);
  assert.ok(only.score >= 300 && only.score <= 500, `alone, the best team in every stage it scored in (${only.score})`);
});

test("suits: a joiner gets a least-used colour (bots too), can change it in the lobby only, and the snapshot shows it", async () => {
  const { SUIT_NAMES } = await import("./public/suit/art/suits.js");
  const { game } = lobby(24);
  const all = [...game.players.values()];
  assert.ok(all.every((p) => SUIT_NAMES.includes(p.suit)));
  for (const s of SUIT_NAMES) assert.equal(all.filter((p) => p.suit === s).length, 2); // 24 players, 12 colours: two each
  assert.deepEqual(all.map((p) => p.suit), lobby(24).game.snapshot().players.map((p) => p.suit)); // repeatable
  assert.equal(game.join("chosen", { suit: "teal" }).suit, "teal");
  assert.ok(SUIT_NAMES.includes(game.join("bad", { suit: "red" }).suit)); // no red suits
  const p = all[0];
  game.input(p.id, { type: "suit", suit: "black" });
  assert.equal(game.snapshot().players.find((q) => q.id === p.id).suit, "black");
  game.input(p.id, { type: "suit", suit: "blue" }); // unknown name: ignored
  assert.equal(p.suit, "black");
  game.start();
  game.input(p.id, { type: "suit", suit: "pink" }); // locked once the game runs
  assert.equal(p.suit, "black");
  assert.ok(SUIT_NAMES.includes(game.join("late").suit)); // a late joiner keeps the random colour
});
