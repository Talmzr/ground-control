// The big screen: lobby with QR, team draw, three racing lanes with the race strip, and the end.
// Talks to the server as role "screen" (docs/PROTOCOL.md). Design space 1920 x 1080, letterboxed.

import { qrEncode } from "./qr.js";
import { play, soundOn, unlock } from "./sound.js";
import { C, NEUTRAL, TEAM, blit, drawCharacter, panel, rocket, sprite, stars, text } from "./art.js";
import { LH, LW, STAGE_NAME, clock, drawLane, laneToScreen, ordinal } from "./lanes.js";

const W = 1920;
const H = 1080;
const STRIP = H - LH; // 110
const TEAMS = ["red", "blue", "green"];
const SITE_NAME = { ice: "ICE CRATER", plain: "FLAT PLAIN", ridge: "RIDGE" };
const canvas = document.getElementById("screen");
const ctx = canvas.getContext("2d");
const joinUrl = `${location.origin}/play/`;

let state = null;
let result = null;
let overAt = 0;
let drawAt = 0;
let lanes = {};
const shown = new Map(); // player id -> interpolated position, and when we first saw them
const ship = { data: null, art: null, space: null };
const now = () => performance.now() / 1000;
const newLane = () => ({ liftoff: null, touch: null, fx: [], banners: [], shakeUntil: 0, fuelUp: 0, rocks: new Map(), fuel: 0, place: null });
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
  ws.onopen = () => ws.send(JSON.stringify({ type: "hello", role: "screen" }));
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.type === "state") onState(msg);
  };
  ws.onclose = () => setTimeout(connect, 1000);
}
connect();

