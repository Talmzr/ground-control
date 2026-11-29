// The pieces of the landing touchdown: lander states, parachute states, dust, wreckage,
// plates, flag and the astronaut's poses. Built on the landing stage design
// (/stage-drafts/art/landing.js, docs/design/stage-drafts/landing.png). Art only.

import { C, Pix, dither, flame, puff, random, rgba, rock, rounded, sprite, stamp, textWidth, writeText } from "../../stage-drafts/art/draft-kit.js";
import { ICE, SOIL, lander, parachute } from "../../stage-drafts/art/landing.js";
import { walkSprite } from "../../suit/art/walk.js";

const cache = new Map();
/** A canvas made once from a Pix, then reused. */
export function once(key, make) {
  if (!cache.has(key)) {
    const art = make();
    cache.set(key, art.canvas ? art.canvas() : art);
  }
  return cache.get(key);
}

/** Dust takes the colour of the ground it came from: [base, light, shade, edge]. */
export const DUSTS = {
  ice: ["#bcd9e3", "#eefafc", "#9bc0cf", "#86adbf"],
  plain: ["#cf9a72", "#e8bd94", "#b27b5c", "#9c6a52"],
  ridge: ["#bd8b6c", "#d9ab86", "#a2735a", "#8f634f"],
};
const SMOKE = ["#57515e", "#7a7383", "#39343f", "#1d1a22"];

// ---------- lander ----------

const BLANK = () => new Pix(64, 76);
const copy = (art, w = art.width, h = art.height, x = 0, y = 0) => {
  const p = new Pix(w, h);
  stamp(p, art, x, y);
  return p;
};

/** Engine states: the flame under the nozzle. The canvas is 64 x 76, the lander at its top. */
const ENGINE = {
  off: [],
  on0: [[16, 28, 4]],
  on1: [[14, 24, 6]],
  on2: [[17, 26, 11]],
  spark: [[8, 8, 3]],
  burst: [[24, 28, 5]],
  fade: [[11, 16, 8]],
  low: [[10, 13, 2]],
  cough0: [[9, 12, 9]],
  cough1: [[6, 7, 13]],
};

export function engineLander(team, engine = "off", lamp = 1) {
  return once(`lander-${team}-${engine}-${lamp}`, () => {
    const p = BLANK();
    if (engine === "burst") p.disc(32, 56, 17, "#ffc04a44", 14);
    for (const [w, h, seed] of ENGINE[engine]) stamp(p, flame(w, h, seed), 32 - w / 2, 48);
    if (engine.startsWith("cough")) {
      stamp(p, puff(5, 3, SMOKE), engine === "cough0" ? 12 : 36, 50);
      stamp(p, puff(4, 8, SMOKE), engine === "cough0" ? 38 : 16, 58);
    }
    stamp(p, lander(team), 0, 0);
    if (!lamp) p.disc(32, 1.5, 2, C.red[2]);
    else p.disc(32, 1.5, 3.6, "#ee7b6866");
    return p;
  });
}

/** Touchdown: the body dips on its legs. `dip` 0..3. */
export function squatLander(team, dip) {
  return once(`squat-${team}-${dip}`, () => {
    const full = lander(team);
    const p = BLANK();
    const foot = 44; // rows below this are the lower legs and feet, which stay on the ground
    for (let y = foot; y < full.height; y++) for (let x = 0; x < 64; x++) {
      const v = full.data[y * 64 + x];
      if (v) p.set(x, y, v);
    }
    for (let y = 0; y < foot + 3; y++) for (let x = 0; x < 64; x++) {
      const v = full.data[y * 64 + x];
      if (v && y + dip < 54) p.set(x, y + dip, v);
    }
    return p;
  });
}

