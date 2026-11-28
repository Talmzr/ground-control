// Stage 4, Base: the planet surface seen from above, the lander, five plots and
// the five modules the crew carries to them.

import {
  C, LANE, Pix, TEAMS, ball, crew, dither, noise, random, rock, rounded, shadow, sprite, stamp, tone,
} from "./draft-kit.js";
import { ICE, SOIL } from "./landing.js";

const GROUND = SOIL.slice(1);

/** Modules are 64 x 64, seen from above with a little depth, like the ship's furniture. */
const MODULES = {
  HABITAT(p) {
    p.rect(26, 50, 12, 12, C.frame).rect(26, 50, 12, 2, C.frameHi);
    ball(p, 32, 30, 28, [C.hullLo, C.hullPlate, C.hull, C.hullHi, "#f4f1ea"]);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.39;
      p.line(32 + Math.cos(a) * 14, 30 + Math.sin(a) * 14, 32 + Math.cos(a) * 27, 30 + Math.sin(a) * 27, "#948e8488", 1);
      p.disc(32 + Math.cos(a - 0.39) * 20, 30 + Math.sin(a - 0.39) * 20, 3.6, C.ink);
      p.disc(32 + Math.cos(a - 0.39) * 20, 30 + Math.sin(a - 0.39) * 20, 2.6, C.teal[0]);
    }
    ball(p, 32, 30, 11, [C.accentLo, C.accent, C.accentHi]);
    p.disc(32, 30, 5, C.ink).disc(32, 30, 3.8, C.metal[1]);
    p.rect(22, 51, 20, 8, C.ink).rect(23, 52, 8, 6, C.door[0]).rect(33, 52, 8, 6, C.door[0]).rect(23, 52, 18, 2, C.door[1]);
  },
  SOLAR(p) {
    for (const x of [2, 37]) {
      p.rect(x, 5, 25, 54, C.steel[0]).rect(x, 5, 25, 2, C.steel[1]);
      for (let j = 0; j < 6; j++) {
        for (let i = 0; i < 3; i++) {
          const cx = x + 2 + i * 7;
          const cy = 8 + j * 8;
          p.rect(cx, cy, 6, 7, "#29406a").rect(cx, cy, 6, 2, C.blue[2]);
          if ((i + j) % 5 === 1) p.line(cx, cy + 6, cx + 5, cy + 1, C.blue[1], 1);
        }
      }
    }
    p.rect(27, 29, 10, 6, C.metal[0]);
    ball(p, 32, 32, 8, [C.steel[2], C.steel[0], C.steel[1]]);
    p.disc(32, 32, 3, C.ink).disc(32, 32, 2, C.green[1]);
  },
  GREENHOUSE(p) {
    rounded(p, [[18, 2], [46, 2], [58, 10], [58, 54], [46, 62], [18, 62], [6, 54], [6, 10]], C.metal);
    p.poly([[19, 7], [45, 7], [53, 13], [53, 51], [45, 57], [19, 57], [11, 51], [11, 13]], "#1f4a46");
    for (const x of [18, 32, 46]) {
      p.rect(x - 5, 10, 10, 44, "#4a3526");
      for (let y = 13, n = 0; y < 54; y += 6, n++) {
        p.disc(x + ((n * 3 + x) % 3) - 1, y, 4, C.green[2]).disc(x - 1, y - 1, 2.6, C.green[0]).rect(x - 2, y - 2, 2, 2, C.green[1]);
        if ((n + x) % 3 === 0) p.rect(x + 1, y, 2, 2, C.red[1]);
      }
    }
    p.poly([[19, 7], [45, 7], [53, 13], [53, 51], [45, 57], [19, 57], [11, 51], [11, 13]], "#9de6e12e");
    for (const y of [20, 32, 44]) p.rect(10, y, 44, 2, C.metal[1]).rect(10, y + 2, 44, 1, C.metal[2]);
    p.line(15, 18, 27, 8, "#ffffffaa", 2).line(15, 30, 22, 24, "#ffffff77", 1);
    p.rect(25, 56, 14, 6, C.ink).rect(26, 57, 12, 5, C.door[0]);
  },
  ANTENNA(p) {
    rounded(p, [[10, 36], [54, 36], [60, 44], [60, 60], [4, 60], [4, 44]], C.metal);
    for (const [x, y] of [[9, 43], [54, 43], [9, 55], [54, 55]]) p.disc(x, y, 2, C.dark[0]);
    p.path([[16, 52], [24, 56], [38, 56], [46, 50]], C.dark[0], 2);
    p.rect(28, 28, 8, 20, C.steel[0]).rect(28, 28, 2, 20, C.steel[1]);
    p.disc(32, 24, 27, C.white[2], 22).disc(31, 23, 25, C.white[0], 20).disc(33, 26, 18, C.white[2], 14).disc(32, 25, 16, "#d3dbde", 12);
    for (const [x, y] of [[12, 16], [52, 16], [32, 44]]) p.line(32, 22, x, y, C.steel[2], 1);
    ball(p, 32, 21, 5, [C.dark[2], C.dark[0], C.dark[1]]);
    p.disc(32, 20, 2, C.red[1]);
  },
  GARAGE(p) {
    rounded(p, [[8, 4], [56, 4], [62, 10], [62, 46], [2, 46], [2, 10]], [C.hull, C.hullHi, C.hullLo]);
    for (let x = 10; x < 58; x += 8) p.rect(x, 5, 2, 40, C.hullLo).rect(x + 2, 5, 1, 40, C.hullHi);
    p.rect(2, 16, 60, 7, C.accent).rect(2, 16, 60, 2, C.accentHi).rect(2, 22, 60, 1, C.accentLo);
    p.rect(6, 46, 52, 16, C.frame).rect(10, 46, 44, 16, C.ink);
    // A rover nosing out.
    for (const x of [14, 44]) for (const y of [49, 57]) p.rect(x, y, 6, 6, C.dark[0]).rect(x + 1, y + 1, 4, 1, C.dark[1]);
    rounded(p, [[20, 48], [44, 48], [44, 60], [40, 63], [24, 63], [20, 60]], C.amber);
    p.rect(25, 52, 14, 5, C.blue[1]).rect(25, 52, 14, 1, "#ffffff");
  },
};

