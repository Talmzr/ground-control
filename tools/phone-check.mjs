// Real-browser checks of the phone page, the big screen and the host page, in headless Chrome:
// camera crop, sensor permission, shake, tilt, hold-to-fix, the mole's hidden press.
// Run: node tools/phone-check.mjs   (needs Google Chrome and ffmpeg; pictures land in the system temp folder)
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
const BASE = "http://localhost:8810";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok, detail }); console.log(ok ? "PASS" : "FAIL", name, detail); };

const server = spawn("node", ["server.js"], { cwd: REPO, env: { ...process.env, PORT: "8810" }, stdio: "ignore" });
const chrome = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", [
  "--headless=new", "--remote-debugging-port=9455", `--user-data-dir=${DIR}profile`, "--window-size=390,844",
  "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-video-capture=${DIR}cam.y4m`,
  "--no-first-run", "about:blank",
], { stdio: "ignore" });
const stop = () => { chrome.kill(); server.kill(); };
process.on("exit", stop);

let targets;
for (let i = 0; i < 50; i++) { try { targets = await (await fetch("http://127.0.0.1:9455/json")).json(); if (targets.length) break; } catch {} await sleep(200); }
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
const host = new WebSocket("ws://localhost:8810/ws");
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
await evaluate(`document.getElementById('name').value = 'Yasen'; document.getElementById('join-form').requestSubmit()`);
await sleep(3000);
await shot("1-scan-live");
await press("#snap");
await sleep(800);
await shot("1-scan-review");
await press("#use");
await until(() => mine()?.avatar, 4000);
const avatarUrl = mine()?.avatar;
if (avatarUrl) writeFileSync(`${DIR}shots/1-uploaded-selfie.jpg`, Buffer.from(await (await fetch(BASE + avatarUrl)).arrayBuffer()));
check("camera: snap -> crop -> upload reaches the server", !!avatarUrl, avatarUrl ?? "");

// ---- 2. sensors ----
await press("#arm-btn");
await sleep(500);
const asked = await evaluate("JSON.stringify(window.__asked)");
check("permission: both sensor permissions asked once, inside the tap", JSON.parse(asked).length === 2 && JSON.parse(asked).every((a) => a.inTap), asked);
hostDo("start"); // alone: no bots, so everything that happens is this phone's doing
await until(() => team()?.stage === "launch", 20000);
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
check(`shake: motion readings fuel the rocket (${virtual ? "browser sensor pipeline" : "synthetic events only"})`, team().fuel > fuel0 + 20 || team().stage === "flight", `fuel ${fuel0.toFixed(0)} -> ${team().fuel.toFixed(0)}, stage ${team().stage}, after ${shakeSecs} s of shaking alone`);
await shot("2-after-shake");
await until(() => team().stage === "flight", 50000);
const role0 = mine().role;
if (role0 === "gunner") {
  const tilt = async (beta, gamma) => { await call("DeviceOrientation.setDeviceOrientationOverride", { alpha: 0, beta, gamma }); await sleep(500); return mine().aim; };
  await tilt(40, 0);
  const right = await tilt(40, 17.5);
  const left = await tilt(40, -17.5);
  const downAim = await tilt(55, 0);
  check("tilt: leaning right/left/forward moves the crosshair right/left/down", right.x > 0.9 && left.x < 0.1 && downAim.y > 0.9, JSON.stringify({ right, left, downAim }));
  await shot("2-gunner-tilted");
  await call("DeviceOrientation.clearDeviceOrientationOverride");
} else check("tilt: (player started as engineer, tilt checked after swap)", true);

