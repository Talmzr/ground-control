// Art for the six Mars task screens (docs/design/mars-tasks.md), drawn on the ship tasks' frame.
// Pictures only: each screen is one moment of its task, chosen by the values passed in.

import { C, Pix } from "../../ship/art/pixels.js";
import { ball, noise, random, rock, space, stamp, stars, tone } from "../../stage-drafts/art/draft-kit.js";
import { ICE, SOIL } from "../../stage-drafts/art/landing.js";
import { AREA, BUTTON, DECK, H, W, brackets, button, clamp, paintFrame, piece, pips, ring, text, title } from "../../tasks/art/screen.js";
import { iceBlock } from "./pieces.js";
import { badge } from "./signs.js";

const TAU = Math.PI * 2;

export const TASKS = {
  habitat: { room: "HABITAT", station: "AIRLOCK", icon: "airlock", hint: "ROTATE - THEN HOLD", points: 10, tier: "important" },
  solar: { room: "SOLAR", station: "PANEL MOTOR", icon: "sun", hint: "SWIPE OUT - TURN TO THE SUN", points: 10, tier: "important" },
  greenhouse: { room: "GREENHOUSE", station: "SEED BEDS", icon: "sprout", hint: "TAP THE POTS IN ORDER", points: 10, tier: "important" },
  antenna: { room: "ANTENNA", station: "AIM CONTROL", icon: "dish", hint: "KEEP EARTH IN THE RING", points: 10, tier: "important" },
  garage: { room: "GARAGE", station: "CHARGER", icon: "plug", hint: "PLUG IN - THEN HOLD", points: 10, tier: "important" },
  drill: { room: "ICE FIELD", station: "ICE DRILL", icon: "drill", hint: "TAP WHEN THE BIT GLOWS", points: 2, tier: "support" },
};

/** Red-brown ground seen from above, inside the task's wall. */
function marsFloor(p) {
  const tones = SOIL.slice(1);
  const wide = noise(61);
  const fine = noise(12);
  for (let y = AREA.y; y < AREA.y + AREA.h; y++) {
    for (let x = AREA.x; x < AREA.x + AREA.w; x++) {
      p.set(x, y, tone(tones, 0.62 + (wide(x / 46, y / 46) - 0.5) * 0.7 + (fine(x / 8, y / 8) - 0.5) * 0.22, x, y));
    }
  }
  const rand = random(27);
  for (let i = 0; i < 70; i++) {
    const x = AREA.x + 1 + Math.floor(rand() * (AREA.w - 4));
    const y = AREA.y + 1 + Math.floor(rand() * (AREA.h - 4));
    p.rect(x, y, 2, 1, SOIL[5]).rect(x, y + 1, 2, 1, SOIL[1]);
  }
}

/** The ship's task frame, changed for Mars: soil, a new sign, "MARS BASE" and a "+10" chip. */
function frame(task) {
  const p = new Pix(W, H);
  paintFrame(p, { ...task, sign: "HATCH" });
  marsFrame(p, task);
  return p;
}

/** The Mars parts of the frame over the ship tasks' frame: soil, the sign, "MARS BASE", the points chip.
 *  Exported for the playable tasks (public/mars/tasks.js); the pictures are unchanged. */
export function marsFrame(p, task) {
  marsFloor(p);
  stamp(p, badge(task.icon), 4, 5);
  p.rect(39, 28, 100, 10, C.hull);
  text(p, "MARS BASE", 62, 32, C.accentLo);
  const [base, light, shade] = task.tier === "important" ? C.amber : C.blue;
  p.rect(145, 6, 31, 31, base).rect(145, 6, 31, 2, light).rect(145, 34, 31, 3, shade);
  title(p, `+${task.points}`, 161, 17, "#ffffff", 2);
  title(p, "PTS", 161, 30);
}

/** The progress strip under the play area. */
const progress = (p, part) => p.rect(AREA.x, 295, AREA.w, 2, C.ink).rect(AREA.x, 295, Math.round(AREA.w * clamp(part)), 2, C.green[1]);
const arrowHead = (p, x, y, dir, color) => p.poly([[x + dir * 10, y], [x - dir * 2, y - 10], [x - dir * 2, y + 10]], color);

