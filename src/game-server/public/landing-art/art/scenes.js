// The backgrounds of the landing: the planet from orbit (the landing stage design itself),
// the sky on the way down, and the three sites up close. Art only.

import { C, Pix, dither, gradient, noise, random, rock, space, sprite, stamp, stars, tone } from "../../stage-drafts/art/draft-kit.js";
import { ICE, SOIL, SITES, crystal, landingBackdrop, peak } from "../../stage-drafts/art/landing.js";
import { burning, turned } from "../../stage-drafts/art/rocket.js";
import { once } from "./pieces.js";

export { SITES };

/** The planet with its three marked sites, moon and stars: the left half of landing.png. 320 x 485. */
export const orbit = () => once("orbit", landingBackdrop);

/** The team's ship that dropped the lander, as it waits in orbit on landing.png. */
export const ship = (team) => once(`ship-${team}`, () => turned(burning(team, 66)));

export const SKY_H = 560;

/**
 * The way down: black space with stars, a thin glowing atmosphere and a dusty rose sky.
 * The top of the picture is high up, the bottom is at ground level.
 */
export function sky(width) {
  return once(`sky-${width}`, () => {
    const p = new Pix(width, SKY_H);
    space(p, 0, 0, width, 250, { seed: 37 });
    gradient(p, 0, 250, width, SKY_H - 250, [
      [0, "#090a11"], [0.13, "#1c1430"], [0.24, "#3d2043"], [0.33, "#7a3550"], [0.4, "#b8575a"],
      [0.47, "#8f4a52"], [0.58, "#7d4650"], [0.74, "#a0594f"], [0.88, "#c07a5c"], [1, "#dda274"],
    ]);
    stars(p, 0, 0, width, 330, Math.round(width * 1.2), 21, (x, y) => 1 - Math.max(0, y - 220) / 110);
    const clouds = noise(61);
    for (let y = 370; y < 520; y++) {
      for (let x = 0; x < width; x++) {
        const v = clouds(x / 40, y / 7) - 0.62;
        if (v > dither(x, y) * 0.25) p.set(x, y, 0x55b4d4f0 | 0);
      }
    }
    return p;
  });
}

/** Height of the ground band when full size. */
export const GROUND = 56;

function soil(p, x0, y0, w, h, ramp, base, seed) {
  const n = noise(seed);
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      const level = base + (y - y0 - h / 2) / 120 + (n(x / 18, y / 6) - 0.5) * 0.7;
      p.set(x, y, tone(ramp, level, x, y));
    }
  }
}

/** A hole through a ragged horizon, so the ground never starts on a ruler line. */
function horizon(p, y, ramp, seed) {
  const n = noise(seed);
  for (let x = 0; x < p.width; x++) {
    const top = y - Math.round(n(x / 11, seed) * 4);
    p.rect(x, top, 1, y - top + 1, ramp[3]).rect(x, top, 1, 1, ramp[4]);
    p.set(x, top - 1, 0xff1b1415 | 0);
  }
}

/**
 * One landing site: far features and ground, transparent above, anchored to the bottom.
 * `size` 1 is the touchdown view; smaller sizes are drawn afresh for the way down.
 * The spot the lander stands on is at (width / 2, height - 24 * size).
 */
