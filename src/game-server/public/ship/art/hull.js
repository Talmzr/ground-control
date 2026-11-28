// The outside of the ship: the blueprint's hull and thruster outlines turned into
// layered plates, with stripes, vents, guns and engine nozzles.

import { C, Mask, Pix } from "./pixels.js";

/** Where the engine flames start: rear edge x, centre y, half height. */
export const NOZZLES = [
  { x: 184, y: 108, h: 22 },
  { x: 122, y: 287, h: 34 },
  { x: 124, y: 556, h: 34 },
  { x: 202, y: 804, h: 20 },
];

/** Blinking lamps on the hull. */
export const NAV_LIGHTS = [
  { x: 214, y: 42, color: "#ff5d4d" }, { x: 232, y: 842, color: "#57e07c" },
  { x: 1396, y: 262, color: "#ff5d4d" }, { x: 1428, y: 610, color: "#57e07c" },
  { x: 1583, y: 419, color: "#fff2c4" }, { x: 862, y: 62, color: "#fff2c4" },
];

// Darker plates layered on the hull.
const PLATES = [
  [[200, 207], [372, 207], [346, 300], [200, 300]],
  [[200, 580], [352, 580], [380, 672], [200, 672]],
  [[868, 207], [942, 207], [866, 330], [838, 300]],
  [[846, 562], [896, 540], [990, 670], [880, 670]],
  [[1405, 262], [1520, 336], [1448, 372], [1384, 330]],
  [[1384, 486], [1505, 490], [1440, 598], [1388, 603]],
  [[640, 30], [790, 30], [760, 78], [660, 78]],
  [[640, 850], [790, 850], [768, 828], [662, 828]],
];

// Accent stripes. One colour per ship, so each team can have its own.
const STRIPES = [
  [[296, 30], [326, 30], [356, 207], [326, 207]],
  [[318, 705], [348, 705], [334, 850], [304, 850]],
  [[268, 205], [298, 205], [252, 345], [222, 345]],
  [[222, 545], [252, 545], [310, 672], [280, 672]],
  [[1196, 200], [1224, 200], [1296, 278], [1268, 278]],
  [[1236, 576], [1264, 576], [1196, 674], [1168, 674]],
  [[1400, 250], [1420, 250], [1420, 380], [1400, 380]],
  [[1400, 470], [1420, 470], [1420, 625], [1400, 625]],
];

const SEAMS = [
  [[210, 62], [364, 62]], [[560, 52], [864, 70]], [[780, 40], [780, 78]],
  [[230, 820], [380, 820]], [[820, 710], [820, 848]], [[580, 838], [880, 826]],
  [[370, 215], [370, 300]], [[550, 215], [590, 300]], [[760, 210], [760, 300]],
  [[860, 300], [940, 210]], [[860, 330], [900, 360]], [[800, 430], [900, 430]], [[800, 545], [905, 520]],
  [[900, 520], [900, 668]], [[1010, 582], [1010, 668]], [[1140, 580], [1140, 668]], [[1190, 560], [1300, 668]],
  [[1262, 208], [1262, 200]], [[1380, 355], [1448, 300]], [[1390, 470], [1520, 520]], [[1300, 590], [1390, 600]],
  [[240, 300], [370, 345]], [[205, 440], [378, 440]], [[240, 570], [378, 545]],
];

const VENTS = [
  [236, 232, 44, 26], [236, 592, 44, 26], [884, 262, 40, 30], [930, 590, 46, 26],
  [1176, 594, 40, 22], [820, 470, 42, 34], [776, 100, 40, 24], [812, 770, 34, 26],
  [1388, 530, 28, 34],
];

const HATCHES = [[330, 262], [870, 392], [1070, 640], [830, 128], [850, 790], [330, 616], [1402, 316], [496, 696]];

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
      hull.rect(100, y, 260, 2, C.engineLo).rect(100, y + 2, 260, 1, C.engineHi);
    }
    hull.clip = outer.has;
  }
  for (const [x, y, w, h] of [[150, 400, 52, 74], [214, 62, 36, 28], [232, 756, 36, 24]]) {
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
  const gun = (x, y, flip) => {
    const at = (dy, h) => (flip ? y - dy - h : y + dy);
    gear.rect(x + 14, at(10, 18), 22, 18, C.steel[2]);
    gear.rect(x, at(0, 18), 62, 18, C.steel[0]).rect(x, at(0, 3), 62, 3, C.steel[1]);
    gear.rect(x + 62, at(4, 10), 34, 10, C.dark[0]).rect(x + 96, at(3, 12), 7, 12, C.dark[2]);
    gear.rect(x + 8, at(4, 10), 12, 10, C.red[0]);
    for (const dx of [28, 38, 48]) gear.rect(x + dx, at(3, 12), 4, 12, C.dark[1]);
  };
  gun(838, 188, false);
  gun(918, 697, true);
  gun(1100, 168, false);
  gun(1096, 697, true);
  for (const { x, y, h } of NOZZLES) {
    gear.poly([[x, y - h], [x + 22, y - h * 0.62], [x + 22, y + h * 0.62], [x, y + h]], C.engine);
    gear.rect(x, y - h, 5, h * 2, C.dark[0]).rect(x + 9, y - h * 0.78, 3, h * 1.56, C.engineLo);
    gear.line(x + 1, y - h + 1, x + 21, y - h * 0.62 + 1, C.engineHi, 2);
    gear.rect(x, y - h + 5, 3, h * 2 - 10, C.amber[0]).rect(x, y - h * 0.4, 3, h * 0.8, C.amber[1]);
  }
  // Sensor booms on the nose.
  for (const [x0, y0, x1, y1] of [[1436, 276, 1486, 244], [1430, 596, 1472, 628]]) {
    gear.line(x0, y0, x1, y1, C.steel[2], 8).line(x0, y0 - 1, x1, y1 - 1, C.steel[0], 4);
    gear.disc(x1, y1, 10, C.steel[1]).disc(x1, y1, 6.5, C.dark[0]).disc(x1 - 1, y1 - 1, 2.5, C.teal[0]);
  }
  gear.outline(C.ink);

  // Guns and nozzles tuck under the plates, so only the part outside the hull shows.
  gear.blit(hull);
  return gear;
}