// ---------- Habitat ----------

function habitat(p, { turns, pressure, holding }) {
  const dome = { x: 90, y: 116, r: 34 };
  p.disc(dome.x + 4, dome.y + 4, dome.r + 2, "#2a121955", dome.r - 2);
  ball(p, dome.x, dome.y, dome.r, [C.hullLo, C.hullPlate, C.hull, C.hullHi, "#f4f1ea"]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.39;
    p.line(dome.x + Math.cos(a) * 15, dome.y + Math.sin(a) * 15, dome.x + Math.cos(a) * 33, dome.y + Math.sin(a) * 33, "#948e8499", 1);
    const w = a - 0.39;
    if (Math.abs(w - Math.PI / 2) < 0.1) continue; // the door's place
    p.disc(dome.x + Math.cos(w) * 25, dome.y + Math.sin(w) * 25, 4.5, C.ink).disc(dome.x + Math.cos(w) * 25, dome.y + Math.sin(w) * 25, 3.3, C.teal[0]);
  }
  ball(p, dome.x, dome.y, 12, [C.accentLo, C.accent, C.accentHi]);
  p.disc(dome.x, dome.y, 5, C.ink).disc(dome.x, dome.y, 3.8, C.metal[1]);
  piece(p, (t) => t.box(67, 139, 46, 18, "dark"), { shadow: false });
  // The door: two leaves sliding shut as the wheel turns.
  const open = Math.round(18 * (1 - Math.min(1, turns)));
  p.rect(69, 141, 42, 14, C.ink);
  for (const [x, w] of [[69, 21 - open], [90 + open, 21 - open]]) p.rect(x, 141, w, 14, C.door[0]).rect(x, 141, w, 3, C.door[1]).rect(x, 152, w, 3, C.door[2]);
  if (turns >= 1) p.disc(90, 148, 4, C.ink).disc(90, 148, 3, C.green[1]);

  const g = { x: 90, y: 270, r: 36 };
  p.clip = (x, y) => y < g.y + 8;
  piece(p, (t) => t.dome(g.x, g.y, g.r + 6, "metal"));
  p.clip = null;
  piece(p, (t) => t.box(g.x - g.r - 8, g.y + 4, g.r * 2 + 16, 14, "metal"));
  text(p, "PRESSURE", g.x, g.y + 11, C.ink);

  const x = 90;
  const y = 188;
  const r = 30;
  const spin = turns * TAU;
  piece(p, (t, layer) => {
    for (let i = 0; i < 6; i++) {
      const a = spin + (i / 6) * TAU;
      t.line(x, y, x + Math.cos(a) * (r - 4), y + Math.sin(a) * (r - 4), C.white[2], 8);
      t.line(x - 1, y - 1, x + Math.cos(a) * (r - 5) - 1, y + Math.sin(a) * (r - 5) - 1, C.white[1], 4);
    }
    ring(layer, x, y, r - 8, r, C.red[2]);
    ring(layer, x - 1, y - 1, r - 7, r - 2, C.red[0]);
    t.dome(x, y, 10, "teal");
    t.dome(x, y, 4, "dark");
  });
  if (turns < 1) {
    for (let i = 0; i < 8; i++) ring(p, x, y, r + 4, r + 7, C.amber[1], 0.4 + i * 0.17, 0.48 + i * 0.17);
    const at = (a, d) => [x + Math.sin(a) * d, y - Math.cos(a) * d];
    p.poly([at(1.78, r), at(1.78, r + 11), at(2.02, r + 5)], C.amber[1]);
  } else brackets(p, x - r - 4, y - r - 4, r * 2 + 9, r * 2 + 9, C.green[1], 8);

  // Half-circle gauge, left to right: red, amber, and the green zone at the top of the scale.
  const zone = (a0, a1, color) => {
    const lo = 4.712 + a0 * Math.PI;
    const hi = 4.712 + a1 * Math.PI;
    if (lo < TAU) ring(p, g.x, g.y, g.r - 11, g.r, color, lo, Math.min(hi, TAU));
    if (hi > TAU) ring(p, g.x, g.y, g.r - 11, g.r, color, Math.max(0, lo - TAU), hi - TAU);
  };
  zone(0, 0.4, C.red[0]);
  zone(0.4, 0.65, C.amber[0]);
  zone(0.65, 1, C.green[0]);
  const a = -Math.PI / 2 + pressure * Math.PI;
  p.line(g.x, g.y, g.x + Math.sin(a) * (g.r - 3), g.y - Math.cos(a) * (g.r - 3), C.ink, 5);
  p.line(g.x, g.y, g.x + Math.sin(a) * (g.r - 4), g.y - Math.cos(a) * (g.r - 4), "#ffffff", 2);
  p.disc(g.x, g.y, 5, C.ink).disc(g.x, g.y, 3, C.steel[1]);
  title(p, turns < 1 ? "WIND THE WHEEL" : "SEALING", 90, 70, turns < 1 ? C.amber[1] : C.green[1]);
  button(p, { ...BUTTON, label: "HOLD", tone: turns < 1 ? C.steel : C.door, down: holding });
}

