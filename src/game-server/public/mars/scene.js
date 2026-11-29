// The live Mars base as a picture: the server's team state turned into the scene that Tal's map drawing
// (public/mars-drafts/art/map.js, drawMap) understands. Shared by the phone and the big screen.

export const REACH = 60; // game.js CONFIG.mars.reach
const isModule = (kind) => !["ice", "battery", "food"].includes(kind);

/** What each teammate carries, by player id. */
function carrying(team) {
  const out = {};
  for (const m of team.modules) if (m.carrier) out[m.carrier] = m.kind;
  for (const i of team.items) if (i.carrier) out[i.carrier] = i.kind;
  return out;
}

export function sceneOf(team, players, { selfId = null, time = 0, pos = {} } = {}) {
  const gh = team.greenhouse ?? {};
  const byKind = Object.fromEntries(team.modules.map((m) => [m.kind, m]));
  const runs = (k) => byKind[k]?.state === "running";
  const held = carrying(team);
  return {
    team: team.id,
    site: team.site ?? "plain",
    plotY: team.plots[0]?.y,
    modules: team.modules.map((m) => ({ kind: m.kind, x: m.x, y: m.y, state: m.state === "ground" ? "lander" : m.state })),
    plots: team.plots.map((_, i) => i),
    drills: team.drills,
    items: team.items,
    flow: gh.grow != null ? ["solar", "greenhouse"] : [],
    growing: gh.grow != null ? 1 - gh.grow / 10 : null,
    wants: runs("greenhouse") && gh.grow == null ? ["ice", "battery"].filter((k) => !gh[k]) : [],
    devil: { x: 480 + Math.sin(time * 0.31) * 330, y: 700 + Math.sin(time * 0.53) * 260 },
    blink: Math.floor(time * 2) % 2,
    time,
    // Standing unless `pos` says otherwise (the phone passes its own walking and facing).
    crew: players.filter((p) => p.team === team.id && p.connected).map((p) => ({
      ...p, moving: false, ...(pos[p.id] ?? {}), carry: held[p.id] ?? null, self: p.id === selfId,
    })),
  };
}

/** The most useful next thing for a player at `me` (world units): what the arrow points at. */
export function nextUseful(team, me) {
  const near = (list) => list.sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0] ?? null;
  const byKind = (k) => team.modules.find((m) => m.kind === k);
  const runs = (k) => byKind(k)?.state === "running";
  const gh = team.greenhouse ?? {};
  const held = me.carrying && (team.modules.find((m) => m.id === me.carrying) ?? team.items.find((i) => i.id === me.carrying));
  if (held) {
    if (isModule(held.kind)) return near(team.plots.filter((p) => p.module === null));
    if (held.kind === "food") return runs("habitat") ? byKind("habitat") : null;
    return runs("greenhouse") ? byKind("greenhouse") : null;
  }
  return near(team.modules.filter((m) => m.state === "placed" && !m.busy)) ??
    near(team.modules.filter((m) => (m.state === "lander" || m.state === "ground") && !m.carrier)) ??
    near(team.items.filter((i) => !i.carrier && (i.kind === "food" ? runs("habitat") : runs("greenhouse") && !gh[i.kind]))) ??
    (runs("greenhouse") && !gh.ice ? near(team.drills.filter((d) => !d.busy)) : null);
}

/** What the one button does here, and its words: [label, message] or null. */
export function action(team, me) {
  const close = (t) => Math.hypot(t.x - me.x, t.y - me.y) <= REACH;
  const byKind = (k) => team.modules.find((m) => m.kind === k);
  const runs = (k) => byKind(k)?.state === "running";
  const gh = team.greenhouse ?? {};
  if (me.task) return null;
  const held = me.carrying && (team.modules.find((m) => m.id === me.carrying) ?? team.items.find((i) => i.id === me.carrying));
  if (held) {
    const release = { type: "release" };
    if (isModule(held.kind)) return [team.plots.some((p) => p.module === null && close(p)) ? "PLACE +5" : "DROP", release];
    if (held.kind === "food" && runs("habitat") && close(byKind("habitat"))) return [`DELIVER FOOD +${runs("antenna") ? 20 : 15}`, release];
    if (held.kind !== "food" && runs("greenhouse") && close(byKind("greenhouse")) && !gh[held.kind] && gh.grow == null) return ["DELIVER +5", release];
    return ["DROP", release];
  }
  const placed = team.modules.find((m) => m.state === "placed" && close(m));
  if (placed) return placed.busy ? ["BUSY", null] : ["ASSEMBLE +10", { type: "task", room: placed.kind }];
  const drill = team.drills.find((d) => close(d));
  if (drill) return drill.busy ? ["BUSY", null] : ["DRILL", { type: "task", room: "drill" }];
  const thing = [...team.modules.filter((m) => m.state === "lander" || m.state === "ground"), ...team.items]
    .find((t) => !t.carrier && close(t));
  if (thing) return ["LIFT", { type: "hold", targetId: thing.id }];
  return null;
}
