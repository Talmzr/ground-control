// Stage 4, Base: carry the modules from the lander to the plots; the last one placed finishes the race.
// The landing site changes it: ice = one module fewer, plain = walk faster, ridge = shorter walk.
const LANDER = { x: 480, y: 1400 };

export default {
  id: "base",
  fields: () => ({ modules: [], plots: [], need: 5 }),
  view: (team) => ({ modules: team.modules, plots: team.plots, need: team.need }),
  progress: (team) => team.modules.filter((m) => m.placed).length / team.need,

  enter(g, team) {
    team.need = team.site === "ice" ? 4 : 5;
    const plotY = team.site === "ridge" ? 900 : 320; // the ridge puts the lander closer to the plots
    team.plots = Array.from({ length: team.need }, (_, i) => ({ id: i, x: 160 + i * 160, y: plotY, module: null }));
    team.modules = ["habitat", "solar", "greenhouse", "antenna", "garage"].slice(0, team.need).map((kind, i) => ({
      id: i, kind, x: LANDER.x - 180 + i * 90, y: LANDER.y - 90, carrier: null, placed: false,
    }));
  },

  place(g, p, team, index) {
    p.x = LANDER.x - 120 + (index % 6) * 48;
    p.y = LANDER.y + 60 + Math.floor(index / 6) * 40;
  },

  tick(g, team) {
    for (const m of team.modules) {
      const carrier = m.carrier && g.players.get(m.carrier);
      if (carrier) Object.assign(m, { x: carrier.x, y: carrier.y - 20 });
    }
    return team.modules.filter((m) => m.placed).length >= team.need;
  },

  input(g, p, team, msg) {
    if (msg.type === "move") g.walk(p, msg, g.cfg.walkSpeed * (team.site === "plain" ? 1.4 : 1), false);
    else if (msg.type === "hold" && p.carrying === null) {
      const m = team.modules.find((m) => m.id === Number(msg.targetId));
      if (!m || m.placed || m.carrier || Math.hypot(m.x - p.x, m.y - p.y) > 50) return;
      m.carrier = p.id;
      p.carrying = m.id;
    } else if (msg.type === "release" && p.carrying !== null) {
      const m = team.modules.find((m) => m.id === p.carrying);
      const plot = team.plots.find((plot) => plot.module === null && Math.hypot(plot.x - p.x, plot.y - p.y) <= 60);
      m.carrier = null;
      p.carrying = null;
      if (!plot) return; // dropped on the ground: anyone can pick it up again
      plot.module = m.id;
      Object.assign(m, { placed: true, x: plot.x, y: plot.y });
      p.stats.carried++;
      g.emit("placed", { team: team.id, module: m.id, playerId: p.id });
    }
  },

  sabotage(g, p, team) {
    const m = team.modules.filter((m) => m.placed).pop();
    if (!m) return false;
    team.plots.find((plot) => plot.module === m.id).module = null;
    Object.assign(m, { placed: false, x: LANDER.x, y: LANDER.y - 90 });
    return true;
  },

  /** A player who drops out lets go of what they carry. */
  leave(g, p, team) {
    const m = team.modules.find((m) => m.carrier === p.id);
    if (m) m.carrier = null;
  },
};
