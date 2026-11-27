// Watches a running game server and writes down what each real phone actually did:
// selfie arrived, shaking fuelled the rocket, tilt moved the crosshair, hits, fixes, brake, modules.
// Run next to a local server: node tools/phone-watch.mjs [http://localhost:8080] [output folder]
import { writeFileSync, appendFileSync, mkdirSync } from "node:fs";
const REPO = new URL("../src/game-server", import.meta.url).pathname;
const { default: WebSocket } = await import(`${REPO}/node_modules/ws/wrapper.mjs`);
const base = process.argv[2] ?? "http://localhost:8080";
const out = (process.argv[3] ?? ".").replace(/\/?$/, "/");
mkdirSync(out, { recursive: true });
const log = (line) => { const l = `${new Date().toTimeString().slice(0, 8)} ${line}`; console.log(l); appendFileSync(`${out}phone-watch.log`, l + "\n"); };

const seen = new Map(); // playerId -> what we have recorded
const ws = new WebSocket(base.replace("http", "ws") + "/ws");
ws.on("open", () => { ws.send(JSON.stringify({ type: "hello", role: "screen" })); log(`watching ${base}`); });
ws.on("close", () => { log("server closed the connection"); process.exit(0); });
ws.on("message", async (raw) => {
  const m = JSON.parse(raw);
  if (m.type !== "state") return;
  for (const p of m.players.filter((p) => !p.bot)) {
    if (!seen.has(p.id)) { seen.set(p.id, { aim: null, stage: null, role: null, avatar: null, fuelAt: null }); log(`${p.name} (${p.id}) joined`); }
    const s = seen.get(p.id);
    const team = m.teams.find((t) => t.id === p.team);
    if (p.avatar && p.avatar !== s.avatar) {
      s.avatar = p.avatar;
      const file = `${out}selfie-${p.id}.jpg`;
      writeFileSync(file, Buffer.from(await (await fetch(base + p.avatar)).arrayBuffer()));
      log(`${p.name}: selfie arrived -> ${file}`);
    }
    if (!team) continue;
    if (team.stage !== s.stage || p.role !== s.role) {
      if (s.stage === "flight" && s.role === "gunner" && s.aim) log(`${p.name}: crosshair covered x ${s.aim.x0.toFixed(2)}..${s.aim.x1.toFixed(2)}, y ${s.aim.y0.toFixed(2)}..${s.aim.y1.toFixed(2)}`);
      s.stage = team.stage; s.role = p.role; s.aim = null;
      log(`${p.name}: team ${team.id} is in ${team.stage}${p.role && team.stage === "flight" ? ` as ${p.role}` : ""} (game clock ${m.clock.toFixed(0)} s)`);
    }
    if (team.stage === "launch") {
      const step = Math.floor(team.fuel / 25);
      if (step !== s.fuelAt) { s.fuelAt = step; log(`${p.name}: team fuel ${team.fuel.toFixed(0)} % after ${team.stageTime.toFixed(1)} s of launch`); }
    }
    if (team.stage === "flight" && p.role === "gunner") {
      const a = s.aim ?? { x0: p.aim.x, x1: p.aim.x, y0: p.aim.y, y1: p.aim.y };
      s.aim = { x0: Math.min(a.x0, p.aim.x), x1: Math.max(a.x1, p.aim.x), y0: Math.min(a.y0, p.aim.y), y1: Math.max(a.y1, p.aim.y) };
    }
  }
  for (const e of m.events) {
    const who = seen.has(e.playerId) ? m.players.find((p) => p.id === e.playerId)?.name : null;
    if (who && e.type === "hit") log(`${who}: shot an asteroid`);
    if (who && e.type === "fixed") log(`${who}: fixed ${e.room} (hold to fix worked)`);
    if (who && e.type === "placed") log(`${who}: placed module ${e.module}`);
    if (e.type === "touchdown") log(`team ${e.team}: touchdown, ${e.soft ? "soft" : "hard"}, brake accuracy ${(e.accuracy * 100).toFixed(0)} %`);
    if (e.type === "site") log(`team ${e.team}: voted site ${e.site}`);
    if (e.type === "sabotaged") log(`team ${e.team}: SABOTAGE during ${e.stage}`);
    if (e.type === "verdict") log(`team ${e.team}: verdict on ${e.playerId}, ${e.right ? "right" : "wrong"}`);
    if (e.type === "finished") log(`team ${e.team}: finished in place ${e.place} at ${e.time.toFixed(0)} s`);
    if (e.type === "over") log("game over");
  }
});
