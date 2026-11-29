// Stage 3, Landing: vote a site, then everyone taps BRAKE on a sliding bar; the team average decides
// between a soft landing and a crater. The stage always runs its full cap. Points (CONFIG.landingPoints, Tal 29 Nov):
// each player's own brake adds to the team: bright green (middle) 10, light green 5, red 0. Design: docs/GAME.md.
export const SITES = ["ice", "plain", "ridge"];

/** Position of the brake bar (0..1) at time t: a triangle wave. Phones draw the same function. */
export function barPosition(t, period = 1.6) {
  const p = (t % period) / period;
  return p < 0.5 ? p * 2 : 2 - p * 2;
}

function touchdown(g, team, crew) {
  const average = crew.length ? crew.reduce((sum, p) => sum + (team.brakes[p.id] ?? 0), 0) / crew.length : 0;
  team.landing = "touchdown";
  team.accuracy = average;
  g.emit("touchdown", { team: team.id, soft: average >= g.cfg.softLanding, accuracy: average });
}

export default {
  id: "landing",
  fields: () => ({ site: null, votes: {}, brakes: {}, landing: "vote", landingAt: 0, shift: 0, accuracy: 0 }),
  view: (team, g) => ({
    site: team.site, landing: team.landing, landingAt: team.landingAt,
    votes: SITES.map((s) => Object.values(team.votes).filter((v) => v === s).length),
    braked: Object.keys(team.brakes).length, shifted: team.shift > g.clock,
  }),
  progress: (team) => (team.landing === "vote" ? 0.2 : team.landing === "brake" ? 0.6 : 0.9),

  enter(g, team) {
    Object.assign(team, { votes: {}, brakes: {}, landing: "vote", landingAt: 0, accuracy: 0 });
  },

  tick(g, team, dt, late) {
    const { cfg } = g;
    const crew = g.members(team);
    if (late) {
      team.site = team.site ?? g.pick(SITES);
      if (team.landing === "brake") touchdown(g, team, crew); // the brake ends with the cap (vote + brake = cap)
      return true;
    }
    if (team.landing === "vote") {
      if (team.stageTime >= cfg.voteSeconds || (crew.length && crew.every((p) => team.votes[p.id]))) {
        const counts = SITES.map((s) => crew.filter((p) => team.votes[p.id] === s).length);
        const best = Math.max(...counts);
        team.site = best ? SITES[counts.indexOf(best)] : g.pick(SITES); // a tie: the leftmost site (fix plan A5); no votes: at random
        team.landing = "brake";
        team.landingAt = team.stageTime;
        g.emit("site", { team: team.id, site: team.site });
      }
    } else if (team.landing === "brake") {
      const braked = crew.filter((p) => p.id in team.brakes);
      if (team.stageTime - team.landingAt >= cfg.brakeSeconds || (crew.length && braked.length === crew.length)) touchdown(g, team, crew);
    }
    return false;
  },

  input(g, p, team, msg) {
    if (msg.type === "vote" && team.landing === "vote" && SITES.includes(msg.siteId)) team.votes[p.id] = msg.siteId;
    else if (msg.type === "brake" && team.landing === "brake" && !(p.id in team.brakes)) {
      // The server reads the bar itself, so a phone cannot claim a perfect brake.
      const accuracy = 1 - Math.abs(barPosition(team.stageTime - team.landingAt, g.cfg.barPeriod) - 0.5) / 0.5;
      team.brakes[p.id] = accuracy;
      p.stats.brake = accuracy;
      const { cfg } = g;
      const points = accuracy >= cfg.perfectLanding ? cfg.landingPoints.bright : accuracy >= cfg.softLanding ? cfg.landingPoints.light : 0;
      team.points += points;
      p.stats.points += points;
      g.emit("brakePoints", { team: team.id, playerId: p.id, points });
    }
  },

  sabotage(g, p, team) {
    team.shift = g.clock + 3; // phones show a false green zone until then
    return true;
  },
};
