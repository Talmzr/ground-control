// Stage 1, Launch: everyone shakes; team fuel = average shake per player. Design: docs/GAME.md.
const clamp01 = (v) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));

export default {
  id: "launch",
  fields: () => ({ fuel: 0 }),
  view: (team) => ({ fuel: team.fuel }),
  progress: (team) => team.fuel / 100,

  tick(g, team, dt, late) {
    if (team.fuel < 100 && !late) return false;
    if (team.fuel < 100) team.hull = 70; // launched on the cap: the ship starts damaged
    return true;
  },

  input(g, p, team, msg) {
    if (msg.type !== "shake") return;
    if (g.clock - p.lastShake < 0.08) return; // at most ~12 counted shakes a second per phone
    p.lastShake = g.clock;
    const power = clamp01(msg.power);
    p.stats.shakes += power;
    p.stats.taps = (p.stats.taps ?? 0) + 1; // counted shakes, shown on the host page (finding lost taps)
    team.fuel = Math.min(100, team.fuel + ((power * 100) / (g.cfg.shakesToFill * g.members(team).length)) * g.boost(team));
  },

  sabotage(g, p, team) {
    team.fuel = Math.max(0, team.fuel - 15);
    return true;
  },
};
