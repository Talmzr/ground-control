// The mission director: reads the summary the game server sends on queue game-tick, decides which rooms break.
// Harder for the team in the lead. Rules: docs/VOYAGE-IMPLEMENTATION.md 3.9 (values proposed, not yet confirmed).
export const STALE_MS = 30_000; // a summary that waited in the queue this long is out of date: do nothing
export const AFTER = 15; // seconds into the voyage before anything breaks
export const LEAD = 10; // points per player ahead of the next team that make a clear leader (teams rank per player)
export const LEADER_CHANCE = 0.6; // chance of one break per summary for the clear leader
export const CHANCE = 0.25; // ... for the other teams
export const MAX_BROKEN = 2;
const GUN = "commons"; // the gun console never breaks

/** Returns the next director event, or null. summary: see docs/PROTOCOL.md "Cloud messages". */
export function decide(summary, now = Date.now(), random = Math.random) {
  if (!summary || summary.phase !== "running" || !(now - summary.updatedAt < STALE_MS)) return null;
  const teams = Array.isArray(summary.teams) ? summary.teams : [];
  const score = (t) => t.perPlayer ?? 0; // the game ranks teams by points per player, so the director does too
  const ranked = [...teams].sort((a, b) => score(b) - score(a));
  const leader = ranked.length > 1 && score(ranked[0]) - score(ranked[1]) >= LEAD ? ranked[0].id : null;
  const breaks = {};
  let any = false;
  for (const t of teams) {
    if (t.stage !== "voyage" || !(t.stageTime >= AFTER)) continue;
    breaks[t.id] = [];
    const open = (Array.isArray(t.open) ? t.open : []).filter((r) => r !== GUN);
    const broken = Array.isArray(t.broken) ? t.broken.length : 0;
    if (broken >= MAX_BROKEN || !open.length || random() >= (t.id === leader ? LEADER_CHANCE : CHANCE)) continue;
    breaks[t.id].push(open[Math.floor(random() * open.length)]);
    any = true;
  }
  return any ? { missionId: summary.missionId, at: now, breaks } : null;
}