export const moduleArt = (name) => sprite(66, 66, (p) => {
  const inner = new Pix(64, 64);
  MODULES[name](inner);
  stamp(p, inner, 1, 1);
});

/** An empty plot waiting for its module: corner marks, as around the ship's stations. */
export function plot() {
  return sprite(72, 72, (p) => {
    p.rect(8, 8, 56, 56, "#ffffff14");
    for (let i = 10; i < 62; i += 8) {
      p.rect(i, 8, 4, 1, "#ffffff66").rect(i, 63, 4, 1, "#ffffff66").rect(8, i, 1, 4, "#ffffff66").rect(63, i, 1, 4, "#ffffff66");
    }
    for (const [x, y, sx, sy] of [[2, 2, 1, 1], [69, 2, -1, 1], [2, 69, 1, -1], [69, 69, -1, -1]]) {
      p.rect(sx > 0 ? x : x - 15, sy > 0 ? y : y - 3, 16, 4, C.door[0]).rect(sx > 0 ? x : x - 3, sy > 0 ? y : y - 15, 4, 16, C.door[0]);
    }
    p.rect(33, 27, 6, 18, "#ffffff77").rect(27, 33, 18, 6, "#ffffff77");
  }, { outline: null });
}

/** The lander from above: legs to the corners and a ramp toward the plots. */
export function landerTop(team) {
  const paint = C[team];
  return sprite(80, 84, (p) => {
    for (const [x, y] of [[8, 18], [72, 18], [8, 76], [72, 76]]) {
      p.line(40, 47, x, y, C.steel[2], 6).line(40, 46, x, y - 1, C.steel[0], 2);
      p.disc(x, y, 7.5, C.metal[2]).disc(x - 1, y - 1, 5.5, C.metal[0]);
    }
    p.poly([[31, 2], [49, 2], [53, 24], [27, 24]], C.metal[0]);
    for (let y = 5; y < 23; y += 4) p.rect(30, y, 20, 1, C.metal[2]);
    rounded(p, [[28, 21], [52, 21], [65, 34], [65, 60], [52, 73], [28, 73], [15, 60], [15, 34]], C.amber);
    ball(p, 40, 47, 21, [C.hullLo, C.hullPlate, C.hull, C.hullHi]);
    for (let a = 0; a < 6.2; a += Math.PI / 3) p.line(40 + Math.cos(a) * 10, 47 + Math.sin(a) * 10, 40 + Math.cos(a) * 20, 47 + Math.sin(a) * 20, C.hullLo, 1);
    p.disc(40, 47, 11, C.ink).disc(40, 47, 10, paint[0]).disc(38, 45, 6, paint[1]).disc(40, 47, 4, C.ink).disc(40, 47, 3, C.blue[1]);
    p.rect(33, 23, 14, 5, C.ink).rect(34, 24, 12, 3, C.door[0]);
  });
}

