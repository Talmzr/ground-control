// The outside of the ship: the map's hull and thruster outlines turned into
// layered plates, with stripes, vents, guns and engine nozzles.
// Tal's V1 hull, re-placed for the rocket: nose cone up, three engine bells down.

import { C, Mask, Pix } from "./pixels.js";

/** The three engine bells: centre x, exit y (the flames start there and point down), half width of the exit. */
export const NOZZLES = [
  { x: 265, y: 1655, h: 75 },
  { x: 480, y: 1655, h: 85 },
  { x: 695, y: 1655, h: 75 },
];

/** Blinking lamps on the hull. */
export const NAV_LIGHTS = [
  { x: 480, y: 36, color: "#fff2c4" },
  { x: 186, y: 962, color: "#ff5d4d" }, { x: 774, y: 962, color: "#57e07c" },
  { x: 178, y: 1520, color: "#ff5d4d" }, { x: 782, y: 1520, color: "#57e07c" },
  { x: 238, y: 336, color: "#ff5d4d" }, { x: 722, y: 336, color: "#57e07c" },
];

const mirror = (points) => points.map(([x, y]) => [960 - x, y]).reverse();
const both = (list) => list.flatMap((points) => [points, mirror(points)]);

// Darker plates layered on the hull (most of each lies under the rooms; the edges show).
const PLATES = [
  [[480, 25], [526, 72], [434, 72]], // nose cap
  ...both([
    [[176, 646], [306, 646], [306, 796], [176, 796]], // waist, upper
    [[176, 806], [306, 806], [306, 966], [176, 966]], // waist, lower
    [[226, 244], [372, 244], [372, 336], [226, 336]], // shoulder
    [[170, 1336], [196, 1336], [196, 1534], [170, 1534]], // engine section side
  ]),
  [[172, 1532], [788, 1532], [712, 1580], [248, 1580]], // tail
];

// Accent stripes. One colour per ship, so each team can have its own.
const STRIPES = [
  [[452, 42], [508, 42], [516, 52], [444, 52]], // across the nose
  ...both([
    [[176, 690], [306, 756], [306, 786], [176, 720]], // waist, a band rising to the nose
    [[176, 860], [306, 926], [306, 956], [176, 890]],
    [[232, 300], [300, 252], [326, 252], [232, 330]], // shoulder
    [[300, 1530], [330, 1530], [356, 1580], [326, 1580]], // tail, between the bells
  ]),
];

const SEAMS = [
  ...both([
    [[186, 646], [300, 646]], [[186, 800], [300, 800]], [[186, 970], [300, 970]],
    [[260, 252], [260, 330]], [[186, 1140], [196, 1140]], [[400, 1546], [400, 1576]],
  ]),
];

const VENTS = [[196, 664, 40, 24], [724, 664, 40, 24], [196, 918, 36, 22], [728, 918, 36, 22], [454, 1552, 52, 20]];

const HATCHES = [[262, 836], [698, 836], [216, 744], [744, 744], [480, 58]];

