// Game rules: teams, the race through the stages, moles. No network and no timers here,
// so the same code runs in the server and in the tests. Design: docs/GAME.md.
// Each stage's own rules live in stages/<name>.js; this file only runs them in order (stages/README.md).
import { STAGES } from "./stages/index.js";
import { SUIT_NAMES } from "./public/suit/art/suits.js";
export { SITES, barPosition } from "./stages/landing.js";

export const CONFIG = {
  teams: ["red", "blue", "green"],
  total: 315, // the whole game, seconds: 15 + 15 + 180 + 20 + 85 (Mars runs until the end)
  // Every stage runs its full cap for every team (Yasen, 29 Nov): all teams launch, land and reach Mars together.
  caps: { draw: 15, launch: 15, voyage: 180, landing: 20 }, // base runs until the game ends (landing = vote 8 + ready 3 + brake 6 + ending 3, Tal 30 Nov)
  shakesToFill: 22, // full-power shakes per player (45 with a 30 s launch; halved for 15 s); a team needs this x its size, so each player shakes about the same
  // Points (Tal, 29 Nov): no caps anywhere; the team with the most points wins.
  launchPoints: [50, 40, 30], // launch: 1st, 2nd, 3rd full tank (tanks never filled rank after, by fuel)
  landingPoints: { light: 5, bright: 10 }, // landing: each player's own brake adds this to the team (red: 0)
  shakeRate: 12, // counted shakes a second per phone, on average (stages/launch.js)
  shakeBurst: 4, // shakes a phone may send at once and still have all counted (network bunching)
  asteroidEvery: 1.2, // the gun console's rocks (stages/voyage.js)
  asteroidFall: 4, // seconds from the top of the gun screen to the ship
  hitRadius: 0.09, // crosshair to rock, in screen units (0..1)
  fixSeconds: 2, // hold to repair a broken room
  walkSpeed: 120, // world units per second (ship-map README)
  // Landing (Tal, 30 Nov): the team votes, then GET READY 3-2-1, then the brake bar, then the landing animation plays
  // the result, and only then Mars. The vote and the brake end early once every real player (not bots) has acted.
  voteSeconds: 8,
  readySeconds: 3,
  brakeSeconds: 6, // public/landing-art/art/timeline.js BRAKE_SECONDS
  endingSeconds: 3, // the landing animation: public/landing-art/art/timeline.js ENDING_SECONDS
  barPeriod: 1.6,
  softLanding: 0.55, // brake accuracy at the edge of the light green zone (a team average this high = soft landing)
  perfectLanding: 0.9, // brake accuracy at the edge of the bright green zone in the middle
  moles: false, // switched off for now (Yasen, 29 Nov: a later feature); the director's room breaks stay
  moleMinTeam: 4,
  sabotageCooldown: 20,
  freezeSeconds: 5,
  boostSeconds: 5,
  placePoints: [], // "base built" pays no points; the event stays
  placeStages: [], // stages that pay placePoints on leaving: none, since every team leaves every stage at the same time
  // Mars base (stages/mars.js, docs/design/mars-tasks.md). Numbers are starting points to tune in play.
  mars: {
    lander: { x: 480, y: 1400 },
    plotY: { ice: 1000, plain: 1000, ridge: 1150 }, // close to the lander (Tal, 28 Nov: no long walks)
    drills: { ice: [[742, 150], [893, 218]], plain: [[262, 1530]], ridge: [[760, 160]] }, // public/mars-drafts/art/scenes.js
    reach: 60, // how close to stand to lift, place, deliver or start a task
    placePoints: 5,
    tasks: {
      habitat: { points: 10, minSeconds: 4 }, solar: { points: 10, minSeconds: 4 }, greenhouse: { points: 10, minSeconds: 4 },
      antenna: { points: 10, minSeconds: 4 }, garage: { points: 10, minSeconds: 3.5 }, drill: { points: 2, minSeconds: 2.5 },
    },
    taskTimeout: 30,
    deliverPoints: 5, // ice or battery to the greenhouse
    foodPoints: 15,
    antennaBonus: 5,
    growSeconds: 10,
    batteryEvery: 8,
    batteryMax: 2,
    garageSpeed: 1.15,
    plainSpeed: 1.4,
    plugSnap: 14, // garage task snap, for reference only: the phone uses PLUG_SNAP in public/mars/tasks.js (was 6, too tight)
  },
  // Voyage (stages/voyage.js): points, cooldown and the least time a task can take, per room.
  // Points are decided; cooldowns and minimum times are proposed (docs/VOYAGE-IMPLEMENTATION.md 3.2).
  voyage: {
    tasks: {
      "commons": { points: 2, cooldown: 0, minSeconds: 0 }, // the gun console: +2 a hit, see hitPoints; no cooldown (B5)
      "bridge": { points: 15, cooldown: 8, minSeconds: 4.5 },
      "port-thruster": { points: 15, cooldown: 10, minSeconds: 3 },
      "starboard-thruster": { points: 15, cooldown: 10, minSeconds: 2 },
      "fusion-core": { points: 15, cooldown: 12, minSeconds: 5.5 },
      "lookout": { points: 5, cooldown: 15, minSeconds: 0.5 },
      "power-bay": { points: 10, cooldown: 18, minSeconds: 1 },
      "hydroponics": { points: 10, cooldown: 20, minSeconds: 1.5 },
      "signal-deck": { points: 5, cooldown: 20, minSeconds: 1 },
      "chart-room": { points: 10, cooldown: 25, minSeconds: 4.5 },
      "sick-bay": { points: 5, cooldown: 25, minSeconds: 3 },
      "cargo-hold": { points: 5, cooldown: 30, minSeconds: 1.5 },
      "watch-room": { points: 5, cooldown: 30, minSeconds: 3 },
    },
    gunTurn: 10, // seconds a gun console turn lasts
    hitPoints: 2,
    streakHalf: 3, // B5: from a player's 3rd hit in a row (no teammate hit between), each hit pays half
    missPoints: 5, // a rock that reaches the ship
    taskTimeout: 30, // a task still open after this is dropped
    // Step 5 (docs/VOYAGE-IMPLEMENTATION.md 3.6-3.9), all proposed: a wrong verdict freezes longer here so Sick Bay matters.
    freezeSeconds: 15,
    maxBroken: 2, // the director never breaks a third room (a mole can)
    lookoutSeconds: 20, // after Lookout, the team's rocks fall slower for this long
    lookoutSlow: 0.7, // ... at this share of their speed (30% slower)
  },
};

