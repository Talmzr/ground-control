// Stage 1, Launch: everyone shakes; the tank needs CONFIG.shakesToFill shakes per player, so each player shakes
// about the same in any team size. Points (CONFIG.launchPoints, Tal 29 Nov): 1st full tank 50, 2nd 40, 3rd 30;
// tanks never filled rank after the full ones, fullest first.
// Every team lifts off when the cap runs out, at the same time (Yasen, 29 Nov). Design: docs/GAME.md.
const clamp01 = (v) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));

/** Pays the launch placings to every team in play, once, as the stage ends (all teams end it in the same tick). */
function payPlaces(g) {
  const inPlay = g.teams.filter((t) => t.stage === "launch" && !t.launchPaid && g.members(t).length);
  const order = [...inPlay].sort((a, b) => (a.fillTime ?? Infinity) - (b.fillTime ?? Infinity) || b.fuel - a.fuel);
  order.forEach((team, i) => {
    const points = g.cfg.launchPoints[i] ?? 0;
    team.launchPaid = true;
    team.points += points;
    g.emit("bonus", { team: team.id, stage: "launch", place: i + 1, points });
  });
}

export default {
  id: "launch",
  fields: () => ({ fuel: 0, fillTime: null, launchPaid: false }),
  enter: (g, team) => Object.assign(team, { fuel: 0, fillTime: null, launchPaid: false }),
  view: (team) => ({ fuel: team.fuel }),
  progress: (team) => team.fuel / 100,

  tick(g, team, dt, late) {
    if (late) payPlaces(g);
    return late;
  },

  input(g, p, team, msg) {
    if (msg.type !== "shake") return;
    // A budget per phone: it refills at shakeRate a second, up to shakeBurst, and each counted shake uses one.
    // It replaced "one shake per 0.08 s" (29 Nov): the game clock only moves once a tick (0.1 s), so every
    // shake after the first in the same tick was dropped, and taps that the network delivered together were lost.
    const { shakeRate, shakeBurst } = g.cfg;
    p.shakeBudget = Math.min(shakeBurst, (p.shakeBudget ?? shakeBurst) + (g.clock - p.lastShake) * shakeRate);
    p.lastShake = g.clock;
    if (p.shakeBudget < 1) return;
    p.shakeBudget -= 1;
    const power = clamp01(msg.power);
    p.stats.shakes += power;
    p.stats.taps = (p.stats.taps ?? 0) + 1; // counted shakes, shown on the host page (finding lost taps)
    if (team.fuel >= 100) return;
    team.fuel = Math.min(100, team.fuel + ((power * 100) / (g.cfg.shakesToFill * g.members(team).length)) * g.boost(team));
    if (team.fuel >= 100) {
      team.fillTime = team.stageTime;
      g.emit("fueled", { team: team.id, time: team.fillTime });
    }
  },

  sabotage(g, p, team) {
    team.fuel = Math.max(0, team.fuel - 15);
    return true;
  },
};
