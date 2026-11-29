// The astronaut large, on a grid twice as fine as the walking sprite: for the lobby,
// the podium and cards. Art only: the game does not use it yet.

import { C, Pix, rgba } from "../../ship/art/pixels.js";
import { photo } from "./face.js";
import { SUITS, antennaTones } from "./suits.js";

export const SIZE = { width: 60, height: 76 };
const CX = 30;

const oval = (cx, cy, rx, ry = rx, n = 2) => (x, y) => Math.abs((x - cx) / rx) ** n + Math.abs((y - cy) / ry) ** n <= 1;
const layer = () => new Pix(SIZE.width, SIZE.height);

/**
 * One part: flat base colour, a shaded rim on the lower right, a thin glint inside
 * the upper left, and an ink outline. The same light as the ship's domes.
 */
function part(target, inside, [base, light, shade], { rim = 3, glint = [2, 4], at = null, paint = null } = {}) {
  const p = layer();
  const hit = (x, y) => inside(x + 0.5, y + 0.5);
  p.where((x, y) => hit(x, y), rgba(base));
  if (rim) p.where((x, y) => hit(x, y) && !hit(x + rim, y + rim), rgba(shade));
  if (glint && at) {
    const [near, far] = glint;
    p.where((x, y) => hit(x, y) && x < at[0] && y < at[1] && hit(x - near, y - near) && !hit(x - far, y - far), rgba(light));
  }
  paint?.(p, hit);
  p.outline(C.ink);
  target.blit(p);
}

function tank(target, cx, cy) {
  part(target, oval(cx, cy, 6.5, 11.5, 5), C.metal, {
    rim: 3, glint: [1, 3], at: [cx + 1, cy],
    paint: (p, hit) => {
      p.where((x, y) => hit(x, y) && y >= cy - 1 && y < cy + 3, rgba(C.amber[0]));
      p.where((x, y) => hit(x, y) && y === cy + 2, rgba(C.amber[2]));
      p.where((x, y) => hit(x, y) && (y === cy - 6 || y === cy + 7), rgba(C.metal[2]));
    },
  });
}

function boots(target) {
  const sole = 70;
  for (const [cx, side] of [[CX - 10, -1], [CX + 10, 1]]) {
    const shape = (x, y) => y <= sole && oval(cx + side, 65, 9, 6.5, 2.6)(x, y);
    part(target, shape, C.dark, {
      rim: 2, glint: null,
      paint: (p, hit) => {
        p.where((x, y) => hit(x, y) && y >= sole - 2, rgba(C.dark[2]));
        p.where((x, y) => hit(x, y) && y === sole - 3, rgba(C.ink));
        p.rect(cx + side * 3 - 3, 64, 4, 1, C.dark[1]).rect(cx + side * 3 - 4, 65, 2, 1, C.dark[1]);
      },
    });
  }
}

function mitts(target, y, spread, cuff) {
  for (const side of [-1, 1]) {
    const cx = CX + side * spread;
    part(target, oval(cx, y, 5.6, 5.4, 2.3), C.white, {
      rim: 2, glint: null,
      paint: (p, hit) => {
        p.where((x, py) => hit(x, py) && py < y - 2, rgba(cuff[0]));
        p.where((x, py) => hit(x, py) && py < y - 2 && !hit(x + 2, py), rgba(cuff[2]));
        p.where((x, py) => hit(x, py) && py === y - 2, rgba(C.ink));
      },
    });
    // The thumb, tucked toward the body.
    part(target, oval(cx - side * 4.6, y + 0.5, 2.2, 2.4), C.white, { rim: 1, glint: null });
  }
}

function antenna(target, from, to, bulb, tones, r) {
  const stem = layer();
  stem.line(...from, ...to, tones[0], 3);
  stem.line(from[0] - 0.7, from[1] - 0.7, to[0] - 0.7, to[1] - 0.7, tones[1], 1);
  stem.outline(C.ink);
  target.blit(stem);
  part(target, oval(bulb[0], bulb[1], r), tones, {
    rim: 2, glint: null,
    paint: (p) => p.rect(bulb[0] - 2, bulb[1] - 2, 2, 2, "#ffffff"),
  });
}

/** A rivet: three tones in a 3 x 3 dot. */
function rivet(target, x, y) {
  part(target, oval(x + 0.5, y + 0.5, 1.5), C.metal, { rim: 1, glint: null, paint: (p) => p.set(x, y - 1, rgba(C.metal[1])) });
}

/** For players who cannot tell the team colours apart. */
const SHAPES = {
  red: ["...#...", "..###..", "..###..", ".#####.", "#######"],
  blue: ["..###..", ".#####.", ".#####.", ".#####.", "..###.."],
  green: [".#####.", ".#####.", ".#####.", ".#####.", ".#####."],
};

/** The chest tab: an amber lamp, two buttons and the team's shape. */
function chest(target, y, team) {
  part(target, oval(CX, y + 3.5, 8.5, 4.2, 6), C.white, {
    rim: 1, glint: null,
    paint: (p) => {
      p.rect(CX - 6, y + 1, 4, 4, C.amber[2]).rect(CX - 6, y + 1, 3, 3, C.amber[0]).rect(CX - 6, y + 1, 1, 1, C.amber[1]);
      p.rect(CX - 6, y + 6, 2, 1, C.red[0]).rect(CX - 3, y + 6, 2, 1, C.green[0]);
      if (SHAPES[team]) p.bitmap(SHAPES[team], CX, y + 1, { "#": antennaTones(team)[2] });
      else p.rect(CX, y + 2, 6, 1, C.dark[1]).rect(CX, y + 4, 6, 1, C.dark[1]);
    },
  });
}

