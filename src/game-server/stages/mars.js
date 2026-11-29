// Stage 4, Mars base: build it and bring it to life. Design: docs/design/mars-tasks.md, art: public/mars-drafts.
// A. Carry each module from the lander to a plot (+5), then start it with a short task (+10).
// B. Drill ice (+2), Solar makes batteries; ice + battery to the Greenhouse (+5 each) grows food in 10 s;
//    food to the Habitat (+15, +5 more with the Antenna running); a running Garage makes the team 15% faster.
// The stage never ends by itself: teams keep scoring until the game ends. The first teams with every module
// running get the "base built" event (CONFIG.placePoints, no points now). Score: Mars points per player (game.js).
const KINDS = ["habitat", "solar", "greenhouse", "antenna", "garage"];
const ITEMS = ["ice", "battery", "food"];

const near = (a, b, r) => Math.hypot(a.x - b.x, a.y - b.y) <= r;
const padOf = (m) => ({ x: m.x + 62, y: m.y + 128 }); // public/mars-drafts/art/map.js
const running = (team, kind) => team.modules.some((m) => m.kind === kind && m.state === "running");
const moduleOf = (team, kind) => team.modules.find((m) => m.kind === kind);

/** What a player carries: a module, an item, or nothing. */
function carried(team, p) {
  if (!p.carrying) return null;
  return team.modules.find((m) => m.id === p.carrying) ?? team.items.find((i) => i.id === p.carrying) ?? null;
}

function speed(g, team) {
  const c = g.cfg.mars;
  return g.cfg.walkSpeed * (team.site === "plain" ? c.plainSpeed : 1) * (running(team, "garage") ? c.garageSpeed : 1);
}

function pay(g, p, team, points, what) {
  const paid = Math.round(points * g.boost(team));
  team.points += paid;
  p.stats.points += paid;
  g.emit("scored", { team: team.id, playerId: p.id, what, points: paid });
  return paid;
}

/** The task a player stands at: a placed module waiting to be started, or a free ice drill. */
function taskAt(g, team, p, room) {
  const c = g.cfg.mars;
  if (room === "drill") return team.drills.find((d) => !d.seat && near(d, p, c.reach)) ?? null;
  return team.modules.find((m) => m.kind === room && m.state === "placed" && !m.seat && near(m, p, c.reach)) ?? null;
}

function end(g, p, team, why, points = 0) {
  const spot = [...team.modules, ...team.drills].find((s) => s.seat?.playerId === p.id);
  if (spot) spot.seat = null;
  const room = p.task;
  p.task = null;
  if (room) g.tell(p.id, { type: "taskEnd", room, points, why });
}

function start(g, team, m, p) {
  m.state = "running";
  g.emit("running", { team: team.id, kind: m.kind, playerId: p?.id ?? null });
  if (m.kind === "solar") team.nextBattery = g.cfg.mars.batteryEvery;
  if (team.finish === null && team.modules.every((x) => x.state === "running")) {
    // Base built: every module runs. The team keeps playing; the order pays the placing points.
    team.finish = g.clock;
    const place = g.nextPlace("base");
    const points = g.cfg.placePoints[place - 1] ?? 0;
    team.points += points;
    g.emit("bonus", { team: team.id, stage: "base", place, points });
    g.emit("finished", { team: team.id, time: g.clock, place });
  }
}

