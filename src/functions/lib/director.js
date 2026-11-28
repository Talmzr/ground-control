// The mission director: reads the summary the game server sends on queue game-tick, decides what happens next.
export const STALE_MS = 30_000; // a summary that waited in the queue this long is out of date: do nothing
export const ROOM_AFTER = 120; // whole-room events only in the second half of the mission
export const ROOM_GAP = 60; // at most one whole-room event a minute

/** Returns the next director event, or null. summary: see docs/PROTOCOL.md "Cloud messages". */
export function decide(summary, now = Date.now(), random = Math.random) {
  if (!summary || summary.phase !== "running" || !(now - summary.updatedAt < STALE_MS)) return null;
  const teams = Array.isArray(summary.teams) ? summary.teams : [];
  const ranked = [...teams].sort((a, b) => b.progress - a.progress);
  // The leader is only "the leader" with a clear lead; then it gets the harder wave.
  const leader = ranked.length > 1 && ranked[0].progress - ranked[1].progress > 0.05 ? ranked[0].id : null;
  const waves = {};
  for (const t of teams) {
    if (t.stage !== "flight") continue;
    waves[t.id] = 1 + (t.id === leader ? 2 : 0) + (t.hull > 70 ? 1 : 0); // a healthy ship can take more
  }
  let room = null;
  const sinceRoom = summary.clock - (summary.lastRoomAt ?? -Infinity);
  if (summary.clock >= ROOM_AFTER && sinceRoom >= ROOM_GAP && random() < 0.3) room = random() < 0.5 ? "flare" : "silent";
  if (!Object.keys(waves).length && !room) return null;
  return { missionId: summary.missionId, at: now, waves, room };
}
