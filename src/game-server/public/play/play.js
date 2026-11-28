// Ground Control phone page: join and face scan, team draw, the four stages, roster, mole gesture, result.
// Wire contract: docs/PROTOCOL.md. Rules: src/game-server/game.js.
import { createShip } from "/ship/ship-map.js";
import { startScan } from "./scan.js";
import * as V from "./view.js";
import { TASKS, createRunner } from "/tasks/art/index.js";
import { MARS_TASKS } from "/mars/tasks.js";
import * as Mars from "/mars/scene.js";

const $ = (id) => document.getElementById(id);
const store = {
  get: (k) => { try { return localStorage.getItem(`gc-${k}`); } catch { return null; } },
  set: (k, v) => { try { v == null ? localStorage.removeItem(`gc-${k}`) : localStorage.setItem(`gc-${k}`, v); } catch {} },
};
const CAPS = { draw: 15, launch: 30, flight: 90, voyage: 135, landing: 35 }; // game.js CONFIG.caps
const SITES = [
  { id: "ice", name: "ICE", perk: "Crater: 4 modules, not 5" },
  { id: "plain", name: "PLAIN", perk: "Flat: walk faster" },
  { id: "ridge", name: "RIDGE", perk: "Lander near the plots" },
];
const STAGE_NAMES = { launch: "LAUNCH", flight: "FLIGHT", voyage: "VOYAGE", landing: "LANDING", base: "BASE", done: "DONE" };
// game.js CONFIG.voyage.tasks: points per task (the gun console pays per hit)
const POINTS = { "commons": 2, "bridge": 15, "port-thruster": 15, "starboard-thruster": 15, "fusion-core": 15, "lookout": 5, "power-bay": 10, "hydroponics": 10, "signal-deck": 5, "chart-room": 10, "sick-bay": 5, "cargo-hold": 5, "watch-room": 5 };
const buzz = (pattern) => navigator.vibrate?.(pattern);
const clamp01 = (v) => Math.max(0, Math.min(1, v));