export function flag(team) {
  const paint = C[team];
  return sprite(36, 44, (p) => {
    p.disc(5, 41, 5, C.metal[2], 2.5);
    p.rect(4, 3, 3, 38, C.metal[1]).rect(6, 3, 1, 38, C.metal[2]);
    p.disc(5.5, 2.5, 2.5, C.amber[1]);
    p.poly([[7, 5], [16, 3], [25, 7], [34, 5], [34, 22], [25, 24], [16, 20], [7, 22]], paint[0]);
    p.poly([[7, 5], [16, 3], [16, 8], [7, 10]], paint[1]).poly([[16, 15], [25, 19], [34, 17], [34, 22], [25, 24], [16, 20]], paint[2]);
    p.bitmap(["..#..", ".###.", "#####", ".###.", ".#.#."], 18, 10, { "#": "#ffffff" });
  });
}

/** A whirl of dust, three frames. */
export function devil(frame) {
  const p = new Pix(52, 72);
  const rand = random(frame * 7 + 3);
  for (let i = 0; i < 13; i++) {
    const t = i / 12;
    const w = 24 * (1 - t) + 5;
    const x = 26 + Math.sin(i * 0.9 + frame * 2.1) * 5 * (1 - t * 0.4);
    const y = 12 + t * 54;
    p.disc(x, y, w, "#e0b08a3c", 6);
    p.disc(x + Math.cos(i + frame) * 3, y - 1, w * 0.62, "#f3d2ad44", 3);
    const a = i * 1.7 + frame * 1.3;
    p.line(x + Math.cos(a) * w, y + Math.sin(a) * 4, x + Math.cos(a + 1.4) * w, y + Math.sin(a + 1.4) * 4, "#fae6cc", 1);
  }
  for (let i = 0; i < 16; i++) p.rect(Math.floor(rand() * 50), Math.floor(rand() * 68), 2, 2, i % 3 ? "#5c3036" : "#d9a06e");
  return p;
}

function crater(p, x, y, r) {
  p.disc(x + 1.5, y + 1.5, r + 1.5, GROUND[4]).disc(x - 0.5, y - 0.5, r + 0.5, GROUND[1]);
  p.disc(x, y, r - 1, GROUND[0]).disc(x + r * 0.18, y + r * 0.22, r * 0.72, GROUND[1]);
}

function carriers(p, name, x, y) {
  const full = moduleArt(name);
  const small = new Pix(33, 33);
  for (let j = 0; j < 33; j++) for (let i = 0; i < 33; i++) small.data[j * 33 + i] = full.data[j * 2 * 66 + i * 2];
  small.outline(C.ink);
  shadow(p, small, x + 8, y + 14, "#2a121955");
  stamp(p, small, x, y);
  stamp(p, crew("red", 1), x - 12, y + 16);
  stamp(p, crew("red", 2), x + 30, y + 16);
}

