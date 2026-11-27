// Game rules: teams, the race through the 4 stages, moles. No network and no timers here,
// so the same code runs in the server and in the tests. Design: docs/GAME.md.

export const CONFIG = {
  teams: ["red", "blue", "green"],
  total: 300, // the whole game, seconds
  caps: { draw: 15, launch: 45, flight: 90, landing: 45 }, // base runs until the game ends
  shakesToFill: 60, // full-power shakes per player to fuel the rocket
  flightSeconds: 55, // flight time with a perfect hull
  asteroidEvery: 1.2,
  asteroidFall: 4, // seconds from the top of the lane to the ship
  hitRadius: 0.09, // crosshair to asteroid, in lane units (0..1)
  fixSeconds: 2,
  walkSpeed: 120, // world units per second (ship-map README)
  voteSeconds: 10,
  brakeSeconds: 12,
  barPeriod: 1.6,
  softLanding: 0.55,
  moleMinTeam: 4,
  sabotageCooldown: 20,
  freezeSeconds: 5,
  boostSeconds: 5,
};

export const SITES = ["ice", "plain", "ridge"];
const STAGES = ["draw", "launch", "flight", "landing", "base", "done"];
const WORLD = { width: 960, height: 1680 }; // the planet surface uses the ship's world size
const LANDER = { x: 480, y: 1400 };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo));

/** Position of the brake bar (0..1) at time t: a triangle wave. Phones draw the same function. */
export function barPosition(t, period = CONFIG.barPeriod) {
  const p = (t % period) / period;
  return p < 0.5 ? p * 2 : 2 - p * 2;
}