// ---------- connection ----------
let ws = null;
let playerId = null;
let token = store.get("token");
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
  send({ type: "hello", role: "player", name: store.get("name"), token: token ?? undefined });
}
function connect() {
  ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`);
  ws.onopen = hello;
  ws.onmessage = (e) => onMessage(JSON.parse(e.data));
  ws.onclose = () => {
    $("conn").hidden = false;
    setTimeout(connect, 1000);
  };
}

function onMessage(msg) {
  if (msg.type === "welcome") {
    $("conn").hidden = true;
    playerId = msg.playerId;
    if (msg.token !== token) {
      // A new player on the server (first join, server restart or game reset): send the saved face again.
      token = msg.token;
      store.set("token", token);
      secret = null;
      const face = store.get("selfie");
      if (face) fetch(face).then((r) => r.blob()).then(upload).catch(() => {});
    }
    if (screen === "join") scan();
  } else if (msg.type === "rejoin") {
    // The host started a new game: forget our old player id (it may now be someone else's) and join again.
    playerId = null;
    secret = null;
    hello();
  } else if (msg.type === "secret") {
    secret = msg;
    renderSecret();
  } else if (msg.type === "task") {
    if (msg.ok) openTask(msg.room, msg.seed);
    else flash({ cooling: "NOT YET", busy: "TAKEN", far: "TOO FAR", broken: "BROKEN" }[msg.why] ?? "NOT NOW", "#8a2926e6");
  } else if (msg.type === "clue") {
    clue = msg;
  } else if (msg.type === "taskEnd") {
    closeTask();
    if (msg.why === "done") flash(`+${msg.points}`, "#2f5a28e6");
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
  store.set("name", name);
  connect();
};

function scan() {
  show("scan");
  startScan(async (blob) => {
    if (blob) {
      const reader = new FileReader();
      reader.onload = () => store.set("selfie", reader.result); // kept to resend after a reset
      reader.readAsDataURL(blob);
      upload(blob).catch(() => {});
    }
    show("arm");
  });
}

const sensors = { motion: false, tilt: false, listening: false };
let tiltBase = null; // beta when the gunner started: tilt is measured from how the phone is held

function listen() {
  if (sensors.listening) return;
  sensors.listening = true;
  addEventListener("devicemotion", onMotion);
  addEventListener("deviceorientation", onTilt);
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
  // shortcut: thresholds picked by reason, not measured; tune on real phones (README).
  if (mag < 6 || now - lastShake < 90 || stageKey().stage !== "launch") return;
  lastShake = now;
  shake(clamp01(mag / 25));
}
function onTilt(e) {
  if (e.gamma == null || e.beta == null) return;
  sensors.tilt = true;
  const { stage, role } = stageKey();
  if (stage !== "flight" || role !== "gunner" || performance.now() < dragUntil) return;
  if (tiltBase === null) tiltBase = e.beta;
  aim = { x: clamp01(0.5 + e.gamma / 35), y: clamp01(0.5 + (e.beta - tiltBase) / 30) };
}

// ---------- routing ----------
const me = () => state?.players.find((p) => p.id === playerId);
const myTeam = () => state?.teams.find((t) => t.id === me()?.team);
function stageKey() {
  const p = me();
  const t = myTeam();
  return { stage: t?.stage ?? "lobby", role: p?.role, landing: t?.landing };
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
  document.documentElement.style.setProperty("--team", team ? V.TEAM[team.id][0] : "#ee9234");
  $("frozen").hidden = !p.frozen;
  if (state.phase === "over") return showResult();
  if (!team || team.stage === "lobby") {
    show("lobby");
    $("lobby-count").textContent = `${state.players.length} on board`;
    return;
  }
  if (team.stage === "draw") return showDraw(team);
  show("game");
  updateGame(p, team);
}

// ---------- team draw and the secret card ----------
function showDraw(team) {
  show("draw");
  const flash = team.stageTime < 3;
  $("team-flash").hidden = !flash;
  $("card").hidden = flash;
  if (!$("team-name").dataset.team || $("team-name").dataset.team !== team.id) {
    $("team-name").dataset.team = team.id;
    $("team-name").replaceChildren(V.pxElement(`TEAM ${team.id}`, 7, "#ffffff"));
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
  // Painting the pixel ship takes a moment, so start it before the flight stage.
  setTimeout(() => V.loadShipArt(shipMap).then((a) => (art = a)), 50);
}

let controlsKey = "";
let local = null; // predicted position of this player (engineer and base)
let localKey = "";
let aim = { x: 0.5, y: 0.5 };
let dragUntil = 0;
let fixStart = null;
let kick = 0; // shake animation strength on the launch view
let touchdown = null;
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

  const { stage, role, landing } = stageKey();
  const key = `${stage}|${role}|${stage === "landing" ? landing : ""}`;
  const walkKey = `${stage}|${role}`;
  const walking = stage === "base" || stage === "voyage" || (stage === "flight" && role === "engineer");
  if (walking && (walkKey !== localKey || !local || Math.hypot(p.x - local.x, p.y - local.y) > 60)) local = { x: p.x, y: p.y };
  localKey = walkKey;
  if (key !== controlsKey) {
    controlsKey = key;
    buildControls(stage, role, landing, team);
  }
  if (stage === "landing" && landing === "vote") {
    document.querySelectorAll(".site").forEach((el, i) => (el.querySelector("i").textContent = `${team.votes[i]} votes`));
  }
  if (!$("roster").hidden) renderRoster();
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
function buildControls(stage, role, landing, team) {
  const box = $("controls");
  box.replaceChildren();
  for (const k of Object.keys(controls)) delete controls[k];
  Object.assign(joy, { x: 0, y: 0 });
  fixStart = null;
  const note = (text) => {
    const n = document.createElement("div");
    n.className = "note";
    n.textContent = text;
    box.append(n);
  };

  if (stage === "launch") {
    const b = bigButton(sensors.motion ? "SHAKE" : "TAP TAP TAP", 5);
    press(b, () => shake(1)); // a tap counts as one full shake (Tal, 28 Nov: taps did not register well at 0.7)
    box.append(b);
    note(`SENT ${tapsSent}`);
    box.lastChild.id = "taps-sent";
  } else if (stage === "flight" && role === "gunner") {
    tiltBase = null;
    const fire = bigButton("FIRE", 7);
    press(fire, () => {
      send({ type: "fire" });
      buzz(15);
    });
    box.append(fire);
    if (sensors.tilt) {
      const centre = document.createElement("button");
      centre.className = "big grey";
      centre.style.flex = "0 0 30%";
      centre.append(V.pxElement("CENTRE", 2));
      centre.onclick = () => (tiltBase = null);
      box.append(centre);
    }
  } else if (stage === "flight" || stage === "base" || stage === "voyage") {
    box.append(joystick());
    const col = document.createElement("div");
    col.className = "col";
    const act = bigButton(stage === "base" ? "LIFT" : "HOLD TO FIX", stage === "base" ? 5 : 3);
    act.classList.add("ring");
    act.hidden = true;
    col.append(act);
    box.append(col);
    controls.act = act;
    if (stage === "voyage") {
      // START a task, or HOLD TO REPAIR a broken room (as Flight's hold to fix).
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
    } else if (stage === "flight") {
      press(act, () => {
        const s = ship?.stationAt(local.x, local.y);
        if (!s) return;
        fixStart = performance.now();
        send({ type: "hold", targetId: s.id });
      }, () => {
        fixStart = null;
        send({ type: "release" });
      });
    } else {
      press(act, () => {
        const p = me();
        if (myTeam()?.mars) {
          // Mars: the button does what its words say (scene.js action).
          if (controls.marsMsg) send(controls.marsMsg);
          buzz(20);
          return;
        }
        if (p.carrying !== null) send({ type: "release" });
        else if (controls.module) send({ type: "hold", targetId: controls.module.id });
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
        document.querySelectorAll(".site").forEach((el) => el.classList.toggle("picked", el === b));
        buzz(20);
      };
      box.append(b);
    });
  } else if (stage === "landing" && landing === "brake") {
    const b = bigButton("BRAKE", 7);
    press(b, () => {
      send({ type: "brake" });
      b.disabled = true;
      b.replaceChildren(V.pxElement("BRAKED", 5));
      buzz(60);
    });
    box.append(b);
  } else if (stage === "landing") {
    note("Touching down…");
  } else if (stage === "done") {
    note("Your base is built. Watch the big screen!");
  }
}

let tapsSent = 0; // shown under the launch button: compare with the host page to find lost taps
function shake(power) {
  const sent = ws?.readyState === 1; // send() itself returns nothing useful
  send({ type: "shake", power });
  tapsSent += sent ? 1 : 0;
  const count = document.getElementById("taps-sent");
  if (count) count.textContent = `SENT ${tapsSent}${sent ? "" : " - NOT CONNECTED"}`;
  kick = 1;
}

// The lane view doubles as a drag pad for aiming (relative, so the finger never hides the crosshair).
const viewEl = $("view");
let dragFrom = null;
viewEl.onpointerdown = (e) => {
  if (stageKey().role !== "gunner") return;
  viewEl.setPointerCapture(e.pointerId);
  dragFrom = { x: e.clientX, y: e.clientY };
};
viewEl.onpointermove = (e) => {
  if (!dragFrom) return;
  const r = viewEl.getBoundingClientRect();
  aim = {
    x: clamp01(aim.x + ((e.clientX - dragFrom.x) / r.width) * 1.3),
    y: clamp01(aim.y + ((e.clientY - dragFrom.y) / V.laneHeight(r.height)) * 1.3),
  };
  dragFrom = { x: e.clientX, y: e.clientY };
  dragUntil = performance.now() + 1000; // the finger wins over tilt for a second
};
viewEl.onpointerup = viewEl.onpointercancel = () => (dragFrom = null);

// Keyboard walking, for testing on a laptop.
addEventListener("keydown", (e) => keys.add(e.key));
addEventListener("keyup", (e) => keys.delete(e.key));
function walkVector() {
  const kx = (keys.has("ArrowRight") || keys.has("d")) - (keys.has("ArrowLeft") || keys.has("a"));
  const ky = (keys.has("ArrowDown") || keys.has("s")) - (keys.has("ArrowUp") || keys.has("w"));
  return kx || ky ? { x: kx / Math.hypot(kx, ky), y: ky / Math.hypot(kx, ky) } : joy;
}

let lastSent = { move: 0, aim: 0 };
let sentAim = null;
let sentPos = null;
function updateInput(dt, now) {
  const p = me();
  const team = myTeam();
  if (!p || !team) return;
  const { stage, role } = stageKey();
  kick = Math.max(0, kick - dt * 4);

  if (local && (stage === "base" || stage === "voyage" || (stage === "flight" && role === "engineer"))) {
    const v = walkVector();
    if ((v.x || v.y) && !p.frozen && !fixStart && !taskOpen) {
      const garage = team.mars && team.modules.some((m) => m.kind === "garage" && m.state === "running") ? 1.15 : 1; // CONFIG.mars.garageSpeed
      const step = 120 * (stage === "base" && team.site === "plain" ? 1.4 : 1) * (stage === "base" ? garage : 1) * dt; // game.js walkSpeed
      local = stage === "flight" || stage === "voyage"
        ? (ship ? ship.move(local, v.x * step, v.y * step) : local)
        : { x: Math.max(0, Math.min(960, local.x + v.x * step)), y: Math.max(0, Math.min(1680, local.y + v.y * step)) };
    }
    if (now - lastSent.move >= 100 && (!sentPos || sentPos.x !== local.x || sentPos.y !== local.y)) {
      send({ type: "move", x: Math.round(local.x * 10) / 10, y: Math.round(local.y * 10) / 10 });
      sentPos = { ...local };
      lastSent.move = now;
    }
  }
  if (stage === "flight" && role === "gunner" && now - lastSent.aim >= 100 && (sentAim?.x !== aim.x || sentAim?.y !== aim.y)) {
    send({ type: "aim", x: Math.round(aim.x * 1000) / 1000, y: Math.round(aim.y * 1000) / 1000 });
    sentAim = aim;
    lastSent.aim = now;
  }

  // Context buttons: FIX at a faulted station, LIFT near a free module, DROP while carrying.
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
  if (stage === "flight") {
    const s = ship?.stationAt(local.x, local.y);
    const on = !!s && team.faults.includes(s.room);
    if (!on && fixStart) {
      fixStart = null;
      send({ type: "release" });
    }
    act.hidden = !on;
    act.style.setProperty("--p", fixStart ? Math.min(1, (now - fixStart) / 2000) : 0);
  } else if (team.mars) {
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
  } else {
    const free = team.modules.filter((m) => !m.placed && !m.carrier);
    const near = free
      .map((m) => ({ m, d: Math.hypot(m.x - p.x, m.y - p.y) }))
      .sort((a, b) => a.d - b.d)[0];
    controls.module = near && near.d <= 50 ? near.m : null; // the server checks 50 from its own position
    const carrying = p.carrying !== null;
    const plot = carrying && nearestPlot(team, local);
    const text = carrying ? (plot && plot.d <= 60 ? "PLACE" : "DROP") : "LIFT";
    act.hidden = !carrying && !controls.module;
    if (act.dataset.text !== text) {
      act.dataset.text = text;
      act.replaceChildren(V.pxElement(text, 5));
    }
  }
}

function nearestPlot(team, pos) {
  return team.plots
    .filter((p) => p.module === null)
    .map((p) => ({ ...p, d: Math.hypot(p.x - pos.x, p.y - pos.y) }))
    .sort((a, b) => a.d - b.d)[0];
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

function crew(team, p, dt, role) {
  const color = V.TEAM[team.id][0];
  return state.players
    .filter((o) => o.team === team.id && o.id !== p.id && (!role || o.role === role) && o.connected)
    .map((o) => ({ ...smooth(o, dt), id: o.id, color, name: o.name, face: V.faceOf(o), moving: true }))
    .concat([{ ...local, id: p.id, color, name: p.name, face: V.faceOf(p), moving: !!(joy.x || joy.y), self: true }]);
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
  const { stage, role } = stageKey();
  if (stage === "launch") V.drawLaunch(ctx, w, h, { team, time, kick });
  else if (stage === "flight" && role === "gunner") {
    const others = state.players.filter((o) => o.team === team.id && o.role === "gunner" && o.id !== p.id).map((o) => o.aim);
    V.drawLane(ctx, w, h, { team, color: V.TEAM[team.id][1], aim, others, since, time });
  } else if (stage === "voyage" && art && local) {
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
  } else if (stage === "flight" && art && local) {
    const target = team.faults
      .map((room) => shipMap.stations.find((s) => s.room === room))
      .filter(Boolean)
      .sort((a, b) => Math.hypot(a.x - local.x, a.y - local.y) - Math.hypot(b.x - local.x, b.y - local.y))[0];
    try {
      V.drawShipView(ctx, w, h, dpr, { art, pos: local, crew: crew(team, p, dt, "engineer"), team, target, time });
    } catch (e) {
      console.warn("ship art failed, back to the blueprint", e);
      art = V.blueprintArt(shipMap);
    }
  } else if (stage === "landing") V.drawLanding(ctx, w, h, { team, since, touchdown, time });
  else if (stage === "base" && local && team.mars) {
    const arrow = Mars.nextUseful(team, { ...p, x: local.x, y: local.y });
    V.drawMars(ctx, w, h, dpr, { team, players: state.players, pos: local, meId: p.id, time, arrow });
  } else if (stage === "base" && local) {
    const target = p.carrying !== null ? nearestPlot(team, local) : null;
    V.drawBase(ctx, w, h, dpr, { team, pos: local, crew: crew(team, p, dt), target, time, meId: p.id });
  } else if (stage === "done") V.drawDone(ctx, w, h, { team, time });
}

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
  const ctx = canvas.getContext("2d");
  const point = (e) => {
    const r = canvas.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
  };
  canvas.onpointerdown = (e) => {
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    if (runner.game.tilt) window.DeviceOrientationEvent?.requestPermission?.().catch(() => {});
    runner.down(...point(e));
  };
  canvas.onpointermove = (e) => runner.move(...point(e));
  canvas.onpointerup = canvas.onpointercancel = (e) => runner.up(...point(e));
  const onTiltTask = (e) => e.gamma !== null && runner.game.tilt?.(e.gamma, e.beta);
  addEventListener("deviceorientation", onTiltTask);
  let last = performance.now();
  let sentDone = false;
  const open = { room, box, stop: false, onTiltTask };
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
  } else if (e.type === "fault" || e.type === "broke") buzz(40);
  else if ((e.type === "fixed" || e.type === "repaired") && e.playerId === p.id) {
    fixStart = null;
    buzz([30, 30, 30]);
  } else if (e.type === "hit" && e.playerId === p.id) buzz(25);
  else if (e.type === "bonus" && e.team === p.team && e.points > 0) flash(`+${e.points}`, translucent("#a4661d"), `${["", "1ST", "2ND", "3RD"][e.place] ?? ""} ${e.stage === "base" ? "BASE BUILT" : `OUT OF ${e.stage.toUpperCase()}`}`);
  else if (e.type === "swap") flash(p.role === "gunner" ? "GUNNER" : "ENGINEER", translucent("#2f7f86"), "NOW YOU ARE A");
  else if (e.type === "stage" && STAGE_NAMES[e.stage] && e.stage !== "done") {
    flash(STAGE_NAMES[e.stage], translucent(V.TEAM[p.team][2]), e.stage === "flight" ? `YOU ARE ${p.role === "gunner" ? "A GUNNER" : "AN ENGINEER"}` : "");
    touchdown = null;
  } else if (e.type === "touchdown") {
    touchdown = e;
    flash(e.soft ? "SOFT LANDING" : "HARD LANDING", translucent(e.soft ? "#436633" : "#8a2926"));
    buzz(e.soft ? 80 : [200, 80, 200]);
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
    col.append(V.pxElement(ordinal[place], 3, "#ffffff"), V.pxElement(t.team, 2, "#ffffff"), `${t.points ?? 0} PTS`); // the most points wins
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
  const face = V.faceElement(p, 96);
  face.className = "face";
  hero.append(face, V.pxElement(p.name, 3, "#ffe14d"), V.pxElement(heroTitle(result, p), 3, "#ffffff"));
  el.replaceChildren(
    V.pxElement("MISSION OVER", 4),
    podium,
    V.pxElement("THE MOLES", 3),
    ...(result.moles.length ? [moles] : [document.createTextNode("No moles this time")]),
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
document.querySelectorAll(".px[data-px]").forEach((el) => el.replaceChildren(V.pxElement(el.dataset.px, Number(el.dataset.scale), "#ffffff")));
if (store.get("name") && token) {
  if (store.get("ready")) {
    listen(); // Android keeps sensor access; iOS must ask again after a reload, from a tap
    addEventListener("pointerdown", armSensors, { once: true });
    show("lobby");
  }
  connect();
} else {
  $("name").value = store.get("name") ?? "";
}
requestAnimationFrame(frame);