// ---------- Solar ----------

function solar(p, { left, right, angle, sun, power }) {
  const hub = { x: 90, y: 206 };
  piece(p, (t) => {
    t.pipe([[hub.x, 262], [hub.x, hub.y]], "steel", 10);
    t.box(62, 258, 56, 14, "metal");
    t.dome(70, 265, 3, "steel");
    t.dome(110, 265, 3, "steel");
  });
  p.disc(sun.x, sun.y, 19, "#ffd57d44").disc(sun.x, sun.y, 12, C.ink);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    p.line(sun.x + Math.cos(a) * 14, sun.y + Math.sin(a) * 14, sun.x + Math.cos(a) * 22, sun.y + Math.sin(a) * 22, C.amber[1], 3);
  }
  ball(p, sun.x, sun.y, 11, [C.amber[2], C.amber[0], C.amber[1], "#fff3c0"]);
  const [ux, uy] = [Math.cos(angle), Math.sin(angle)];
  const [nx, ny] = [Math.sin(angle), -Math.cos(angle)];
  const at = (along, up) => [hub.x + ux * along + nx * up, hub.y + uy * along + ny * up];
  const quad = (a0, a1, h0, h1) => [at(a0, h0), at(a1, h0), at(a1, h1), at(a0, h1)];
  const open = left && right;
  if (open) for (let d = 26; d < 100; d += 9) p.disc(...at(0, d), 1.4, power >= 90 ? C.green[1] : "#ffffffcc");
  piece(p, (t) => {
    for (const [dir, out] of [[-1, left], [1, right]]) {
      const long = out ? 70 : 12;
      const [a, b] = dir < 0 ? [-8 - long, -8] : [8, 8 + long];
      t.poly(quad(a, b, -15, 15), C.steel[0]);
      if (!out) for (let k = 0; k < 3; k++) t.poly(quad(a + 1 + k * 4, a + 3 + k * 4, -13, 13), "#29406a");
      else {
        const cell = (b - a - 3) / 4;
        for (let i = 0; i < 4; i++) {
          for (const [h0, h1] of [[-13, -1], [1, 13]]) {
            t.poly(quad(a + 2 + i * cell, a + (i + 1) * cell, h0, h1), "#29406a");
            t.poly(quad(a + 2 + i * cell, a + (i + 1) * cell, h1 - 3, h1), C.blue[2]);
          }
        }
      }
    }
    t.dome(hub.x, hub.y, 11, "steel");
    t.dome(hub.x, hub.y, 4, "dark");
  });
  if (!right) {
    // The swipe still to make.
    for (let i = 0; i < 3; i++) arrowHead(p, 128 + i * 14, 168, 1, ["#ffc47366", "#ffc473aa", C.door[1]][i]);
    brackets(p, 98, 186, 28, 40, C.door[0]);
  }
  p.rect(28, 276, 124, 13, C.ink).rect(30, 278, 120, 9, "#22242e").rect(30, 278, Math.round(1.2 * power), 9, power >= 90 ? C.green[0] : C.amber[0]);
  p.rect(138, 275, 2, 15, "#ffffff");
  title(p, open ? `POWER ${power}` : "POWER OFF", 90, 283);
  if (!open) {
    text(p, "SWIPE LEFT AND RIGHT", 90, DECK.y + 14, C.ink);
    for (const [dir, x, done] of [[-1, 52, left], [1, 128, right]]) {
      const color = done ? C.green[0] : C.door[0];
      p.poly([[x + dir * 22, DECK.y + 38], [x + dir * 2, DECK.y + 25], [x + dir * 2, DECK.y + 51]], color);
      p.rect(dir > 0 ? x - 18 : x - 3, DECK.y + 33, 21, 11, color);
    }
  } else {
    const spin = angle * 2.4;
    piece(p, (t) => {
      t.dome(90, 329, 23, "steel");
      t.dome(90, 329, 17, "metal");
      t.line(90, 329, 90 + Math.sin(spin) * 15, 329 - Math.cos(spin) * 15, C.door[0], 5);
      t.dome(90, 329, 5, "door");
    });
    arrowHead(p, 38, 329, -1, C.door[0]);
    arrowHead(p, 142, 329, 1, C.door[0]);
  }
}

