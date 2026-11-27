// mission-ended message -> the Cosmos documents for the hall of fame. Ids are derived from missionId,
// so processing the same message twice overwrites the same documents (idempotent).
const isId = (v) => typeof v === "string" && /^[\w-]{1,64}$/.test(v);

export function buildRecords(msg) {
  if (!msg || !isId(msg.missionId) || !msg.result || !Array.isArray(msg.result.podium) || !Array.isArray(msg.players)) {
    throw new Error("bad mission-ended message"); // thrown -> retried, then kept in mission-ended-poison for a look
  }
  const { missionId, result } = msg;
  const place = Object.fromEntries(result.podium.map((p) => [p.team, p.place]));
  const moles = new Map((result.moles ?? []).map((m) => [m.playerId, m]));
  const awards = result.awards ?? {};
  const mission = {
    id: missionId,
    endedAt: msg.endedAt ?? null,
    podium: result.podium,
    moles: result.moles ?? [],
    awards,
    playerCount: msg.players.length,
  };
  const players = msg.players.filter((p) => isId(p.id)).map((p) => ({
    id: `${missionId}.${p.id}`,
    missionId,
    playerId: p.id,
    name: String(p.name ?? "").slice(0, 12),
    team: p.team ?? null,
    place: place[p.team] ?? null,
    bot: !!p.bot,
    face: p.face ? `face/${missionId}.${p.id}.jpg` : null,
    stats: p.stats ?? {},
    awards: Object.keys(awards).filter((k) => awards[k] === p.id),
    mole: moles.has(p.id) ? { forTeam: moles.get(p.id).forTeam, caught: moles.get(p.id).caught, won: moles.get(p.id).won } : null,
  }));
  return { mission, players };
}