/** Resting with the hatch opening: 0 shut and lit, 1 half, 2 open, 3 open with the ladder. */
export function hatchLander(team, step) {
  return once(`hatch-${team}-${step}`, () => {
    const p = copy(lander(team), 64, 76);
    p.disc(27, 15, 4.8, C.amber[0]).disc(26, 14, 2, C.amber[1]); // the cabin light is on
    if (step > 0) {
      p.rect(38, 12, 5, 10, "#2a1c14");
      p.rect(38, step === 1 ? 17 : 12, 5, step === 1 ? 5 : 10, C.amber[0]).rect(39, step === 1 ? 18 : 13, 3, step === 1 ? 4 : 8, C.amber[1]);
      if (step === 1) p.rect(38, 12, 5, 5, C.door[0]).rect(38, 16, 5, 1, C.door[2]);
      else p.rect(37, 7, 7, 4, C.ink).rect(38, 8, 5, 3, C.door[0]).rect(38, 8, 5, 1, C.door[1]); // the door slid up
    }
    if (step === 3) {
      p.line(38, 22, 46, 53, C.ink, 3).line(43, 22, 52, 53, C.ink, 3);
      p.line(38, 22, 46, 53, C.metal[1], 1).line(43, 22, 52, 53, C.metal[0], 1);
      for (const t of [0.2, 0.45, 0.7, 0.95]) p.line(38 + 8 * t, 22 + 31 * t, 43 + 9 * t, 22 + 31 * t, C.metal[1], 1);
    }
    return p;
  });
}

/**
 * The lander drawn afresh at an angle, so a tipped one stays crisp. `wreck` snaps the
 * left leg, bends the antenna, hangs the dish, cracks the window and tears the foil.
 * The canvas is 96 x 84 with the lander's centre at (48, 42).
 */
export function tipped(team, degrees, wreck = false, spark = 0) {
  return once(`tip-${team}-${degrees}-${wreck}-${spark}`, () => {
    const a = (degrees * Math.PI) / 180;
    const P = (x, y) => [48 + (x - 32) * Math.cos(a) - (y - 30) * Math.sin(a), 42 + (x - 32) * Math.sin(a) + (y - 30) * Math.cos(a)];
    const at = (list) => list.map(([x, y]) => P(x, y));
    const p = new Pix(96, 84);
    const leg = (x0, x1) => {
      p.line(...P(x0, 34), ...P(x1, 51), C.steel[2], 4).line(...P(x0, 33), ...P(x1, 50), C.steel[0], 2);
      p.line(...P(x0 + (x1 < x0 ? 8 : -8), 40), ...P(x1 + (x1 < x0 ? 3 : -3), 46), C.steel[2], 2);
      p.disc(...P(x1, 52), 4.5, C.metal[2], 2.5).disc(...P(x1, 51), 4, C.metal[1], 1.8);
    };
    if (wreck) p.line(...P(16, 34), ...P(11, 41), C.steel[2], 4); // the stump of the snapped leg
    else leg(16, 4);
    leg(48, 60);
    rounded(p, at([[26, 40], [38, 40], [42, 50], [22, 50]]), [C.engine, C.engineHi, C.engineLo]);
    rounded(p, at([[14, 26], [50, 26], [53, 31], [53, 38], [48, 42], [16, 42], [11, 38], [11, 31]]), C.amber);
    const rand = random(8);
    for (let i = 0; i < 46; i++) p.rect(...P(14 + rand() * 35, 28 + rand() * 12), 2, 1, rand() < 0.5 ? C.amber[1] : C.amber[2]);
    p.poly(at([[11, 30], [53, 30], [53, 33], [11, 33]]), C[team][0]);
    p.line(...P(11, 30.5), ...P(53, 30.5), C[team][1], 1);
    rounded(p, at([[24, 5], [40, 5], [48, 12], [48, 26], [16, 26], [16, 12]]), [C.hull, C.hullHi, C.hullLo]);
    p.poly(at([[16, 22], [48, 22], [48, 24], [16, 24]]), C[team][0]);
    p.disc(...P(27, 15), 6, C.ink).disc(...P(27, 15), 4.8, wreck ? C.blue[2] : C.blue[0]).disc(...P(26, 14), 1.8, C.blue[1]);
    p.poly(at([[37, 11], [44, 11], [44, 22], [37, 22]]), C.ink).poly(at([[38, 12], [43, 12], [43, 21], [38, 21]]), C.door[0]);
    if (wreck) {
      p.path(at([[23, 11], [27, 15], [26, 19]]), "#eef6ff", 1).path(at([[27, 15], [31, 13]]), "#eef6ff", 1);
      for (const [x, y, s] of [[17, 36, 1], [33, 35, 2], [45, 28, 3]]) {
        p.poly(at([[x - 4, y - s], [x + 1, y - 3], [x + 5, y + s], [x, y + 3], [x - 2, y + 1]]), C.dark[2]);
        p.line(...P(x - 3, y), ...P(x + 2, y + 1), C.metal[2], 1);
      }
      for (let i = 0; i < 90; i++) {
        const [x, y] = P(12 + rand() * 40, 33 + rand() * 12);
        if (p.get(x, y) && dither(Math.floor(x), Math.floor(y)) < 0.6) p.set(Math.floor(x), Math.floor(y), rgba("#3a2420"));
      }
      p.line(...P(32, 5), ...P(35, 0), C.steel[0], 2).line(...P(35, 0), ...P(41, 2), C.steel[0], 2).disc(...P(42, 3), 2, C.red[2]);
      p.line(...P(47, 11), ...P(57, 18), C.steel[0], 1).disc(...P(58, 21), 3.5, C.metal[1], 2.5);
    } else {
      p.poly(at([[31, 0], [33, 0], [33, 6], [31, 6]]), C.steel[0]).disc(...P(32, 1.5), 2, C.red[1]);
      p.line(...P(47, 10), ...P(55, 4), C.steel[0], 1).disc(...P(56, 4), 3.5, C.metal[1], 2.5);
    }
    p.outline(C.ink);
    if (spark) {
      for (const [x, y] of spark === 1 ? [[14, 40], [52, 24]] : [[22, 44], [40, 4]]) {
        const [sx, sy] = P(x, y).map(Math.round);
        p.rect(sx - 3, sy, 7, 1, C.amber[1]).rect(sx, sy - 3, 1, 7, C.amber[1]).rect(sx - 1, sy - 1, 3, 3, "#ffffff");
      }
    }
    return p;
  });
}