// ---------- Greenhouse ----------

const POTS = [[46, 130], [90, 130], [134, 130], [46, 208], [90, 208], [134, 208]];

function sprout(p, x, y, size) {
  p.rect(x - 1, y - 9 * size, 3, 9 * size + 1, C.green[2]);
  p.disc(x - 6 * size, y - 9 * size, 5.5 * size, C.green[0]).disc(x + 6 * size, y - 11 * size, 5.5 * size, C.green[1]);
  p.rect(x - 7 * size, y - 10 * size, 3, 2, C.green[1]);
}

function greenhouse(p, { mode, planted = [], lit = null, step = 0, wrong = null }) {
  piece(p, (t) => {
    t.poly([[28, 78], [152, 78], [170, 96], [170, 250], [152, 270], [28, 270], [10, 250], [10, 96]], C.metal[0]);
    t.poly([[32, 86], [148, 86], [162, 100], [162, 246], [148, 262], [32, 262], [18, 246], [18, 100]], "#1f4a46");
    for (const y of [147, 225]) t.box(24, y, 132, 7, "wood");
    t.box(70, 262, 40, 12, "door");
  });
  POTS.forEach(([x, y], i) => {
    piece(p, (t) => {
      t.disc(x, y, 18, C.wood[2]);
      t.disc(x - 1, y - 1, 16, C.wood[0]);
      t.disc(x, y, 12, "#4a3526");
    });
    if (i === lit) {
      p.disc(x, y, 22, "#a3d07455");
      ring(p, x, y, 17, 20, C.green[1]);
      sprout(p, x, y + 3, 1);
      title(p, String(step), x + 17, y - 17, C.amber[1]);
    }
    if (planted.includes(i)) sprout(p, x, y + 4, 0.75);
  });
  if (wrong !== null) {
    const [x, y] = POTS[wrong];
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * TAU;
      p.disc(x + Math.cos(a) * 17, y + Math.sin(a) * 12 - 5, 4.5, SOIL[5]);
    }
    brackets(p, x - 22, y - 22, 44, 44, C.red[1], 9);
  }
  // The glass roof over everything.
  for (const y of [104, 170, 244]) p.rect(18, y, 144, 3, "#dcd7ce99").rect(18, y + 3, 144, 1, "#00000033");
  p.line(26, 112, 52, 90, "#ffffff66", 3).line(26, 130, 40, 118, "#ffffff44", 2);
  const heading = { watch: ["WATCH", C.teal[1]], turn: ["YOUR TURN", C.green[1]], wrong: ["NOT THAT ONE", C.red[1]] }[mode];
  title(p, heading[0], 90, 70, heading[1]);
  text(p, mode === "watch" ? "WATCH" : "PLANT", 90, DECK.y + 15, C.ink);
  pips(p, 90, DECK.y + 38, 6, mode === "watch" ? step : planted.length, mode === "watch" ? C.teal : C.green);
}

