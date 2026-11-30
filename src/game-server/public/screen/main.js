// The big screen: lobby with QR, team draw, three racing lanes with the race strip, and the end.
// Talks to the server as role "screen" (docs/PROTOCOL.md). Design space 1920 x 1080, letterboxed.

import { qrEncode } from "./qr.js";
import { canUnpack, readMessages } from "/common/inbox.js";
import { ambient, isMuted, play, setup, soundOn, toggleMute, unlock } from "./sound.js";
import { C, TEAM, blit, drawCharacter, panel, rocket, sprite, stars, text } from "./art.js";
import { LH, LW, STAGE_NAME, clock, drawLane, ordinal } from "./lanes.js";

const W = 1920;
const H = 1080;
const STRIP = H - LH; // 110
const TEAMS = ["red", "blue", "green"];
const SITE_NAME = { ice: "ICE CRATER", plain: "FLAT PLAIN", ridge: "RIDGE" };
const canvas = document.getElementById("screen");
const ctx = canvas.getContext("2d");
// Lobbies: this screen opens its own lobby and is its host (the server gives it a secret token, kept in this tab).
// /screen/?room=CODE only watches that lobby. A reload comes back to the same lobby, still as host.
const keep = {
  get: (k) => { try { return sessionStorage.getItem(`gc-${k}`); } catch { return null; } },
  set: (k, v) => { try { v == null ? sessionStorage.removeItem(`gc-${k}`) : sessionStorage.setItem(`gc-${k}`, v); } catch {} },
};
const watchRoom = new URLSearchParams(location.search).get("room");
let room = watchRoom ? watchRoom.toUpperCase() : keep.get("room");
let hostToken = watchRoom ? null : keep.get("host-token");
let isHost = false;
let joinUrl = `${location.origin}/play/`;

let state = null;
let result = null;
let overAt = 0;
let drawAt = 0;
let lanes = {};
const shown = new Map(); // player id -> interpolated position, and when we first saw them
const ship = { data: null, art: null, space: null };
const now = () => performance.now() / 1000;
const newLane = () => ({ liftoff: null, touch: null, banners: [], shakeUntil: 0, fuelUp: 0, fuel: 0, place: null });
const resetView = () => {
  lanes = Object.fromEntries(TEAMS.map((id) => [id, newLane()]));
  result = null;
  drawAt = 0;
};
resetView();

// The ship: the pixel-art renderer when it exists, the blueprint otherwise.
fetch("/ship/ship-map.json")
  .then((r) => r.json())
  .then(async (data) => {
    ship.data = data;
    try {
      const { createShipArt } = await import("/ship/art/renderer.js");
      ship.space = (await import("/ship/art/space.js").catch(() => ({}))).SPACE; // its backdrop, which we skip
      ship.art = createShipArt(data);
    } catch {
      ship.art = null; // not there yet: blueprint
    }
  })
  .catch(() => {});

// ---------- Connection ----------