/** The snapped leg, lying on the ground. */
export const brokenLeg = () => once("broken-leg", () => sprite(30, 12, (p) => {
  p.line(3, 8, 21, 5, C.steel[2], 4).line(3, 7, 21, 4, C.steel[0], 2).line(19, 5, 24, 2, C.steel[2], 2);
  p.disc(24, 7, 4.5, C.metal[2], 2.5).disc(24, 6, 4, C.metal[1], 1.8);
}));

/** Loose parts thrown out by a crash. */
export const debris = (kind) => once(`debris-${kind}`, () => [
  () => sprite(7, 7, (p) => p.disc(3.5, 3.5, 2.5, C.metal[1]).rect(3, 3, 1, 1, C.ink)),
  () => sprite(11, 9, (p) => p.poly([[1, 5], [5, 1], [10, 3], [8, 8], [3, 7]], C.amber[0]).line(3, 5, 8, 3, C.amber[1], 1)),
  () => sprite(14, 10, (p) => p.poly([[1, 3], [11, 1], [13, 7], [3, 9]], C.hull).rect(4, 4, 6, 1, C.hullLo).rect(3, 3, 1, 1, C.ink).rect(10, 6, 1, 1, C.ink)),
  () => sprite(10, 7, (p) => p.disc(5, 4, 4.5, C.metal[2], 2.5).disc(5, 3, 3.5, C.metal[1], 1.5)),
  () => sprite(9, 9, (p) => p.disc(4.5, 4.5, 3.5, C.red[0]).rect(3, 3, 2, 2, C.red[1])),
][kind]());

// ---------- parachute ----------

/** Swinging under the cords' knot: -1 left, 0, 1 right. 92 x 62, knot at (46, 61). */
export function openChute(team, swing) {
  return once(`chute-${team}-${swing}`, () => {
    const art = parachute(team);
    const p = new Pix(92, 62);
    for (let y = 0; y < art.height; y++) {
      const shift = Math.round(swing * 4 * (1 - y / 61));
      for (let x = 0; x < art.width; x++) {
        const v = art.data[y * art.width + x];
        if (v) p.set(x + 4 + shift, y, v);
      }
    }
    return p;
  });
}

/** Let go: the canopy folds up and its lines hang slack. step 0..3. 92 x 70. */
export function releasedChute(team, step) {
  return once(`chute-free-${team}-${step}`, () => {
    const art = parachute(team);
    const width = [1, 0.78, 0.54, 0.34][step];
    const p = new Pix(92, 70);
    const rand = random(31 + step);
    for (const from of [8, 28, 46, 64, 84]) {
      const x = 46 + (from - 46) * width;
      p.path([[x, 30], [x + (rand() - 0.5) * 14, 44], [x + (rand() - 0.5) * 22, 56], [x + (rand() - 0.5) * 16, 66]], "#c9c3d0", 1);
    }
    const w = Math.round(84 * width);
    for (let x = 0; x < w; x++) {
      const wave = Math.round(Math.sin(x / 5 + step * 1.7) * step * 1.8);
      for (let y = 0; y < 35; y++) {
        const v = art.data[y * 84 + Math.floor(x / width)];
        if (v >>> 0 && y < 34) p.set(46 - (w >> 1) + x, y + wave + 2, v);
      }
    }
    return p.outline(C.ink);
  });
}