// ---------- Antenna ----------

function antenna(p, { earth, ringAt, signal }) {
  const sky = { x: AREA.x + 2, y: 64, w: AREA.w - 4, h: 146 };
  piece(p, (t) => t.box(sky.x - 1, sky.y - 1, sky.w + 2, sky.h + 6, "metal"), { shadow: false });
  space(p, sky.x, sky.y, sky.w, sky.h, { seed: 8 });
  stars(p, sky.x, sky.y, sky.w, sky.h, 110, 21);
  piece(p, (t) => {
    t.pipe([[90, 286], [90, 258]], "steel", 9);
    t.box(66, 280, 48, 11, "metal");
  });
  const on = Math.hypot(ringAt.x - earth.x, ringAt.y - earth.y) <= 13;
  p.disc(earth.x, earth.y, 12, "#78a5d833");
  ball(p, earth.x, earth.y, 8, ["#1f3a60", "#2f6aa8", "#4f9ad8", "#bcd8f3"]);
  p.disc(earth.x - 2, earth.y - 2, 2.8, C.green[0]).disc(earth.x + 3, earth.y + 2, 2.2, C.green[0]).rect(earth.x - 5, earth.y - 4, 3, 1, "#ffffff");
  // Where Earth has just drifted from.
  for (let k = 1; k <= 4; k++) p.rect(earth.x - 10 - k * 7, earth.y + 3 + k * 2, 2, 2, `#78a5d8${["99", "77", "55", "33"][k - 1]}`);
  const color = on ? C.green[1] : C.amber[1];
  for (let i = 0; i < 48; i++) {
    if (i % 4 > 1) continue;
    const k = (i / 48) * TAU;
    p.rect(ringAt.x + Math.cos(k) * 17, ringAt.y + Math.sin(k) * 17, 2, 2, color);
  }
  for (const [dx, dy, w, h] of [[-25, -1, 8, 2], [18, -1, 8, 2], [-1, -25, 2, 8], [-1, 18, 2, 8]]) p.rect(ringAt.x + dx, ringAt.y + dy, w, h, color);
  const lean = clamp((ringAt.x - 90) / 80, -1, 1) * 0.75;
  const [ux, uy] = [Math.cos(lean), Math.sin(lean)];
  const [nx, ny] = [Math.sin(lean), -Math.cos(lean)];
  const at = (along, up) => [90 + ux * along + nx * up, 252 + uy * along + ny * up];
  const bowl = Array.from({ length: 13 }, (_, i) => at(-36 + i * 6, -12 + ((i - 6) / 6) ** 2 * 24));
  piece(p, (t) => {
    t.poly(bowl, C.white[0]);
    t.path(bowl, C.white[1], 3);
    t.line(...at(-36, 12), ...at(36, 12), C.white[2], 3);
    t.line(...at(-28, 7), ...at(0, 28), C.steel[2], 2);
    t.line(...at(28, 7), ...at(0, 28), C.steel[2], 2);
    t.dome(...at(0, 28), 4.5, "red");
    t.dome(90, 260, 7, "steel");
  });
  if (on) for (let k = 0; k < 3; k++) p.disc(...at(0, 36 + k * 8), 2, C.green[1]);
  title(p, on ? "RECEIVING" : "SEARCHING", 90, 75, color);
  text(p, "SIGNAL", 38, DECK.y + 31, C.ink);
  for (let i = 0; i < 5; i++) {
    const h = 14 + i * 8;
    const part = clamp(signal * 5 - i);
    p.rect(72 + i * 18, DECK.y + 54 - h, 15, h + 2, C.ink);
    p.rect(73 + i * 18, DECK.y + 55 - h, 13, h, C.dark[2]);
    p.rect(73 + i * 18, DECK.y + 55 - h + Math.round(h * (1 - part)), 13, Math.round(h * part), part >= 1 ? C.green[0] : C.amber[0]);
  }
}

