// The six Mars tasks, playable: the drawings of public/mars-drafts (Tal's approved art) driven by live state.
// Same shape as the ship tasks (public/tasks/art), so the phone's task overlay and createRunner run them.
// Rules: docs/design/mars-tasks.md. Numbers are starting points to tune on real phones.
import { BUTTON, inside } from "../tasks/art/screen.js";
import { TASKS as INFO, POTS, antenna, drill, garage, greenhouse, habitat, marsFrame, solar } from "../mars-drafts/art/screens.js";

const TAU = Math.PI * 2;
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const PLUG_SNAP = 14; // art pixels from the socket where the plug snaps in (about 27 px on a phone). Brief said 6: too tight for a thumb

/** A task object for createRunner: the ship tasks' frame with the Mars parts painted over it. */
function task(id, create) {
  const info = INFO[id];
  return { id, room: info.room, station: info.station, sign: "HATCH", hint: info.hint, points: info.points, tier: info.tier, create(rand) {
    const game = create(rand);
    game.paint = (p) => marsFrame(p, info);
    game.buttons = []; // the drawings draw their own buttons; taps are checked in down()
    game.result = null;
    game.progress = 0;
    game.award = `+${info.points}`;
    return game;
  } };
}

// Habitat: wind the wheel one full turn (circular swipe), then hold until the needle stays in the green for 2 s.
const habitatTask = task("habitat", () => {
  const s = { turns: 0, pressure: 0, holding: false, green: 0, last: null };
  const WHEEL = { x: 90, y: 188, r: 30 };
  return {
    down(x, y) {
      if (s.turns >= 1 && inside(BUTTON, x, y)) s.holding = true;
      else if (Math.hypot(x - WHEEL.x, y - WHEEL.y) < WHEEL.r + 24) s.last = Math.atan2(y - WHEEL.y, x - WHEEL.x);
    },
    move(x, y) {
      if (s.last === null || s.turns >= 1) return;
      const a = Math.atan2(y - WHEEL.y, x - WHEEL.x);
      let d = a - s.last;
      if (d > Math.PI) d -= TAU;
      if (d < -Math.PI) d += TAU;
      s.turns = clamp(s.turns + Math.abs(d) / TAU);
      s.last = a;
    },
    up() { s.last = null; s.holding = false; },
    update(dt) {
      s.pressure = clamp(s.pressure + (s.holding ? 0.4 : -0.25) * dt);
      s.green = s.holding && s.pressure >= 0.65 ? s.green + dt : 0;
      this.progress = s.turns < 1 ? s.turns * 0.4 : 0.4 + 0.6 * clamp(s.green / 2);
      if (s.green >= 2) this.result = "done";
    },
    draw(p) { habitat(p, s); },
  };
});

// Solar: swipe left and right to unfold the wings, then turn the dial until the panel faces the sun (90% for 1 s).
const solarTask = task("solar", (rand) => {
  const sun = { x: 48 + Math.round(rand() * 84), y: 92 };
  const aim = Math.atan2(sun.x - 90, 206 - sun.y);
  const s = { left: false, right: false, angle: aim + (rand() < 0.5 ? -0.7 : 0.7), sun, power: 0, from: null, good: 0 };
  return {
    down(x, y) { s.from = { x, y }; },
    move(x, y) {
      if (!s.from || !(s.left && s.right)) return;
      s.angle += (x - s.from.x) * 0.012; // the dial: drag sideways
      s.from = { x, y };
    },
    up(x) {
      if (s.from && !(s.left && s.right)) {
        if (x - s.from.x > 25) s.right = true;
        if (x - s.from.x < -25) s.left = true;
      }
      s.from = null;
    },
    update(dt) {
      const open = s.left && s.right;
      s.power = open ? Math.round(100 * clamp(1 - Math.abs(s.angle - aim) / 0.6)) : 0;
      s.good = s.power >= 90 ? s.good + dt : 0;
      this.progress = (s.left ? 0.2 : 0) + (s.right ? 0.2 : 0) + 0.6 * clamp(s.good);
      if (s.good >= 1) this.result = "done";
    },
    draw(p) { solar(p, s); },
  };
});