const WORLD = { width: 960, height: 1680 }; // the planet surface (the ship has its own size, in ship-map.json)
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo));

export function createGame({ ship, config = {}, random = Math.random, stages = STAGES } = {}) {
  const ORDER = ["draw", ...stages.map((s) => s.id), "done"];
  const byId = Object.fromEntries(stages.map((s) => [s.id, s]));
  const stageOf = (team) => byId[team.stage];
  const cfg = { ...CONFIG, ...config, caps: { ...CONFIG.caps, ...config.caps } };
  const players = new Map();
  const makeTeam = (id) => Object.assign(
    { id, stage: "lobby", stageTime: 0, finish: null, verdictAt: null, boostUntil: 0 },
    ...stages.map((s) => s.fields?.() ?? {}),
    { points: 0, pointsIn: {}, stages: {} }, // the team's points; points on entering each stage; points earned in each stage (podium)
  );
  const teams = cfg.teams.map(makeTeam);
  const placed = {}; // stage -> how many teams have left it, for the placing points
  const events = [];
  const privates = []; // [playerId, message] for one phone only
  let phase = "lobby";
  let clock = 0;
  let nextId = 1;

  const emit = (type, data = {}) => events.push({ type, ...data });
  const pick = (list) => list[Math.floor(random() * list.length)];
  const teamOf = (p) => teams.find((t) => t.id === p.team);
  const members = (team) => [...players.values()].filter((p) => p.team === team.id);
  const boost = (team) => (team.boostUntil > clock ? 1.5 : 1);
  const frozen = (p) => p.frozenUntil > clock;

  function shuffled(list) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /** A player walks to msg.x, msg.y if that is within reach since their last step (and, on the ship, not through a wall). */
  function walk(p, msg, speed, onShip) {
    const area = onShip && ship ? ship.data.size : WORLD;
    const to = { x: clamp(msg.x, 0, area.width), y: clamp(msg.y, 0, area.height) };
    const reach = speed * Math.min(1, clock - p.lastMove) * 1.5 + 10; // slack for network jitter
    const ok = onShip && ship ? ship.isValidMove(p, to, reach) : Math.hypot(to.x - p.x, to.y - p.y) <= reach;
    if (!ok) return;
    p.lastMove = clock;
    Object.assign(p, to);
  }

  // What a stage file gets to work with (its first argument, `g`).
  const g = {
    cfg, ship, players, teams, random, emit, pick, shuffled, members, boost, frozen, walk,
    tell: (playerId, msg) => privates.push([playerId, msg]),
    /** The next place in an order shared by all teams (1 for the first team to get there, then 2, ...). */
    nextPlace: (key) => (placed[key] = (placed[key] ?? 0) + 1),
    place: (p, team, index) => place(p, team, index),
    id: (prefix) => `${prefix}${nextId++}`,
    get clock() { return clock; },
  };

  /** A suit colour from those used least so far, picked with the game's own random (tests stay repeatable). */
  function freeSuit() {
    const used = (s) => [...players.values()].filter((p) => p.suit === s).length;
    const least = Math.min(...SUIT_NAMES.map(used));
    return pick(SUIT_NAMES.filter((s) => used(s) === least));
  }

  function join(name, { bot = false, suit } = {}) {
    const p = {
      id: `p${nextId++}`, name: String(name || "Crew").slice(0, 12), bot, team: null, mole: false,
      suit: SUIT_NAMES.includes(suit) ? suit : freeSuit(),
      forTeam: null, moleOff: false, sabotageAt: -Infinity, x: 0, y: 0, aim: { x: 0.5, y: 0.5 }, holding: null,
      holdTime: 0, carrying: null, suspect: null, frozenUntil: 0, lastShake: -1, shakeBudget: CONFIG.shakeBurst, lastFire: -1, lastMove: 0, task: null, seat: null,
      avatar: null, connected: true, stats: { shakes: 0, hits: 0, fixes: 0, carried: 0, sabotages: 0, brake: null, tasks: 0, points: 0 },
    };
    players.set(p.id, p);
    if (phase === "running") {
      // Late joiners go to the smallest team, at the stage that team is in.
      const team = [...teams].sort((a, b) => members(a).length - members(b).length)[0];
      p.team = team.id;
      place(p, team, members(team).length - 1);
      emit("team", { playerId: p.id, team: team.id });
    }
    return p;
  }

  /** In the lobby only: play with the first n team colours (1 to all of them). */
  function setTeams(n) {
    if (phase !== "lobby") return false;
    const count = Math.max(1, Math.min(CONFIG.teams.length, Math.floor(Number(n)) || 0));
    teams.splice(0, teams.length, ...CONFIG.teams.slice(0, count).map(makeTeam));
    return true;
  }

  /** Deal everyone into the teams at random (sizes differ by at most 1) and pick the moles. */
  function start() {
    if (phase !== "lobby") return false;
    shuffled([...players.values()]).forEach((p, i) => (p.team = teams[i % teams.length].id));
    teams.forEach((team, i) => {
      const crew = members(team);
      if (cfg.moles && teams.length > 1 && crew.length >= cfg.moleMinTeam) { // a mole works for another team: none with one team
        const mole = pick(crew);
        mole.mole = true;
        mole.forTeam = teams[(i + 1) % teams.length].id; // a ring: red works for blue, blue for green, ...
      }
      setStage(team, "draw");
    });
    phase = "running";
    emit("started");
    return true;
  }

  function place(p, team, index) {
    p.holding = null;
    p.carrying = null;
    stageOf(team)?.place?.(g, p, team, index);
  }

  /** The points a team earned in its current stage, kept for the podium (no caps: it only adds up). */
  function record(team) {
    if (team.stage in team.pointsIn) team.stages[team.stage] = team.points - team.pointsIn[team.stage];
  }

  function setStage(team, stage) {
    record(team);
    const from = team.stage;
    if (cfg.placeStages.includes(from)) {
      const place = (placed[from] = (placed[from] ?? 0) + 1);
      const points = cfg.placePoints[place - 1] ?? 0;
      team.points += points;
      emit("bonus", { team: team.id, stage: from, place, points });
    }
    team.stage = stage;
    team.stageTime = 0;
    team.pointsIn[stage] = team.points;
    const crew = members(team);
    stageOf(team)?.enter?.(g, team, crew);
    if (stage === "done") {
      team.finish = clock;
      emit("finished", { team: team.id, time: clock, place: teams.filter((t) => t.finish !== null).length });
    }
    crew.forEach((p, i) => place(p, team, i));
    emit("stage", { team: team.id, stage });
  }

  /** Where a team is in the race: the number of its stage plus how far through it (0..0.99). */
  const progress = (team) => ORDER.indexOf(team.stage) + clamp(stageOf(team)?.progress(team, g) ?? 0, 0, 0.99);

  function tick(dt) {
    if (phase !== "running") return;
    clock += dt;
    for (const team of teams) {
      if (team.stage === "done") continue;
      team.stageTime += dt;
      const late = team.stageTime >= cfg.caps[team.stage]; // a stage without a cap runs until the game ends
      const finished = team.stage === "draw" ? late : stageOf(team).tick(g, team, dt, late);
      if (finished) setStage(team, ORDER[ORDER.indexOf(team.stage) + 1]);
    }
    if (clock >= cfg.total || teams.every((t) => t.stage === "done")) {
      teams.forEach(record); // Mars runs until the end
      phase = "over";
      emit("over", { result: result() });
    }
  }

  function sabotage(p, team) {
    if (!p.mole || p.moleOff || clock - p.sabotageAt < cfg.sabotageCooldown) return;
    if (!stageOf(team)?.sabotage?.(g, p, team)) return; // each stage has its own sabotage
    p.sabotageAt = clock;
    p.stats.sabotages++;
    emit("sabotaged", { team: team.id, stage: team.stage });
  }

  function suspect(p, team, targetId) {
    const target = players.get(targetId);
    p.suspect = target && target.team === p.team && target.id !== p.id ? target.id : null;
    if (!p.suspect || team.verdictAt === team.stage) return; // one verdict per team per stage
    const crew = members(team);
    if (crew.filter((c) => c.suspect === target.id).length <= crew.length / 2) return;
    team.verdictAt = team.stage;
    const mole = crew.find((c) => c.mole);
    if (target.mole) {
      target.moleOff = true;
      target.caughtBy = target.caughtBy ?? p.id;
      team.boostUntil = clock + cfg.boostSeconds;
    } else {
      target.frozenUntil = clock + (stageOf(team)?.freezeSeconds?.(g) ?? cfg.freezeSeconds);
      if (mole) mole.sabotageAt = -Infinity; // a wrong verdict recharges the mole at once
    }
    crew.forEach((c) => (c.suspect = null));
    emit("verdict", { team: team.id, playerId: target.id, right: target.mole });
  }

  /** One message from a phone. Unknown or out-of-turn messages are ignored. */
  function input(playerId, msg) {
    const p = players.get(playerId);
    if (p && msg?.type === "suit") { // the suit colour: changed in the lobby only, locked once the host starts
      if (phase === "lobby" && SUIT_NAMES.includes(msg.suit)) p.suit = msg.suit;
      return;
    }
    const team = p && teamOf(p);
    if (!p || !team || phase !== "running" || !msg) return;
    if (msg.type === "suspect") return suspect(p, team, msg.playerId);
    if (frozen(p)) return;
    if (msg.type === "sabotage") return sabotage(p, team);
    if (msg.type === "release") p.holding = null;
    stageOf(team)?.input?.(g, p, team, msg);
  }

  /** An event from the cloud director (docs/PROTOCOL.md "Cloud messages"), handed to each team's current stage
   *  (today: rooms that break in the voyage). True if anything happened. */
  function directorEvent(ev) {
    if (phase !== "running" || !ev) return false;
    let applied = false;
    for (const team of teams) if (stageOf(team)?.director?.(g, team, ev)) applied = true;
    return applied;
  }

  function leave(playerId) {
    const p = players.get(playerId);
    if (!p) return;
    p.connected = false;
    p.holding = null;
    const team = teamOf(p);
    if (team) stageOf(team)?.leave?.(g, p, team);
    p.carrying = null;
    if (phase === "lobby") players.delete(playerId);
  }

  /** A team's points divided by its size: shown for information and used by the director; the winner is by total points. */
  const perPlayer = (team) => team.points / Math.max(1, members(team).length);
  const round1 = (v) => Math.round(v * 10) / 10;

  /** Podium, moles and awards. Only sent when the game is over. */
  function result() {
    // The most points wins (Tal, 29 Nov); on a tie, the team that finished first, then the one further along.
    const order = [...teams].sort((a, b) => b.points - a.points || (a.finish ?? Infinity) - (b.finish ?? Infinity) || progress(b) - progress(a));
    const all = [...players.values()];
    const top = (key) => all.filter((p) => p.stats[key] > 0).sort((a, b) => b.stats[key] - a.stats[key])[0]?.id ?? null;
    return {
      podium: order.map((t, i) => ({ team: t.id, place: i + 1, finish: t.finish, progress: progress(t), points: t.points, players: members(t).length, perPlayer: round1(perPlayer(t)), stages: { ...t.stages } })),
      moles: all.filter((p) => p.mole).map((p) => ({
        playerId: p.id, name: p.name, team: p.team, forTeam: p.forTeam, sabotages: p.stats.sabotages,
        caught: p.moleOff, caughtBy: p.caughtBy ?? null,
        won: order.findIndex((t) => t.id === p.forTeam) < order.findIndex((t) => t.id === p.team),
      })),
      awards: { shaker: top("shakes"), gunner: top("hits"), mechanic: top("fixes"), builder: top("carried") },
    };
  }

  /** Everything every screen may see. Never contains who the moles are. */
  function snapshot() {
    return {
      phase, clock, total: cfg.total,
      teams: teams.map((t) => Object.assign(
        { id: t.id, stage: t.stage, stageTime: t.stageTime, progress: progress(t), finish: t.finish, boosted: t.boostUntil > clock },
        ...stages.map((s) => s.view?.(t, g) ?? {}),
        { points: t.points, perPlayer: round1(perPlayer(t)), stages: { ...t.stages } },
      )),
      players: [...players.values()].map((p) => ({
        id: p.id, name: p.name, team: p.team, suit: p.suit, x: p.x, y: p.y, aim: p.aim, carrying: p.carrying,
        holding: p.holding, task: p.task, frozen: frozen(p), avatar: p.avatar, connected: p.connected, bot: p.bot, taps: p.stats.taps ?? 0, points: p.stats.points,
      })),
    };
  }

  /** What one phone alone is told: crew or mole, and for whom. */
  const secret = (playerId) => {
    const p = players.get(playerId);
    return p && p.team ? { role: p.mole ? "mole" : "crew", forTeam: p.forTeam, off: p.moleOff } : null;
  };

  return {
    cfg, players, teams, join, leave, start, setTeams, tick, input, snapshot, secret, result, directorEvent,
    drain: () => events.splice(0),
    /** Messages for one phone each, since the last call: [[playerId, message], ...]. */
    drainPrivate: () => privates.splice(0),
    get phase() { return phase; },
    get clock() { return clock; },
  };
}
