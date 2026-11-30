// Ground Control phone page: join and face scan, team draw, the four stages, roster, mole gesture, result.
// Wire contract: docs/PROTOCOL.md. Rules: src/game-server/game.js.
import { createShip } from "/ship/ship-map.js";
import { startScan } from "./scan.js";
import * as V from "./view.js";
import { TASKS, createRunner } from "/tasks/art/index.js";
import { MARS_TASKS } from "/mars/tasks.js";
import * as Mars from "/mars/scene.js";
import * as Sound from "/screen/sound.js";
import { A } from "/screen/stage-art.js";
import { CLEARING_FROM, ENDING_SECONDS, drawEnding, prepare } from "/landing-art/art/timeline.js";
import { suitOf } from "/suit/art/sprites.js";
import { canUnpack, readMessages } from "/common/inbox.js";

const $ = (id) => document.getElementById(id);
const store = {
  get: (k) => { try { return localStorage.getItem(`gc-${k}`); } catch { return null; } },
  set: (k, v) => { try { v == null ? localStorage.removeItem(`gc-${k}`) : localStorage.setItem(`gc-${k}`, v); } catch {} },
};
const CAPS = { draw: 15, launch: 15, voyage: 180, landing: 20 }; // game.js CONFIG.caps
const VOTE = 8; // game.js CONFIG.voteSeconds
const READY = 3; // game.js CONFIG.readySeconds: GET READY 3-2-1 before the brake bar
const BRAKE = 6; // game.js CONFIG.brakeSeconds
const SITES = [
  { id: "ice", name: "ICE", perk: "Crater: 4 modules, not 5" },
  { id: "plain", name: "PLAIN", perk: "Flat: walk faster" },
  { id: "ridge", name: "RIDGE", perk: "Lander near the plots" },
];
const STAGE_NAMES = { launch: "LAUNCH", voyage: "VOYAGE", landing: "LANDING", base: "BASE", done: "DONE" };
// game.js CONFIG.voyage.tasks: points per task (the gun console pays per hit)
let POINTS = {}; // voyage points per station, from the server's welcome (game.js CONFIG.voyage.tasks)
const buzz = (pattern) => navigator.vibrate?.(pattern);
const clamp01 = (v) => Math.max(0, Math.min(1, v));

// ---------- connection ----------
let ws = null;
let playerId = null;
let token = store.get("token");
// The lobby: from the big screen's QR (/play/?room=CODE), or typed in. A different lobby is a new player.
const urlRoom = new URLSearchParams(location.search).get("room")?.trim().toUpperCase() || null;
let room = urlRoom ?? store.get("room");
if (urlRoom && urlRoom !== store.get("room")) {
  token = null;
  store.set("token", null);
  store.set("ready", null);
}
if (room) store.set("room", room);
let secret = null;
let clue = null; // the Watch Room's camera feeds, for this phone only
let state = null;
let stateAt = 0;
let result = null;
let lastHello = 0;
let screen = "join";

