// Real-browser checks of the phone page, the big screen and the host page, in headless Chrome:
// camera crop, sensor permission, shake, a voyage task, a new selfie each game, no moles, bots playing a whole
// game with one person, the Watch Room clue, the Mars action button, the result, every screen fitting 375 and
// 390 px wide, and no page errors. Starts its own server.
// Run: node tools/phone-check.mjs   (PORT=8820 node tools/phone-check.mjs to leave a server on 8810 alone)
// Needs Google Chrome and ffmpeg; pictures land in the system temp folder. Takes about 6 minutes.
import { spawn, spawnSync } from "node:child_process";
import { writeFileSync, readFileSync, mkdirSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
const REPO = new URL("../src/game-server", import.meta.url).pathname;
const { default: WebSocket } = await import(`${REPO}/node_modules/ws/wrapper.mjs`);
const { createShip } = await import(`${REPO}/public/ship/ship-map.js`);
const { createBots } = await import(`${REPO}/bots.js`);
const ship = createShip(JSON.parse(readFileSync(`${REPO}/public/ship/ship-map.json`)));
const pathfinder = createBots({}, ship);

const DIR = `${tmpdir()}/ground-control-phone-check/`;
mkdirSync(`${DIR}shots`, { recursive: true });
rmSync(`${DIR}profile`, { recursive: true, force: true }); // a fresh phone: no saved name, token or "armed" flag
// A stand-in camera picture with a left/right marker, so the crop and the mirroring can be judged by eye.
if (!existsSync(`${DIR}cam.y4m`)) spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i",
  "color=c=0x777777:s=1280x720:r=10,drawbox=x=440:y=110:w=400:h=500:color=0xE0B080:t=fill,drawbox=x=460:y=260:w=110:h=70:color=red:t=fill,drawbox=x=710:y=260:w=110:h=70:color=blue:t=fill,drawbox=x=560:y=130:w=160:h=50:color=green:t=fill,drawbox=x=540:y=480:w=200:h=40:color=black:t=fill",
  "-frames:v", "10", "-pix_fmt", "yuv420p", `${DIR}cam.y4m`]);
const PORT = Number(process.env.PORT) || 8810;
const CDP = PORT + 645; // Chrome's debugging port, kept apart per server port
const BASE = `http://localhost:${PORT}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok, detail }); console.log(ok ? "PASS" : "FAIL", name, detail); };

const server = spawn("node", ["server.js"], { cwd: REPO, env: { ...process.env, PORT: String(PORT) }, stdio: "ignore" });
const chrome = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", [
  "--headless=new", `--remote-debugging-port=${CDP}`, `--user-data-dir=${DIR}profile`, "--window-size=390,844",
  "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-video-capture=${DIR}cam.y4m`,
  "--no-first-run", "about:blank",
], { stdio: "ignore" });
const stop = () => { chrome.kill(); server.kill(); };
process.on("exit", stop);