export function createGame({ ship, config = {}, random = Math.random } = {}) {
  const cfg = { ...CONFIG, ...config, caps: { ...CONFIG.caps, ...config.caps } };
  const players = new Map();
  const teams = cfg.teams.map((id) => ({
    id, stage: "lobby", stageTime: 0, fuel: 0, distance: 0, hull: 100, faults: new Set(), asteroids: [],
    nextAsteroid: 0, swapped: false, site: null, votes: {}, brakes: {}, landing: "vote", landingAt: 0, wait: 0,
    modules: [], plots: [], need: 5, finish: null, verdictAt: null, boostUntil: 0, shift: 0,
  }));
  const events = [];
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

  function join(name, { bot = false } = {}) {
    const p = {
      id: `p${nextId++}`, name: String(name || "Crew").slice(0, 12), bot, team: null, role: null, mole: false,
      forTeam: null, moleOff: false, sabotageAt: -Infinity, x: 0, y: 0, aim: { x: 0.5, y: 0.5 }, holding: null,
      holdTime: 0, carrying: null, suspect: null, frozenUntil: 0, lastShake: -1, lastFire: -1, lastMove: 0,
      avatar: null, connected: true, stats: { shakes: 0, hits: 0, fixes: 0, carried: 0, sabotages: 0, brake: null },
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

  /** Deal everyone into the teams at random (sizes differ by at most 1) and pick the moles. */
  function start() {
    if (phase !== "lobby") return false;
    shuffled([...players.values()]).forEach((p, i) => (p.team = teams[i % teams.length].id));
    teams.forEach((team, i) => {
      const crew = members(team);
      if (crew.length >= cfg.moleMinTeam) {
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
    if (team.stage === "flight") {
      p.role = p.role ?? (index % 2 ? "engineer" : "gunner");
      if (ship) Object.assign(p, ship.spawnPoint(index));
    } else if (team.stage === "base") {
      p.x = LANDER.x - 120 + (index % 6) * 48;
      p.y = LANDER.y + 60 + Math.floor(index / 6) * 40;
    }
  }

  function setStage(team, stage) {
    team.stage = stage;
    team.stageTime = 0;
    const crew = members(team);
    if (stage === "flight") {
      shuffled(crew).forEach((p, i) => (p.role = i % 2 ? "engineer" : "gunner"));
      team.asteroids = [];
      team.nextAsteroid = 1;
    }
    if (stage === "landing") Object.assign(team, { votes: {}, brakes: {}, landing: "vote", landingAt: 0 });
    if (stage === "base") {
      team.need = team.site === "ice" ? 4 : 5;
      const plotY = team.site === "ridge" ? 900 : 320; // the ridge puts the lander closer to the plots
      team.plots = Array.from({ length: team.need }, (_, i) => ({ id: i, x: 160 + i * 160, y: plotY, module: null }));
      team.modules = ["habitat", "solar", "greenhouse", "antenna", "garage"].slice(0, team.need).map((kind, i) => ({
        id: i, kind, x: LANDER.x - 180 + i * 90, y: LANDER.y - 90, carrier: null, placed: false,
      }));
    }
    if (stage === "done") {
      team.finish = clock;
      emit("finished", { team: team.id, time: clock, place: teams.filter((t) => t.finish !== null).length });
    }
    crew.forEach((p, i) => place(p, team, i));
    emit("stage", { team: team.id, stage });
  }

  function startFault(team) {
    const rooms = (ship ? ship.data.rooms.map((r) => r.id) : ["room-1", "room-2", "room-3"]).filter(
      (r) => !team.faults.has(r),
    );
    if (!rooms.length) return null;
    const room = pick(rooms);
    team.faults.add(room);
    emit("fault", { team: team.id, room });
    return room;
  }

  const speed = (team) => cfg.walkSpeed * (team.stage === "base" && team.site === "plain" ? 1.4 : 1);

  function tickFlight(team, dt) {
    team.distance += (100 / cfg.flightSeconds) * (0.3 + (0.7 * team.hull) / 100) * boost(team) * dt;
    team.nextAsteroid -= dt;
    if (team.nextAsteroid <= 0) {
      team.nextAsteroid = cfg.asteroidEvery;
      team.asteroids.push({ id: `a${nextId++}`, x: 0.1 + random() * 0.8, y: 0 });
    }
    for (const a of team.asteroids) a.y += dt / cfg.asteroidFall;
    for (const a of team.asteroids.filter((a) => a.y >= 1)) {
      team.hull = Math.max(20, team.hull - 8);
      emit("impact", { team: team.id, asteroid: a.id });
      startFault(team);
    }
    team.asteroids = team.asteroids.filter((a) => a.y < 1);
    team.hull = Math.max(20, team.hull - 1.5 * team.faults.size * dt); // open faults keep draining the hull

    for (const p of members(team)) {
      if (p.role !== "engineer" || !p.holding || frozen(p)) continue;
      const station = ship ? ship.stationAt(p.x, p.y) : { id: p.holding, room: p.holding.replace("-station", "") };
      if (!station || station.id !== p.holding || !team.faults.has(station.room)) {
        p.holdTime = 0;
        continue;
      }
      p.holdTime += dt * boost(team);
      if (p.holdTime >= cfg.fixSeconds) {
        team.faults.delete(station.room);
        team.hull = Math.min(100, team.hull + 6);
        p.holding = null;
        p.holdTime = 0;
        p.stats.fixes++;
        emit("fixed", { team: team.id, room: station.room, playerId: p.id });
      }
    }

    if (!team.swapped && team.distance >= 50) {
      team.swapped = true;
      members(team).forEach((p, i) => {
        p.role = p.role === "gunner" ? "engineer" : "gunner";
        place(p, team, i);
      });
      emit("swap", { team: team.id });
    }
  }

  function tickLanding(team, dt) {
    const crew = members(team);
    if (team.landing === "vote") {
      if (team.stageTime >= cfg.voteSeconds || (crew.length && crew.every((p) => team.votes[p.id]))) {
        const counts = SITES.map((s) => crew.filter((p) => team.votes[p.id] === s).length);
        const best = Math.max(...counts);
        team.site = pick(SITES.filter((_, i) => counts[i] === best)); // ties, or no votes, at random
        team.landing = "brake";
        team.landingAt = team.stageTime;
        emit("site", { team: team.id, site: team.site });
      }
    } else if (team.landing === "brake") {
      const braked = crew.filter((p) => p.id in team.brakes);
      if (team.stageTime - team.landingAt >= cfg.brakeSeconds || (crew.length && braked.length === crew.length)) {
        const average = crew.length ? crew.reduce((sum, p) => sum + (team.brakes[p.id] ?? 0), 0) / crew.length : 0;
        const soft = average >= cfg.softLanding;
        team.landing = "touchdown";
        team.wait = soft ? 2 : 8; // a hard landing digs a crater and costs seconds
        emit("touchdown", { team: team.id, soft, accuracy: average });
      }
    } else {
      team.wait -= dt * boost(team);
      if (team.wait <= 0) setStage(team, "base");
    }
  }

  function tickBase(team) {
    for (const m of team.modules) {
      const carrier = m.carrier && players.get(m.carrier);
      if (carrier) Object.assign(m, { x: carrier.x, y: carrier.y - 20 });
    }
    if (team.modules.filter((m) => m.placed).length >= team.need) setStage(team, "done");
  }

  function progress(team) {
    const part = { launch: team.fuel / 100, flight: team.distance / 100, base: team.modules.filter((m) => m.placed).length / team.need };
    const landing = team.landing === "vote" ? 0.2 : team.landing === "brake" ? 0.6 : 0.9;
    return STAGES.indexOf(team.stage) + clamp(team.stage === "landing" ? landing : (part[team.stage] ?? 0), 0, 0.99);
  }

  function tick(dt) {
    if (phase !== "running") return;
    clock += dt;
    for (const team of teams) {
      if (team.stage === "done") continue;
      team.stageTime += dt;
      const late = team.stageTime >= cfg.caps[team.stage];
      if (team.stage === "draw" && late) setStage(team, "launch");
      else if (team.stage === "launch" && (team.fuel >= 100 || late)) {
        if (team.fuel < 100) team.hull = 70; // launched on the cap: the ship starts damaged
        setStage(team, "flight");
      } else if (team.stage === "flight") {
        tickFlight(team, dt);
        if (team.distance >= 100 || late) setStage(team, "landing");
      } else if (team.stage === "landing") {
        if (late) {
          team.site = team.site ?? pick(SITES);
          setStage(team, "base");
        } else tickLanding(team, dt);
      } else if (team.stage === "base") tickBase(team);
    }
    if (clock >= cfg.total || teams.every((t) => t.stage === "done")) {
      phase = "over";
      emit("over", { result: result() });
    }
  }

  function sabotage(p, team) {
    if (!p.mole || p.moleOff || clock - p.sabotageAt < cfg.sabotageCooldown) return;
    if (team.stage === "launch") team.fuel = Math.max(0, team.fuel - 15);
    else if (team.stage === "flight") startFault(team);
    else if (team.stage === "landing") team.shift = clock + 3; // phones show a false green zone until then
    else if (team.stage === "base") {
      const m = team.modules.filter((m) => m.placed).pop();
      if (!m) return;
      team.plots.find((plot) => plot.module === m.id).module = null;
      Object.assign(m, { placed: false, x: LANDER.x, y: LANDER.y - 90 });
    } else return;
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
      target.frozenUntil = clock + cfg.freezeSeconds;
      if (mole) mole.sabotageAt = -Infinity; // a wrong verdict recharges the mole at once
    }
    crew.forEach((c) => (c.suspect = null));
    emit("verdict", { team: team.id, playerId: target.id, right: target.mole });
  }

  /** One message from a phone. Unknown or out-of-turn messages are ignored. */
  function input(playerId, msg) {
    const p = players.get(playerId);
    const team = p && teamOf(p);
    if (!p || !team || phase !== "running" || !msg) return;
    if (msg.type === "suspect") return suspect(p, team, msg.playerId);
    if (frozen(p)) return;
    const { stage } = team;

    if (msg.type === "sabotage") sabotage(p, team);
    else if (msg.type === "shake" && stage === "launch") {
      if (clock - p.lastShake < 0.08) return; // at most ~12 counted shakes a second per phone
      p.lastShake = clock;
      const power = clamp(msg.power, 0, 1);
      p.stats.shakes += power;
      team.fuel = Math.min(100, team.fuel + ((power * 100) / (cfg.shakesToFill * members(team).length)) * boost(team));
    } else if (msg.type === "aim" && stage === "flight" && p.role === "gunner") {
      p.aim = { x: clamp(msg.x, 0, 1), y: clamp(msg.y, 0, 1) };
    } else if (msg.type === "fire" && stage === "flight" && p.role === "gunner") {
      if (clock - p.lastFire < 0.25) return;
      p.lastFire = clock;
      const near = team.asteroids
        .map((a) => ({ a, d: Math.hypot(a.x - p.aim.x, a.y - p.aim.y) }))
        .filter((h) => h.d <= cfg.hitRadius)
        .sort((h1, h2) => h1.d - h2.d)[0];
      if (!near) return;
      team.asteroids = team.asteroids.filter((a) => a !== near.a);
      p.stats.hits++;
      emit("hit", { team: team.id, asteroid: near.a.id, playerId: p.id });
    } else if (msg.type === "move" && (stage === "base" || (stage === "flight" && p.role === "engineer"))) {
      const to = { x: clamp(msg.x, 0, WORLD.width), y: clamp(msg.y, 0, WORLD.height) };
      const reach = speed(team) * Math.min(1, clock - p.lastMove) * 1.5 + 10; // slack for network jitter
      const ok = stage === "flight" && ship ? ship.isValidMove(p, to, reach) : Math.hypot(to.x - p.x, to.y - p.y) <= reach;
      if (!ok) return;
      p.lastMove = clock;
      Object.assign(p, to);
    } else if (msg.type === "hold" && stage === "flight" && p.role === "engineer") {
      p.holding = String(msg.targetId);
      p.holdTime = 0;
    } else if (msg.type === "hold" && stage === "base" && p.carrying === null) {
      const m = team.modules.find((m) => m.id === Number(msg.targetId));
      if (!m || m.placed || m.carrier || Math.hypot(m.x - p.x, m.y - p.y) > 50) return;
      m.carrier = p.id;
      p.carrying = m.id;
    } else if (msg.type === "release") {
      p.holding = null;
      if (stage !== "base" || p.carrying === null) return;
      const m = team.modules.find((m) => m.id === p.carrying);
      const plot = team.plots.find((plot) => plot.module === null && Math.hypot(plot.x - p.x, plot.y - p.y) <= 60);
      m.carrier = null;
      p.carrying = null;
      if (!plot) return; // dropped on the ground: anyone can pick it up again
      plot.module = m.id;
      Object.assign(m, { placed: true, x: plot.x, y: plot.y });
      p.stats.carried++;
      emit("placed", { team: team.id, module: m.id, playerId: p.id });
    } else if (msg.type === "vote" && stage === "landing" && team.landing === "vote" && SITES.includes(msg.siteId)) {
      team.votes[p.id] = msg.siteId;
    } else if (msg.type === "brake" && stage === "landing" && team.landing === "brake" && !(p.id in team.brakes)) {
      // The server reads the bar itself, so a phone cannot claim a perfect brake.
      const accuracy = 1 - Math.abs(barPosition(team.stageTime - team.landingAt, cfg.barPeriod) - 0.5) / 0.5;
      team.brakes[p.id] = accuracy;
      p.stats.brake = accuracy;
    }
  }

  /** An event from the cloud director (docs/PROTOCOL.md "Cloud messages"): extra asteroids per team, or a
   *  whole-room event for the pages to show. Only teams in flight get waves. Returns true if anything happened. */
  function directorEvent(ev) {
    if (phase !== "running" || !ev) return false;
    let applied = false;
    for (const team of teams) {
      const n = Math.min(6, Math.max(0, Math.floor(Number(ev.waves?.[team.id]) || 0))); // the queue is input: clamp it
      if (team.stage !== "flight" || !n) continue;
      for (let i = 0; i < n; i++) team.asteroids.push({ id: `a${nextId++}`, x: 0.1 + (0.8 * (i + random())) / n, y: 0 });
      emit("wave", { team: team.id, n });
      applied = true;
    }
    // shortcut: flare/silent are announced only; the phone check (face down / still) is not in the rules yet
    if (["flare", "silent"].includes(ev.room)) {
      emit("room", { kind: ev.room });
      applied = true;
    }
    return applied;
  }

  function leave(playerId) {
    const p = players.get(playerId);
    if (!p) return;
    p.connected = false;
    p.holding = null;
    const team = teamOf(p);
    const m = team?.modules.find((m) => m.carrier === p.id);
    if (m) m.carrier = null;
    p.carrying = null;
    if (phase === "lobby") players.delete(playerId);
  }

  /** Podium, moles and awards. Only sent when the game is over. */
  function result() {
    const order = [...teams].sort((a, b) => (a.finish ?? Infinity) - (b.finish ?? Infinity) || progress(b) - progress(a));
    const all = [...players.values()];
    const top = (key) => all.filter((p) => p.stats[key] > 0).sort((a, b) => b.stats[key] - a.stats[key])[0]?.id ?? null;
    return {
      podium: order.map((t, i) => ({ team: t.id, place: i + 1, finish: t.finish, progress: progress(t) })),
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
      teams: teams.map((t) => ({
        id: t.id, stage: t.stage, stageTime: t.stageTime, progress: progress(t), fuel: t.fuel, distance: t.distance,
        hull: t.hull, faults: [...t.faults], asteroids: t.asteroids, site: t.site, landing: t.landing,
        landingAt: t.landingAt, votes: SITES.map((s) => Object.values(t.votes).filter((v) => v === s).length),
        braked: Object.keys(t.brakes).length, shifted: t.shift > clock, modules: t.modules, plots: t.plots,
        need: t.need, finish: t.finish, boosted: t.boostUntil > clock,
      })),
      players: [...players.values()].map((p) => ({
        id: p.id, name: p.name, team: p.team, role: p.role, x: p.x, y: p.y, aim: p.aim, carrying: p.carrying,
        holding: p.holding, frozen: frozen(p), avatar: p.avatar, connected: p.connected, bot: p.bot,
      })),
    };
  }

  /** What one phone alone is told: crew or mole, and for whom. */
  const secret = (playerId) => {
    const p = players.get(playerId);
    return p && p.team ? { role: p.mole ? "mole" : "crew", forTeam: p.forTeam, off: p.moleOff } : null;
  };

  return {
    cfg, players, teams, join, leave, start, tick, input, snapshot, secret, result, directorEvent,
    drain: () => events.splice(0),
    get phase() { return phase; },
    get clock() { return clock; },
  };
}