function onState(s) {
  if (s.phase === "lobby" && state && state.phase !== "lobby") resetView(); // the host reset the game
  const t = now();
  const byTeam = Object.fromEntries(s.teams.map((tm) => [tm.id, tm]));
  for (const e of s.events) onEvent(e, t, byTeam);
  for (const tm of s.teams) {
    const lane = lanes[tm.id];
    if (tm.fuel > lane.fuel + 0.01) lane.fuelUp = t + 0.3;
    lane.fuel = tm.fuel;
    const rocks = tm.voyage?.rocks ?? tm.asteroids ?? []; // the gun console's rocks (voyage), or flight's
    const ids = new Set(rocks.map((a) => a.id));
    for (const id of lane.rocks.keys()) if (!ids.has(id)) lane.rocks.delete(id);
    for (const a of rocks) {
      const r = lane.rocks.get(a.id);
      if (r) r.target = a.y;
      else lane.rocks.set(a.id, { id: a.id, x: a.x, y: a.y, target: a.y });
    }
  }
  state = s;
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
      if (e.stage === "flight") { lane.liftoff = t; play("liftoff"); }
      if (e.stage === "landing") lane.touch = null;
      if (e.stage !== "done" && e.stage !== "draw") banner(e.team, STAGE_NAME[e.stage], C.amber[1]);
      break;
    case "fault": case "broke": play("alarm", 0.4); break;
    case "fixed": case "repaired": play("fixed"); break;
    case "impact": {
      if (teams[e.team]?.stage === "voyage") { play("boom"); break; } // the gun console's rocks are on the phones only
      const r = lane.rocks.get(e.asteroid);
      const s = laneToScreen(r ? r.x : 0.5, 1);
      lane.fx.push({ kind: "boom", x: s.x, y: s.y, t0: t });
      lane.shakeUntil = t + 0.35;
      play("boom");
      break;
    }
    case "scored": { // Mars: every point scored, as a feed line and a "+N" rising where it happened
      const who = state?.players.find((q) => q.id === e.playerId);
      lane.feed = [...(lane.feed ?? []), { text: `+${e.points} ${nameOf(e.playerId)}`, t0: t }];
      if (who) lane.marsPops = [...(lane.marsPops ?? []), { text: `+${e.points}`, x: who.x, y: who.y, t0: t }];
      play("clank");
      break;
    }
    case "running": play("fixed"); break;
    case "taskDone": {
      if (teams[e.team]?.stage === "base") break; // Mars tasks are in the "scored" feed
      const who = nameOf(e.playerId);
      const station = ship.data?.stations.find((s) => s.room === e.room);
      lane.feed = [...(lane.feed ?? []), { text: `+${e.points} ${who}`, t0: t }];
      if (station) lane.pops = [...(lane.pops ?? []), { text: `+${e.points}`, x: station.x, y: station.y, t0: t }];
      play("fixed");
      break;
    }
    case "hit": {
      if (teams[e.team]?.stage === "voyage") { play("laser"); break; }
      const r = lane.rocks.get(e.asteroid);
      if (!r) break;
      const s = laneToScreen(r.x, r.y);
      lane.fx.push({ kind: "laser", from: { x: LW / 2, y: laneToScreen(0, 1).y - 40 }, x: s.x, y: s.y, t0: t });
      lane.rocks.delete(e.asteroid);
      play("laser");
      break;
    }
    case "swap": banner(e.team, "ROLES SWAP", C.blue[1], "GUNNERS <> ENGINEERS"); play("blip"); break;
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
    case "bonus": // placing points for leaving a race stage first, second, ...
      if (e.points > 0) banner(e.team, `+${e.points} POINTS`, C.amber[1], `${ordinal(e.place)} OUT OF ${e.stage.toUpperCase()}`);
      break;
    case "over": result = e.result; overAt = t; play("fanfare"); break;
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

  if (!soundOn()) text(ctx, "CLICK FOR SOUND", W - 20, H - 24, 2, "#ffffff99", "right");
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
addEventListener("pointerdown", unlock);
addEventListener("keydown", unlock);

function interpolate(dt) {
  const k = 1 - Math.exp(-dt * 14);
  const t = now();
  for (const p of state.players) {
    let d = shown.get(p.id);
    if (!d) shown.set(p.id, (d = { x: p.x, y: p.y, ax: p.aim.x, ay: p.aim.y, since: t, moving: false }));
    if (Math.hypot(p.x - d.x, p.y - d.y) > 200) Object.assign(d, { x: p.x, y: p.y }); // a jump: new stage
    d.moving = Math.hypot(p.x - d.x, p.y - d.y) > 1.5;
    d.x += (p.x - d.x) * k;
    d.y += (p.y - d.y) * k;
    d.ax += (p.aim.x - d.ax) * k;
    d.ay += (p.aim.y - d.ay) * k;
  }
  for (const lane of Object.values(lanes)) {
    for (const r of lane.rocks.values()) {
      r.y += dt / 4; // asteroids fall a lane in 4 s (game.js asteroidFall)
      r.target += dt / 4;
      r.y += (r.target - r.y) * k;
    }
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
  ctx.font = "bold 30px monospace"; // the link stays lower case: paths are case-sensitive
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(joinUrl.replace(/^https?:\/\//, ""), 70 + (img.width * module) / 2, 180 + img.width * module + 110);

  const players = state.players;
  if (players.length > lobbyCount) play("blip");
  lobbyCount = players.length;
  text(ctx, `${players.length} CREW ON BOARD`, 1190, 160, 5, "#ffffff");
  const grid = gridSlots(players.length, 600, 200, 1280, 840);
  players.forEach((p, i) => {
    const age = t - shown.get(p.id).since;
    const at = grid.at(i);
    const drop = Math.max(0, 1 - age * 3) ** 2 * 300;
    const yaw = age < 1.2 ? (age / 1.2) * Math.PI * 2 : Math.sin(t + i) * 0.3;
    drawCharacter(ctx, p, at.x, at.y - drop, grid.size, NEUTRAL, t, { yaw, name: true });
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
  const columns = Object.fromEntries(TEAMS.map((id) => [id, players.filter((p) => p.team === id)]));
  const colGrid = Object.fromEntries(TEAMS.map((id, i) => [id, gridSlots(columns[id].length, i * 640 + 30, 200, 580, 820)]));
  if (age < 4.5) stamped = false;
  else if (!stamped) (stamped = true), play("stamp");

  if (age > 4.5) {
    TEAMS.forEach((id, i) => {
      ctx.fillStyle = TEAM[id].dark;
      ctx.fillRect(i * 640 + 8, 110, 624, 950);
      ctx.fillStyle = TEAM[id].color;
      ctx.fillRect(i * 640 + 8, 110, 624, 60);
      text(ctx, `${TEAM[id].name} TEAM`, i * 640 + 320, 140, 6);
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
      k > 0.5 ? TEAM[p.team].color : NEUTRAL, t, { name: k >= 1 });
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
    crewOf[p.team].push({ p, x: d.x, y: d.y, ax: d.ax, ay: d.ay, moving: d.moving });
  }
  state.teams.forEach((team, i) => {
    const lane = lanes[team.id];
    // Rank by points: the winner is the team with the most points.
    const rank = 1 + state.teams.filter((o) => (o.points ?? 0) > (team.points ?? 0)).length;
    const left = Math.max(0, state.total - state.clock); // game time left (the Mars lane shows it)
    const view = { ...team, crewCount: crewOf[team.id].length, place: lane.place, rank, left };
    const stage = team.stage === "flight" && lane.liftoff !== null && t - lane.liftoff < 2.6 ? "launch" : team.stage;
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
  return { podium: order.map((tm, i) => ({ team: tm.id, place: i + 1, finish: tm.finish, progress: tm.progress, points: tm.points ?? 0 })), moles: [] };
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
    text(ctx, `${p.points ?? 0} POINTS`, x, top + 130, 6);
  }
  ctx.fillStyle = "#4c4f57";
  ctx.fillRect(0, 960, W, 120);
}

function moleCard(m, k, n, age, t) {
  text(ctx, `MOLE ${k + 1} OF ${n}`, W / 2, 80, 6, C.amber[1]);
  const p = state.players.find((q) => q.id === m.playerId) ?? { id: m.playerId, name: m.name, avatar: null };
  const home = TEAM[m.team];
  const secret = TEAM[m.forTeam];
  drawCharacter(ctx, p, 480, 900, 24, age > 1.4 ? secret.color : home.color, t, { yaw: Math.min(1, age / 1.4) * Math.PI * 2 });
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
    drawCharacter(ctx, p, x, 700, 12, TEAM[p.team]?.color ?? NEUTRAL, t, { yaw: Math.sin(t + i) * 0.4 });
    text(ctx, p.name, x, 800, 5);
  });
  const winner = res.podium?.[0];
  if (winner) text(ctx, `${TEAM[winner.team].name} TEAM WINS`, W / 2, 970, 7, TEAM[winner.team].light);
}