let targets;
for (let i = 0; i < 50; i++) { try { targets = await (await fetch(`http://127.0.0.1:${CDP}/json`)).json(); if (targets.length) break; } catch {} await sleep(200); }
const cdp = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => cdp.on("open", r));
let id = 0;
const pending = new Map();
const problems = [];
cdp.on("message", (raw) => {
  const m = JSON.parse(raw);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === "Runtime.exceptionThrown") problems.push(JSON.stringify(m.params.exceptionDetails).slice(0, 400));
  if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") problems.push(m.params.args.map((a) => a.value ?? a.description).join(" ").slice(0, 300));
});
const call = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); cdp.send(JSON.stringify({ id: i, method, params })); });
const evaluate = async (expr) => (await call("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true })).result?.result?.value;
const shot = async (name) => writeFileSync(`${DIR}shots/${name}.png`, Buffer.from((await call("Page.captureScreenshot", { format: "png" })).result.data, "base64"));
const centre = (sel) => evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el || el.hidden || el.getClientRects().length === 0) return null; const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
const mouse = (type, p) => call("Input.dispatchMouseEvent", { type, x: p.x, y: p.y, button: "left", clickCount: 1 });
async function press(sel, holdMs = 50) { const p = await centre(sel); if (!p) return false; await mouse("mousePressed", p); await sleep(holdMs); await mouse("mouseReleased", p); return true; }
const down = new Set();
async function keys(want) {
  const code = { ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39 };
  for (const k of Object.keys(code)) {
    if (want.includes(k) && !down.has(k)) { down.add(k); await call("Input.dispatchKeyEvent", { type: "rawKeyDown", key: k, code: k, windowsVirtualKeyCode: code[k] }); }
    if (!want.includes(k) && down.has(k)) { down.delete(k); await call("Input.dispatchKeyEvent", { type: "keyUp", key: k, code: k, windowsVirtualKeyCode: code[k] }); }
  }
}

// Host socket: state + every event.
const host = new WebSocket(`ws://localhost:${PORT}/ws`);
let state = null;
const events = [];
host.on("message", (raw) => { const m = JSON.parse(raw); if (m.type === "state") { state = m; for (const e of m.events) events.push({ ...e, at: m.clock }); } });
await new Promise((r) => host.on("open", r));
host.send(JSON.stringify({ type: "hello", role: "host" }));
const hostDo = (action, n) => host.send(JSON.stringify({ type: "host", action, n }));
const mine = () => state.players.find((p) => p.name === "Yasen" && !p.bot);
const team = () => state.teams.find((t) => t.id === mine()?.team);
const until = async (fn, ms, step = 100) => { const end = Date.now() + ms; while (Date.now() < end) { if (fn()) return true; await sleep(step); } return false; };

await call("Runtime.enable");
await call("Page.enable");
// Stand-in for iOS: the permission functions exist and record whether they were called from a tap.
await call("Page.addScriptToEvaluateOnNewDocument", { source: `
  window.__msgs = []; // what the server told this phone alone (task, taskEnd, clue, secret)
  const WS = window.WebSocket;
  window.WebSocket = function (...a) { const ws = new WS(...a); ws.addEventListener("message", (e) => { const m = JSON.parse(e.data); if (m.type !== "state") window.__msgs.push(m); }); return ws; };
  window.WebSocket.prototype = WS.prototype;
  window.__asked = [];
  for (const E of [window.DeviceMotionEvent, window.DeviceOrientationEvent]) if (E) E.requestPermission = () => { window.__asked.push({ name: E.name, inTap: navigator.userActivation.isActive }); return Promise.resolve("granted"); };` });
await call("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await call("Emulation.setFocusEmulationEnabled", { enabled: true });
let virtual = true;
for (const type of ["accelerometer", "linear-acceleration", "gyroscope"]) {
  const r = await call("Emulation.setSensorOverrideEnabled", { enabled: true, type });
  if (r.error) virtual = false;
}
await call("Page.navigate", { url: `${BASE}/play/` });
await sleep(1500);

// ---- 1. camera ----
await fits("join");
await evaluate(`document.getElementById('name').value = 'Yasen'; document.getElementById('join-form').requestSubmit()`);
await sleep(3000);
await shot("1-scan-live");
await fits("scan");
await press("#snap");
await sleep(800);
await shot("1-scan-review");
await press("#use");
await until(() => mine()?.avatar, 4000);
const avatarUrl = mine()?.avatar;
if (avatarUrl) writeFileSync(`${DIR}shots/1-uploaded-selfie.jpg`, Buffer.from(await (await fetch(BASE + avatarUrl)).arrayBuffer()));
check("camera: snap -> crop -> upload reaches the server", !!avatarUrl, avatarUrl ?? "");

// ---- 2. sensors ----
await fits("arm");
await press("#arm-btn");
await sleep(500);
const asked = await evaluate("JSON.stringify(window.__asked)");
check("permission: both sensor permissions asked once, inside the tap", JSON.parse(asked).length === 2 && JSON.parse(asked).every((a) => a.inTap), asked);
await fits("lobby");
hostDo("start"); // alone: no bots, so everything that happens is this phone's doing
await sleep(1500); await shot("1c-team-countdown");
await fits("draw");
await sleep(3000); await shot("1d-card-countdown");
await until(() => team()?.stage === "launch", 20000);
await fits("launch");
const fuel0 = team().fuel;
const shakeUntil = Date.now() + 40000;
let flip = 1;
while (team().stage === "launch" && Date.now() < shakeUntil) {
  flip = -flip;
  if (virtual) {
    await call("Emulation.setSensorOverrideReadings", { type: "linear-acceleration", reading: { xyz: { x: 18 * flip, y: 6 * flip, z: 2 } } });
    await call("Emulation.setSensorOverrideReadings", { type: "accelerometer", reading: { xyz: { x: 18 * flip, y: 6 * flip + 9.8, z: 2 } } });
    await call("Emulation.setSensorOverrideReadings", { type: "gyroscope", reading: { xyz: { x: 0, y: 0, z: 0 } } });
  } else await evaluate(`dispatchEvent(new DeviceMotionEvent("devicemotion", { acceleration: { x: ${18 * flip}, y: 6, z: 2 } }))`);
  if (!globalThis.t0) globalThis.t0 = Date.now();
  await sleep(60);
}
const shakeSecs = ((Date.now() - globalThis.t0) / 1000).toFixed(1);
check(`shake: a full tank is timed, and the launch banks 25 of 25 for the only team`, events.some((e) => e.type === "fueled") && events.some((e) => e.type === "stageScore" && e.stage === "launch" && e.score === 25), JSON.stringify(events.filter((e) => e.type === "stageScore")));
check(`shake: motion readings fuel the rocket (${virtual ? "browser sensor pipeline" : "synthetic events only"})`, team().fuel > fuel0 + 20 || team().stage === "voyage", `fuel ${fuel0.toFixed(0)} -> ${team().fuel.toFixed(0)}, stage ${team().stage}, after ${shakeSecs} s of shaking alone`);
await shot("2-after-shake");
const voyageOn = () => team()?.stage === "voyage";
const broken = () => Object.keys(team()?.voyage?.stations ?? {}).filter((r) => team().voyage.stations[r].broken);
const msgs = async () => JSON.parse((await evaluate("JSON.stringify(window.__msgs)")) ?? "[]");
/** Every visible element inside the screen width, at 375 and 390 px (iPhone mini/SE and iPhone 12-15). */
const unfit = [];
async function fits(name) {
  for (const width of [375, 390]) {
    await call("Emulation.setDeviceMetricsOverride", { width, height: 844, deviceScaleFactor: 2, mobile: true });
    await sleep(400);
    const bad = await evaluate(`(() => {
      const out = [];
      if (document.documentElement.scrollWidth > innerWidth) out.push("page scrolls sideways " + document.documentElement.scrollWidth);
      for (const el of document.querySelectorAll("body *")) {
        if (!el.getClientRects().length) continue;
        const r = el.getBoundingClientRect();
        if (r.width && (r.right > innerWidth + 1 || r.left < -1)) out.push((el.id || el.className || el.tagName) + " " + Math.round(r.left) + ".." + Math.round(r.right));
      }
      return out.slice(0, 3);
    })()`);
    if (bad?.length) unfit.push(`${name}@${width}: ${bad.join(", ")}`);
    await shot(`w${width}-${name}`);
  }
  await call("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
}
const actText = () => evaluate(`document.querySelector('#controls .big.ring')?.dataset.text ?? null`);

/** Walk this phone to a room's station with the arrow keys, steering by the server's position. */
async function walkTo(room) {
  const plan = () => pathfinder.path(mine(), (x, y) => ship.stationAt(x, y)?.room === room) ?? [];
  let route = plan();
  const end = Date.now() + 40000;
  let i = 0;
  let still = 0;
  let was = null;
  while (route.length && Date.now() < end && voyageOn()) {
    const p = mine();
    if (ship.stationAt(p.x, p.y)?.room === room) break;
    still = was && was.x === p.x && was.y === p.y ? still + 1 : 0;
    was = { x: p.x, y: p.y };
    if (still > 12) (route = plan()), (i = 0), (still = 0); // stuck on a corner: plan again from here
    while (i < route.length - 1 && Math.hypot(route[i].x - p.x, route[i].y - p.y) < 10) i++;
    const dx = route[i].x - p.x, dy = route[i].y - p.y;
    await keys([Math.abs(dx) > 3 ? (dx > 0 ? "ArrowRight" : "ArrowLeft") : null, Math.abs(dy) > 3 ? (dy > 0 ? "ArrowDown" : "ArrowUp") : null].filter(Boolean));
    await sleep(60);
    await keys([]); // short steps: the position we steer by is the server's, a beat behind the phone's
    await sleep(110);
  }
  await keys([]);
  await sleep(500);
  return ship.stationAt(mine().x, mine().y)?.room === room;
}

// ---- 3. a voyage task (alone in the game) ----
await until(voyageOn, 50000);
await sleep(1500);
{
  const there = await walkTo("bridge");
  const label = await actText();
  await press("#controls .big.ring");
  await sleep(1200);
  const opened = !!(await centre("#task canvas"));
  await shot("3-task-open");
  await fits("task-helm");
  const ok = (await msgs()).some((m) => m.type === "task" && m.room === "bridge" && m.ok);
  check("voyage: walk to the Helm, START opens its task screen", there && /^START/.test(label ?? "") && ok && opened, `at station ${there}, button "${label}", task ok ${ok}, overlay ${opened}`);
  await press("#task button");
  await sleep(600);
  check("voyage: Close ends the task on the server", mine().task === null && !(await centre("#task canvas")), `task ${mine().task}`);
}

// ---- 4. a new game: the phone asks for a new selfie, nobody is a mole, 7 bots play with this one person ----
hostDo("reset");
await until(() => state.phase === "lobby", 6000);
await sleep(2500);
const rescan = await evaluate(`!document.getElementById('scan').hidden`);
check("new game: the phone asks for a new selfie (none kept from the last game)", rescan && !(await evaluate(`localStorage.getItem('gc-selfie')`)));
await press("#snap"); await sleep(800); await press("#use");
await until(() => mine()?.avatar, 4000);
await press("#arm-btn");
await until(() => mine(), 4000);
hostDo("teams", 2); // lobby only
hostDo("addBots", 7); // 8 players, 4 a team: with moles on, each team would have had one
await sleep(500);
hostDo("start");
await until(() => state.phase === "running", 3000);
await sleep(1200);
const card = await evaluate(`!document.getElementById('card').hidden || !document.getElementById('roster-btn').hidden`);
const secretText = (await evaluate(`document.getElementById('secret-text').textContent`)) ?? "";
check("moles are off: no CLASSIFIED card, no suspect list, no mole role", !card && !/secretly work/i.test(secretText) && !events.some((e) => e.type === "verdict"), `card or roster shown ${card}, text "${secretText}"`);
{
  await until(voyageOn, 60000);
  await fits("voyage");
  // ---- 6. Watch Room: a private clue, then its screen ----
  const there = await walkTo("watch-room");
  await press("#controls .big.ring");
  await sleep(1500);
  const list = (await msgs()).filter((m) => m.type === "clue" || m.type === "task");
  const at = list.findIndex((m) => m.type === "clue");
  check("watch room: a clue with 4 feeds arrives just before task ok, and the screen opens",
    at >= 0 && list[at + 1]?.ok && list[at].feeds.length === 4 && !!(await centre("#task canvas")), `at station ${there}, clue room ${list[at]?.room}`);
  await shot("6-watch-room");
  await press("#task button");

  // ---- 7. Mars: walk to a module or item nobody holds, the button says LIFT, and lifting works ----
  await until(() => team().stage === "landing", 200000, 500);
  await sleep(500);
  await fits("landing-vote");
  await until(() => team().landing === "brake", 20000);
  await fits("landing-brake");
  await until(() => team().stage === "base", 60000, 500);
  await sleep(2000);
  // Head for the nearest module (or item) nobody holds; the bots take them fast, so pick again every step.
  let label = null;
  const end = Date.now() + 25000;
  while (Date.now() < end && !/LIFT/.test((label = await actText()) ?? "")) {
    const p = mine();
    const free = [...team().modules.filter((m) => (m.state === "lander" || m.state === "ground") && !m.carrier), ...team().items.filter((i) => !i.carrier)]
      .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    if (!free) { await sleep(200); continue; }
    const dx = free.x - p.x, dy = free.y - p.y;
    await keys([Math.abs(dx) > 8 ? (dx > 0 ? "ArrowRight" : "ArrowLeft") : null, Math.abs(dy) > 8 ? (dy > 0 ? "ArrowDown" : "ArrowUp") : null].filter(Boolean));
    await sleep(80);
    await keys([]);
    await sleep(80);
  }
  await keys([]);
  await sleep(400);
  await shot("7-mars");
  await fits("mars");
  label = await actText();
  await press("#controls .big.ring");
  await until(() => mine().carrying, 2000);
  check("mars: the action button offers to lift a module, and lifting works", /LIFT/.test(label ?? "") && !!mine().carrying, `button "${label}", carrying ${mine().carrying}`);
  // ---- 8. the bots and this person play to the end: podium by points per player ----
  await until(() => state.phase === "over", 200000, 500);
  const over = events.find((e) => e.type === "over");
  check("bots: a game with one person and 7 bots runs start to podium", !!over && over.result.podium.length === 2 && over.result.podium.every((t) => t.max === 500 && t.score >= 0 && t.score <= 500), JSON.stringify(over?.result.podium ?? null));
  check("bots: every bot team scored", !!over && over.result.podium.every((t) => t.points > 0));
  await sleep(1500);
  await fits("result");
  const each = await evaluate(`document.getElementById('result').textContent`);
  check("result: the phone podium shows the score out of 500", /\d+ \/ 500/.test(each ?? ""), each?.slice(0, 80));
}
check("every phone screen fits 375 and 390 px with no sideways spill", unfit.length === 0, unfit.slice(0, 4).join(" | "));

// ---- 9. big screen + host load cleanly against the same server ----
for (const page of ["screen", "host"]) {
  await call("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  await call("Page.navigate", { url: `${BASE}/${page}/` });
  await sleep(6000);
  await shot(`8-${page}`);
}
check("no page errors", problems.length === 0, problems.slice(0, 3).join(" | "));
writeFileSync(`${DIR}results.json`, JSON.stringify(results, null, 1));
host.close(); cdp.close(); stop();
console.log(`Pictures and results.json: ${DIR}`);
process.exit(results.every((r) => r.ok) ? 0 : 1);