const send = (msg) => ws?.readyState === 1 && ws.send(JSON.stringify(msg));
function hello() {
  lastHello = performance.now();
  // The suit colour picked in the lobby is kept on the phone (a dropped lobby phone joins again as a new player).
  send({ type: "hello", role: "player", compress: canUnpack, room: room ?? undefined, name: store.get("name"), token: token ?? undefined, suit: store.get("suit") ?? undefined });
}
// A socket that died without a close event (phone Wi-Fi, iOS in the background) left the screen frozen:
// no state for 4 s while "open" means dead, so drop it and connect again.
setInterval(() => {
  if (ws?.readyState !== 1 || !state || performance.now() - stateAt < 4000) return;
  ws.onclose = null;
  ws.close();
  $("conn").hidden = false;
  connect();
}, 1000);
function connect() {
  ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`);
  ws.onopen = () => ((stateAt = performance.now()), hello());
  readMessages(ws, onMessage);
  ws.onclose = () => {
    $("conn").hidden = false;
    setTimeout(connect, 1000);
  };
}

function onMessage(msg) {
  if (msg.type === "welcome") {
    if (msg.taskPoints) POINTS = msg.taskPoints;
    $("conn").hidden = true;
    playerId = msg.playerId;
    if (msg.room) store.set("room", (room = msg.room));
    if (msg.token !== token) {
      // A new player on the server (first join, server restart or a new game): a new selfie every game (Yasen, 29 Nov).
      // A phone that only reconnects keeps its token, so it keeps this game's face.
      token = msg.token;
      store.set("token", token);
      store.set("ready", null);
      secret = null;
      if (screen !== "scan") scan();
    } else if (screen === "join") scan();
  } else if (msg.type === "rejoin") {
    // The host started a new game: forget our old player id (it may now be someone else's) and join again.
    playerId = null;
    secret = null;
    hello();
  } else if (msg.type === "secret") {
    secret = msg;
    renderSecret();
  } else if (msg.type === "task") {
    if (msg.ok) openTask(msg.room, msg.seed), Sound.play("confirm");
    else flash({ cooling: "NOT YET", busy: "TAKEN", far: "TOO FAR", broken: "BROKEN" }[msg.why] ?? "NOT NOW", "#8a2926e6");
  } else if (msg.type === "clue") {
    clue = msg;
  } else if (msg.type === "taskEnd") {
    closeTask();
    if (msg.why === "done") flash(`+${msg.points}`, "#2f5a28e6"), Sound.play("done");
  } else if (msg.type === "error" && msg.message === "No such lobby") {
    // A wrong or finished lobby code: ask for the code again (no reconnect loop).
    store.set("room", (room = null));
    store.set("token", (token = null));
    ws.onclose = null;
    ws.close();
    $("conn").hidden = true;
    $("room").hidden = false;
    $("room").value = "";
    $("room").placeholder = "WRONG CODE - TRY AGAIN";
    show("join");
  } else if (msg.type === "error") {
    $("conn").hidden = false;
    $("conn").textContent = msg.message;
  } else if (msg.type === "state") {
    state = msg;
    stateAt = performance.now();
    if (state.phase === "lobby") result = null;
    for (const e of msg.events ?? []) onEvent(e);
    route();
  }
}

function upload(blob) {
  return fetch("/selfie", { method: "POST", headers: { "content-type": "image/jpeg", "x-token": token }, body: blob });
}

// ---------- join, face scan, sensors ----------
function show(id) {
  if (screen === id) return;
  for (const s of document.querySelectorAll(".screen")) s.hidden = s.id !== id;
  screen = id;
}

$("join-form").onsubmit = (e) => {
  e.preventDefault();
  const name = $("name").value.trim().slice(0, 12);
  if (!name) return;
  if (!room) {
    const typed = $("room").value.trim().toUpperCase();
    if (typed.length !== 4) return ($("room").hidden = false), $("room").focus();
    store.set("room", (room = typed));
  }
  store.set("name", name);
  connect();
};

function scan() {
  show("scan");
  startScan(async (blob) => {
    if (blob) upload(blob).catch(() => {}); // not kept on the phone: the next game asks for a new one
    show("arm");
  });
}

const sensors = { motion: false, listening: false };

function listen() {
  if (sensors.listening) return;
  sensors.listening = true;
  addEventListener("devicemotion", onMotion);
  showMotion();
}
function armSensors() {
  // iOS asks once, and only from a tap; both requests start inside the same tap.
  const asks = [globalThis.DeviceMotionEvent, globalThis.DeviceOrientationEvent]
    .map((E) => (typeof E?.requestPermission === "function" ? E.requestPermission().catch(() => "denied") : null));
  Promise.all(asks).finally(listen);
}
const finishSetup = () => {
  store.set("ready", "1");
  route();
};
$("arm-btn").onclick = () => (armSensors(), finishSetup());
$("arm-skip").onclick = finishSetup;

let lastShake = 0;
function onMotion(e) {
  const a = e.acceleration?.x != null ? e.acceleration : e.accelerationIncludingGravity;
  if (a?.x == null) return;
  sensors.motion = true;
  let mag = Math.hypot(a.x, a.y, a.z);
  if (a === e.accelerationIncludingGravity) mag = Math.abs(mag - 9.81);
  const now = performance.now();
  if (mag > (sensors.peak ?? 0)) sensors.peak = mag;
  showMotion();
  // shortcut: thresholds picked by reason, not measured; tune on real phones (README).
  if (mag < 6 || now - lastShake < 90 || stageKey().stage !== "launch") return;
  lastShake = now;
  shake(clamp01(mag / 25));
}
// ---------- routing ----------
const me = () => state?.players.find((p) => p.id === playerId);
const myTeam = () => state?.teams.find((t) => t.id === me()?.team);
function stageKey() {
  const p = me();
  const t = myTeam();
  return { stage: t?.stage ?? "lobby", landing: t?.landing };
}

function route() {
  if (!state || !store.get("ready")) return;
  const p = me();
  if (!p) {
    // Not in this game (the host reset it, or the server restarted): join again with the same name and face.
    if (performance.now() - lastHello > 2000) hello();
    return;
  }
  const team = myTeam();
  waitBar(team);
  document.documentElement.style.setProperty("--team", team ? V.TEAM[team.id][0] : "#ee9234");
  $("frozen").hidden = !p.frozen;
  if (state.phase === "over") return showResult();
  if (!team || team.stage === "lobby") {
    show("lobby");
    helpShown.clear();
    $("help").hidden = true;
    $("lobby-count").textContent = `${state.players.length} on board · wait for the host to start`;
    renderSuits(p);
    return;
  }
  if (team.stage === "draw") return showDraw(team);
  show("game");
  updateGame(p, team);
}

/** A bar along the top that empties with the seconds left, on screens where this phone only waits (fix plan A6).
 *  The lobby has none: the host starts the game by hand, so there is no time to count down. */
function waitBar(team) {
  let left = null;
  let of = 1;
  if (team && state.phase === "running") {
    if (team.stage === "draw") [left, of] = [CAPS.draw - team.stageTime, CAPS.draw];
    else if (team.stage === "landing") {
      const waiting = team.landing === "touchdown" || acted === `${team.stage}|${team.landing}`; // voted or braked: wait for the rest
      const end = team.landing === "vote" ? VOTE : team.landing === "brake" ? team.landingAt + BRAKE : CAPS.landing;
      const from = team.landing === "vote" ? 0 : team.landing === "brake" ? team.landingAt : (touchdown?.at ?? team.landingAt);
      if (waiting) [left, of] = [end - team.stageTime, end - from];
    }
  }
  $("wait").hidden = left === null;
  if (left !== null) $("wait").firstChild.style.width = `${clamp01(left / Math.max(0.1, of)) * 100}%`;
}
let acted = ""; // "landing|vote" once this phone voted, "landing|brake" once it braked

/** One instruction line under the picture, on every game screen (fix plan A8). */
function tipFor(team, stage, landing) {
  if (stage === "launch") return tapMode ? "TAP AS FAST AS YOU CAN!" : "SHAKE YOUR PHONE!";
  if (stage === "voyage") {
    const stations = team.voyage?.stations ?? {};
    return Object.values(stations).some((s) => s.broken) ? "ROOM ON FIRE: HOLD 2 S AT IT TO REPAIR" : "FOLLOW THE ARROW TO A ROOM, TAP START";
  }
  if (stage === "landing") return { vote: "VOTE WHERE TO LAND", ready: "GET READY TO BRAKE", brake: "TAP BRAKE WHEN THE BAR IS GREEN" }[landing] ?? "TOUCHING DOWN…";
  if (stage === "base") return "CARRY MODULES TO THE PLOTS";
  return "WATCH THE BIG SCREEN";
}

// ---------- "what do I do" card (fix plan C4): existing stage art + two lines, ~3 s or until tapped; HELP shows it again ----------
const HELP = {
  launch: (t) => [A.rocket(t.id), "SHAKE YOUR PHONE TO FILL THE TANK!", "Can't shake? After 4 s you get a TAP button."],
  voyage: () => [A.badge("bridge"), "WALK TO A ROOM, TAP START, PLAY ITS TASK.", "Follow the arrow. Every finished task pays points."],
  fire: (t, room) => [A.badge(room), "A ROOM IS ON FIRE!", "Stand at its station and hold the button for 2 s."],
  landing: (t) => [A.lander(t.id), "VOTE A SITE, THEN TAP BRAKE IN THE GREEN.", "Bright green 10 points, light green 5."],
  base: (t) => [A.siteCard(t.site ?? "plain", t.id), "CARRY MODULES FROM THE LANDER TO THE PLOTS.", "Then start them and keep them running."],
};
const helpShown = new Set(); // per game: each card shows once by itself
let helpTimer = null;
function showHelp(kind, team, room) {
  helpShown.add(kind);
  const [art, line, sub] = HELP[kind](team, room);
  const pic = document.createElement("canvas");
  pic.className = "art";
  pic.width = art.width;
  pic.height = art.height;
  pic.getContext("2d").drawImage(art, 0, 0);
  const el = $("help");
  el.replaceChildren(pic, Object.assign(document.createElement("p"), { textContent: line }), Object.assign(document.createElement("small"), { textContent: `${sub} Tap to close.` }));
  el.hidden = false;
  clearTimeout(helpTimer);
  helpTimer = setTimeout(() => (el.hidden = true), 3000);
}
$("help").onclick = () => ($("help").hidden = true);
$("help-btn").onclick = () => {
  const team = myTeam();
  if (!team) return;
  const fire = Object.entries(team.voyage?.stations ?? {}).find(([, s]) => s.broken)?.[0];
  if (team.stage === "voyage" && fire) showHelp("fire", team, fire);
  else if (HELP[team.stage]) showHelp(team.stage, team);
};

// ---------- lobby: the suit colour picker ----------
// Twelve buttons; a tap sends the colour (the server accepts it in the lobby only) and keeps it on this phone.
function renderSuits(p) {
  const box = $("suits");
  if (!box.children.length) {
    box.append(...V.SUIT_NAMES.map((suit) => {
      const b = document.createElement("button");
      b.className = "suit";
      b.dataset.suit = suit;
      b.style.background = V.SUITS[suit].tones[0];
      b.setAttribute("aria-label", `${suit} suit`);
      b.onclick = () => {
        store.set("suit", suit);
        send({ type: "suit", suit });
        buzz(10);
        Sound.play("tap");
      };
      return b;
    }));
  }
  for (const b of box.children) b.setAttribute("aria-pressed", String(b.dataset.suit === p.suit));
}

// ---------- team draw and the secret card ----------
function showDraw(team) {
  show("draw");
  const flash = team.stageTime < 3;
  $("team-flash").hidden = false;
  $("card").hidden = true; // the CLASSIFIED card: moles are off for now (game.js CONFIG.moles)
  if (!$("team-name").dataset.team || $("team-name").dataset.team !== team.id) {
    $("team-name").dataset.team = team.id;
    $("team-name").replaceChildren(V.pxElement(`TEAM ${team.id}`, 7, "#ffffff"));
  }
  const left = Math.max(0, Math.ceil(CAPS.draw - team.stageTime)); // so people know the next step is coming
  if ($("draw-count").dataset.left !== String(left)) {
    $("draw-count").dataset.left = left;
    $("draw-count").replaceChildren(V.pxElement(`LAUNCH IN ${left}`, 3, "#ffffff"));
  }
  if (flash && !showDraw.buzzed) buzz([80, 60, 80]);
  showDraw.buzzed = flash;
}

function renderSecret() {
  const mole = secret?.role === "mole";
  $("secret-title").replaceChildren(
    ...(mole ? [V.pxElement("MOLE", 6, V.TEAM[secret.forTeam]?.[1] ?? "#ffffff")] : [V.pxElement("CREW", 6, "#ffffff")]),
  );
  // Both texts are about as long, so a glance at a neighbour's card gives nothing away.
  $("secret-text").textContent = mole
    ? `You secretly work for Team ${secret.forTeam}. Hold your team badge 1 s to sabotage.`
    : "Get your team to the planet first. Tap a face in the crew list to accuse.";
  updateBadgeDot();
}

const card = $("card");
card.onpointerdown = (e) => {
  card.setPointerCapture(e.pointerId);
  $("card-hidden").hidden = true;
  $("card-secret").hidden = false;
  if (!secret) $("secret-text").textContent = "Decoding…";
  buzz(20);
  Sound.play("secret", 1); // the same sound for crew and moles
};
card.onpointerup = card.onpointercancel = () => {
  $("card-hidden").hidden = false;
  $("card-secret").hidden = true;
};

// ---------- the game screen ----------
let ship = null;
let shipMap = null;
let art = null;
fetch("/ship/ship-map.json").then((r) => r.json()).then((map) => {
  shipMap = map;
  ship = createShip(map);
  art = V.blueprintArt(map);
});
function loadArt() {
  if (loadArt.started || !shipMap) return;
  loadArt.started = true;
  // Painting the pixel ship takes a moment, so start it before the voyage.
  setTimeout(() => V.loadShipArt(shipMap).then((a) => (art = a)), 50);
}

let controlsKey = "";
let local = null; // predicted position of this player (voyage and base)
let localKey = "";
let aim = { x: 0.5, y: 0.5 }; // the gun console's crosshair (set by its task screen)
let fixStart = null;
let kick = 0; // shake animation strength on the launch view
let touchdown = null;
// Tal's landing ending (docs/LANDING-IMPLEMENTATION.md), kept apart from `touchdown`: it plays on over Mars
// when the touchdown and the stage change arrive in the same tick.
let ending = null; // { team, site, soft, accuracy, start } from the touchdown event
let brakedAt = null; // brake time at which this phone tapped BRAKE
const HOLD = [2.1, 2.6]; // landing still on after the ending (an early brake): loop the cheer / smoke until Mars
/** Seconds into the ending, or null when none is playing. */
function endingTime(stage, now = performance.now()) {
  if (!ending) return null;
  const t = (now - ending.start) / 1000;
  if (stage === "landing" && t >= HOLD[1]) return HOLD[0] + ((t - HOLD[0]) % (HOLD[1] - HOLD[0]));
  return t < ENDING_SECONDS ? t : null;
}
let suspect = null;
let sabotageTry = 0;
let sabotageReady = 0;
const joy = { x: 0, y: 0 };
const keys = new Set();

function updateGame(p, team) {
  loadArt();
  const label = STAGE_NAMES[team.stage] ?? team.stage.toUpperCase();
  const left = CAPS[team.stage] ? Math.max(0, Math.ceil(CAPS[team.stage] - team.stageTime)) : Math.max(0, Math.ceil(state.total - state.clock));
  if (team.mars && team.stage === "base") marsBar(team);
  else setPx($("stage-label"), team.stage === "done" ? label : `${label} ${left}`, 3);
  setPx($("badge-name"), team.id, 3, "#ffffff");

  const { stage, landing } = stageKey();
  const key = `${stage}|${stage === "landing" ? landing : ""}`;
  const walkKey = stage;
  const walking = stage === "base" || stage === "voyage";
  if (walking && (walkKey !== localKey || !local || Math.hypot(p.x - local.x, p.y - local.y) > 60)) local = { x: p.x, y: p.y };
  localKey = walkKey;
  if (!helpShown.has(stage) && HELP[stage] && endingTime(stage) === null) showHelp(stage, team); // Mars help after the ending
  const fire = Object.entries(team.voyage?.stations ?? {}).find(([, s]) => s.broken)?.[0];
  if (stage === "voyage" && fire && !helpShown.has("fire")) showHelp("fire", team, fire);
  if (key !== controlsKey) {
    controlsKey = key;
    buildControls(stage, landing, team);
    if (key === "landing|vote") prepare(viewEl.clientWidth, viewEl.clientHeight, { team: team.id, suit: suitOf(p), who: who(p) }); // build the ending's pieces now
  }
  const tip = tipFor(team, stage, landing);
  if ($("tip").textContent !== tip) $("tip").textContent = tip;
  if (stage === "landing" && landing === "vote") {
    document.querySelectorAll(".site").forEach((el, i) => (el.querySelector("i").textContent = `${team.votes[i]} votes`));
  }
  if (!$("roster").hidden) renderRoster();
  // A task screen the server no longer knows about (a lost taskEnd) closes by itself, so the phone never sticks.
  if (taskOpen && p.task !== taskOpen.room) {
    if (performance.now() - taskOpen.since > 1500) closeTask();
  } else if (taskOpen) taskOpen.since = performance.now();
}

/** The Mars top bar, as in the phone design (public/mars-drafts/art/phone.js): the points largest, then time left. */
function marsBar(team) {
  const el = $("stage-label");
  const s = Math.max(0, Math.ceil(state.total - state.clock));
  const time = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const key = `mars|${team.points ?? 0}|${time}`;
  if (el.dataset.text === key) return;
  el.dataset.text = key;
  const points = document.createElement("div");
  points.className = "mars-points";
  points.append(V.pxElement(String(team.points ?? 0), 4, "#ffd57d"), V.pxElement("POINTS", 2, "#ffffff"));
  const clock = document.createElement("div");
  clock.className = "mars-time";
  clock.append(V.pxElement(time, 3, "#ffffff"));
  el.replaceChildren(points, clock);
}

function setPx(el, text, scale, color) {
  if (el.dataset.text === text) return;
  el.dataset.text = text;
  el.replaceChildren(V.pxElement(text, scale, color));
}

function bigButton(text, scale = 5) {
  const b = document.createElement("button");
  b.className = "big";
  b.setAttribute("aria-label", text);
  b.append(V.pxElement(text, scale));
  return b;
}

/** A press that fires on touch-down (no 300 ms click delay), with a pressed look. */
function press(el, onDown, onUp) {
  el.onpointerdown = (e) => {
    e.preventDefault();
    el.setPointerCapture?.(e.pointerId);
    el.classList.add("down");
    Sound.play("tap");
    onDown();
  };
  el.onpointerup = el.onpointercancel = () => {
    if (!el.classList.contains("down")) return;
    el.classList.remove("down");
    onUp?.();
  };
}

function joystick() {
  const el = document.createElement("div");
  el.className = "joy";
  el.innerHTML = "<b hidden></b><span>drag to walk</span>";
  const knob = el.querySelector("b");
  let start = null;
  el.onpointerdown = (e) => {
    el.setPointerCapture(e.pointerId);
    const r = el.getBoundingClientRect();
    start = { x: e.clientX, y: e.clientY, left: r.left, top: r.top };
    knob.hidden = false;
    el.onpointermove(e);
  };
  el.onpointermove = (e) => {
    if (!start) return;
    let dx = (e.clientX - start.x) / 50;
    let dy = (e.clientY - start.y) / 50;
    const len = Math.hypot(dx, dy);
    if (len > 1) [dx, dy] = [dx / len, dy / len];
    Object.assign(joy, { x: dx, y: dy });
    knob.style.left = `${start.x - start.left + dx * 50}px`;
    knob.style.top = `${start.y - start.top + dy * 50}px`;
  };
  el.onpointerup = el.onpointercancel = () => {
    start = null;
    Object.assign(joy, { x: 0, y: 0 });
    knob.hidden = true;
  };
  return el;
}

const controls = {};
function buildControls(stage, landing, team) {
  const box = $("controls");
  box.replaceChildren();
  for (const k of Object.keys(controls)) delete controls[k];
  acted = "";
  Object.assign(joy, { x: 0, y: 0 });
  fixStart = null;
  const note = (text) => {
    const n = document.createElement("div");
    n.className = "note";
    n.textContent = text;
    box.append(n);
  };

  if (stage === "launch") {
    // Real shaking fuels. A phone that sends no shake in the first 4 s gets a TAP button instead (B4, that phone only).
    // Until then a tap here just asks iOS for the motion sensor.
    tapMode = false;
    launchShakes = 0;
    const b = bigButton("SHAKE!", 5);
    press(b, () => tapMode && shake(TAP_POWER));
    controls.launch = b;
    launchStart = performance.now();
    b.onclick = armSensors; // iOS grants motion only from a click or touchend, never from a pointerdown
    box.append(b);
    note(`SENT ${tapsSent}`);
    box.lastChild.id = "taps-sent";
    note("");
    box.lastChild.id = "motion-state";
    showMotion();
  } else if (stage === "base" || stage === "voyage") {
    box.append(joystick());
    const col = document.createElement("div");
    col.className = "col";
    const act = bigButton("", 3);
    act.classList.add("ring");
    act.hidden = true;
    col.append(act);
    box.append(col);
    controls.act = act;
    if (stage === "voyage") {
      // START a task, or HOLD TO REPAIR a broken room.
      press(act, () => {
        const s = ship?.stationAt(local.x, local.y);
        if (s && myTeam()?.voyage?.stations[s.room]?.broken) {
          fixStart = performance.now();
          send({ type: "hold", targetId: s.id });
        } else if (s) send({ type: "task", room: s.room });
        buzz(20);
      }, () => {
        if (!fixStart) return;
        fixStart = null;
        send({ type: "release" });
      });
    } else {
      // Mars: the button does what its words say (scene.js action).
      press(act, () => {
        if (controls.marsMsg) send(controls.marsMsg);
        buzz(20);
      });
    }
  } else if (stage === "landing" && landing === "vote") {
    SITES.forEach((site, i) => {
      const b = document.createElement("button");
      b.className = "big site";
      b.setAttribute("aria-label", `${site.name}: ${site.perk}`);
      // The site's card from the stage design, with the team's lander on it.
      const card = V.siteCard(site.id, team.id);
      card.className = "site-card";
      b.append(card, V.pxElement(site.name, 3));
      b.insertAdjacentHTML("beforeend", `<span>${site.perk}</span><i>${team.votes[i]} votes</i>`);
      b.onclick = () => {
        send({ type: "vote", siteId: site.id });
        acted = "landing|vote";
        document.querySelectorAll(".site").forEach((el) => el.classList.toggle("picked", el === b));
        buzz(20);
      };
      box.append(b);
    });
  } else if (stage === "landing" && landing === "brake") {
    const b = bigButton("BRAKE", 7);
    brakedAt = null;
    press(b, () => {
      send({ type: "brake" });
      acted = "landing|brake";
      brakedAt = team.stageTime - team.landingAt + Math.min(0.3, (performance.now() - stateAt) / 1000);
      b.disabled = true;
      b.replaceChildren(V.pxElement("BRAKED", 5));
      buzz(60);
    });
    box.append(b);
  } else if (stage === "landing" && landing === "ready") {
    note("Get ready: the brake bar comes next");
  } else if (stage === "landing") {
    note("Touching down…");
  } else if (stage === "done") {
    note("Your base is built. Watch the big screen!");
  }
}

let tapMode = false; // B4: this phone sent no shake for 4 s, so it taps instead
let launchStart = 0;
let launchShakes = 0;
const TAP_POWER = 0.5; // shortcut: a tap counts as a medium shake; tune after a test with a phone that can't shake
let tapsSent = 0; // shown under the launch button: compare with the host page to find lost taps
/** Debug line under the launch button: does this phone give motion at all, and how hard is the hardest shake so far (6 counts). */
function showMotion() {
  const el = document.getElementById("motion-state");
  if (!el) return;
  if (!isSecureContext) el.textContent = "NO MOTION: NEEDS HTTPS";
  else if (!sensors.listening) el.textContent = "TAP SHAKE! TO TURN ON MOTION";
  else if (!sensors.motion) el.textContent = "NO MOTION SENSOR DATA";
  else el.textContent = `MOTION OK · PEAK ${Math.round(sensors.peak ?? 0)}/6`;
}
function shake(power) {
  const sent = ws?.readyState === 1; // send() itself returns nothing useful
  send({ type: "shake", power });
  launchShakes++;
  tapsSent += sent ? 1 : 0;
  const count = document.getElementById("taps-sent");
  if (count) count.textContent = `SENT ${tapsSent}${sent ? "" : " - NOT CONNECTED"}`;
  kick = 1;
}

const viewEl = $("view");

// Keyboard walking, for testing on a laptop.
addEventListener("keydown", (e) => keys.add(e.key));
addEventListener("keyup", (e) => keys.delete(e.key));
function walkVector() {
  const kx = (keys.has("ArrowRight") || keys.has("d")) - (keys.has("ArrowLeft") || keys.has("a"));
  const ky = (keys.has("ArrowDown") || keys.has("s")) - (keys.has("ArrowUp") || keys.has("w"));
  return kx || ky ? { x: kx / Math.hypot(kx, ky), y: ky / Math.hypot(kx, ky) } : joy;
}

let lastSent = { move: 0, aim: 0 };
let sentPos = null;
function updateInput(dt, now) {
  const p = me();
  const team = myTeam();
  if (!p || !team) return;
  const { stage } = stageKey();
  kick = Math.max(0, kick - dt * 4);
  if (stage === "launch" && !tapMode && !launchShakes && controls.launch && now - launchStart >= 4000) {
    tapMode = true;
    controls.launch.replaceChildren(V.pxElement("TAP!", 5));
    controls.launch.setAttribute("aria-label", "TAP!");
  }

  if (local && (stage === "base" || stage === "voyage")) {
    const v = walkVector();
    if ((v.x || v.y) && !p.frozen && !fixStart && !taskOpen) {
      const garage = team.mars && team.modules.some((m) => m.kind === "garage" && m.state === "running") ? 1.15 : 1; // CONFIG.mars.garageSpeed
      const step = 120 * (stage === "base" && team.site === "plain" ? 1.4 : 1) * (stage === "base" ? garage : 1) * dt; // game.js walkSpeed
      local = stage === "voyage"
        ? (ship ? ship.move(local, v.x * step, v.y * step) : local)
        : { x: Math.max(0, Math.min(960, local.x + v.x * step)), y: Math.max(0, Math.min(1680, local.y + v.y * step)) };
    }
    if (now - lastSent.move >= 100 && (!sentPos || sentPos.x !== local.x || sentPos.y !== local.y)) {
      send({ type: "move", x: Math.round(local.x * 10) / 10, y: Math.round(local.y * 10) / 10 });
      sentPos = { ...local };
      lastSent.move = now;
    }
  }
  // Context button: START or HOLD TO REPAIR at a station; on Mars, what the button will do here.
  const act = controls.act;
  if (!act) return;
  if (stage === "voyage") {
    // One button at a station: START +points, or why not now.
    const s = ship?.stationAt(local.x, local.y);
    const info = (s && team.voyage?.stations[s.room]) || {};
    if (!info.broken && fixStart) { // walked off, or someone repaired it
      fixStart = null;
      send({ type: "release" });
    }
    act.style.setProperty("--p", fixStart ? Math.min(1, (now - fixStart) / 2000) : 0);
    let text = null;
    if (info.broken) text = "HOLD TO REPAIR";
    else if (s && s.room === "commons") {
      const cooling = info.cooling ?? [];
      text = (info.taken ?? 0) + cooling.length >= 2 ? (cooling.length ? `WAIT ${Math.ceil(Math.min(...cooling))}` : "BUSY") : "START +2/HIT";
    } else if (s) text = info.taken ? "BUSY" : info.cooling ? `WAIT ${Math.ceil(info.cooling)}` : `START +${POINTS[s.room] ?? 0}`;
    act.hidden = !text || !!taskOpen;
    if (text && act.dataset.text !== text) {
      act.dataset.text = text;
      act.replaceChildren(V.pxElement(text, 3));
    }
    return;
  }
  if (team.mars) {
    // Mars: one button that says what it will do here.
    const doing = Mars.action(team, { ...p, x: local.x, y: local.y });
    controls.marsMsg = doing?.[1] ?? null;
    const text = doing?.[0] ?? null;
    act.hidden = !text || !!taskOpen;
    act.classList.toggle("grey", text === "BUSY");
    if (text && act.dataset.text !== text) {
      act.dataset.text = text;
      // One word a line, as in the phone design: PLACE / +5, DELIVER / FOOD / +15.
      const lines = document.createElement("div");
      lines.className = "lines";
      lines.append(...text.split(" ").map((word) => V.pxElement(word, word.length > 7 ? 3 : 4)));
      act.replaceChildren(lines);
    }
  }
}

// Other players move 10 times a second; ease their figures between updates.
const shown = new Map();
function smooth(p, dt) {
  const s = shown.get(p.id) ?? { x: p.x, y: p.y };
  const k = Math.min(1, dt * 12);
  if (Math.hypot(p.x - s.x, p.y - s.y) > 80) Object.assign(s, { x: p.x, y: p.y });
  s.x += (p.x - s.x) * k;
  s.y += (p.y - s.y) * k;
  shown.set(p.id, s);
  return s;
}

let facingLeft = false; // this player's astronaut walks left after the stick last pointed left
/** Is this player walking, and which way they face. */
function stride() {
  const v = walkVector();
  if (v.x) facingLeft = v.x < 0;
  return { moving: !!(v.x || v.y), left: facingLeft };
}
function crew(team, p, dt) {
  const look = (o) => ({ id: o.id, suit: o.suit, team: team.id, bot: o.bot, name: o.name, face: V.faceOf(o) });
  return state.players
    .filter((o) => o.team === team.id && o.id !== p.id && o.connected)
    .map((o) => {
      const s = smooth(o, dt);
      const dx = o.x - s.x; // still to go: which way they walk
      if (Math.abs(dx) > 0.2) s.left = dx < 0;
      return { x: s.x, y: s.y, ...look(o), moving: Math.hypot(dx, o.y - s.y) > 0.5, left: !!s.left };
    })
    .concat([{ ...local, ...look(p), ...stride(), self: true }]);
}

function sizeCanvas(el) {
  const dpr = devicePixelRatio || 1;
  const w = el.clientWidth;
  const h = el.clientHeight;
  if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) {
    el.width = Math.round(w * dpr);
    el.height = Math.round(h * dpr);
  }
  const ctx = el.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = false;
  return { ctx, w, h, dpr };
}

function drawGame(now, dt) {
  const p = me();
  const team = myTeam();
  if (!p || !team) return;
  const { ctx, w, h, dpr } = sizeCanvas(viewEl);
  const since = Math.min(0.3, (now - stateAt) / 1000);
  const time = now / 1000;
  const { stage } = stageKey();
  const end = endingTime(stage, now);
  const drawEnd = () => drawEnding(ctx, w, h, { ...ending, t: end, suit: suitOf(p), who: who(p) });
  if (end !== null && end < CLEARING_FROM) return drawEnd(); // the ending covers the whole view
  if (stage === "launch") V.drawLaunch(ctx, w, h, { team, time, kick });
  else if (stage === "voyage" && art && local) {
    // The arrow points at the nearest station that is free now.
    const stations = team.voyage?.stations ?? {};
    const target = shipMap.stations
      .filter((s) => !stations[s.room]?.cooling && !stations[s.room]?.taken)
      .sort((a, b) => Math.hypot(a.x - local.x, a.y - local.y) - Math.hypot(b.x - local.x, b.y - local.y))[0];
    try {
      V.drawShipView(ctx, w, h, dpr, { art, pos: local, crew: crew(team, p, dt), team, target, time });
    } catch (e) {
      console.warn("ship art failed, back to the blueprint", e);
      art = V.blueprintArt(shipMap);
    }
  } else if (stage === "landing") V.drawLanding(ctx, w, h, { team, since, brakedAt });
  else if (stage === "base" && local) {
    const arrow = Mars.nextUseful(team, { ...p, x: local.x, y: local.y });
    V.drawMars(ctx, w, h, dpr, { team, players: state.players, pos: { ...local, ...stride() }, meId: p.id, time, arrow });
  } else if (stage === "done") V.drawDone(ctx, w, h, { team, time });
  if (end !== null) drawEnd(); // the clearing dust over Mars
}
const who = (p) => (V.faceOf(p) ? { image: V.faceOf(p) } : { kind: "grin" });

// ---------- voyage task overlay ----------
// The task screens of /tasks run inside the phone page; the server decides, the screen only plays.
let taskOpen = null;
function openTask(room, seed) {
  closeTask();
  const task = [...TASKS, ...MARS_TASKS].find((t) => t.id === room);
  if (!task) return send({ type: "taskCancel" });
  const W = 180;
  const H = 360;
  const box = document.createElement("div");
  box.id = "task";
  box.style.cssText = "position:fixed;inset:0;z-index:20;background:#07080d;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px";
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  canvas.style.cssText = "height:calc(100% - 64px);max-width:100%;aspect-ratio:1/2;image-rendering:pixelated;touch-action:none";
  canvas.setAttribute("aria-label", `${task.room}: ${task.name}`);
  const close = document.createElement("button");
  close.className = "small";
  close.textContent = "Close";
  close.onclick = () => {
    send({ type: "taskCancel" });
    closeTask();
  };
  box.append(canvas, close);
  document.body.append(box);
  // The gun console plays against the server's rocks and score (tasks/art/gunnery.js, server mode).
  const link = room === "commons" ? {
    rocks: () => myTeam()?.voyage?.rocks ?? [],
    points: () => 0,
    aim: (a) => { aim = a; },
    fire: () => send({ type: "fire" }),
  } : null;
  // The Watch Room shows the clue the server sent just before "task ok", with names instead of ids.
  const feeds = room === "watch-room" && clue && {
    room: clue.room,
    feeds: clue.feeds.map((f) => ({ room: f.room, players: f.players.map((w) => ({ ...w, name: state.players.find((o) => o.id === w.id)?.name ?? "?" })) })),
  };
  const runner = createRunner(task, seed, link || feeds || null);
  if (runner.game.tilt) box.prepend(Object.assign(document.createElement("p"), { className: "tip", textContent: "TILT TO DODGE" }));
  const ctx = canvas.getContext("2d");
  const point = (e) => {
    const r = canvas.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
  };
  canvas.onpointerdown = (e) => {
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    runner.down(...point(e));
  };
  // A tilt task (the helm): a tap asks iOS for the tilt sensor, from touchend or click as iOS requires.
  const askTilt = () => window.DeviceOrientationEvent?.requestPermission?.().catch(() => {});
  if (runner.game.tilt) for (const type of ["touchend", "click"]) box.addEventListener(type, askTilt);
  canvas.onpointermove = (e) => runner.move(...point(e));
  canvas.onpointerup = canvas.onpointercancel = (e) => runner.up(...point(e));
  const onTiltTask = (e) => e.gamma !== null && runner.game.tilt?.(e.gamma, e.beta);
  addEventListener("deviceorientation", onTiltTask);
  let last = performance.now();
  let sentDone = false;
  const open = { room, box, stop: false, onTiltTask, since: performance.now() };
  taskOpen = open;
  const loop = (now) => {
    if (open.stop) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    runner.step(dt);
    if (room === "commons" && now - lastSent.aim >= 100) {
      send({ type: "aim", x: Math.round(aim.x * 1000) / 1000, y: Math.round(aim.y * 1000) / 1000 });
      lastSent.aim = now;
    }
    if (runner.status === "done" && !sentDone) {
      sentDone = true;
      send({ type: "taskDone", room });
      buzz(40);
      setTimeout(() => taskOpen === open && closeTask(), 800);
    }
    const { picture, shake } = runner.render();
    ctx.fillStyle = "#07080d";
    ctx.fillRect(0, 0, W, H);
    ctx.putImageData(new ImageData(new Uint8ClampedArray(picture.data.buffer), W, H), shake, 0);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
function closeTask() {
  if (!taskOpen) return;
  taskOpen.stop = true;
  removeEventListener("deviceorientation", taskOpen.onTiltTask);
  taskOpen.box.remove();
  taskOpen = null;
}

// ---------- events ----------
let flashTimer = null;
function flash(text, color, sub = "") {
  const el = $("flash");
  el.replaceChildren(V.pxElement(text, text.length > 10 ? 4 : 6, "#ffffff"));
  if (sub) el.append(V.pxElement(sub, 3, "#ffffff"));
  el.style.background = color;
  el.hidden = false;
  el.style.animation = "none";
  void el.offsetWidth; // restart the fade
  el.style.animation = "";
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => (el.hidden = true), 1800);
}

function onEvent(e) {
  const p = me();
  if (!p) return;
  if (e.type === "over") return (result = e.result);
  if (e.type === "team" && e.playerId === p.id) return flash(`TEAM ${e.team}`, V.TEAM[e.team][0], "YOU JOINED");
  if (e.team !== p.team) return;
  const translucent = (hex) => `${hex}e6`;
  if (e.type === "sabotaged") {
    if (performance.now() - sabotageTry < 1500) sabotageReady = performance.now() + 20000; // it was ours
    if (myTeam()?.mars) flash("SABOTAGE!", "#8a2926db", "LOOSE BOLTS"); // Mars: the phone design's red screen
    else flash("SABOTAGE!", translucent(V.TEAM.red[2]));
    buzz([80, 50, 80, 50, 80]);
  } else if (e.type === "impact") {
    kick = 1;
    buzz(120);
  } else if (e.type === "broke") buzz(40), Sound.play("alarm", 0.5);
  else if (e.type === "repaired" && e.playerId === p.id) {
    fixStart = null;
    buzz([30, 30, 30]);
    Sound.play("confirm");
  } else if (e.type === "hit" && e.playerId === p.id) buzz(25);
  else if (e.type === "bonus" && e.team === p.team && e.points > 0) flash(`+${e.points}`, translucent("#a4661d"), `${["", "1ST", "2ND", "3RD"][e.place] ?? ""} ${e.stage === "base" ? "BASE BUILT" : e.stage === "launch" ? "TO FUEL" : `OUT OF ${e.stage.toUpperCase()}`}`);
  else if (e.type === "fueled") flash("TANK FULL", translucent("#2f5a28"));
  else if (e.type === "brakePoints" && e.playerId === p.id) flash(e.points ? `+${e.points}` : "MISSED", translucent(e.points ? "#2f5a28" : "#8a2926"), e.points ? "POINTS FOR YOUR TEAM" : "NO POINTS");
  else if (e.type === "stage" && STAGE_NAMES[e.stage] && e.stage !== "done") {
    if (e.stage !== "base") ending = null; // only the change to Mars can come during the ending
    // After an early brake the ending held its last scene; the dust curtain now clears to Mars.
    else if (ending && performance.now() - ending.start > HOLD[1] * 1000) ending.start = performance.now() - HOLD[1] * 1000;
    if (!ending) flash(STAGE_NAMES[e.stage], translucent(V.TEAM[p.team][2]), ""); // the ending has its own plates
    touchdown = null;
  } else if (e.type === "touchdown") {
    touchdown = { ...e, at: myTeam()?.stageTime };
    ending = { team: e.team, site: myTeam()?.site ?? "plain", soft: e.soft, accuracy: e.accuracy, start: performance.now() };
    setTimeout(() => { // at contact in the art (0.6 s)
      buzz(e.soft ? 80 : [200, 80, 200]);
      Sound.play("thud");
    }, 600);
  } else if (e.type === "verdict") {
    suspect = null;
    const who = state.players.find((o) => o.id === e.playerId)?.name ?? "";
    if (!e.right) sabotageReady = 0; // a wrong verdict recharges the mole at once (game.js)
    flash(e.right ? "MOLE CAUGHT" : "WRONG!", translucent(e.right ? "#436633" : "#8a2926"), e.right ? `${who} - BOOST` : `${who} IS FROZEN`);
  } else if (e.type === "finished") {
    flash(`${["", "1ST", "2ND", "3RD"][e.place] ?? ""} PLACE`, translucent("#a4661d"), "BASE BUILT");
    buzz([100, 50, 100, 50, 300]);
  }
}

// ---------- roster and suspects ----------
// ---------- sound: light and quiet, on from the first tap (iOS needs a tap), off with the SND button ----------
Sound.setup({ volume: 0.12, muteKey: "gc-phone-mute" });
for (const type of ["pointerdown", "touchend"]) addEventListener(type, Sound.unlock, { capture: true, passive: true });
const soundBtn = $("sound-btn");
soundBtn.setAttribute("aria-pressed", String(!Sound.isMuted()));
soundBtn.onclick = () => {
  soundBtn.setAttribute("aria-pressed", String(!Sound.toggleMute()));
  Sound.play("tap");
};

$("roster-btn").onclick = () => {
  $("roster").hidden = false;
  renderRoster();
};
$("roster-close").onclick = () => ($("roster").hidden = true);
function renderRoster() {
  const p = me();
  const mates = state.players.filter((o) => o.team === p?.team && o.id !== p.id);
  const sig = JSON.stringify([suspect, mates.map((o) => [o.id, o.avatar, o.connected])]);
  if ($("roster-list").dataset.sig === sig) return;
  $("roster-list").dataset.sig = sig;
  $("roster-list").replaceChildren(...mates.map((o) => {
    const b = document.createElement("button");
    b.className = `mate${suspect === o.id ? " marked" : ""}`;
    b.append(V.faceElement(o, 64), o.name);
    if (suspect === o.id) b.append(Object.assign(document.createElement("b"), { textContent: "SUSPECT" }));
    b.onclick = () => {
      suspect = suspect === o.id ? null : o.id;
      send({ type: "suspect", playerId: suspect });
      buzz(15);
      renderRoster();
    };
    return b;
  }));
}

// ---------- the mole's hidden gesture: hold the team badge for 1 s ----------
const badge = $("badge");
let badgeTimer = null;
badge.onpointerdown = (e) => {
  e.preventDefault();
  badgeTimer = setTimeout(() => {
    sabotageTry = performance.now();
    send({ type: "sabotage" }); // crew phones send it too and the server ignores it, so the gesture looks the same
  }, 1000);
};
badge.onpointerup = badge.onpointercancel = badge.onpointerleave = () => clearTimeout(badgeTimer);
badge.oncontextmenu = (e) => e.preventDefault();
function updateBadgeDot() {
  const charging = secret?.role === "mole" && !secret.off && performance.now() < sabotageReady;
  $("badge-dot").classList.toggle("dim", charging);
}

// ---------- result ----------
function heroTitle(res, p) {
  const mole = res.moles.find((m) => m.playerId === p.id);
  const a = res.awards;
  if (mole) return mole.caught ? "BUSTED" : mole.won ? "MASTER OF DISGUISE" : "DOUBLE AGENT";
  if (res.moles.some((m) => m.caughtBy === p.id)) return "DETECTIVE";
  if (a.gunner === p.id) return "TRIGGER HAPPY";
  if (a.mechanic === p.id) return "THE MECHANIC";
  if (a.builder === p.id) return "HEAVY LIFTER";
  if (a.shaker === p.id) return "HUMAN METRONOME";
  return res.podium.find((t) => t.team === p.team)?.place === 1 ? "CHAMPION CREW" : "LOYAL CREW";
}

function showResult() {
  show("result");
  $("help").hidden = true;
  const el = $("result");
  if (!result) {
    el.replaceChildren(V.pxElement("MISSION OVER", 4));
    return;
  }
  if (el.result === result) return;
  el.result = result;
  const p = me();
  const ordinal = ["", "1ST", "2ND", "3RD"];
  const podium = document.createElement("div");
  podium.className = "podium";
  for (const place of [2, 1, 3]) {
    const t = result.podium.find((x) => x.place === place);
    if (!t) continue;
    const col = document.createElement("div");
    col.style.height = `${[0, 100, 72, 50][place]}%`;
    col.style.background = V.TEAM[t.team][0];
    col.append(V.pxElement(ordinal[place], 3, "#ffffff"), V.pxElement(t.team, 2, "#ffffff"), `${t.points ?? 0} POINTS`); // the most points wins
    podium.append(col);
  }
  const moles = document.createElement("div");
  moles.className = "moles";
  for (const m of result.moles) {
    const row = document.createElement("div");
    row.append(V.faceElement(state.players.find((o) => o.id === m.playerId), 44));
    row.insertAdjacentHTML("beforeend", `<span><b>${escape(m.name)}</b> in ${m.team} worked for ${m.forTeam}<br>${m.sabotages} sabotage${m.sabotages === 1 ? "" : "s"} · ${m.caught ? "caught" : "never caught"}</span>`);
    moles.append(row);
  }
  const hero = document.createElement("div");
  hero.className = "hero";
  const face = V.portraitElement(p, 2);
  face.className = "face";
  const mine = result.podium.find((t) => t.team === p.team);
  hero.append(face, V.pxElement(p.name, 3, "#ffe14d"), V.pxElement(heroTitle(result, p), 3, "#ffffff"),
    V.pxElement(`YOU ${p.points ?? 0} POINTS`, 2), V.pxElement(`TEAM ${mine?.points ?? 0} POINTS`, 2)); // fix plan A9
  el.replaceChildren(
    V.pxElement("MISSION OVER", 4),
    podium,
    ...(result.moles.length ? [V.pxElement("THE MOLES", 3), moles] : []), // moles are off for now
    V.pxElement("YOUR CARD", 3),
    hero,
  );
}
const escape = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

// ---------- frame loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
  last = now;
  if (screen === "game") {
    updateInput(dt, now);
    drawGame(now, dt);
    updateBadgeDot();
  } else if (screen === "lobby" && me()) {
    const { ctx, w, h } = sizeCanvas($("lobby-view"));
    V.drawLobby(ctx, w, h, { me: me(), players: state.players, time: now / 1000 });
  }
  requestAnimationFrame(frame);
}

// ---------- start ----------
store.set("selfie", null); // older builds kept the last selfie on the phone; every game takes a new one now
document.querySelectorAll(".px[data-px]").forEach((el) => el.replaceChildren(V.pxElement(el.dataset.px, Number(el.dataset.scale), "#ffffff")));
$("room").hidden = !!room; // no lobby from the QR: type the code shown on the big screen
if (store.get("name") && token && room) {
  if (store.get("ready")) {
    listen(); // Android keeps sensor access; iOS must ask again after a reload, from a tap
    // iOS grants the sensor only from a touchend or click, not from a pointerdown.
    const armOnce = () => (removeEventListener("touchend", armOnce), removeEventListener("click", armOnce), armSensors());
    addEventListener("touchend", armOnce);
    addEventListener("click", armOnce);
    show("lobby");
  }
  connect();
} else {
  $("name").value = store.get("name") ?? "";
}
requestAnimationFrame(frame);