export default {
  id: "base",
  fields: () => ({ modules: [], plots: [], need: 5, drills: [], items: [], greenhouse: { ice: false, battery: false, grow: null }, nextBattery: 0 }),
  view: (team) => ({
    need: team.need,
    plots: team.plots,
    modules: team.modules.map(({ id, kind, x, y, state, carrier, seat }) => ({ id, kind, x, y, state, carrier, busy: !!seat, placed: state === "placed" || state === "running" })),
    drills: team.drills.map(({ x, y, seat }) => ({ x, y, busy: !!seat })),
    items: team.items.map(({ id, kind, x, y, carrier }) => ({ id, kind, x, y, carrier })),
    greenhouse: { ice: team.greenhouse.ice, battery: team.greenhouse.battery, grow: team.greenhouse.grow },
    mars: true,
  }),
  measure: (team, g) => (team.points - (team.pointsIn.base ?? 0)) / Math.max(1, g.members(team).length), // Mars points per player
  progress: (team) => team.modules.filter((m) => m.state === "running").length / (team.need || 1),

  enter(g, team) {
    const c = g.cfg.mars;
    const lander = c.lander;
    team.need = team.site === "ice" ? 4 : 5;
    const plotY = c.plotY[team.site] ?? c.plotY.plain;
    team.plots = Array.from({ length: team.need }, (_, i) => ({ id: i, x: 160 + i * 160, y: plotY, module: null }));
    team.modules = KINDS.slice(0, team.need).map((kind, i) => ({
      id: `m${i}`, kind, x: lander.x - 180 + i * 90, y: lander.y - 90, state: "lander", carrier: null, seat: null, paid: { place: false, start: false },
    }));
    team.drills = (c.drills[team.site] ?? c.drills.plain).map(([x, y]) => ({ x, y, seat: null }));
    team.items = [];
    team.greenhouse = { ice: false, battery: false, grow: null };
    team.nextBattery = 0;
  },

  place(g, p, team, index) {
    const lander = g.cfg.mars.lander;
    p.x = lander.x - 120 + (index % 6) * 48;
    p.y = lander.y + 60 + Math.floor(index / 6) * 40;
    p.task = null;
  },

  tick(g, team, dt) {
    const c = g.cfg.mars;
    // Carried things follow their carrier.
    for (const thing of [...team.modules, ...team.items]) {
      const carrier = thing.carrier && g.players.get(thing.carrier);
      if (carrier) Object.assign(thing, { x: carrier.x, y: carrier.y - 20 });
    }
    // Solar makes a battery every few seconds, onto its pad, at most a few waiting.
    const solar = moduleOf(team, "solar");
    if (solar?.state === "running") {
      team.nextBattery -= dt;
      const waiting = team.items.filter((i) => i.kind === "battery" && !i.carrier && near(i, padOf(solar), 40)).length;
      if (team.nextBattery <= 0 && waiting < c.batteryMax) {
        team.nextBattery = c.batteryEvery;
        const pad = padOf(solar);
        team.items.push({ id: g.id("i"), kind: "battery", x: pad.x + (waiting ? 16 : -14), y: pad.y, carrier: null });
      }
    }
    // The greenhouse grows food once it has ice and a battery.
    const green = moduleOf(team, "greenhouse");
    const gh = team.greenhouse;
    if (gh.grow !== null) {
      gh.grow -= dt;
      if (gh.grow <= 0) {
        gh.grow = null;
        const pad = padOf(green);
        team.items.push({ id: g.id("i"), kind: "food", x: pad.x, y: pad.y, carrier: null });
        g.emit("grown", { team: team.id });
      }
    }
    // Tasks end when their player walks off, is frozen, drops out or takes too long.
    for (const p of g.members(team)) {
      if (!p.task) continue;
      const spot = [...team.modules, ...team.drills].find((s) => s.seat?.playerId === p.id);
      if (!spot) { p.task = null; continue; }
      if (!p.connected || g.frozen(p) || !near(spot, p, c.reach + 20)) end(g, p, team, "cancelled");
      else if (g.clock - spot.seat.since >= c.taskTimeout) end(g, p, team, "timeout");
    }
    return false; // Mars runs until the game ends
  },

  input(g, p, team, msg) {
    const c = g.cfg.mars;
    if (msg.type === "move") return g.walk(p, msg, speed(g, team), false);

    if (msg.type === "task") {
      const room = String(msg.room);
      const refuse = (why) => g.tell(p.id, { type: "task", room, ok: false, why });
      if (!c.tasks[room]) return;
      if (p.task || p.carrying) return refuse("holding");
      const spot = taskAt(g, team, p, room);
      if (!spot) return refuse(room === "drill" ? "busy" : "far");
      spot.seat = { playerId: p.id, since: g.clock };
      p.task = room;
      g.tell(p.id, { type: "task", room, ok: true, seed: Math.floor(g.random() * 1e9) });
      return g.emit("taskStart", { team: team.id, playerId: p.id, room });
    }
    if (msg.type === "taskCancel") return p.task && end(g, p, team, "cancelled");
    if (msg.type === "taskDone") {
      const room = String(msg.room);
      const spot = [...team.modules, ...team.drills].find((s) => s.seat?.playerId === p.id);
      if (p.task !== room || !spot || g.clock - spot.seat.since < c.tasks[room].minSeconds) return;
      let points = 0;
      if (room === "drill") {
        points = pay(g, p, team, c.tasks.drill.points, "drill");
        end(g, p, team, "done", points);
        const ice = { id: g.id("i"), kind: "ice", x: p.x, y: p.y - 20, carrier: p.id }; // straight into the player's hands
        team.items.push(ice);
        p.carrying = ice.id;
      } else {
        if (!spot.paid.start) points = pay(g, p, team, c.tasks[room].points, "start"); // a second start (after sabotage) pays nothing
        spot.paid.start = true;
        end(g, p, team, "done", points);
        start(g, team, spot, p);
      }
      p.stats.tasks++;
      return g.emit("taskDone", { team: team.id, playerId: p.id, room, points });
    }

    if (msg.type === "hold" && !p.carrying && !p.task) {
      // Lift a module from the lander or the ground, or an item from a pad or the ground.
      const id = String(msg.targetId);
      const thing = team.modules.find((m) => m.id === id && (m.state === "lander" || m.state === "ground")) ??
        team.items.find((i) => i.id === id);
      if (!thing || thing.carrier || !near(thing, p, c.reach)) return;
      thing.carrier = p.id;
      if (thing.state) thing.state = "carried";
      p.carrying = thing.id;
      return;
    }
    if (msg.type === "release" && p.carrying) {
      const thing = carried(team, p);
      p.carrying = null;
      if (!thing) return;
      thing.carrier = null;
      if (thing.kind && KINDS.includes(thing.kind)) {
        // A module: on a free plot it is placed (+5 the first time), elsewhere it lies on the ground.
        const plot = team.plots.find((pl) => pl.module === null && near(pl, p, c.reach));
        if (!plot) return void Object.assign(thing, { state: "ground", x: p.x, y: p.y });
        plot.module = thing.id;
        Object.assign(thing, { state: "placed", x: plot.x, y: plot.y });
        p.stats.carried++;
        const points = thing.paid.place ? 0 : pay(g, p, team, c.placePoints, "place");
        thing.paid.place = true;
        return g.emit("placed", { team: team.id, module: thing.id, kind: thing.kind, playerId: p.id, points });
      }
      // An item: delivered where it is wanted, otherwise put down.
      const green = moduleOf(team, "greenhouse");
      const home = moduleOf(team, "habitat");
      const gh = team.greenhouse;
      const wanted = (kind) => green?.state === "running" && gh.grow === null && !gh[kind] && near(green, p, c.reach);
      if ((thing.kind === "ice" || thing.kind === "battery") && wanted(thing.kind)) {
        gh[thing.kind] = true;
        team.items = team.items.filter((i) => i !== thing);
        const points = pay(g, p, team, c.deliverPoints, thing.kind);
        if (gh.ice && gh.battery) Object.assign(gh, { ice: false, battery: false, grow: c.growSeconds });
        return g.emit("delivered", { team: team.id, playerId: p.id, kind: thing.kind, points });
      }
      if (thing.kind === "food" && home?.state === "running" && near(home, p, c.reach)) {
        team.items = team.items.filter((i) => i !== thing);
        const points = pay(g, p, team, c.foodPoints + (running(team, "antenna") ? c.antennaBonus : 0), "food");
        return g.emit("delivered", { team: team.id, playerId: p.id, kind: "food", points });
      }
      Object.assign(thing, { x: p.x, y: p.y });
    }
  },

  /** Loose bolts: the running module nearest the mole stops and must be started again (no points the second time). */
  sabotage(g, p, team) {
    const m = team.modules.filter((m) => m.state === "running").sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    if (!m) return false;
    m.state = "placed";
    g.emit("bolts", { team: team.id, kind: m.kind });
    return true;
  },

  /** A player who drops out lets go of what they carry and leaves any task. */
  leave(g, p, team) {
    const thing = carried(team, p);
    if (thing) {
      thing.carrier = null;
      if (thing.state === "carried") thing.state = "ground";
    }
    p.carrying = null;
    if (p.task) end(g, p, team, "cancelled");
  },
};

export { KINDS, ITEMS, padOf };