function connect() {
  const ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`);
  ws.onopen = () => ws.send(JSON.stringify({ type: "hello", role: "screen", compress: canUnpack, room: room ?? undefined, hostToken: hostToken ?? undefined }));
  readMessages(ws, (msg) => {
    if (msg.type === "state") onState(msg);
    else if (msg.type === "welcome") onWelcome(msg);
    else if (msg.type === "error") lobbyError = msg.message;
  });
  screenSocket = ws;
  ws.onclose = () => setTimeout(connect, 1000);
}
let screenSocket = null;
let lobbyError = null;

function onWelcome(msg) {
  if (msg.room !== room) qr = null; // a new lobby: a new QR
  room = msg.room;
  isHost = msg.host;
  lobbyError = null;
  if (!watchRoom) {
    keep.set("room", room);
    if (msg.hostToken) keep.set("host-token", (hostToken = msg.hostToken));
  }
  joinUrl = `${location.origin}/play/?room=${room}`;
  document.title = `Ground Control: lobby ${room}`;
  showControls();
}

// ---------- Host controls (only on the screen that opened the lobby) ----------
const $ = (id) => document.getElementById(id);
const hostSend = (action, extra = {}) => screenSocket?.readyState === 1 && screenSocket.send(JSON.stringify({ type: "host", action, ...extra }));
let controlsOpen = false; // shown by hand (H or the button) while a game runs
function showControls() {
  const running = state?.phase === "running";
  $("controls").hidden = !isHost || (running && !controlsOpen);
  $("toggle").hidden = !isHost || !running;
  $("start").disabled = state?.phase !== "lobby";
  $("team-count").disabled = state?.phase !== "lobby";
  if (state && document.activeElement !== $("team-count")) $("team-count").value = String(state.teams.length);
}
$("start").onclick = () => hostSend("start");
// No "Add bots" on screen (Tal, 30 Nov): the server keeps bots for the tests and the load test only.
$("team-count").onchange = () => hostSend("teams", { n: Number($("team-count").value) });
let resetArmed = 0;
$("reset").onclick = () => {
  if (performance.now() > resetArmed) {
    resetArmed = performance.now() + 3000; // a second click within 3 s resets: no reset by accident
    $("reset").textContent = "Sure?";
    $("reset").classList.add("armed");
    return setTimeout(() => (($("reset").textContent = "Reset"), $("reset").classList.remove("armed")), 3000);
  }
  resetArmed = 0;
  hostSend("reset");
};
$("toggle").onclick = () => ((controlsOpen = !controlsOpen), showControls());
addEventListener("keydown", (e) => {
  if (e.key === "h" || e.key === "H") (controlsOpen = !controlsOpen), showControls();
});
for (const id of ["controls", "toggle"]) $(id).addEventListener("pointerdown", (e) => e.stopPropagation());

connect();
// Azure's scale-to-zero counts HTTP requests, not open WebSockets: a 5-min game cut off at ~315 s (1 Dec test). One ping a minute keeps it awake while a big screen is open.
setInterval(() => fetch("/healthz", { cache: "no-store" }).catch(() => {}), 60_000);

function onState(s) {
  if (s.phase === "lobby" && state && state.phase !== "lobby") resetView(); // the host reset the game
  const t = now();
  const byTeam = Object.fromEntries(s.teams.map((tm) => [tm.id, tm]));
  for (const e of s.events) onEvent(e, t, byTeam);
  for (const tm of s.teams) {
    const lane = lanes[tm.id];
    if (tm.fuel > lane.fuel + 0.01) lane.fuelUp = t + 0.3;
    lane.fuel = tm.fuel;
  }
  state = s;
  showControls();
}

function banner(team, text, color = "#ffffff", sub = "") {
  lanes[team]?.banners.push({ text, color, sub, t0: now() });
}
const nameOf = (id) => state?.players.find((p) => p.id === id)?.name ?? "?";

function onEvent(e, t, teams) {
  const lane = lanes[e.team];
  switch (e.type) {
    case "started": drawAt = t; play("drumroll"); break;
    case "stage":
      if (e.stage === "launch") play("countdown", 1);
      if (e.stage === "voyage") { lane.liftoff = t; play("liftoff", 1); }
      if (e.stage === "landing") { lane.touch = null; play("descent", 1); }
      if (e.stage !== "done" && e.stage !== "draw") banner(e.team, STAGE_NAME[e.stage], C.amber[1]);
      break;
    case "broke": play("alarm", 0.4); break;
    case "repaired": play("repaired", 0.3); break;
    case "impact": play("miss", 0.3); break; // a rock reached a ship: the gun console's rocks are on the phones only
    case "scored": { // Mars: every point scored, as a feed line and a "+N" rising where it happened
      const who = state?.players.find((q) => q.id === e.playerId);
      lane.feed = [...(lane.feed ?? []), { text: `+${e.points} ${nameOf(e.playerId)}`, t0: t }];
      if (who) lane.marsPops = [...(lane.marsPops ?? []), { text: `+${e.points}`, x: who.x, y: who.y, t0: t }];
      play("coin", 0.15);
      break;
    }
    case "running": play("powerup", 0.3); break; // a Mars module started
    case "taskDone": {
      if (teams[e.team]?.stage === "base") break; // Mars tasks are in the "scored" feed
      const who = nameOf(e.playerId);
      const station = ship.data?.stations.find((s) => s.room === e.room);
      lane.feed = [...(lane.feed ?? []), { text: `+${e.points} ${who}`, t0: t }];
      if (station) lane.pops = [...(lane.pops ?? []), { text: `+${e.points}`, x: station.x, y: station.y, t0: t }];
      play(e.points >= 15 ? "task15" : "task", 0.15);
      break;
    }
    case "hit": play("hit", 0.12); break;
    case "site": banner(e.team, SITE_NAME[e.site] ?? e.site, "#ffffff"); play("blip"); break;
    case "touchdown":
      lane.touch = { t0: t, soft: e.soft };
      if (!e.soft) lane.shakeUntil = t + 0.6;
      play(e.soft ? "thud" : "boom");
      break;
    case "placed": play("clank"); break;
    case "sabotaged": banner(e.team, "SABOTAGE!", C.red[1]); lane.shakeUntil = t + 0.4; play("sting"); break;
    case "verdict":
      banner(e.team, e.right ? "MOLE CAUGHT" : "WRONG SUSPECT", e.right ? C.green[1] : C.red[1],
        e.right ? `${nameOf(e.playerId)} WAS THE MOLE` : `${nameOf(e.playerId)} IS FROZEN`);
      play(e.right ? "good" : "bad");
      break;
    case "finished": lane.place = e.place; banner(e.team, "BASE BUILT!", C.amber[1]); play("fanfare"); break;
    case "fueled": banner(e.team, "TANK FULL", C.green[1]); play("points", 0.3); break;
    case "bonus": // launch placings (50/40/30); "base built" pays 0 now
      if (e.points > 0) banner(e.team, `+${e.points} POINTS`, C.amber[1], `${ordinal(e.place)} ${e.stage === "launch" ? "TO FUEL" : "BASE BUILT"}`), play("points", 0.3);
      break;
    case "over": result = e.result; overAt = t; play("podium", 1); break;
  }
}

// ---------- Frame ----------

let last = now();
let scale = 1;
function frame() {
  const t = now();
  const dt = Math.min(0.1, t - last);
  last = t;
  const dpr = devicePixelRatio || 1;
  if (canvas.width !== Math.round(innerWidth * dpr) || canvas.height !== Math.round(innerHeight * dpr)) {
    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
  }
  scale = Math.min(canvas.width / W, canvas.height / H);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);
  ctx.imageSmoothingEnabled = false;
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.clip();

  if (state) interpolate(dt);
  if (!state) backdrop(t), text(ctx, "CONNECTING...", W / 2, H / 2, 8);
  else if (state.phase === "lobby") lobby(t);
  else if (state.phase === "over") over(t);
  else if (state.teams.some((tm) => tm.stage === "draw")) teamDraw(t);
  else race(t, dt);

  ambient(roomStage());
  if (!soundOn() && isMuted()) text(ctx, "SOUND OFF - PRESS M", W - 20, H - 24, 2, "#ffffff99", "right");
  else if (!soundOn()) soundBanner(t); // browsers play sound only after a click on the page (fix plan A3)
  requestAnimationFrame(frame);
}

/** A banner across the bottom until the first click or key press on the big screen. */
function soundBanner(t) {
  ctx.fillStyle = Math.floor(t * 1.2) % 2 ? "#a4661df2" : "#8a2926f2"; // a slow colour change, about once a second
  ctx.fillRect(W / 2 - 420, H - 96, 840, 72);
  text(ctx, "CLICK HERE FOR SOUND", W / 2, H - 60, 4, "#ffffff");
}

/** The stage most teams are in, for the ambient bed (silent once the game is over). */
function roomStage() {
  if (!state || state.phase === "over") return null;
  if (state.phase === "lobby") return "lobby";
  const count = {};
  for (const tm of state.teams) count[tm.stage] = (count[tm.stage] ?? 0) + 1;
  return Object.keys(count).sort((a, b) => count[b] - count[a])[0];
}

setup({ volume: 0.18, muteKey: "gc-screen-mute" });
requestAnimationFrame(frame);
addEventListener("pointerdown", unlock);
addEventListener("keydown", (e) => {
  unlock();
  if (e.key === "m" || e.key === "M") toggleMute();
});

function interpolate(dt) {
  const k = 1 - Math.exp(-dt * 14);
  const t = now();
  for (const p of state.players) {
    let d = shown.get(p.id);
    if (!d) shown.set(p.id, (d = { x: p.x, y: p.y, since: t, moving: false }));
    if (Math.hypot(p.x - d.x, p.y - d.y) > 200) Object.assign(d, { x: p.x, y: p.y }); // a jump: new stage
    d.moving = Math.hypot(p.x - d.x, p.y - d.y) > 1.5;
    d.x += (p.x - d.x) * k;
    d.y += (p.y - d.y) * k;
  }
}

const backdrop = () => ctx.drawImage(stars(480, 270, 2, 0.003), 0, 0, W, H);

// ---------- Lobby ----------

let qr = null;
function qrImage() {
  if (qr) return qr;
  const rows = qrEncode(joinUrl);
  qr = document.createElement("canvas");
  qr.width = qr.height = rows.length + 8;
  const g = qr.getContext("2d");
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, qr.width, qr.height);
  g.fillStyle = "#000000";
  rows.forEach((row, y) => row.forEach((dark, x) => dark && g.fillRect(x + 4, y + 4, 1, 1)));
  return qr;
}

function gridSlots(n, x0, y0, w, h) {
  const cols = Math.max(1, Math.ceil(Math.sqrt((n * w) / h)));
  const rows = Math.max(1, Math.ceil(n / cols));
  const cw = w / cols;
  const ch = h / rows;
  const size = Math.max(1.5, Math.min(5, ch / 34, cw / 26));
  return { size, at: (i) => ({ x: x0 + cw * ((i % cols) + 0.5), y: y0 + ch * (Math.floor(i / cols) + 0.5) + 8 * size }) };
}

let lobbyCount = 0;
function lobby(t) {
  backdrop();
  text(ctx, "GROUND CONTROL", W / 2, 70, 10, "#ffffff");
  const img = qrImage();
  const module = Math.floor(440 / img.width);
  panel(ctx, 70, 180, img.width * module, img.width * module, "#ffffff");
  ctx.drawImage(img, 70, 180, img.width * module, img.width * module);
  text(ctx, "SCAN TO JOIN", 70 + (img.width * module) / 2, 180 + img.width * module + 50, 5, C.amber[1]);
  // The lobby code, for phones that type it in on /play/ instead of scanning.
  text(ctx, `CODE ${room ?? "...."}`, 70 + (img.width * module) / 2, 180 + img.width * module + 115, 7, "#ffffff");
  ctx.font = "bold 24px monospace"; // the link stays lower case: paths are case-sensitive
  ctx.textAlign = "center";
  ctx.fillStyle = "#b8bec7";
  ctx.fillText(`${location.host}/play/`, 70 + (img.width * module) / 2, 180 + img.width * module + 170);
  if (lobbyError) text(ctx, lobbyError, W / 2, H - 40, 4, C.red[1]);

  const players = state.players;
  if (players.length > lobbyCount) play("blip");
  lobbyCount = players.length;
  text(ctx, `${players.length} CREW ON BOARD`, 1190, 160, 5, "#ffffff");
  const grid = gridSlots(players.length, 600, 200, 1280, 840);
  players.forEach((p, i) => {
    const age = t - shown.get(p.id).since;
    const at = grid.at(i);
    const drop = Math.max(0, 1 - age * 3) ** 2 * 300;
    drawCharacter(ctx, p, at.x, at.y - drop, grid.size, null, t, { name: true });
  });
  if (!players.length) text(ctx, "WAITING FOR CREW...", 1240, 560, 5, "#ffffff88");
}

// ---------- Team draw (15 s) ----------

let stamped = false;
function teamDraw(t) {
  backdrop();
  const age = t - (drawAt || t - state.teams[0].stageTime);
  const players = state.players.filter((p) => p.team);
  const lobbyGrid = gridSlots(players.length, 160, 200, 1600, 860);
  // One column per team in play (the host may choose 1, 2 or 3), centred like the race lanes (laneX).
  const ids = state.teams.map((team) => team.id);
  const colX = (i) => ((3 - ids.length) * 640) / 2 + i * 640;
  const columns = Object.fromEntries(ids.map((id) => [id, players.filter((p) => p.team === id)]));
  const colGrid = Object.fromEntries(ids.map((id, i) => [id, gridSlots(columns[id].length, colX(i) + 30, 200, 580, 820)]));
  if (age < 4.5) stamped = false;
  else if (!stamped) (stamped = true), play("stamp");

  if (age > 4.5) {
    ids.forEach((id, i) => {
      ctx.fillStyle = TEAM[id].dark;
      ctx.fillRect(colX(i) + 8, 110, 624, 950);
      ctx.fillStyle = TEAM[id].color;
      ctx.fillRect(colX(i) + 8, 110, 624, 60);
      text(ctx, `${TEAM[id].name} TEAM`, colX(i) + 320, 140, 6);
    });
  }
  text(ctx, age < 4.5 ? "DEALING TEAMS..." : "CHECK YOUR PHONE: CLASSIFIED", W / 2, 60, 6, C.amber[1]);

  players.forEach((p, i) => {
    const shuffle = Math.floor(age * 5);
    const from = lobbyGrid.at((i * 7 + shuffle * 13) % players.length);
    const to = colGrid[p.team].at(columns[p.team].indexOf(p));
    const k = Math.max(0, Math.min(1, (age - 2.5) / 2));
    const e = k * k * (3 - 2 * k);
    const size = lobbyGrid.size + (colGrid[p.team].size - lobbyGrid.size) * e;
    drawCharacter(ctx, p, from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e, size,
      k > 0.5 ? p.team : null, t, { name: k >= 1 }); // the antennas light up in the team colour
  });
}

// ---------- The race ----------

/** Left edge of the i-th lane; fewer than three teams sit in the middle of the screen. */
const laneX = (i) => ((3 - state.teams.length) * LW) / 2 + i * LW;

function race(t) {
  const crewOf = Object.fromEntries(TEAMS.map((id) => [id, []]));
  for (const p of state.players) {
    if (!crewOf[p.team]) continue;
    const d = shown.get(p.id);
    crewOf[p.team].push({ p, x: d.x, y: d.y, moving: d.moving });
  }
  state.teams.forEach((team, i) => {
    const lane = lanes[team.id];
    // Rank by total points, as the podium does (Tal, 29 Nov).
    const ahead = (o) => (o.points ?? 0) - (team.points ?? 0);
    const rank = 1 + state.teams.filter((o) => ahead(o) > 0).length;
    const left = Math.max(0, state.total - state.clock); // game time left (the Mars lane shows it)
    const view = { ...team, crewCount: crewOf[team.id].length, place: lane.place, rank, left };
    const stage = team.stage === "voyage" && lane.liftoff !== null && t - lane.liftoff < 2.6 ? "launch" : team.stage;
    ctx.save();
    ctx.translate(laneX(i), STRIP);
    drawLane({ ctx, team: view, lane, t, crew: crewOf[team.id], ship, px: scale }, stage);
    ctx.restore();
  });
  ctx.fillStyle = C.ink;
  for (let i = 0; i <= state.teams.length; i++) ctx.fillRect(laneX(i) - 3, STRIP, 6, LH);
  raceStrip(t);
}

const earth = () => sprite("earth", 24, 24, (p) => {
  p.disc(12, 12, 11, "#3f78c8").disc(9, 9, 4, "#5aa05a").disc(15, 15, 3.5, "#5aa05a").disc(8, 7, 2, "#ffffff80");
  p.outline(C.ink);
});
const goal = () => sprite("goal", 24, 24, (p) => {
  p.disc(12, 12, 11, "#8a5352").disc(10, 9, 5, "#a87060").disc(16, 16, 3, "#5a323a");
  p.outline(C.ink);
});

function raceStrip() {
  ctx.fillStyle = "#15141b";
  ctx.fillRect(0, 0, W, STRIP);
  ctx.fillStyle = "#2a2c35";
  ctx.fillRect(0, STRIP - 6, W, 6);
  const x0 = 120;
  const x1 = 1560;
  blit(ctx, earth(), 60, 55, 4);
  blit(ctx, goal(), 1620, 55, 4);
  ctx.fillStyle = "#ffffff44";
  for (let x = x0; x < x1; x += 16) ctx.fillRect(x, 54, 8, 3);
  ["LAUNCH", "VOYAGE", "LANDING", "BASE"].forEach((name, i) => {
    const x = x0 + ((i + 1) / 5) * (x1 - x0);
    ctx.fillStyle = "#ffffff66";
    ctx.fillRect(x - 1, 14, 3, 82);
    text(ctx, name, x + 8, 100, 2, "#ffffff88", "left");
  });
  state.teams.forEach((team, i) => {
    const x = x0 + (Math.min(5, team.progress) / 5) * (x1 - x0);
    const y = 26 + i * 28;
    ctx.save();
    ctx.translate(Math.round(x), y);
    ctx.rotate(Math.PI / 2);
    blit(ctx, rocket(team.id), 0, 0, 1.25);
    ctx.restore();
  });
  const left = Math.max(0, state.total - state.clock);
  panel(ctx, 1700, 18, 200, 74, left < 30 && Math.floor(left * 2) % 2 ? C.red[2] : "#2a2c35");
  text(ctx, clock(left), 1800, 56, 7, "#ffffff");
}

// ---------- Game over ----------

const STAGE_LABEL = { launch: "launch", voyage: "ship", landing: "landing", base: "mars" }; // stage scores, as Yasen names them
const PODIUM = 7;
const MOLE = 6;
function over(t) {
  backdrop();
  const age = t - overAt;
  const res = result ?? fallbackResult();
  const moles = res.moles ?? [];
  if (age < PODIUM || !result) return podium(res, age);
  const k = Math.floor((age - PODIUM) / MOLE);
  if (k < moles.length) return moleCard(moles[k], k, moles.length, age - PODIUM - k * MOLE, t);
  awards(res, t);
}

// The screen was opened after the end: rebuild the podium from the last state.
function fallbackResult() {
  const order = [...state.teams].sort((a, b) => (b.points ?? 0) - (a.points ?? 0) || (a.finish ?? Infinity) - (b.finish ?? Infinity) || b.progress - a.progress);
  return { podium: order.map((tm, i) => ({ team: tm.id, place: i + 1, finish: tm.finish, progress: tm.progress, points: tm.points ?? 0, stages: tm.stages ?? {}, players: state.players.filter((p) => p.team === tm.id).length })), moles: [] };
}

function podium(res, age) {
  text(ctx, "MISSION RESULTS", W / 2, 90, 9, C.amber[1]);
  const spots = { 1: [960, 330], 2: [600, 250], 3: [1320, 180] };
  for (const p of res.podium) {
    const [x, h] = spots[p.place] ?? [0, 0];
    const rise = Math.min(1, Math.max(0, age * 1.5 - (3 - p.place) * 0.4));
    const top = 960 - h * rise;
    const tm = TEAM[p.team];
    ctx.fillStyle = C.ink;
    ctx.fillRect(x - 154, top - 4, 308, 960 - top + 4);
    ctx.fillStyle = tm.color;
    ctx.fillRect(x - 150, top, 300, 960 - top);
    ctx.fillStyle = tm.light;
    ctx.fillRect(x - 150, top, 300, 10);
    if (rise < 1) continue;
    text(ctx, ordinal(p.place), x, top + 60, 8);
    blit(ctx, rocket(p.team), x, top - 10, 5, 0.5, 1);
    text(ctx, `${tm.name} TEAM`, x, top - 280, 5);
    text(ctx, `${p.points ?? 0} PTS`, x, top + 130, 6); // the most points wins
    const parts = Object.entries(p.stages ?? {}).map(([id, n]) => `${(STAGE_LABEL[id] ?? id).slice(0, 4).toUpperCase()} ${n}`);
    parts.forEach((line, i) => top + 190 + i * 34 < 950 && text(ctx, line, x, top + 190 + i * 34, 3));
  }
  ctx.fillStyle = "#4c4f57";
  ctx.fillRect(0, 960, W, 120);
}

function moleCard(m, k, n, age, t) {
  text(ctx, `MOLE ${k + 1} OF ${n}`, W / 2, 80, 6, C.amber[1]);
  const p = state.players.find((q) => q.id === m.playerId) ?? { id: m.playerId, name: m.name, avatar: null };
  const home = TEAM[m.team];
  const secret = TEAM[m.forTeam];
  drawCharacter(ctx, p, 480, 900, 24, age > 1.4 ? m.forTeam : m.team, t);
  const lift = Math.min(1, age / 1.2);
  if (lift < 1) {
    ctx.fillStyle = C.ink;
    ctx.fillRect(300, 440 - lift * 560, 380, 340);
    text(ctx, "?", 490, 610 - lift * 560, 16, "#ffffff");
  }
  if (age < 1.2) return;
  const x = 900;
  text(ctx, m.name, x, 260, 9, "#ffffff", "left");
  text(ctx, `SAT IN ${home.name}`, x, 380, 6, home.light, "left");
  text(ctx, `WORKED FOR ${secret.name}`, x, 460, 6, secret.light, "left");
  if (age > 2.2) text(ctx, `SABOTAGES: ${m.sabotages}`, x, 560, 5, "#ffffff", "left");
  if (age > 3) text(ctx, m.caught ? `CAUGHT BY ${nameOf(m.caughtBy)}` : "NEVER CAUGHT", x, 640, 5, m.caught ? C.green[1] : C.red[1], "left");
  if (age > 3.8) {
    text(ctx, m.won ? `${secret.name} BEAT ${home.name}` : `${home.name} BEAT ${secret.name}`, x, 740, 5, "#ffffff", "left");
    text(ctx, m.won ? "THE MOLE WINS!" : "THE MOLE LOSES", x, 820, 7, m.won ? C.amber[1] : "#ffffff88", "left");
  }
  if (age > 0.1 && age < 0.2) play(m.caught ? "good" : "sting", 1);
}

const AWARDS = [
  ["shaker", "HUMAN SHAKER"], ["gunner", "TRIGGER HAPPY"], ["mechanic", "THE MECHANIC"], ["builder", "MASTER BUILDER"],
];
function awards(res, t) {
  text(ctx, "AWARDS", W / 2, 90, 9, C.amber[1]);
  AWARDS.forEach(([key, title], i) => {
    const x = 240 + i * 480;
    panel(ctx, x - 200, 200, 400, 680, "#2a2c35");
    text(ctx, title, x, 250, 4, C.amber[1]);
    const id = res.awards?.[key];
    const p = id && state.players.find((q) => q.id === id);
    if (!p) return text(ctx, "-", x, 560, 8);
    drawCharacter(ctx, p, x, 700, 12, p.team ?? null, t);
    text(ctx, p.name, x, 800, 5);
  });
  const winner = res.podium?.[0];
  if (winner) text(ctx, `${TEAM[winner.team].name} TEAM WINS`, W / 2, 970, 7, TEAM[winner.team].light);
}