// ---------- Garage ----------

function garage(p, { plug, seated, charge, holding }) {
  const port = { x: 78, y: 224 };
  p.rect(AREA.x, AREA.y, AREA.w, 172, C.hull);
  for (let x = AREA.x + 5; x < AREA.x + AREA.w; x += 11) p.rect(x, AREA.y, 3, 172, C.hullLo).rect(x + 3, AREA.y, 2, 172, C.hullHi);
  p.rect(AREA.x, 100, AREA.w, 15, C.accent).rect(AREA.x, 100, AREA.w, 3, C.accentHi).rect(AREA.x, 112, AREA.w, 3, C.accentLo);
  p.rect(AREA.x, 234, AREA.w, 3, C.ink).rect(AREA.x, 237, AREA.w, AREA.y + AREA.h - 237, C.dark[0]);
  for (let x = AREA.x + 9; x < AREA.x + AREA.w; x += 27) p.rect(x, 237, 1, 57, C.dark[2]);
  piece(p, (t) => {
    t.box(16, 122, 34, 30, "metal");
    t.rect(24, 130, 18, 13, C.ink);
    t.rect(27, 134, 4, 5, C.amber[0]);
    t.rect(35, 134, 4, 5, C.amber[0]);
  });
  for (let k = 0; k < 3; k++) ring(p, 28, 264 - k * 3, 15 - k, 18 - k, k % 2 ? C.door[1] : C.door[0]);
  // The rover: six wheels, three to a side.
  piece(p, (t) => {
    for (const x of [96, 125, 154]) {
      t.disc(x, 252, 13, C.dark[2]);
      t.disc(x, 252, 8, C.dark[0]);
      t.dome(x, 252, 4, "steel");
    }
    t.box(84, 214, 82, 28, "red");
    t.box(116, 194, 42, 22, "white");
    t.screen(121, 198, 18, 12, "blue");
    t.screen(142, 198, 12, 12, "blue");
    t.pipe([[96, 214], [96, 188]], "steel", 3);
    t.dome(96, 186, 4, "amber");
    t.box(80, 217, 8, 15, "dark");
  });
  p.rect(90, 220, 62, 16, C.ink).rect(152, 224, 3, 8, C.ink);
  for (let i = 0; i < 5; i++) {
    const part = clamp(charge * 5 - i);
    p.rect(92 + i * 12, 222, 10, 12, C.dark[2]);
    p.rect(92 + i * 12, 222, Math.round(10 * part), 12, part >= 1 ? C.green[0] : C.amber[0]);
  }
  const end = seated ? port : plug;
  const [x0, y0] = [33, 152];
  const mid = [(x0 + end.x) / 2 - 14, Math.max(y0, end.y) + 42];
  const cable = Array.from({ length: 17 }, (_, i) => {
    const u = i / 16;
    return [(1 - u) ** 2 * x0 + 2 * (1 - u) * u * mid[0] + u * u * (end.x - 9), (1 - u) ** 2 * y0 + 2 * (1 - u) * u * mid[1] + u * u * end.y];
  });
  p.path(cable, C.ink, 7).path(cable, C.door[0], 4);
  if (!seated) for (let i = 0; i < 24; i++) if (i % 3) p.rect(port.x + Math.cos((i / 24) * TAU) * 13, port.y + Math.sin((i / 24) * TAU) * 13, 2, 2, C.amber[1]);
  piece(p, (t) => {
    t.box(end.x - 11, end.y - 8, 17, 16, "door");
    t.rect(end.x + 6, end.y - 5, 6, 3, C.steel[1]);
    t.rect(end.x + 6, end.y + 2, 6, 3, C.steel[1]);
  });
  if (holding) p.disc(port.x + 6, port.y - 11, 3, "#fff3c0").line(port.x + 6, port.y - 11, port.x + 13, port.y - 20, "#8fe8ff", 2).line(port.x + 2, port.y - 13, port.x - 2, port.y - 22, "#fff3c0", 2);
  title(p, !seated ? "DRAG THE PLUG" : "CHARGING", 90, 76, seated ? C.green[1] : C.amber[1]);
  button(p, { ...BUTTON, label: "HOLD", tone: seated ? C.door : C.steel, down: holding });
}