/** Ripped on the way down: one panel gone, two lines flapping. */
export function tornChute(team) {
  return once(`chute-torn-${team}`, () => {
    const art = openChute(team, 1);
    const data = new Pix(92, 62);
    const hole = new Pix(92, 62).poly([[52, 6], [64, 10], [60, 18], [68, 24], [62, 34], [50, 30], [55, 20], [48, 14]], C.ink);
    const g = art.getContext("2d").getImageData(0, 0, 92, 62).data;
    for (let i = 0; i < 92 * 62; i++) {
      if (g[i * 4 + 3] && !hole.data[i]) data.data[i] = ((g[i * 4 + 3] << 24) | (g[i * 4 + 2] << 16) | (g[i * 4 + 1] << 8) | g[i * 4]) >>> 0;
    }
    data.outline(C.ink);
    data.path([[56, 30], [66, 40], [60, 48], [70, 56]], "#c9c3d0", 1).path([[22, 28], [10, 38], [16, 46], [6, 54]], "#c9c3d0", 1);
    return data;
  });
}

/** Collapsed cloth over the wreck's side and the ground. step 0 billowing, 1 settled. 90 x 40. */
export function drapedChute(team, step) {
  return once(`chute-drape-${team}-${step}`, () => sprite(90, 40, (p) => {
    const lift = step ? 0 : 5;
    const top = [[3, 35], [11, 28], [19, 30 - lift], [28, 17 - lift], [36, 20 - lift], [45, 12 - lift], [52, 21 - lift], [60, 18 - lift], [68, 28 - lift], [78, 29], [87, 36]];
    const hem = [[80, 35], [71, 39], [62, 35], [52, 38], [42, 34], [32, 38], [21, 35], [11, 39]];
    const mask = new Pix(90, 40).poly([...top, ...hem], C.ink);
    for (let y = 0; y < 40; y++) {
      for (let x = 0; x < 90; x++) {
        if (!mask.get(x, y)) continue;
        const set = Math.floor((x + Math.sin(y / 5) * 4 + y * 0.5) / 12) % 2 ? C.white : C[team];
        const under = !mask.get(x, y - 2);
        const low = y > 29 + Math.sin(x / 7) * 3 + dither(x, y) * 3;
        p.set(x, y, rgba(under ? set[1] : low ? set[2] : set[0]));
      }
    }
    for (const run of [[[19, 30 - lift], [24, 30], [22, 37]], [[36, 20 - lift], [33, 28], [40, 35]], [[52, 21 - lift], [49, 30], [55, 36]], [[68, 28 - lift], [64, 32], [70, 38]], [[45, 14 - lift], [43, 24]]]) {
      p.path(run, "#15141b66", 1);
    }
    p.path([[87, 36], [83, 30], [89, 25]], "#c9c3d0", 1).path([[3, 35], [1, 29], [6, 25]], "#c9c3d0", 1).path([[28, 17 - lift], [20, 14], [24, 8]], "#c9c3d0", 1);
  }));
}

// ---------- dust, rock and ground ----------

export const dust = (site, r, seed) => once(`dust-${site}-${r}-${seed}`, () => puff(r, seed, DUSTS[site]));
/** The same cloud further back, a tone darker. */
export const deepDust = (site, r, seed) => once(`deep-${site}-${r}-${seed}`, () => {
  const [base, , shade, edge] = DUSTS[site];
  return puff(r, seed, [shade, base, edge, edge]);
});
export const smoke = (r, seed) => once(`smoke-${r}-${seed}`, () => puff(r, seed, SMOKE));

export const chunk = (site, i) => once(`chunk-${site}-${i}`, () => rock(2 + (i % 4), 40 + i, site === "ice" ? ICE.slice(1) : SOIL.slice(1)));

