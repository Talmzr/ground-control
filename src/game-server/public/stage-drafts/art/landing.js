// Stage 3, Landing: the planet from low orbit, its three sites, and the descent.

import {
  C, LANE, Pix, TEAMS, ball, dither, flame, lettering, noise, puff, random, rock, rounded, space, sprite, stamp,
  stars, tone,
} from "./draft-kit.js";
import { burning, turned } from "./rocket.js";

export const SOIL = ["#3a2029", "#5c3036", "#824540", "#a65f49", "#c17d57", "#d9a06e"];
export const ICE = ["#2f4e6b", "#4d7c97", "#77adbf", "#a9d6dc", "#dff3f2"];

/** The lander: cabin, gold-foil descent stage, splayed legs. 64 x 56. */
export function lander(team) {
  const paint = C[team];
  return sprite(64, 56, (p) => {
    for (const [x0, x1] of [[16, 4], [48, 60]]) {
      p.line(x0, 34, x1, 51, C.steel[2], 4).line(x0, 33, x1, 50, C.steel[0], 2);
      p.line(x0 + (x1 < x0 ? 8 : -8), 40, x1 + (x1 < x0 ? 3 : -3), 46, C.steel[2], 2);
      p.disc(x1, 52, 4.5, C.metal[2], 2.5).disc(x1, 51, 4, C.metal[1], 1.6);
    }
    rounded(p, [[26, 40], [38, 40], [42, 50], [22, 50]], [C.engine, C.engineHi, C.engineLo]);
    rounded(p, [[14, 26], [50, 26], [53, 31], [53, 38], [48, 42], [16, 42], [11, 38], [11, 31]], C.amber);
    const rand = random(8);
    for (let i = 0; i < 60; i++) p.rect(13 + Math.floor(rand() * 37), 28 + Math.floor(rand() * 12), 2, 1, rand() < 0.5 ? C.amber[1] : C.amber[2]);
    p.rect(11, 30, 42, 3, paint[0]).rect(11, 30, 42, 1, paint[1]);
    rounded(p, [[24, 5], [40, 5], [48, 12], [48, 26], [16, 26], [16, 12]], [C.hull, C.hullHi, C.hullLo]);
    p.rect(16, 22, 32, 2, paint[0]);
    p.disc(27, 15, 6, C.ink).disc(27, 15, 4.8, C.blue[0]).disc(26, 14, 2, C.blue[1]).rect(24, 12, 2, 1, "#ffffff");
    p.rect(37, 11, 7, 11, C.ink).rect(38, 12, 5, 10, C.door[0]).rect(38, 12, 5, 2, C.door[1]);
    p.rect(31, 0, 2, 6, C.steel[0]).disc(32, 1.5, 2, C.red[1]);
    p.line(47, 10, 55, 4, C.steel[0], 1).disc(56, 4, 3.5, C.metal[1], 2.5);
  });
}

/** A striped parachute with its lines. 84 x 62. */
export function parachute(team) {
  const paint = C[team];
  return sprite(84, 62, (p) => {
    for (const x of [4, 22, 42, 62, 80]) p.line(x, 28, 42, 61, "#c9c3d0", 1);
    for (let y = 0; y < 34; y++) {
      for (let x = 0; x < 84; x++) {
        const u = (x - 42) / 41;
        const top = 30 - Math.sqrt(Math.max(0, 1 - u * u)) * 29;
        const hem = 29 + Math.sin((((x - 2) % 16) / 16) * Math.PI) * -4 + 3;
        if (y < top || y > hem) continue;
        const stripe = Math.floor((Math.asin(Math.max(-1, Math.min(1, u))) / Math.PI + 0.5) * 7) % 2;
        const set = stripe ? C.white : paint;
        const shade = u > 0.45 + dither(x, y) * 0.2 || y > hem - 3 ? set[2] : u < -0.25 - dither(x, y) * 0.2 && y < top + 12 ? set[1] : set[0];
        p.rect(x, y, 1, 1, shade);
      }
    }
  });
}

