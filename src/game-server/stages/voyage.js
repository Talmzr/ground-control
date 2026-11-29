// Stage 2, Voyage: everyone walks the team's ship and does tasks at the 13 stations, collecting points.
// No target and no ceiling: the team stays the full cap. A finished task cools down, then pays again.
// The gun console (Commons) is the asteroid shooting, with two seats. Design: docs/VOYAGE-IMPLEMENTATION.md.
// A mole's sabotage or the director breaks a room; any teammate repairs it by holding 2 s at its station.
// Sick Bay unfreezes the team, Watch Room gives a private clue, Lookout slows the rocks (3.6-3.9).
const clamp01 = (v) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));
const GUN = "commons";
const GUN_SEATS = [`${GUN}#0`, `${GUN}#1`];

const task = (g, room) => g.cfg.voyage.tasks[room];
const has = (g, room) => Object.hasOwn(g.cfg.voyage.tasks, room);
const spots = (g, team) => g.members(team).filter((c) => c.connected).map((c) => ({ id: c.id, x: c.x, y: c.y }));
const gunners = (team) => GUN_SEATS.filter((k) => team.seats[k]).length;

/** Free a player's seat and tell their phone why the task ended. Starts the cooldown only when it was done. */
function end(g, p, team, why, points = 0) {
  const key = p.seat;
  if (key && team.seats[key]?.playerId === p.id) {
    delete team.seats[key];
    if (why === "done" && task(g, p.task).cooldown > 0) team.cooling[key] = task(g, p.task).cooldown;
  }
  const room = p.task;
  p.task = null;
  p.seat = null;
  if (!gunners(team)) team.rocks = []; // rocks only exist while someone sits at the gun
  if (room) g.tell(p.id, { type: "taskEnd", room, points, why });
}

/** A room breaks: its task (both gun seats) is cancelled and nobody can take it until a teammate repairs it. */
function breakRoom(g, team, room) {
  team.broken.add(room);
  for (const p of g.members(team)) if (p.task === room) end(g, p, team, "broke");
  g.emit("broke", { team: team.id, room });
}

/** Watch Room: four rooms (the one a mole last broke and three others) and who stood in each at that moment. */
function clue(g, team) {
  const last = team.lastSabotage;
  const where = last?.where ?? spots(g, team); // no sabotage yet: where everyone is now
  const roomOf = (w) => g.ship?.roomAt(w.x, w.y) ?? null;
  const occupied = g.shuffled([...new Set(where.map(roomOf))].filter((r) => r && r !== last?.room));
  const empty = g.shuffled(Object.keys(g.cfg.voyage.tasks).filter((r) => r !== last?.room && !occupied.includes(r)));
  const rooms = [...(last ? [last.room] : []), ...[...occupied, ...empty].slice(0, last ? 3 : 4)];
  return { type: "clue", room: last?.room ?? null, feeds: g.shuffled(rooms).map((room) => ({ room, players: where.filter((w) => roomOf(w) === room) })) };
}

function take(g, p, team, room) {
  const refuse = (why) => g.tell(p.id, { type: "task", room, ok: false, why });
  if (!task(g, room)) return;
  if (g.frozen(p)) return refuse("frozen");
  if (p.task) return refuse("holding");
  if (g.ship && g.ship.stationAt(p.x, p.y)?.room !== room) return refuse("far");
  if (team.broken.has(room)) return refuse("broken");
  let key = room;
  if (room === GUN) {
    key = GUN_SEATS.find((k) => !team.seats[k] && !(team.cooling[k] > 0));
    if (!key) return refuse(GUN_SEATS.some((k) => !team.seats[k]) ? "cooling" : "busy");
  } else if (team.seats[key]) return refuse("busy");
  else if (team.cooling[key] > 0) return refuse("cooling");
  team.seats[key] = { playerId: p.id, since: g.clock, hits: 0, points: 0 };
  p.task = room;
  p.seat = key;
  if (room === GUN && team.nextRock <= 0) team.nextRock = 0.5;
  if (room === "watch-room") g.tell(p.id, clue(g, team)); // before "task ok", so the screen opens with it
  g.tell(p.id, { type: "task", room, ok: true, seed: Math.floor(g.random() * 1e9) });
  g.emit("taskStart", { team: team.id, playerId: p.id, room });
}