/** What a crash leaves in the ground: a crater, broken ice with dark water, or a split ledge. 128 x 48. */
export function crater(site, grown = 2) {
  return once(`crater-${site}-${grown}`, () => {
    const k = [0.6, 1][grown - 1];
    const p = new Pix(128, 48);
    const rand = random(19);
    const ramp = site === "ice" ? ICE : SOIL;
    if (site === "ice") {
      const edge = Array.from({ length: 18 }, (_, i) => {
        const a = (i / 18) * Math.PI * 2;
        const r = k * (i % 2 ? 0.8 : 1);
        return [64 + Math.cos(a) * 50 * r, 25 + Math.sin(a) * 17 * r];
      });
      p.poly(edge, ICE[4]).disc(64, 27, 36 * k, "#17324a", 11 * k).disc(60, 28, 24 * k, "#0f2236", 7 * k);
      for (const [x, y, w] of [[46, 26, 9], [76, 31, 7], [66, 20, 5]]) p.poly([[x, y], [x + w, y - 2], [x + w - 2, y + 3], [x + 1, y + 3]], ICE[3]);
    } else {
      p.disc(64, 26, 58 * k, ramp[4], 18 * k).disc(64, 24, 52 * k, ramp[5], 14 * k);
      p.disc(64, 27, 44 * k, ramp[1], 13 * k).disc(64, 29, 37 * k, ramp[0], 10 * k).disc(64, 33, 27 * k, ramp[2], 5 * k);
    }
    for (let i = 0; i < 24; i++) {
      const a = rand() * Math.PI * 2;
      const near = 54 * k;
      const far = near + 4 + rand() * 9;
      p.line(64 + Math.cos(a) * near, 25 + Math.sin(a) * near * 0.32, 64 + Math.cos(a) * far, 25 + Math.sin(a) * far * 0.32, ramp[i % 2 ? 4 : 2], 1);
    }
    if (site === "ridge") p.path([[8, 14], [30, 22], [38, 18], [52, 30], [66, 26], [82, 38], [96, 34], [122, 46]], "#2a1418", 2);
    return p;
  });
}

/** Cracks shooting out from the middle. step 1..3. 150 x 36. */
export function cracks(site, step) {
  return once(`cracks-${site}-${step}`, () => {
    const p = new Pix(150, 36);
    const colour = site === "ice" ? "#eefafc" : "#3a2029";
    const rand = random(7);
    for (const [dx, dy] of [[-1, 0.2], [1, 0.15], [-0.7, -0.22], [0.75, -0.2], [-0.35, 0.3], [0.4, 0.28]]) {
      let x = 75 + dx * 26;
      let y = 18 + dy * 22;
      const points = [[x, y]];
      for (let i = 0; i < step * 2; i++) {
        x += dx * (6 + rand() * 4);
        y += dy * 5 + (rand() - 0.5) * 6;
        points.push([x, y]);
      }
      p.path(points, colour, 1);
    }
    return p;
  });
}

// ---------- plates and marks ----------

const PERCENT = ["##..#", "##.#.", "...#.", "..#..", ".#...", ".#.##", "#..##"];

/** White pixel words with an ink outline, as on the ship's signs. A "%" may end the words. */
export function words(text, scale = 1, colour = "#ffffff") {
  return once(`words-${text}-${scale}-${colour}`, () => {
    const percent = text.endsWith("%");
    const plain = percent ? text.slice(0, -1) : text;
    const w = textWidth(plain, scale);
    const full = w + (percent ? 6 * scale : 0);
    const p = new Pix(full + 2, 7 * scale + 2);
    writeText(p, plain, 1 + w / 2, 1 + 3.5 * scale, colour, scale);
    if (percent) p.bitmap(PERCENT, 1 + w + scale, 1, { "#": colour }, scale);
    return p.outline(C.ink);
  });
}

const put = (p, art, x, y) => {
  const g = art.getContext("2d").getImageData(0, 0, art.width, art.height).data;
  for (let j = 0; j < art.height; j++) {
    for (let i = 0; i < art.width; i++) {
      const k = (j * art.width + i) * 4;
      if (g[k + 3]) p.set(Math.round(x) + i, Math.round(y) + j, ((g[k + 3] << 24) | (g[k + 2] << 16) | (g[k + 1] << 8) | g[k]) >>> 0);
    }
  }
};