/** The face behind the glass. */
function porthole(target, cx, cy, rx, ry, who) {
  const inside = oval(cx, cy, rx, ry, 2.2);
  const x0 = Math.floor(cx - rx);
  const y0 = Math.floor(cy - ry);
  const w = Math.ceil(cx + rx) - x0;
  const h = Math.ceil(cy + ry) - y0;
  const pixels = who.image ? photo(who.image, w, h) : null;
  const p = layer();
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      if (!inside(x + 0.5, y + 0.5)) continue;
      const dark = y < cy - ry * 0.45 ? "#2c4060" : y > cy + ry * 0.55 ? "#1b2740" : "#24344d";
      p.set(x, y, rgba(pixels ? pixels[(y - y0) * w + (x - x0)] : dark));
      // The frame throws a little shadow along the top of the glass.
      if (!inside(x + 0.5, y - 1.5)) p.set(x, y, rgba("#15141b55"));
    }
  }
  if (!pixels) {
    const mid = Math.round(cx);
    const eye = Math.round(cy) - 2;
    if (who.kind === "bot") {
      p.rect(mid - 7, eye + 4, 14, 2, C.green[1]).rect(mid - 9, eye + 2, 2, 2, C.green[0]).rect(mid + 7, eye + 2, 2, 2, C.green[0]);
    } else {
      for (const side of [-1, 1]) {
        p.disc(mid + side * 5, eye, 2.4, "#c3f3ec", 3.4);
        p.rect(mid + side * 5 - 2, eye - 2, 2, 2, "#ffffff");
      }
      if (who.kind === "flat") p.rect(mid - 4, eye + 7, 8, 2, "#c3f3ec");
      else if (who.kind === "wow") p.disc(mid, eye + 7, 2.6, "#c3f3ec").disc(mid, eye + 7, 1.2, "#24344d");
      else p.path([[mid - 5, eye + 5], [mid - 3, eye + 7], [mid, eye + 8], [mid + 3, eye + 7], [mid + 5, eye + 5]], "#c3f3ec", 1.7);
    }
  }
  // One short reflection at the upper left, clear of the eyes.
  const shine = rgba(who.image ? "#ffffffcc" : "#bcd8f3");
  const glint = (a) => p.set(Math.floor(cx + Math.cos(a) * (rx - 2.4)), Math.floor(cy + Math.sin(a) * (ry - 2.4)), shine);
  for (let a = 3.5; a <= 4.25; a += 0.05) glint(a);
  glint(3.25);
  target.blit(p);
}

/**
 * A new canvas of SIZE with the astronaut on it, feet near the bottom edge.
 * The arguments are those of walkSprite (walk.js). Keep the canvas: do not call it each frame.
 */
export function portrait(suit, who, { team = null } = {}) {
  const pix = layer();
  const { tones, trim } = SUITS[suit];
  const lamp = antennaTones(team);
  pix.disc(CX, 71.5, 22, "#00000055", 2.8);
  if (team) pix.disc(40, 7, 8.5, `${lamp[0]}55`, 7);
  tank(pix, 46, 50);
  boots(pix);

  const body = (x, y) => y >= 41 && y <= 60 && Math.abs(x - CX) <= 11 + (3.5 * (y - 41)) / 19 - Math.max(0, y - 57) ** 2 * 0.3;
  part(pix, body, tones, {
    rim: 2, glint: null,
    paint: (p, hit) => {
      p.where((x, y) => hit(x, y) && y === 54, rgba(C.ink));
      p.where((x, y) => hit(x, y) && y >= 55 && y <= 57, rgba(trim ? trim[0] : tones[2]));
      p.rect(CX - 3, 54, 6, 5, C.ink).rect(CX - 2, 55, 4, 3, C.metal[0]).rect(CX - 2, 55, 4, 1, C.metal[1]);
    },
  });
  chest(pix, 45, team);

  part(pix, oval(CX, 26, 20.5, 17.5), tones, { rim: 4, glint: [2, 5], at: [CX, 24] });
  // The collar, a size too big, sits over the foot of the helmet.
  part(pix, oval(CX, 42.5, 12.5, 2.6, 3), C.metal, {
    rim: 2, glint: null,
    paint: (p, hit) => p.where((x, y) => hit(x, y) && y === 41, rgba(C.metal[1])),
  });

  pix.where((x, y) => oval(CX, 26.5, 15.5, 13, 2.2)(x + 0.5, y + 0.5), rgba(C.ink)); // the window frame
  porthole(pix, CX, 26.5, 13.8, 11.3, who);
  for (const [x, y] of [[15, 14], [44, 14], [14, 36], [45, 36]]) rivet(pix, x, y);
  mitts(pix, 55, 18.5, trim ?? [tones[2], tones[0], tones[2]]);
  antenna(pix, [36, 10], [39, 7], [40, 6.5], lamp, 5);
  return pix.canvas();
}
