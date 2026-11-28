// Watches a running game server and writes down what each real phone actually did:
// selfie arrived, shaking fuelled the rocket, voyage tasks, gun hits, repairs, brake, Mars points.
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
    if (!seen.has(p.id)) { seen.set(p.id, { stage: null, avatar: null, fuelAt: null }); log(`${p.name} (${p.id}) joined`); }
    const s = seen.get(p.id);
    const team = m.teams.find((t) => t.id === p.team);
    if (p.avatar && p.avatar !== s.avatar) {
      s.avatar = p.avatar;
      const file = `${out}selfie-${p.id}.jpg`;
      writeFileSync(file, Buffer.from(await (await fetch(base + p.avatar)).arrayBuffer()));
      log(`${p.name}: selfie arrived -> ${file}`);
    }
    if (!team) continue;
    if (team.stage !== s.stage) {
      s.stage = team.stage;
      log(`${p.name}: team ${team.id} is in ${team.stage} (game clock ${m.clock.toFixed(0)} s)`);
    }
    if (team.stage === "launch") {
      const step = Math.floor(team.fuel / 25);
      if (step !== s.fuelAt) { s.fuelAt = step; log(`${p.name}: team fuel ${team.fuel.toFixed(0)} % after ${team.stageTime.toFixed(1)} s of launch`); }
    }
  }
  for (const e of m.events) {
    const who = seen.has(e.playerId) ? m.players.find((p) => p.id === e.playerId)?.name : null;
    if (who && e.type === "taskDone") log(`${who}: did the task in ${e.room}, +${e.points}`);
    if (who && e.type === "hit") log(`${who}: shot a rock at the gun console`);
    if (who && e.type === "repaired") log(`${who}: repaired ${e.room} (hold to repair worked)`);
    if (who && e.type === "scored") log(`${who}: Mars ${e.what}, +${e.points}`);
    if (e.type === "broke") log(`team ${e.team}: ${e.room} broke`);
    if (e.type === "touchdown") log(`team ${e.team}: touchdown, ${e.soft ? "soft" : "hard"}, brake accuracy ${(e.accuracy * 100).toFixed(0)} %`);
    if (e.type === "site") log(`team ${e.team}: voted site ${e.site}`);
    if (e.type === "sabotaged") log(`team ${e.team}: SABOTAGE during ${e.stage}`);
    if (e.type === "verdict") log(`team ${e.team}: verdict on ${e.playerId}, ${e.right ? "right" : "wrong"}`);
    if (e.type === "finished") log(`team ${e.team}: finished in place ${e.place} at ${e.time.toFixed(0)} s`);
    if (e.type === "over") log("game over");
  }
});
