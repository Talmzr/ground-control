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
      if (!memory.has(p.id)) memory.set(p.id, { path: null, room: null, brakeAfter: 1 + random() * 4 });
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
      else if (team.stage === "landing" && team.landing === "vote") {
        if (random() < 0.3) game.input(p.id, { type: "vote", siteId: SITES[Math.floor(random() * SITES.length)] });
      } else if (team.stage === "landing" && team.landing === "brake") {
        const t = team.stageTime - team.landingAt;
        if (t > m.brakeAfter && Math.abs(barPosition(t, game.cfg.barPeriod) - 0.5) < 0.3) game.input(p.id, { type: "brake" });
      } else if (team.stage === "base") builder(p, team, dt);
    }
  }

  return { step, path };
}