/** The ground from above, with the frozen pool, the cliff, craters and rocks: the base lane before anything is built. */
export function baseBackdrop() {
  const p = new Pix(LANE.w, LANE.h);
  const wide = noise(91);
  const fine = noise(17);
  for (let y = 0; y < LANE.h; y++) {
    for (let x = 0; x < LANE.w; x++) {
      const level = 0.52 + (wide(x / 75, y / 75) - 0.5) * 1.1 + (fine(x / 9, y / 9) - 0.5) * 0.32;
      p.set(x, y, tone(GROUND, level, x, y));
    }
  }
  // A frozen pool and the foot of a cliff.
  const frost = noise(5);
  for (let y = 0; y < 130; y++) {
    for (let x = 190; x < LANE.w; x++) {
      const d = Math.hypot((x - 316) / 96, (y - 14) / 62) + (frost(x / 22, y / 22) - 0.5) * 0.9;
      if (d < 1) p.set(x, y, tone(ICE, 0.95 - d * 0.5 + (frost(x / 6, y / 6) - 0.5) * 0.4, x, y));
      else if (d < 1.14 && dither(x, y) < 0.7) p.set(x, y, tone(GROUND, 1, x, y));
    }
  }
  const cliff = noise(44);
  for (let x = 0; x < 220; x++) {
    const edge = Math.round(30 + cliff(x / 30, 1) * 30 - Math.max(0, x - 130) * 0.85);
    for (let y = 0; y < edge; y++) p.set(x, y, tone(SOIL, 0.34 + (cliff(x / 11, y / 11) - 0.5) * 0.5 + (y > edge - 4 ? 0.5 : 0), x, y));
    if (edge > 0) p.rect(x, edge, 1, 8, "#24101855");
  }
  for (const [x, y, r] of [[30, 214, 17], [286, 214, 11], [196, 330, 8], [52, 392, 22], [292, 436, 18], [150, 92, 7], [18, 108, 6], [230, 196, 4], [120, 330, 5]]) crater(p, x, y, r);
  const rand = random(33);
  for (let i = 0; i < 260; i++) {
    const x = Math.floor(rand() * LANE.w);
    const y = Math.floor(rand() * LANE.h);
    p.rect(x, y, 2, 1, GROUND[4]).rect(x, y + 1, 2, 1, GROUND[1]);
  }
  for (const [x, y, r, s] of [[8, 160, 11, 101], [270, 150, 7, 102], [132, 246, 4, 103], [300, 330, 13, 104], [8, 456, 15, 105], [228, 452, 6, 106], [170, 40, 9, 107]]) {
    const stone = rock(r, s, GROUND);
    shadow(p, stone, x + 4, y + 5, "#2a121966");
    stamp(p, stone, x, y);
  }
  return p;
}

function scene() {
  const p = baseBackdrop();
  // Wheel tracks from the lander.
  const track = (points) => {
    for (const dx of [-5, 5]) p.path(points.map(([x, y]) => [x + dx, y]), "#4a243088", 2);
  };
  track([[160, 392], [150, 330], [104, 292], [78, 246]]);
  track([[160, 392], [196, 300], [190, 214], [104, 158]]);

  const place = (art, x, y) => {
    shadow(p, art, x + 8, y + 9, "#2a121966");
    stamp(p, art, x, y);
  };
  // Cables between the finished modules.
  p.path([[76, 112], [118, 118], [134, 150], [176, 108], [214, 106]], C.ink, 5);
  p.path([[76, 112], [118, 118], [134, 150], [176, 108], [214, 106]], C.steel[0], 3);
  place(moduleArt("HABITAT"), 40, 76);
  place(moduleArt("SOLAR"), 206, 68);
  place(moduleArt("GREENHOUSE"), 44, 238);
  stamp(p, plot(), 124, 168);
  stamp(p, plot(), 218, 240);
  place(landerTop("red"), 120, 380);
  stamp(p, flag("red"), 102, 52);
  carriers(p, "ANTENNA", 170, 322);
  for (const [x, y, step] of [[108, 140, 0], [126, 352, 1], [64, 308, 2]]) {
    p.disc(x + 7, y + 15, 7, "#2a121966", 2);
    stamp(p, crew("red", step), x, y);
  }
  stamp(p, devil(1), 258, 352);
  return p.canvas();
}

export function base() {
  return {
    title: "4 BASE",
    lane: scene(),
    sections: [
      { heading: "THE FIVE MODULES", items: Object.keys(MODULES).map((name) => ({ label: name, art: moduleArt(name) })) },
      {
        heading: "LANDER - PLOT - FLAGS - CREW",
        items: [
          { label: "LANDER", art: landerTop("red") },
          { label: "EMPTY PLOT", art: plot() },
          ...TEAMS.map((t) => ({ label: t.toUpperCase(), art: flag(t) })),
          ...TEAMS.map((t) => ({ label: "", art: crew(t) })),
        ],
      },
      {
        heading: "DUST DEVIL AND ROCKS",
        items: [
          ...[0, 1, 2].map((n) => ({ label: `DEVIL ${n + 1}`, art: devil(n) })),
          ...[[13, 104], [8, 102], [5, 106]].map(([r, s]) => ({ label: "", art: rock(r, s, GROUND) })),
        ],
      },
    ],
  };
}