function done(g, p, team, room) {
  const t = task(g, room);
  if (!t || room === GUN || p.task !== room) return;
  if (g.clock - team.seats[p.seat].since < t.minSeconds) return; // too fast to have played it
  const points = Math.round(t.points * g.boost(team));
  team.points += points;
  p.stats.tasks++;
  p.stats.points += points;
  team.doneRooms.add(room);
  g.emit("taskDone", { team: team.id, playerId: p.id, room, points });
  end(g, p, team, "done", points);
  if (room === "sick-bay") for (const c of g.members(team)) c.frozenUntil = 0;
  if (room === "lookout") team.slowUntil = g.clock + g.cfg.voyage.lookoutSeconds;
}

export default {
  id: "voyage",
  fields: () => ({ seats: {}, cooling: {}, rocks: [], nextRock: 0, broken: new Set(), lastSabotage: null, slowUntil: 0 }), // team.points is the game's (game.js)
  view: (team, g) => {
    const stations = {};
    for (const [key, seat] of Object.entries(team.seats)) {
      const room = key.split("#")[0];
      stations[room] = stations[room] ?? {};
      stations[room].taken = (stations[room].taken ?? 0) + (seat ? 1 : 0);
    }
    for (const [key, left] of Object.entries(team.cooling)) {
      const room = key.split("#")[0];
      stations[room] = stations[room] ?? {};
      const s = Math.round(left * 10) / 10;
      if (room === GUN) (stations[room].cooling = stations[room].cooling ?? []).push(s);
      else stations[room].cooling = s;
    }
    for (const room of team.broken) (stations[room] = stations[room] ?? {}).broken = true;
    for (const room of team.doneRooms ?? []) (stations[room] = stations[room] ?? {}).done = true;
    return { voyage: { points: team.points, stations, rocks: team.rocks, done: team.doneRooms?.size ?? 0, tasks: Object.keys(g.cfg.voyage.tasks).length } };
  },
  progress: (team, g) => (team.doneRooms?.size ?? 0) / Object.keys(g?.cfg.voyage.tasks ?? { a: 0 }).length,
  freezeSeconds: (g) => g.cfg.voyage.freezeSeconds, // a wrong verdict, while in the voyage

  enter(g, team, crew) {
    Object.assign(team, { seats: {}, cooling: {}, rocks: [], nextRock: 0, broken: new Set(), lastSabotage: null, slowUntil: 0, doneRooms: new Set(), streak: null }); // points carry on
    for (const p of crew) Object.assign(p, { task: null, seat: null });
  },

  place(g, p, team, index) {
    if (p.task) end(g, p, team, "cancelled");
    if (g.ship) Object.assign(p, g.ship.spawnPoint(index));
  },

  tick(g, team, dt, late) {
    const { cfg } = g;
    for (const key of Object.keys(team.cooling)) {
      team.cooling[key] -= dt;
      if (team.cooling[key] <= 0) {
        delete team.cooling[key];
        g.emit("ready", { team: team.id, room: key.split("#")[0] });
      }
    }

    // A task ends by itself when its player walks off, is frozen, disconnects or takes too long.
    for (const p of g.members(team)) {
      if (!p.task) continue;
      const seat = team.seats[p.seat];
      if (!seat) { p.task = null; p.seat = null; continue; }
      if (!p.connected || g.frozen(p) || (g.ship && g.ship.stationAt(p.x, p.y)?.room !== p.task)) end(g, p, team, "cancelled");
      else if (p.task === GUN && g.clock - seat.since >= cfg.voyage.gunTurn) {
        p.stats.tasks++;
        team.doneRooms.add(GUN);
        g.emit("taskDone", { team: team.id, playerId: p.id, room: GUN, points: seat.points });
        end(g, p, team, "done", seat.points);
      }
      else if (p.task !== GUN && g.clock - seat.since >= cfg.voyage.taskTimeout) end(g, p, team, "timeout");
    }

    // Repairs: hold 2 s at a broken room's station. No points; a running cooldown carries on.
    for (const p of g.members(team)) {
      if (!p.holding || g.frozen(p)) continue;
      const station = g.ship ? g.ship.stationAt(p.x, p.y) : { id: p.holding, room: p.holding.replace("-station", "") };
      if (!station || station.id !== p.holding || !team.broken.has(station.room)) {
        p.holdTime = 0;
        continue;
      }
      p.holdTime += dt;
      if (p.holdTime < cfg.fixSeconds) continue;
      team.broken.delete(station.room);
      for (const c of g.members(team)) if (c.holding === station.id) Object.assign(c, { holding: null, holdTime: 0 });
      p.stats.fixes++;
      g.emit("repaired", { team: team.id, room: station.room, playerId: p.id });
    }

    // The gun console: rocks fall only while someone sits there.
    if (gunners(team)) {
      team.nextRock -= dt;
      if (team.nextRock <= 0) {
        team.nextRock = cfg.asteroidEvery;
        team.rocks.push({ id: g.id("a"), x: 0.1 + g.random() * 0.8, y: 0 });
      }
      const slow = team.slowUntil > g.clock ? cfg.voyage.lookoutSlow : 1; // Lookout spotted them early
      for (const a of team.rocks) a.y += (dt / cfg.asteroidFall) * slow;
      for (const a of team.rocks.filter((a) => a.y >= 1)) {
        team.points = Math.max(0, team.points - cfg.voyage.missPoints);
        g.emit("impact", { team: team.id, asteroid: a.id });
      }
      team.rocks = team.rocks.filter((a) => a.y < 1);
    }

    const over = late; // Tal, 29 Nov: the voyage always runs the full cap, so teams keep collecting points (no early landing)
    if (over) for (const p of g.members(team)) if (p.task) end(g, p, team, "stageOver");
    return over;
  },

  input(g, p, team, msg) {
    if (msg.type === "move") return g.walk(p, msg, g.cfg.walkSpeed, true);
    if (msg.type === "task") return take(g, p, team, String(msg.room));
    if (msg.type === "taskDone") return done(g, p, team, String(msg.room));
    if (msg.type === "taskCancel" && p.task) return end(g, p, team, "cancelled");
    if (msg.type === "hold") return void Object.assign(p, { holding: String(msg.targetId), holdTime: 0 });
    if (p.task !== GUN) return;
    if (msg.type === "aim") p.aim = { x: clamp01(msg.x), y: clamp01(msg.y) };
    else if (msg.type === "fire") {
      if (g.clock - p.lastFire < 0.25) return;
      p.lastFire = g.clock;
      const near = team.rocks
        .map((a) => ({ a, d: Math.hypot(a.x - p.aim.x, a.y - p.aim.y) }))
        .filter((h) => h.d <= g.cfg.hitRadius)
        .sort((h1, h2) => h1.d - h2.d)[0];
      if (!near) return;
      team.rocks = team.rocks.filter((a) => a !== near.a);
      // The same player's hits in a row, across turns; a teammate's hit starts a new run.
      team.streak = team.streak?.playerId === p.id ? { playerId: p.id, n: team.streak.n + 1 } : { playerId: p.id, n: 1 };
      const half = team.streak.n >= g.cfg.voyage.streakHalf ? 0.5 : 1;
      const points = Math.round(g.cfg.voyage.hitPoints * half * g.boost(team));
      team.points += points;
      team.seats[p.seat].hits++;
      team.seats[p.seat].points += points;
      p.stats.hits++;
      p.stats.points += points;
      g.emit("hit", { team: team.id, asteroid: near.a.id, playerId: p.id });
    }
  },

  /** Breaks the room the mole stands in. In a corridor, or a room already broken, nothing (the recharge is kept). */
  sabotage(g, p, team) {
    const room = g.ship?.roomAt(p.x, p.y);
    if (!room || !has(g, room) || team.broken.has(room)) return false;
    team.lastSabotage = { room, where: spots(g, team) }; // for the Watch Room
    breakRoom(g, team, room);
    return true;
  },

  /** The cloud director picks rooms to break. The queue is input: unknown rooms and the gun are ignored,
   *  one break per team per event, never above maxBroken. It looks exactly like a mole's sabotage on every screen. */
  director(g, team, ev) {
    const list = ev.breaks?.[team.id];
    if (!Array.isArray(list) || team.broken.size >= g.cfg.voyage.maxBroken) return false;
    const room = list.map(String).find((r) => r !== GUN && has(g, r) && !team.broken.has(r));
    if (!room) return false;
    breakRoom(g, team, room);
    g.emit("sabotaged", { team: team.id, stage: team.stage }); // as game.js sabotage() sends for a mole
    return true;
  },

  leave(g, p, team) {
    if (p.task) end(g, p, team, "cancelled");
  },
};