/** The lander tipped over in a cloud of dust. */
export function hardLanding(team = "red") {
  const upright = lander(team);
  const tilted = new Pix(86, 68);
  // Lean it over by sliding each row sideways.
  for (let y = 0; y < upright.height; y++) {
    for (let x = 0; x < upright.width; x++) {
      const v = upright.data[y * upright.width + x];
      if (v) tilted.set(x + 4 + Math.round((upright.height - y) * 0.28), y + Math.round(x * 0.14) + 2, v);
    }
  }
  for (const [r, x, y, s] of [[10, 0, 40, 3], [8, 58, 46, 7], [5, 66, 12, 12]]) stamp(tilted, puff(r, s, DUST), x, y);
  return tilted;
}

const DUST = ["#b9876a", "#d9ab86", "#8f634f", "#4f3232"];

export function pit() {
  return sprite(72, 40, (p) => {
    p.disc(36, 20, 34, SOIL[4], 18).disc(36, 19, 31, SOIL[5], 15);
    p.disc(36, 21, 26, SOIL[1], 13).disc(36, 23, 22, SOIL[0], 10).disc(36, 26, 16, SOIL[2], 6);
    const rand = random(19);
    for (let i = 0; i < 30; i++) p.rect(4 + Math.floor(rand() * 63), 4 + Math.floor(rand() * 32), 2, 2, SOIL[rand() < 0.5 ? 1 : 5]);
  });
}

export function crystal(h, seed) {
  const lean = (seed % 5) - 2;
  return sprite(14, h + 2, (p) => {
    p.poly([[7 + lean, 1], [11, h * 0.4], [10, h], [3, h], [2, h * 0.45]], ICE[3]);
    p.poly([[7 + lean, 1], [11, h * 0.4], [10, h], [7, h]], ICE[2]);
    p.line(7 + lean, 3, 6, h - 2, ICE[4], 1);
  });
}

/** Mountain with a lit left face and a shaded right face. */
export function peak(w, h, seed, tones = SOIL) {
  const n = noise(seed);
  return sprite(w, h + 2, (p) => {
    const summit = w * (0.4 + (seed % 3) * 0.1);
    for (let x = 1; x < w - 1; x++) {
      const slope = x < summit ? x / summit : (w - x) / (w - summit);
      const top = Math.round(h - slope * (h - 3) + (n(x / 6, seed) - 0.5) * 9);
      for (let y = Math.max(1, top); y <= h; y++) {
        const lit = x < summit + (y - top) * 0.25;
        const level = (lit ? 0.74 : 0.3) + (n(x / 4, y / 4) - 0.5) * 0.5 - (y - top) / h / 4;
        p.set(x, y, tone(tones, level, x, y));
      }
    }
  });
}

/** The three landing sites as they appear from above, each about 90 x 60. */
function siteMark(kind) {
  const p = new Pix(96, 66);
  if (kind === "ice") {
    p.disc(48, 40, 44, SOIL[5], 23).disc(48, 39, 40, SOIL[4], 20);
    p.disc(48, 41, 35, ICE[1], 16).disc(48, 43, 31, ICE[2], 13).disc(42, 41, 18, ICE[3], 7);
    p.path([[24, 44], [40, 48], [47, 40], [60, 45], [72, 38]], ICE[4], 1).path([[47, 40], [50, 33]], ICE[4], 1);
    for (const [x, y, h, s] of [[10, 24, 18, 1], [72, 16, 24, 4], [80, 34, 14, 2], [20, 14, 12, 3]]) stamp(p, crystal(h, s), x, y);
  } else if (kind === "plain") {
    p.disc(48, 40, 45, SOIL[4], 23).disc(48, 39, 41, SOIL[5], 19);
    for (let y = 28; y < 52; y += 7) p.path([[14, y + 3], [34, y], [64, y + 1], [82, y + 4]], SOIL[4], 1);
    for (const [x, y, s] of [[10, 34, 71], [76, 42, 72], [60, 20, 73]]) stamp(p, rock(4, s, SOIL.slice(1)), x, y);
    p.disc(48, 39, 15, C.hullHi, 7).disc(48, 39, 12, SOIL[5], 5).rect(44, 38, 9, 2, C.hullHi);
  } else {
    p.disc(48, 46, 45, SOIL[2], 18);
    stamp(p, peak(42, 34, 4), 4, 12);
    stamp(p, peak(52, 48, 9), 24, 0);
    stamp(p, peak(38, 28, 2), 56, 22);
    p.disc(40, 52, 20, SOIL[4], 6).disc(40, 51, 16, SOIL[5], 4);
  }
  return p;
}