// Greenhouse: six pots light up in order (watch), then tap them back. A wrong pot replays the order.
const greenhouseTask = task("greenhouse", (rand) => {
  const order = [0, 1, 2, 3, 4, 5].map((i) => [rand(), i]).sort((a, b) => a[0] - b[0]).map(([, i]) => i);
  const SHOW = 0.55;
  const s = { mode: "watch", t: 0, planted: [], wrong: null, lit: null, step: 0 };
  return {
    down(x, y) {
      if (s.mode !== "turn") return;
      const pot = POTS.findIndex(([px, py]) => Math.hypot(x - px, y - py) < 20);
      if (pot < 0 || s.planted.includes(pot)) return;
      if (pot === order[s.planted.length]) s.planted.push(pot);
      else Object.assign(s, { mode: "wrong", wrong: pot, t: 0 });
    },
    update(dt) {
      s.t += dt;
      if (s.mode === "watch") {
        const k = Math.floor(s.t / SHOW);
        s.lit = k < 6 ? order[k] : null;
        s.step = Math.min(6, k + 1);
        if (k >= 6) Object.assign(s, { mode: "turn", t: 0, lit: null });
      } else if (s.mode === "wrong" && s.t > 1) Object.assign(s, { mode: "watch", t: 0, planted: [], wrong: null });
      this.progress = s.planted.length / 6;
      if (s.planted.length === 6) this.result = "done";
    },
    draw(p) { greenhouse(p, s); },
  };
});

// Antenna: Earth drifts across the sky; drag the ring onto it and keep it there until the signal is full (4 s).
const antennaTask = task("antenna", (rand) => {
  const phase = rand() * TAU;
  const s = { t: 0, earth: { x: 120, y: 120 }, ringAt: { x: 62, y: 156 }, signal: 0, from: null };
  return {
    down(x, y) { s.from = { x, y }; },
    move(x, y) {
      if (!s.from) return;
      s.ringAt = { x: clamp(s.ringAt.x + (x - s.from.x), 22, 158), y: clamp(s.ringAt.y + (y - s.from.y), 82, 196) };
      s.from = { x, y };
    },
    up() { s.from = null; },
    update(dt) {
      s.t += dt;
      s.earth = { x: 90 + Math.sin(s.t * 0.7 + phase) * 55, y: 138 + Math.sin(s.t * 1.1 + phase * 2) * 40 };
      const on = Math.hypot(s.ringAt.x - s.earth.x, s.ringAt.y - s.earth.y) <= 13;
      s.signal = clamp(s.signal + (on ? dt / 4 : -dt * 0.1));
      this.progress = s.signal;
      if (s.signal >= 1) this.result = "done";
    },
    draw(p) { antenna(p, s); },
  };
});

// Garage: drag the plug to the rover's socket (it snaps in close), then hold until the battery is full (3 s).
const garageTask = task("garage", () => {
  const PORT = { x: 78, y: 224 };
  const s = { plug: { x: 56, y: 192 }, seated: false, charge: 0, holding: false, dragging: false };
  return {
    down(x, y) {
      if (s.seated && inside(BUTTON, x, y)) s.holding = true;
      else if (!s.seated && Math.hypot(x - s.plug.x, y - s.plug.y) < 18) s.dragging = true;
    },
    move(x, y) { if (s.dragging) s.plug = { x, y }; },
    up() {
      if (s.dragging && Math.hypot(s.plug.x - PORT.x, s.plug.y - PORT.y) <= PLUG_SNAP) s.seated = true;
      else if (s.dragging) s.plug = { x: 56, y: 192 }; // springs back
      s.dragging = false;
      s.holding = false;
    },
    update(dt) {
      if (s.seated && s.holding) s.charge = clamp(s.charge + dt / 3);
      this.progress = (s.seated ? 0.3 : 0) + 0.7 * s.charge;
      if (s.charge >= 1) this.result = "done";
    },
    draw(p) { garage(p, { plug: s.plug, seated: s.seated, charge: s.charge, holding: s.holding }); },
  };
});

// Ice drill: the bit heats red, orange, yellow, white; tap DRILL while it glows white, three times. A wrong tap sticks it for 1 s.
const drillTask = task("drill", () => {
  const HEAT = ["red", "orange", "yellow", "white"];
  const s = { t: 0, hits: 0, stuck: 0, chips: 0 };
  const heat = () => HEAT[Math.floor((s.t % 1.6) / 0.4)];
  return {
    down(x, y) {
      if (!inside(BUTTON, x, y) || s.stuck > 0) return;
      if (heat() === "white") Object.assign(s, { hits: s.hits + 1, chips: 0.3 });
      else s.stuck = 1;
    },
    update(dt) {
      s.t += dt;
      s.stuck = Math.max(0, s.stuck - dt);
      s.chips = Math.max(0, s.chips - dt);
      this.progress = s.hits / 3;
      if (s.hits >= 3) this.result = "done";
    },
    draw(p) { drill(p, { heat: heat(), hits: s.hits, chips: s.chips > 0, stuck: s.stuck > 0 }); },
  };
});

export const MARS_TASKS = [habitatTask, solarTask, greenhouseTask, antennaTask, garageTask, drillTask];
