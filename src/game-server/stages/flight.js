// Stage 2, Flight: gunners shoot asteroids, engineers walk the ship and fix the rooms that were hit;
// the roles swap at half way. A damaged ship flies slower. Design: docs/GAME.md.
const clamp01 = (v) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));

function startFault(g, team) {
  const rooms = (g.ship ? g.ship.data.rooms.map((r) => r.id) : ["room-1", "room-2", "room-3"]).filter(
    (r) => !team.faults.has(r),
  );
  if (!rooms.length) return null;
  const room = g.pick(rooms);
  team.faults.add(room);
  g.emit("fault", { team: team.id, room });
  return room;
}

export default {
  id: "flight",
  fields: () => ({ hull: 100, distance: 0, faults: new Set(), asteroids: [], nextAsteroid: 0, swapped: false }),
  view: (team) => ({ hull: team.hull, distance: team.distance, faults: [...team.faults], asteroids: team.asteroids }),
  progress: (team) => team.distance / 100,

  enter(g, team, crew) {
    g.shuffled(crew).forEach((p, i) => (p.role = i % 2 ? "engineer" : "gunner"));
    team.asteroids = [];
    team.nextAsteroid = 1;
  },

  place(g, p, team, index) {
    p.role = p.role ?? (index % 2 ? "engineer" : "gunner");
    if (g.ship) Object.assign(p, g.ship.spawnPoint(index));
  },

  tick(g, team, dt, late) {
    const { cfg } = g;
    team.distance += (100 / cfg.flightSeconds) * (0.3 + (0.7 * team.hull) / 100) * g.boost(team) * dt;
    team.nextAsteroid -= dt;
    if (team.nextAsteroid <= 0) {
      team.nextAsteroid = cfg.asteroidEvery;
      team.asteroids.push({ id: g.id("a"), x: 0.1 + g.random() * 0.8, y: 0 });
    }
    for (const a of team.asteroids) a.y += dt / cfg.asteroidFall;
    for (const a of team.asteroids.filter((a) => a.y >= 1)) {
      team.hull = Math.max(20, team.hull - 8);
      g.emit("impact", { team: team.id, asteroid: a.id });
      startFault(g, team);
    }
    team.asteroids = team.asteroids.filter((a) => a.y < 1);
    team.hull = Math.max(20, team.hull - 1.5 * team.faults.size * dt); // open faults keep draining the hull

    for (const p of g.members(team)) {
      if (p.role !== "engineer" || !p.holding || g.frozen(p)) continue;
      const station = g.ship ? g.ship.stationAt(p.x, p.y) : { id: p.holding, room: p.holding.replace("-station", "") };
      if (!station || station.id !== p.holding || !team.faults.has(station.room)) {
        p.holdTime = 0;
        continue;
      }
      p.holdTime += dt * g.boost(team);
      if (p.holdTime >= cfg.fixSeconds) {
        team.faults.delete(station.room);
        team.hull = Math.min(100, team.hull + 6);
        p.holding = null;
        p.holdTime = 0;
        p.stats.fixes++;
        g.emit("fixed", { team: team.id, room: station.room, playerId: p.id });
      }
    }

    if (!team.swapped && team.distance >= 50) {
      team.swapped = true;
      g.members(team).forEach((p, i) => {
        p.role = p.role === "gunner" ? "engineer" : "gunner";
        g.place(p, team, i);
      });
      g.emit("swap", { team: team.id });
    }
    return team.distance >= 100 || late;
  },

  input(g, p, team, msg) {
    if (p.role === "gunner" && msg.type === "aim") p.aim = { x: clamp01(msg.x), y: clamp01(msg.y) };
    else if (p.role === "gunner" && msg.type === "fire") {
      if (g.clock - p.lastFire < 0.25) return;
      p.lastFire = g.clock;
      const near = team.asteroids
        .map((a) => ({ a, d: Math.hypot(a.x - p.aim.x, a.y - p.aim.y) }))
        .filter((h) => h.d <= g.cfg.hitRadius)
        .sort((h1, h2) => h1.d - h2.d)[0];
      if (!near) return;
      team.asteroids = team.asteroids.filter((a) => a !== near.a);
      p.stats.hits++;
      g.emit("hit", { team: team.id, asteroid: near.a.id, playerId: p.id });
    } else if (p.role === "engineer" && msg.type === "move") g.walk(p, msg, g.cfg.walkSpeed, true);
    else if (p.role === "engineer" && msg.type === "hold") {
      p.holding = String(msg.targetId);
      p.holdTime = 0;
    }
  },

  sabotage(g, p, team) {
    startFault(g, team);
    return true;
  },

  /** A wave from the cloud director: n extra asteroids. The queue is input, so n is clamped. */
  director(g, team, ev) {
    const n = Math.min(6, Math.max(0, Math.floor(Number(ev.waves?.[team.id]) || 0)));
    if (!n) return false;
    for (let i = 0; i < n; i++) team.asteroids.push({ id: g.id("a"), x: 0.1 + (0.8 * (i + g.random())) / n, y: 0 });
    g.emit("wave", { team: team.id, n });
    return true;
  },
};