function pin(colour) {
  return sprite(17, 23, (p) => {
    p.poly([[8.5, 22], [2, 10], [15, 10]], colour);
    p.disc(8.5, 8.5, 8, colour).disc(8.5, 8.5, 4, "#ffffff").disc(8.5, 8.5, 2, colour);
  });
}

/** Where the lander's top-left corner sits on each site card (at half size). */
export const CARD_LANDER_Y = { ice: 40, plain: 40, ridge: 34 };

/** The picture on a phone's site card, with the team's lander. 128 x 84. */
export function card(kind, team = "red") {
  const p = new Pix(128, 84);
  space(p, 0, 0, 128, 52, { seed: kind.length * 7 });
  stars(p, 0, 0, 128, 44, 60, kind.length);
  const ground = kind === "ice" ? ICE : SOIL;
  if (kind === "ice") {
    stamp(p, peak(80, 24, 6, ICE), -10, 26);
    stamp(p, peak(70, 18, 3, ICE), 78, 32);
  }
  if (kind === "ridge") {
    for (const [w, h, s, x, y] of [[74, 46, 9, -12, 12], [90, 56, 5, 30, 4], [60, 36, 2, 92, 22]]) stamp(p, peak(w, h, s), x, y);
  }
  if (kind === "plain") stamp(p, peak(110, 10, 11), 40, 40);
  const n = noise(kind.length * 3);
  for (let y = 50; y < 84; y++) {
    for (let x = 0; x < 128; x++) {
      const level = (kind === "ice" ? 0.62 : 0.58) + (y - 66) / 90 + (n(x / 14, y / 5) - 0.5) * 0.7;
      p.set(x, y, tone(ground, level, x, y));
    }
  }
  if (kind === "ice") {
    p.disc(66, 68, 38, ICE[4], 11).disc(66, 69, 32, ICE[0], 8).disc(66, 71, 24, ICE[1], 5);
    for (const [x, y, h, s] of [[10, 44, 26, 1], [22, 54, 16, 2], [104, 40, 32, 4], [116, 56, 14, 3]]) stamp(p, crystal(h, s), x, y);
  }
  if (kind === "plain") {
    for (const [x, y, r, s] of [[8, 62, 4, 81], [108, 70, 6, 82], [90, 54, 3, 83]]) stamp(p, rock(r, s, SOIL.slice(1)), x, y);
    for (let x = 18; x < 112; x += 9) p.rect(x, 73 + (x % 4), 5, 1, SOIL[3]);
  }
  if (kind === "ridge") {
    const ledge = new Pix(128, 84).poly([[18, 84], [34, 60], [96, 58], [114, 84]], C.ink);
    p.where((x, y) => ledge.get(x, y) !== 0, SOIL[3]);
    for (let n = 0; n < 90; n++) {
      const x = 24 + ((n * 37) % 84);
      const y = 61 + ((n * 13) % 21);
      if (ledge.get(x, y)) p.rect(x, y, 2, 1, SOIL[n % 2 ? 4 : 2]);
    }
    p.path([[34, 60], [96, 58]], SOIL[5], 2);
  }
  if (team) { // team = null: no lander (the big screen draws its own on top)
    const small = lander(team);
    const half = new Pix(32, 28);
    for (let y = 0; y < 28; y++) for (let x = 0; x < 32; x++) half.data[y * 32 + x] = small.data[y * 2 * 64 + x * 2];
    stamp(p, half.outline(C.ink), 50, CARD_LANDER_Y[kind]);
  }
  p.rect(0, 0, 128, 2, C.hull).rect(0, 82, 128, 2, C.hullLo).rect(0, 0, 2, 84, C.hull).rect(126, 0, 2, 84, C.hullLo);
  return p.outline(C.ink);
}

/** Where each site sits on the landing lane: its mark's top-left corner and its pin colour. */
export const SITES = { ice: { name: "ICE CRATER", x: 4, y: 306, colour: C.blue[0] }, ridge: { name: "RIDGE", x: 220, y: 300, colour: C.amber[0] }, plain: { name: "FLAT PLAIN", x: 112, y: 388, colour: C.green[0] } };