/** The result plates. */
export function plate(soft) {
  return once(`plate-${soft}`, () => {
    if (soft) {
      const p = sprite(154, 28, (q) => {
        q.rect(1, 1, 152, 26, C.hull).rect(1, 1, 152, 3, C.hullHi).rect(1, 23, 152, 4, C.green[0]).rect(1, 22, 152, 1, C.green[1]);
        q.rect(150, 4, 3, 18, C.hullLo);
        for (const [x, y] of [[4, 5], [147, 5], [4, 18], [147, 18]]) q.disc(x + 1, y + 1, 2, C.metal[2]).rect(x, y, 2, 2, C.metal[1]);
      });
      const text = words("SOFT LANDING!", 2);
      put(p, text, 77 - text.width / 2, 5);
      return p;
    }
    const p = sprite(130, 40, (q) => {
      q.rect(1, 1, 128, 38, C.red[0]).rect(1, 7, 128, 2, C.red[1]);
      for (let x = 1; x < 129; x++) {
        for (const top of [1, 34]) for (let y = top; y < top + 5; y++) q.set(x, y, rgba(Math.floor((x + y) / 5) % 2 ? C.amber[0] : C.ink));
      }
      q.rect(126, 9, 3, 24, C.red[2]);
      q.poly([[110, 1], [129, 1], [129, 15], [122, 9], [116, 11]], C.ink).poly([[113, 1], [129, 1], [129, 11], [123, 6], [118, 7]], 0);
    });
    const text = words("CRASH!", 3);
    put(p, text, 63 - text.width / 2, 10);
    return p;
  });
}

/** "TEAM BRAKE 82%" over ten blocks: red, amber, green. */
export function meter(accuracy, soft) {
  const percent = Math.round(Math.max(0, Math.min(1, accuracy)) * 100);
  return once(`meter-${percent}-${soft}`, () => {
    const p = sprite(118, 24, (q) => q.rect(1, 1, 116, 22, "#171b29").rect(1, 1, 116, 1, "#2b3145"));
    const text = words(`TEAM BRAKE ${percent}%`);
    put(p, text, 59 - text.width / 2, 2);
    for (let i = 0; i < 10; i++) {
      const tones = soft ? C.green : C.red;
      const lit = i < Math.round(percent / 10);
      p.rect(9 + i * 10, 14, 9, 6, C.ink).rect(10 + i * 10, 15, 7, 4, lit ? tones[0] : "#2a2c35");
      if (lit) p.rect(10 + i * 10, 15, 7, 1, tones[1]);
    }
    return p;
  });
}

export const digging = () => once("digging", () => {
  const p = sprite(92, 14, (q) => q.rect(1, 1, 90, 12, "#171b29"));
  const text = words("DIGGING OUT", 1, C.amber[1]);
  put(p, text, 46 - text.width / 2, 2);
  return p;
});

export const stamped = () => once("braked", () => {
  const p = sprite(48, 17, (q) => q.rect(1, 1, 46, 15, C.amber[0]).rect(1, 1, 46, 2, C.amber[1]).rect(3, 4, 42, 10, "#171b29"));
  const text = words("BRAKED", 1, C.amber[1]);
  put(p, text, 24 - text.width / 2, 4);
  return p;
});

const SITE_NAMES = { ice: "ICE CRATER", plain: "FLAT PLAIN", ridge: "RIDGE" };
const PINS = { ice: C.blue, plain: C.green, ridge: C.amber };

export const siteTag = (site) => once(`tag-${site}`, () => {
  const text = words(SITE_NAMES[site]);
  const w = text.width + 22;
  const p = sprite(w, 15, (q) => {
    q.rect(1, 1, w - 2, 13, "#171b29").rect(1, 1, w - 2, 1, "#2b3145");
    q.disc(9, 6.5, 4, PINS[site][0]).disc(9, 6.5, 1.6, "#ffffff").poly([[6, 8], [12, 8], [9, 13]], PINS[site][0]);
  });
  put(p, text, 18, 3);
  return p;
});

/** A thin height ruler; the marker rides from the top (1) to the ground (0). */
export const ladder = (height) => {
  const step = Math.round(height * 40);
  return once(`ladder-${step}`, () => sprite(13, 76, (p) => {
    p.rect(8, 2, 2, 72, C.metal[1]);
    for (let y = 2; y <= 73; y += 8) p.rect(5, y, 3, 1, C.metal[2]);
    p.rect(4, 73, 8, 2, C.green[0]);
    const y = 4 + Math.round((1 - step / 40) * 66);
    p.poly([[1, y - 4], [8, y], [1, y + 4]], C.amber[0]).rect(2, y - 1, 3, 2, C.amber[1]);
  }));
};

// ---------- flag and astronaut ----------

