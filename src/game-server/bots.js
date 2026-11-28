// Bot players: they shake, shoot, walk, fix, vote, brake and carry, roughly like a person would.
// Used for testing, for the load test, and to fill a small team.
import { barPosition, SITES } from "./game.js";

const GRID = 12; // world units between path nodes; one step is always a legal straight move

export function createBots(game, ship, random = Math.random) {
  const memory = new Map(); // per bot: path being walked, brake delay
  const links = new Map(); // walkable neighbours of each grid node, worked out on first use

  const key = (x, y) => `${x},${y}`;
  function neighbours(x, y) {
    const k = key(x, y);
    if (!links.has(k)) {
      links.set(k, [[GRID, 0], [-GRID, 0], [0, GRID], [0, -GRID]]
        .map(([dx, dy]) => ({ x: x + dx, y: y + dy }))
        .filter((to) => ship.isValidMove({ x, y }, to, GRID + 1)));
    }
    return links.get(k);
  }

  /** Shortest walk from a position to the first node where `goal(x, y)` is true. */
  function path(from, goal) {
    const sx = Math.round(from.x / GRID) * GRID;
    const sy = Math.round(from.y / GRID) * GRID;
    const starts = [[0, 0], [GRID, 0], [-GRID, 0], [0, GRID], [0, -GRID]]
      .map(([dx, dy]) => ({ x: sx + dx, y: sy + dy }))
      .filter((n) => ship.isValidMove(from, n, GRID * 2));
    const cameFrom = new Map(starts.map((n) => [key(n.x, n.y), null]));
    const queue = [...starts];
    for (let i = 0; i < queue.length; i++) {
      const node = queue[i];
      if (goal(node.x, node.y)) {
        const steps = [];
        for (let n = node; n; n = cameFrom.get(key(n.x, n.y))) steps.unshift(n);
        return steps;
      }
      for (const next of neighbours(node.x, node.y)) {
        if (cameFrom.has(key(next.x, next.y))) continue;
        cameFrom.set(key(next.x, next.y), node);
        queue.push(next);
      }
    }
    return null;
  }

  function walkTowards(p, target, speed, dt) {
    const d = Math.hypot(target.x - p.x, target.y - p.y);
    const step = Math.min(d, speed * dt);
    if (d > 0.01) game.input(p.id, { type: "move", x: p.x + ((target.x - p.x) / d) * step, y: p.y + ((target.y - p.y) / d) * step });
    return d - step;
  }

  function engineer(p, team, m) {
    if (m.path && !team.faults.has(m.room)) m.path = null; // someone else fixed it
    if (!m.path) {
      if (!team.faults.size || !ship) return;
      m.room = [...team.faults][Math.floor(random() * team.faults.size)];
      m.path = path(p, (x, y) => ship.stationAt(x, y)?.room === m.room);
      if (p.holding) game.input(p.id, { type: "release" });
      if (!m.path) return;
    }
    if (m.path.length) {
      game.input(p.id, { type: "move", ...m.path[0] });
      if (p.x === m.path[0].x && p.y === m.path[0].y) m.path.shift();
    } else if (!p.holding) game.input(p.id, { type: "hold", targetId: `${m.room}-station` });
  }

  /** Voyage: walk to a free station (worth more and nearer is better), do its task for 5-10 s, finish 85% of the time.
   *  About a third of the bots go and repair a broken room first. */
  function voyager(p, team, m) {
    const tasks = game.cfg.voyage.tasks;
    const gunSeat = (k) => !team.seats[`commons#${k}`] && !(team.cooling[`commons#${k}`] > 0);
    const free = (room) => !team.broken.has(room) && (room === "commons" ? gunSeat(0) || gunSeat(1) : !team.seats[room] && !(team.cooling[room] > 0));
    if (p.task === "commons") {
      const target = [...team.rocks].sort((a, b) => b.y - a.y)[0];
      if (!target) return;
      game.input(p.id, { type: "aim", x: target.x + (random() - 0.5) * 0.1, y: target.y + (random() - 0.5) * 0.1 });
      if (random() < 0.4) game.input(p.id, { type: "fire" });
      return;
    }
    if (p.task) {
      if (game.clock >= m.doneAt) game.input(p.id, random() < 0.85 ? { type: "taskDone", room: p.task } : { type: "taskCancel" });
      return;
    }
    if (p.holding) return; // repairing: the server lets go once the room works again
    if (m.goal && !(m.repair ? team.broken.has(m.goal) : free(m.goal))) m.goal = m.path = null; // someone else got there first
    if (!m.goal && m.fixer && team.broken.size) {
      m.goal = [...team.broken][0];
      m.repair = true;
      m.path = path(p, (x, y) => ship.stationAt(x, y)?.room === m.goal);
      if (!m.path) m.goal = null;
    }
    if (!m.goal) {
      m.repair = false;
      const worth = (room) => (room === "commons" ? 10 : tasks[room].points);
      const best = ship.data.stations
        .filter((s) => free(s.room))
        .map((s) => ({ s, score: (worth(s.room) / (1 + Math.hypot(s.x - p.x, s.y - p.y) / 300)) * (0.5 + random()) }))
        .sort((a, b) => b.score - a.score)[0];
      if (!best) return;
      m.goal = best.s.room;
      m.path = path(p, (x, y) => ship.stationAt(x, y)?.room === m.goal);
      if (!m.path) return void (m.goal = null);
    }
    if (m.path.length) {
      game.input(p.id, { type: "move", ...m.path[0] });
      if (p.x === m.path[0].x && p.y === m.path[0].y) m.path.shift();
      return;
    }
    if (m.repair) {
      game.input(p.id, { type: "hold", targetId: `${m.goal}-station` });
      return void (m.goal = m.path = null);
    }
    game.input(p.id, { type: "task", room: m.goal });
    if (p.task === m.goal) m.doneAt = game.clock + Math.max(tasks[m.goal].minSeconds + 0.2, 5 + random() * 5);
    m.goal = m.path = null;
  }

  /** Mars: finish what is in hand, then start placed modules, then fetch modules, then keep the supply chain going. */
  function marsBot(p, team, m, dt) {
    const c = game.cfg.mars;
    const speed = game.cfg.walkSpeed * (team.site === "plain" ? c.plainSpeed : 1);
    const go = (to) => walkTowards(p, to, speed, dt) < c.reach - 10;
    const byKind = (kind) => team.modules.find((x) => x.kind === kind);
    const runs = (kind) => byKind(kind)?.state === "running";
    const nearest = (list) => list.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    if (p.task) {
      if (game.clock >= m.doneAt) game.input(p.id, random() < 0.9 ? { type: "taskDone", room: p.task } : { type: "taskCancel" });
      return;
    }
    const held = p.carrying && (team.modules.find((x) => x.id === p.carrying) ?? team.items.find((x) => x.id === p.carrying));
    if (held) {
      let to = null;
      if (held.state) to = nearest(team.plots.filter((pl) => pl.module === null));
      else if (held.kind === "food") to = runs("habitat") ? byKind("habitat") : null;
      else to = runs("greenhouse") && !team.greenhouse[held.kind] && team.greenhouse.grow === null ? byKind("greenhouse") : null;
      if (!to || go(to)) game.input(p.id, { type: "release" });
      return;
    }
    const startTask = (room, spot) => {
      if (!go(spot)) return true;
      game.input(p.id, { type: "task", room });
      if (p.task === room) m.doneAt = game.clock + Math.max(c.tasks[room].minSeconds + 0.2, 5 + random() * 3);
      return true;
    };
    const waiting = nearest(team.modules.filter((x) => x.state === "placed" && !x.seat));
    if (waiting && random() < 0.7) return startTask(waiting.kind, waiting);
    const loose = nearest(team.modules.filter((x) => (x.state === "lander" || x.state === "ground") && !x.carrier));
    if (loose) return go(loose) && game.input(p.id, { type: "hold", targetId: loose.id });
    const gh = team.greenhouse;
    const want = (kind) => runs("greenhouse") && !gh[kind] && gh.grow === null && !team.items.some((i) => i.kind === kind && i.carrier);
    const item = nearest(team.items.filter((i) => !i.carrier && (i.kind === "food" ? runs("habitat") : want(i.kind))));
    if (item) return go(item) && game.input(p.id, { type: "hold", targetId: item.id });
    const drill = nearest(team.drills.filter((d) => !d.seat));
    if (drill && want("ice")) return startTask("drill", drill);
  }

  function builder(p, team, dt) {
    const speed = game.cfg.walkSpeed * (team.site === "plain" ? 1.4 : 1);
    const near = (list) => list.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    if (p.carrying === null) {
      const m = near(team.modules.filter((m) => !m.placed && !m.carrier));
      if (m && walkTowards(p, m, speed, dt) < 30) game.input(p.id, { type: "hold", targetId: m.id });
    } else {
      const plot = near(team.plots.filter((plot) => plot.module === null));
      if (plot && walkTowards(p, plot, speed, dt) < 30) game.input(p.id, { type: "release" });
    }
  }

  /** Call once per server tick. */
  function step(dt) {
    if (game.phase !== "running") return;
    for (const p of game.players.values()) {
      if (!p.bot) continue;
      const team = game.teams.find((t) => t.id === p.team);
      if (!team) continue;
      if (!memory.has(p.id)) memory.set(p.id, { path: null, room: null, brakeAfter: 1 + random() * 4, fixer: random() < 0.3 });
      const m = memory.get(p.id);
      if (p.mole && random() < 0.1 * dt) game.input(p.id, { type: "sabotage" });

      if (team.stage === "launch") {
        if (random() < 0.35) game.input(p.id, { type: "shake", power: 0.5 + random() * 0.5 });
      } else if (team.stage === "flight" && p.role === "gunner") {
        const target = [...team.asteroids].sort((a, b) => b.y - a.y)[0];
        if (!target) continue;
        game.input(p.id, { type: "aim", x: target.x + (random() - 0.5) * 0.1, y: target.y + (random() - 0.5) * 0.1 });
        if (random() < 0.4) game.input(p.id, { type: "fire" });
      } else if (team.stage === "flight") engineer(p, team, m);
      else if (team.stage === "voyage" && ship) voyager(p, team, m);
      else if (team.stage === "landing" && team.landing === "vote") {
        if (random() < 0.3) game.input(p.id, { type: "vote", siteId: SITES[Math.floor(random() * SITES.length)] });
      } else if (team.stage === "landing" && team.landing === "brake") {
        const t = team.stageTime - team.landingAt;
        if (t > m.brakeAfter && Math.abs(barPosition(t, game.cfg.barPeriod) - 0.5) < 0.3) game.input(p.id, { type: "brake" });
      } else if (team.stage === "base") (team.greenhouse ? marsBot(p, team, m, dt) : builder(p, team, dt));
    }
  }

  return { step, path };
}