export function site(kind, width, height, size = 1) {
  return once(`site-${kind}-${width}-${height}-${size}`, () => {
    const p = new Pix(width, height);
    const s = (v) => Math.round(v * size);
    const top = height - s(GROUND);
    const mid = Math.round(width / 2);
    const spot = height - s(24);
    if (kind === "ice") {
      stamp(p, peak(s(76), s(18), 9, ICE), mid - s(52), top - s(14));
      stamp(p, peak(s(112), s(40), 6, ICE), -s(26), top - s(34));
      stamp(p, peak(s(104), s(32), 3, ICE), width - s(78), top - s(27));
      horizon(p, top, ICE, 5);
      soil(p, 0, top + 1, width, height - top - 1, ICE, 0.66, 12);
      p.disc(mid, spot, s(72), C.ink, s(17) + 1).disc(mid, spot, s(71), ICE[4], s(16)).disc(mid, spot + 1, s(62), ICE[0], s(12)).disc(mid, spot + 3, s(48), ICE[1], s(8));
      p.disc(mid - s(18), spot + s(2), s(20), ICE[2], s(4));
      for (const run of [[[-52, 2], [-30, 6], [-14, -2], [6, 4]], [[16, -6], [28, 2], [50, -1]], [[-14, -2], [-8, -8]], [[28, 2], [34, 8]]]) {
        p.path(run.map(([x, y]) => [mid + s(x), spot + s(y)]), ICE[4], 1);
      }
      for (const [x, y, h, seed] of [[6, 26, 40, 1], [20, 14, 24, 2], [-30, 30, 46, 4], [-14, 10, 22, 3]]) {
        stamp(p, crystal(s(h), seed), x < 0 ? width + s(x) : s(x), height - s(y) - s(h));
      }
      const rand = random(44);
      for (let i = 0; i < 70 * size; i++) p.rect(Math.floor(rand() * width), top + 2 + Math.floor(rand() * (height - top - 3)), 1, 1, i % 3 ? ICE[4] : "#ffffff");
    }
    if (kind === "plain") {
      stamp(p, peak(s(150), s(15), 11), -s(30), top - s(11));
      stamp(p, peak(s(120), s(11), 4), width - s(104), top - s(8));
      horizon(p, top, SOIL, 9);
      soil(p, 0, top + 1, width, height - top - 1, SOIL, 0.58, 3);
      p.disc(mid, spot + 1, s(70), SOIL[4], s(15)).disc(mid, spot, s(62), SOIL[5], s(11));
      for (let x = -52; x < 56; x += 11) p.rect(mid + s(x), spot + s(5) + (x % 3), s(6), 1, SOIL[3]).rect(mid + s(x + 4), spot - s(5), s(5), 1, SOIL[4]);
      for (const [x, y, r, seed] of [[12, 12, 7, 81], [-18, 9, 9, 82], [-40, 36, 4, 83], [36, 38, 3, 84]]) {
        const art = rock(Math.max(2, s(r)), seed, SOIL.slice(1));
        stamp(p, art, (x < 0 ? width + s(x) : s(x)) - art.width / 2, height - s(y) - art.height / 2);
      }
      p.disc(width - s(36), height - s(26), s(12), SOIL[4], s(4)).disc(width - s(36), height - s(25), s(9), SOIL[1], s(3));
      const rand = random(15);
      for (let i = 0; i < 80 * size; i++) p.rect(Math.floor(rand() * width), top + 3 + Math.floor(rand() * (height - top - 4)), 2, 1, SOIL[i % 2 ? 5 : 1]);
    }
    if (kind === "ridge") {
      for (const [w, h, seed, x] of [[108, 74, 9, -34], [132, 92, 5, mid / size - 34], [86, 54, 2, width / size - 58]]) {
        stamp(p, peak(s(w), s(h), seed), s(x), top - s(h) + s(6));
      }
      horizon(p, top, SOIL, 17);
      soil(p, 0, top + 1, width, height - top - 1, SOIL, 0.44, 8);
      p.poly([[width - s(26), height], [width - s(14), top + s(14)], [width, top + s(8)], [width, height]], SOIL[0]);
      p.line(width - s(26), height - 1, width - s(14), top + s(14), SOIL[4], 1);
      const ledge = [[mid - s(76), height], [mid - s(54), spot - s(9)], [mid + s(52), spot - s(11)], [mid + s(72), height]];
      p.poly(ledge, SOIL[3]);
      const mask = new Pix(width, height).poly(ledge, C.ink);
      const grain = random(23);
      for (let i = 0; i < 150 * size; i++) {
        const x = mid - s(72) + Math.floor(grain() * s(140));
        const y = spot - s(8) + Math.floor(grain() * s(30));
        if (mask.get(x, y) && y < height) p.rect(x, y, 2, 1, SOIL[i % 2 ? 4 : 2]);
      }
      p.path([ledge[0], ledge[1], ledge[2], ledge[3]], C.ink, 1);
      p.line(ledge[1][0], ledge[1][1] + 1, ledge[2][0], ledge[2][1] + 1, SOIL[5], 2);
      for (const [x, y, r, seed] of [[14, 14, 9, 91], [34, 8, 5, 92], [-42, 8, 6, 93]]) {
        const art = rock(Math.max(2, s(r)), seed, SOIL.slice(0, 5));
        stamp(p, art, (x < 0 ? width + s(x) : s(x)) - art.width / 2, height - s(y) - art.height / 2);
      }
    }
    return p;
  });
}

/** A pale dash of rushing air. */
export const streak = (i) => once(`streak-${i}`, () => sprite(1, [14, 9, 5][i], (p) => p.rect(0, 0, 1, 14, "#ffffff66"), { outline: null }));