const SHAPES = {
  red: ["...#...", "..###..", "..###..", ".#####.", "#######"],
  blue: ["..###..", ".#####.", ".#####.", ".#####.", "..###.."],
  green: [".#####.", ".#####.", ".#####.", ".#####.", ".#####."],
};

/** The team's flag unrolling (open 0..2) and waving (frame 0..1). 30 x 40, the pole's foot at (3, 39). */
export function flag(team, open, frame = 0) {
  return once(`flag-${team}-${open}-${frame}`, () => sprite(30, 40, (p) => {
    const w = [7, 15, 22][open];
    for (let x = 0; x < w; x++) {
      const wave = Math.round(Math.sin(x / 3.2 + frame * Math.PI) * (open === 2 ? 1.4 : 0.8) * Math.min(1, x / 6));
      p.rect(4 + x, 4 + wave, 1, 14, C[team][0]).rect(4 + x, 4 + wave, 1, 2, C[team][1]).rect(4 + x, 16 + wave, 1, 2, C[team][2]);
    }
    if (open === 2) p.bitmap(SHAPES[team], 11, 8, { "#": "#ffffff" });
    p.rect(2, 3, 2, 36, C.metal[1]).rect(3, 3, 1, 36, C.metal[2]).disc(3, 2.5, 2, C.amber[0]);
  }));
}

const MITT = () => once("mitt", () => sprite(7, 6, (p) => p.disc(3.5, 3, 2.6, C.white[0], 2.2).rect(2, 1, 2, 1, "#ffffff").rect(4, 4, 2, 1, C.white[2])));

const POSES = {
  stand: { lean: 0, bob: 0, feet: [0, 0], hands: [0, 0], bulb: 0, tank: 1 },
  crouch: { lean: 0, bob: -2, feet: [0, 0], hands: [-1, -1], bulb: 0, tank: 1 },
  leap: { lean: 0, bob: 2, feet: [2, 2], hands: [40, 40], bulb: 1, tank: 1, up: [true, true] },
  cheer: { lean: 0, bob: 0, feet: [0, 0], hands: [40, 40], bulb: -1, tank: 1, up: [true, true] },
  dazed: { lean: -1, bob: -1, feet: [0, 0], hands: [-2, -1], bulb: 1, tank: 1 },
  daze2: { lean: 1, bob: -1, feet: [0, 0], hands: [-1, -2], bulb: -1, tank: 1 },
  alive: { lean: 0, bob: 0, feet: [0, 0], hands: [40, -1], bulb: 0, tank: 1, up: [true, false] },
};

/**
 * Your own astronaut for the ending. `who` as for walkSprite (suit art). A raised mitt is
 * drawn beside the helmet. 34 x 36, the feet at (17, 34).
 */
export function astronaut(suit, who, team, pose) {
  const key = `crew-${suit}-${team}-${who.image?.src ?? who.kind}-${pose}`;
  if (!cache.has(key)) {
    const { up = [], ...walk } = POSES[pose];
    const c = document.createElement("canvas");
    c.width = 34;
    c.height = 36;
    const g = c.getContext("2d");
    g.drawImage(walkSprite(suit, who, walk, { team, shadow: false }), 4, 3);
    if (up[0]) g.drawImage(MITT(), 1, 15 - (pose === "leap" ? 3 : 0));
    if (up[1]) g.drawImage(MITT(), 26, 15 - (pose === "leap" ? 3 : 0));
    if (!who.image && (pose === "dazed" || pose === "daze2")) {
      // Cross eyes over the dark glass.
      const x = 4 + 3 + walk.lean;
      g.fillStyle = "#24344d";
      g.fillRect(x + 6, 16, 10, 5);
      g.fillStyle = "#c3f3ec";
      for (const ex of [x + 6, x + 11]) for (const [i, j] of [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]]) g.fillRect(ex + i, 17 + j, 1, 1);
    }
    cache.set(key, c);
  }
  return cache.get(key);
}

export const star = () => once("star", () => sprite(7, 7, (p) => p.rect(3, 1, 1, 5, C.amber[1]).rect(1, 3, 5, 1, C.amber[1]).rect(2, 2, 3, 3, C.amber[0]).rect(3, 3, 1, 1, "#ffffff")));
export const sparkle = () => once("sparkle", () => sprite(9, 9, (p) => p.rect(4, 1, 1, 7, "#ffffff").rect(1, 4, 7, 1, "#ffffff").rect(3, 3, 3, 3, C.amber[1]), { outline: null }));