// ---------- The ice drill ----------

function drill(p, { heat, hits, chips = false, stuck = false }) {
  space(p, AREA.x, AREA.y, AREA.w, 62, { seed: 14, cloud: ["#2a1830", "#3d2236", "#241a47", "#332050"] });
  stars(p, AREA.x, AREA.y, AREA.w, 56, 34, 4);
  p.poly([[4, 126], [30, 108], [58, 122], [92, 104], [128, 120], [158, 106], [176, 118], [176, 170], [4, 170]], SOIL[1]);
  p.rect(AREA.x, 150, AREA.w, 24, SOIL[2]).rect(AREA.x, 150, AREA.w, 2, SOIL[4]);
  const wave = noise(33);
  for (let y = 168; y < AREA.y + AREA.h; y++) {
    for (let x = AREA.x; x < AREA.x + AREA.w; x++) {
      const depth = y - 168 + (wave(x / 28, 3) - 0.5) * 14;
      const band = depth < 6 ? 4 : depth < 36 ? 3 : depth < 70 ? 2 : depth < 102 ? 1 : 0;
      p.set(x, y, tone(ICE, clamp((band + (wave(x / 9, y / 9) - 0.5) * 1.1) / 4), x, y));
    }
  }
  for (const [x, y] of [[22, 190], [140, 204], [40, 242], [128, 262]]) p.path([[x, y], [x + 12, y + 7], [x + 18, y + 3], [x + 28, y + 12]], "#c9fbff", 1);
  for (const [x, y, r, k] of [[8, 154, 8, 3], [150, 150, 10, 5]]) stamp(p, rock(r, k, SOIL.slice(1)), x, y);
  piece(p, (t) => {
    t.line(90, 92, 46, 170, C.steel[2], 6);
    t.line(90, 92, 134, 170, C.steel[2], 6);
    t.line(89, 91, 46, 168, C.steel[1], 2);
    t.box(38, 166, 17, 7, "metal");
    t.box(126, 166, 17, 7, "metal");
    t.box(63, 118, 54, 6, "steel");
  });
  const white = !stuck && heat === "white";
  const color = stuck ? C.steel[2] : { red: "#c6443c", orange: "#f0772a", yellow: "#ffd57d", white: "#ffffff" }[heat];
  const tip = 192 + hits * 24;
  p.rect(80, 168, 21, tip - 166, "#1f3a60").rect(82, 168, 17, tip - 168, "#2f4e6b");
  piece(p, (t) => {
    t.tube(86, 108, 9, tip - 118, "steel");
    for (let y = 130; y < tip - 14; y += 7) t.line(86, y + 2, 95, y - 1, C.steel[2], 1);
    t.poly([[84, tip - 12], [97, tip - 12], [90.5, tip + 5]], C.metal[0]);
  }, { shadow: false });
  if (white) p.disc(90, tip - 5, 18, "#ffffff55").disc(90, tip - 5, 12, "#ffffff99");
  if (!stuck) p.poly([[84, tip - 11], [97, tip - 11], [90.5, tip + 4]], color).disc(90, tip - 8, 3.5, color);
  else for (const dx of [-14, 14]) p.line(90 + dx, tip - 14, 90 + dx * 1.7, tip - 20, C.red[1], 2).line(90 + dx, tip - 4, 90 + dx * 1.8, tip - 2, C.red[1], 2);
  piece(p, (t) => {
    t.box(70, 76, 40, 34, "door");
    t.grill(75, 94, 30, 10);
    t.box(82, 70, 16, 8, "dark");
  });
  p.disc(90, 85, 5.5, C.ink).disc(90, 85, 4, stuck ? C.red[1] : C.amber[1]);
  if (chips) {
    for (let i = 0; i < 12; i++) {
      const a = Math.PI + (i / 11) * Math.PI;
      p.rect(90 + Math.cos(a) * (22 + (i % 3) * 9), 168 + Math.sin(a) * (14 + (i % 4) * 7), 3, 3, i % 3 ? "#ffffff" : "#c9fbff");
    }
  }
  // The cube that breaks loose after the third good tap, shown in the corner as the prize.
  const cube = iceBlock();
  for (let j = 0; j < cube.height; j++) {
    for (let i = 0; i < cube.width; i++) {
      const v = cube.data[j * cube.width + i];
      if (v) for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) p.set(12 + i * 2 + a, 66 + j * 2 + b, v);
    }
  }
  pips(p, 148, 78, 3, hits, C.blue);
  title(p, stuck ? "STUCK!" : white ? "NOW!" : "HEATING", 90, 276, stuck ? C.red[1] : white ? "#ffffff" : C.amber[1], 2);
  button(p, { ...BUTTON, label: "DRILL", tone: stuck ? C.steel : C.blue, down: chips });
}