export function paintHull(data, floor) {
  const { width, height } = data.size;
  const hull = new Pix(width, height);
  const outer = Mask.from(width, height, (p) => {
    for (const points of [...data.hull, ...data.thrusters]) p.poly(points, C.ink);
  }).union(floor.grow(24));

  const rim = outer.grow(3);
  const halo = outer.grow(11);
  hull.where((x, y) => halo.has(x, y) && !rim.has(x, y), "#00000055");
  hull.where((x, y) => rim.has(x, y) && !outer.has(x, y), C.ink);
  hull.where(outer.has, C.hull);

  hull.clip = outer.has;
  for (const plate of PLATES) {
    hull.poly(plate, C.hullPlate).stroke(plate, C.hullLo, 1.5);
    hull.line(plate[0][0] + 2, plate[0][1] + 3, plate[1][0] - 2, plate[1][1] + 3, C.hullHi);
  }
  for (const stripe of STRIPES) {
    hull.poly(stripe, C.accent);
    hull.line(...stripe[0], ...stripe[3], C.accentHi, 3).line(...stripe[1], ...stripe[2], C.accentLo, 3);
  }
  for (const [[x0, y0], [x1, y1]] of SEAMS) {
    hull.line(x0, y0, x1, y1, C.hullLo).line(x0 + 1, y0 + 1, x1 + 1, y1 + 1, `${C.hullHi}77`);
  }

  // Engine blocks on the thruster shapes.
  for (const points of data.thrusters) {
    hull.poly(points, C.engine).stroke(points, C.ink, 3);
    const ys = points.map((p) => p[1]);
    hull.clip = Mask.from(width, height, (p) => p.poly(points, C.ink)).shrink(4).has;
    for (let y = Math.min(...ys) + 8; y < Math.max(...ys); y += 14) {
      hull.rect(0, y, width, 2, C.engineLo).rect(0, y + 2, width, 1, C.engineHi);
    }
    hull.clip = outer.has;
  }
  for (const { x, y, h } of NOZZLES) {
    // The exit rim of each bell, glowing amber on the inside.
    hull.rect(x - h - 4, y - 7, h * 2 + 8, 9, C.ink).rect(x - h - 2, y - 6, h * 2 + 4, 6, C.dark[0]);
    hull.rect(x - h - 2, y - 6, h * 2 + 4, 2, C.engineHi).rect(x - h + 6, y - 1, h * 2 - 12, 2, C.amber[0]);
  }
  for (const [x, y, w, h] of [[236, 1590, 58, 22], [446, 1590, 68, 22], [666, 1590, 58, 22]]) {
    hull.rect(x - 2, y - 2, w + 4, h + 4, C.ink).rect(x, y, w, h, C.engineHi).rect(x, y + h - 4, w, 4, C.engineLo);
    for (let i = 6; i < w - 4; i += 8) hull.rect(x + i, y + 5, 3, h - 12, C.engineLo);
  }

  // Light from the top, shadow along the bottom.
  hull.where((x, y) => outer.has(x, y) && !outer.has(x, y - 4), `${C.hullHi}cc`);
  hull.where((x, y) => outer.has(x, y) && !outer.has(x, y + 7), "#00000040");

  // Rivets just inside the edge.
  const inner = outer.shrink(8);
  const band = outer.shrink(10);
  hull.where((x, y) => inner.has(x, y) && !band.has(x, y) && x % 13 < 2 && y % 11 < 2, C.hullLo);

  for (const [x, y, w, h] of VENTS) {
    hull.rect(x - 2, y - 2, w + 4, h + 4, C.ink).rect(x, y, w, h, C.hullLo);
    for (let i = 3; i < h - 2; i += 5) hull.rect(x + 3, y + i, w - 6, 2, C.ink).rect(x + 3, y + i + 2, w - 6, 1, C.hullHi);
  }
  for (const [x, y] of HATCHES) {
    hull.disc(x, y, 13, C.ink).disc(x, y, 11.5, C.hullPlate).disc(x - 1, y - 1, 8, C.hullHi).disc(x, y, 7, C.hull);
    hull.line(x - 5, y, x + 5, y, C.hullLo, 2).line(x, y - 5, x, y + 5, C.hullLo, 2);
  }
  hull.clip = null;

  // Equipment that sticks out past the hull.
  const gear = new Pix(width, height);
  // `dir` 1 points right, -1 points left (drawn mirrored about x).
  const gun = (x, y, dir) => {
    const r = (dx, dy, w, h, color) => gear.rect(dir > 0 ? x + dx : x - dx - w, y + dy, w, h, color);
    r(14, -10, 22, 18, C.steel[2]);
    r(0, 0, 62, 18, C.steel[0]);
    r(0, 0, 62, 3, C.steel[1]);
    r(62, 4, 34, 10, C.dark[0]);
    r(96, 3, 7, 12, C.dark[2]);
    r(8, 4, 12, 10, C.red[0]);
    for (const dx of [28, 38, 48]) r(dx, 3, 4, 12, C.dark[1]);
  };
  gun(744, 736, 1);
  gun(216, 736, -1);
  gun(748, 1240, 1);
  gun(212, 1240, -1);
  // Sensor booms on the nose shoulders.
  for (const [x0, y0, x1, y1] of [[590, 200, 646, 168], [370, 200, 314, 168]]) {
    gear.line(x0, y0, x1, y1, C.steel[2], 8).line(x0, y0 - 1, x1, y1 - 1, C.steel[0], 4);
    gear.disc(x1, y1, 10, C.steel[1]).disc(x1, y1, 6.5, C.dark[0]).disc(x1 - 1, y1 - 1, 2.5, C.teal[0]);
  }
  gear.outline(C.ink);

  // Guns and nozzles tuck under the plates, so only the part outside the hull shows.
  gear.blit(hull);
  return gear;
}