/** The planet from low orbit with its three marked sites: the landing lane without the descent. */
export function landingBackdrop() {
  const p = new Pix(LANE.w, LANE.h);
  space(p, 0, 0, LANE.w, LANE.h, { seed: 37 });
  stars(p, 0, 0, LANE.w, 300, 300, 21);
  ball(p, 44, 54, 17, ["#3b3f58", "#666c8a", "#a2a7c0", "#dadde9"]);
  for (const [x, y, r] of [[40, 49, 4], [50, 60, 3]]) p.disc(x, y, r, "#5a608099");

  // The planet: a huge disc whose top edge crosses the lane.
  const cx = 160;
  const cy = 770;
  const R = 540;
  const land = noise(53);
  const detail = noise(77);
  for (let y = 200; y < LANE.h; y++) {
    for (let x = 0; x < LANE.w; x++) {
      const d = Math.hypot(x - cx, y - cy) - R;
      if (d > 0) {
        const glow = 1 - d / 22;
        if (glow > 0 && glow * glow > dither(x, y)) p.set(x, y, 0xff6a6fd9 - 0x77000000);
        continue;
      }
      const depth = Math.min(1, -d / 250);
      const level = 0.78 - depth * 0.34 + (land(x / 70, y / 26) - 0.5) * 0.9 + (detail(x / 12, y / 7) - 0.5) * 0.35 - (x - cx) / 900;
      p.set(x, y, tone(SOIL, d > -4 ? 1 : level, x, y));
    }
  }
  const rand = random(64);
  for (let i = 0; i < 46; i++) {
    const x = rand() * LANE.w;
    const y = 262 + rand() * 220;
    const r = 2 + rand() * 8;
    if (Math.hypot(x - cx, y - cy) > R - 14) continue;
    p.disc(x, y + 1, r, SOIL[4], r * 0.45).disc(x, y, r - 0.6, SOIL[1], r * 0.36).disc(x + 0.5, y + 0.8, r - 2, SOIL[2], r * 0.2);
  }

  for (const [kind, { name, x, y, colour }] of Object.entries(SITES)) {
    stamp(p, siteMark(kind), x, y);
    stamp(p, pin(colour), x + 40, y - 16);
    const words = lettering(name, "#ffffff");
    stamp(p, words, x + 48 - words.width / 2, y + 66);
  }
  return p;
}

function scene() {
  const p = landingBackdrop();

  // The way down to the chosen site.
  for (let i = 0; i < 22; i++) {
    const t = i / 21;
    const x = 168 + Math.sin(t * 3.4) * 22 - t * 8;
    const y = 214 + t * 150;
    if (i % 2 === 0) p.rect(x - 1, y - 1, 4, 5, C.ink).rect(x, y, 2, 3, "#fff3c0");
  }
  stamp(p, parachute("red"), 124, 78);
  stamp(p, lander("red"), 134, 136);
  stamp(p, flame(12, 20, 6), 160, 186);
  // The ship that dropped it, waiting in orbit.
  stamp(p, turned(burning("red", 66)), 236, 94);
  for (let x = 214; x < 250; x += 5) p.rect(x, 110 + Math.round((250 - x) / 6), 2, 1, "#a9b0cc88");
  return p.canvas();
}

export function landing() {
  const thrusting = new Pix(64, 76);
  stamp(thrusting, flame(16, 28, 4), 24, 48);
  stamp(thrusting, lander("red"), 0, 0);
  return {
    title: "3 LANDING",
    lane: scene(),
    sections: [
      {
        heading: "LANDER",
        items: [
          ...TEAMS.map((t) => ({ label: t.toUpperCase(), art: lander(t) })),
          { label: "BRAKING", art: thrusting },
          { label: "HARD LANDING", art: hardLanding() },
        ],
      },
      {
        heading: "DESCENT",
        items: [
          ...TEAMS.map((t) => ({ label: `CHUTE ${t.toUpperCase()}`, art: parachute(t) })),
          { label: "CRATER", art: pit() },
          { label: "DUST", art: puff(10, 8, DUST) },
        ],
      },
      {
        heading: "SITE CARDS",
        items: [["ice", "ICE CRATER"], ["plain", "FLAT PLAIN"], ["ridge", "RIDGE"]].map(([k, label]) => ({ label, art: card(k) })),
      },
    ],
  };
}