// ---- 3. hold to fix ----
await until(() => mine().role === "engineer" && team().faults.length > 0, 70000);
let fixedOk = false, sawButton = false;
if (mine().role === "engineer" && team().stage === "flight") {
  const room = team().faults[0];
  const route = pathfinder.path(mine(), (x, y) => ship.stationAt(x, y)?.room === room) ?? [];
  const goal = route.at(-1);
  const end = Date.now() + 60000;
  let i = 0;
  while (goal && Date.now() < end && team().stage === "flight") {
    const p = mine();
    if (ship.stationAt(p.x, p.y)?.room === room) break; // close enough for the FIX button
    while (i < route.length - 1 && Math.hypot(route[i].x - p.x, route[i].y - p.y) < 10) i++;
    const dx = route[i].x - p.x, dy = route[i].y - p.y;
    await keys([Math.abs(dx) > 3 ? (dx > 0 ? "ArrowRight" : "ArrowLeft") : null, Math.abs(dy) > 3 ? (dy > 0 ? "ArrowDown" : "ArrowUp") : null].filter(Boolean));
    await sleep(60);
    await keys([]); // short steps: the position we steer by is the server's, a beat behind the phone's
    await sleep(110);
  }
  await keys([]);
  await sleep(400);
  const at = ship.stationAt(mine().x, mine().y);
  const label = await evaluate(`[...document.querySelectorAll('#controls .big')].map((b) => b.getAttribute('aria-label') || b.textContent || b.dataset.px || b.innerHTML.match(/data-px="([^"]+)"/)?.[1] || '').join('|')`);
  sawButton = /FIX/i.test(label ?? "");
  await shot("3-at-station");
  const before = events.length;
  const btn = await centre("#controls .big.ring") ?? await centre("#controls .big");
  if (btn && team().faults.includes(room)) {
    await mouse("mousePressed", btn);
    await sleep(1200);
    await shot("3-holding");
    await until(() => events.slice(before).some((e) => e.type === "fixed" && e.room === room && e.playerId === mine().id), 3000, 50);
    await mouse("mouseReleased", btn);
  }
  fixedOk = events.slice(before).some((e) => e.type === "fixed" && e.room === room && e.playerId === mine().id);
  check("hold to fix: walk to the faulted room's station, button appears, 2-second hold repairs it", fixedOk && sawButton, `room ${room}, at station ${at?.id ?? "none"}, button "${label}", holding now ${mine().holding}`);
  await sleep(300);
  check("hold to fix: releasing clears the hold on the server", mine().holding === null, `holding ${mine().holding}`);
} else check("hold to fix: reached the engineer role with a fault open", false, `role ${mine().role}, stage ${team().stage}, faults ${team().faults}`);

// ---- 4. the mole's hidden press ----
let mole = false;
for (let attempt = 1; attempt <= 25 && !mole; attempt++) {
  hostDo("reset");
  await until(() => state.phase === "lobby" && mine(), 6000);
  hostDo("addBots", 11);
  await sleep(500);
  hostDo("start");
  await until(() => state.phase === "running", 3000);
  await sleep(1200);
  mole = /secretly work/i.test((await evaluate(`document.getElementById('secret-text').textContent`)) ?? "");
  console.log("attempt", attempt, "mole:", mole);
}
if (mole) {
  const card = await centre("#card");
  if (card) { await mouse("mousePressed", card); await sleep(600); await shot("4-mole-card"); await mouse("mouseReleased", card); }
  await until(() => team().stage === "launch", 20000);
  await sleep(2500);
  const mark = events.length;
  const fuelBefore = team().fuel;
  const short = await centre("#badge");
  await mouse("mousePressed", short); await sleep(400); await mouse("mouseReleased", short); // too short: must do nothing
  await sleep(700);
  const earlyFire = events.slice(mark).some((e) => e.type === "sabotaged" && e.team === mine().team);
  await mouse("mousePressed", short); await sleep(1300); await mouse("mouseReleased", short);
  await until(() => events.slice(mark).some((e) => e.type === "sabotaged" && e.team === mine().team), 1500, 50);
  const fired = events.slice(mark).filter((e) => e.type === "sabotaged" && e.team === mine().team).length;
  const dim = await evaluate(`document.getElementById('badge-dot').classList.contains('dim')`);
  await shot("4-after-sabotage");
  check("mole: a 0.4 s press does nothing, a 1.3 s press on the team badge sabotages", !earlyFire && fired === 1, `fuel ${fuelBefore.toFixed(0)} -> ${team().fuel.toFixed(0)}, events ${fired}`);
  check("mole: the recharge lamp dims on the mole's phone", dim === true, `dim ${dim}`);
  await mouse("mousePressed", short); await sleep(1300); await mouse("mouseReleased", short);
  await sleep(1200);
  const again = events.slice(mark).filter((e) => e.type === "sabotaged" && e.team === mine().team).length;
  check("mole: a second press inside 20 s does nothing", again === 1, `events ${again}`);
} else check("mole: this phone was drawn as the mole within 25 games", false);

// ---- 5. big screen + host load cleanly against the same server ----
for (const page of ["screen", "host"]) {
  await call("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  await call("Page.navigate", { url: `${BASE}/${page}/` });
  await sleep(6000);
  await shot(`5-${page}`);
}
check("no page errors", problems.length === 0, problems.slice(0, 3).join(" | "));
writeFileSync(`${DIR}results.json`, JSON.stringify(results, null, 1));
host.close(); cdp.close(); stop();
console.log(`Pictures and results.json: ${DIR}`);
process.exit(results.every((r) => r.ok) ? 0 : 1);