// ---------- the moments ----------

const DRAW = { habitat, solar, greenhouse, antenna, garage, drill };

/** One screen: which task, and the moment shown. `done` lays the green DONE ending over it. */
export function screen(id, moment, { done = false, strip = 0.5 } = {}) {
  const task = TASKS[id];
  const p = frame(task);
  DRAW[id](p, moment);
  progress(p, done ? 1 : strip);
  if (done) {
    p.rect(0, DECK.y + 3, W, DECK.h - 6, C.hullPlate);
    p.rect(AREA.x, AREA.y, AREA.w, AREA.h, "#2f5a28b0");
    title(p, "DONE", W / 2, 150, "#ffffff", 4);
    title(p, `+${task.points}`, W / 2, 196, C.amber[1], 4);
  }
  return p;
}

const SUN = { x: 126, y: 92 };
const aim = Math.atan2(SUN.x - 90, 206 - SUN.y);

/** The pictures on the two task sheets, in reading order. */
export const MOMENTS = {
  assembly: [
    () => screen("habitat", { turns: 0.42, pressure: 0, holding: false }, { strip: 0.15 }),
    () => screen("habitat", { turns: 1, pressure: 0.82, holding: true }, { strip: 0.7 }),
    () => screen("solar", { left: true, right: false, angle: -0.5, sun: SUN, power: 0 }, { strip: 0.3 }),
    () => screen("solar", { left: true, right: true, angle: aim + 0.04, sun: SUN, power: 96 }, { strip: 0.85 }),
    () => screen("greenhouse", { mode: "watch", lit: 4, step: 3 }, { strip: 0 }),
    () => screen("greenhouse", { mode: "turn", planted: [1, 3, 4] }, { strip: 0.5 }),
    () => screen("antenna", { earth: { x: 126, y: 112 }, ringAt: { x: 62, y: 156 }, signal: 0.16 }, { strip: 0.16 }),
    () => screen("antenna", { earth: { x: 112, y: 128 }, ringAt: { x: 116, y: 125 }, signal: 0.72 }, { strip: 0.72 }),
  ],
  more: [
    () => screen("garage", { plug: { x: 56, y: 192 }, seated: false, charge: 0, holding: false }, { strip: 0 }),
    () => screen("garage", { plug: null, seated: true, charge: 0.64, holding: true }, { strip: 0.75 }),
    () => screen("drill", { heat: "orange", hits: 0 }, { strip: 0 }),
    () => screen("drill", { heat: "white", hits: 1, chips: true }, { strip: 0.33 }),
    () => screen("drill", { heat: "red", hits: 1, stuck: true }, { strip: 0.33 }),
    () => screen("greenhouse", { mode: "wrong", planted: [1], wrong: 5 }, { strip: 0.16 }),
    () => screen("habitat", { turns: 1, pressure: 0.88, holding: false }, { done: true }),
  ],
};

// The drawing of each task, for the playable versions (public/mars/tasks.js).
export { habitat, solar, greenhouse, antenna, garage, drill, POTS };
