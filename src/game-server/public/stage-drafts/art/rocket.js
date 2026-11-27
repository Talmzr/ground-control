// The one rocket, seen from outside, for every stage: a sleek cruiser in the FTL
// manner. Layered plates, swept wings, twin engine pods, forward guns and a glowing
// core, with one stripe colour per team. Drawn nose up.

import { C, Pix, flame, rgba, sprite, stamp } from "./draft-kit.js";

const W = 124; // design size, in pixels at full height
const H = 218;
export const PLASMA = ["#1d4fa6", "#2d8fe0", "#7fdcff", "#effdff"];

const HULL = [C.hull, C.hullHi, C.hullPlate];
const PLATE = [C.hullPlate, C.hull, C.hullLo];
const CROWN = ["#d8d3c9", "#f5f2ea", "#b3ada2"];
const ENGINE = [C.engine, C.engineHi, C.engineLo];
const STEEL = C.steel;
const GLASS = ["#3f6f9f", "#bfe6f7", "#1f3a60"];

const mirror = (points) => points.map(([x, y]) => [W - x, y]).reverse();
const BELLS = [
  { x: 62, y: 214, w: 28 },
  { x: 44, y: 208, w: 11 }, { x: 80, y: 208, w: 11 },
  { x: 22, y: 212, w: 15 }, { x: 102, y: 212, w: 15 },
];

/** The rocket `height` pixels tall. `team` picks the stripe colour. */
export function rocket(team, height = 224) {
  const stripe = C[team];
  const k = (height - 2) / H;
  const width = Math.ceil((W - 2) * k) + 2;
  const X = (x) => (x - 1) * k + 1;
  const Y = (y) => y * k + 1;
  const at = (points) => points.map(([x, y]) => [X(x), Y(y)]);
  const picture = new Pix(width, height);
  const shade = rgba("#14101852");

  /** Fill a shape as armour: lit down the left, shaded down the right, bevelled edges. */
  function plating(p, points, [base, light, dark]) {
    const mask = new Pix(width, height).poly(at(points), C.ink);
    const on = (x, y) => x >= 0 && y >= 0 && x < width && y < height && mask.data[y * width + x] !== 0;
    for (let y = 0; y < height; y++) {
      let first = -1;
      let last = -1;
      for (let x = 0; x < width; x++) {
        if (!on(x, y)) continue;
        if (first < 0) first = x;
        last = x;
      }
      for (let x = first; x >= 0 && x <= last; x++) {
        if (!on(x, y)) continue;
        const u = (x - first + 0.5) / (last - first + 1);
        let colour = u < 0.36 && u > 0.08 ? light : u > 0.68 ? dark : base;
        if (!on(x, y - 1) || !on(x - 1, y)) colour = light;
        else if (!on(x, y + 1) || !on(x + 1, y)) colour = dark;
        p.set(x, y, rgba(colour));
      }
    }
    return on;
  }

  /** One armour piece: plating, its markings, an outline and a shadow on whatever lies below. */
  function part(points, tones, marks) {
    const p = new Pix(width, height);
    const on = plating(p, points, tones);
    if (marks) {
      p.clip = on;
      marks({
        poly: (shape, colour) => p.poly(at(shape), colour),
        plate: (shape, set) => plating(p, shape, set),
        line: (x0, y0, x1, y1, colour, wide = 1) => p.line(X(x0), Y(y0), X(x1), Y(y1), colour, wide),
        seam: (x0, y0, x1, y1) => {
          p.line(X(x0), Y(y0), X(x1), Y(y1), C.hullLo);
          p.line(X(x0), Y(y0) + 1, X(x1), Y(y1) + 1, `${C.hullHi}99`);
        },
        rect: (x, y, w, h, colour) => p.rect(Math.round(X(x)), Math.round(Y(y)), Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)), colour),
        disc: (x, y, r, colour, ry = r) => p.disc(X(x), Y(y), Math.max(0.8, r * k), colour, Math.max(0.8, ry * k)),
      });
      p.clip = null;
    }
    p.outline(C.ink);
    const drop = Math.max(1, Math.round(2 * k));
    for (let y = 0; y < height - drop; y++) {
      for (let x = 0; x < width - 1; x++) {
        const under = (y + drop) * width + x + 1;
        if (p.data[y * width + x] && !p.data[under] && picture.data[under]) picture.set(x + 1, y + drop, shade);
      }
    }
    stamp(picture, p, 0, 0);
  }

  const both = (points, tones, marks) => {
    part(points, tones, marks && ((t) => marks(t, (x) => x, 1)));
    part(mirror(points), tones, marks && ((t) => marks(t, (x) => W - x, -1)));
  };

  // Forward fins.
  both([[53, 40], [37, 60], [35, 72], [42, 67], [52, 60]], PLATE, (t, x) => {
    t.poly([[x(52), 42], [x(38), 60], [x(37), 66], [x(40), 62], [x(52), 48]], stripe[0]);
    t.line(x(52), 42, x(38), 60, stripe[1]);
  });

  // Swept main wings, with the team colour along the leading edge.
  both([[47, 66], [30, 84], [3, 128], [1, 156], [10, 158], [20, 134], [34, 124], [47, 132]], PLATE, (t, x) => {
    t.poly([[x(47), 68], [x(30), 85], [x(4), 128], [x(3), 142], [x(32), 98], [x(47), 83]], stripe[0]);
    t.line(x(47), 68, x(30), 85, stripe[1]);
    t.line(x(30), 85, x(4), 128, stripe[1]);
    t.line(x(33), 99, x(4), 143, stripe[2]);
    t.seam(x(10), 148, x(36), 108);
    t.seam(x(34), 108, x(46), 108);
    for (let i = 0; i < 3; i++) t.line(x(34 + i * 4), 118, x(37 + i * 4), 111, C.ink);
  });

  // Tail fins.
  both([[40, 152], [14, 180], [2, 204], [3, 214], [11, 212], [22, 194], [44, 180]], PLATE, (t, x) => {
    t.poly([[x(40), 154], [x(14), 181], [x(3), 204], [x(3), 209], [x(17), 189], [x(40), 164]], stripe[0]);
    t.line(x(40), 154, x(14), 181, stripe[1]);
    t.seam(x(12), 200, x(36), 176);
  });

  // Forward guns on the wing tips.
  both([[5, 86], [9, 86], [9, 132], [5, 132]], [C.dark[0], C.dark[1], C.dark[2]], (t, x) => {
    for (const y of [96, 105]) t.rect(Math.min(x(4), x(10)), y, 6, 3, C.dark[2]);
  });
  both([[4, 80], [10, 80], [9, 88], [5, 88]], [STEEL[0], STEEL[1], STEEL[2]], (t, x) => {
    t.rect(Math.min(x(6), x(8)), 80, 2, 3, "#7fdcff");
  });
  both([[2, 124], [12, 124], [14, 132], [12, 156], [2, 152]], [STEEL[0], STEEL[1], STEEL[2]], (t, x) => {
    t.rect(Math.min(x(5), x(10)), 132, 5, 8, C.red[0]);
    t.rect(Math.min(x(5), x(10)), 132, 5, 2, C.red[1]);
    t.seam(x(2), 147, x(13), 147);
  });

  // Engine bells.
  const bell = (shape) => part(shape, ENGINE, (t) => {
    const bottom = Math.max(...shape.map((p) => p[1]));
    const xs = shape.map((p) => p[0]);
    t.rect(Math.min(...xs), bottom - 4, Math.max(...xs) - Math.min(...xs), 2, C.dark[2]);
    t.rect(Math.min(...xs) + 2, bottom - 2, Math.max(...xs) - Math.min(...xs) - 4, 2, "#7fdcff");
  });
  bell([[39, 192], [49, 192], [51, 208], [37, 208]]);
  bell([[75, 192], [85, 192], [87, 208], [73, 208]]);
  bell([[16, 200], [28, 200], [31, 212], [13, 212]]);
  bell([[96, 200], [108, 200], [111, 212], [93, 212]]);

  // Struts, then the two engine pods.
  both([[28, 146], [46, 138], [46, 150], [28, 160]], [STEEL[0], STEEL[1], STEEL[2]]);
  both([[22, 104], [27, 112], [31, 128], [32, 146], [30, 150], [32, 154], [32, 192], [28, 204], [16, 204], [12, 192], [12, 154], [14, 150], [12, 146], [13, 128], [17, 112]], HULL, (t, x) => {
    // A slanted intake with a light deep inside.
    t.poly([[x(17), 118], [x(22), 112], [x(27), 118], [x(26), 133], [x(22), 137], [x(18), 133]], C.ink);
    t.poly([[x(19), 119], [x(22), 116], [x(25), 119], [x(24), 132], [x(22), 134], [x(20), 132]], "#22344f");
    t.line(x(22), 119, x(22), 131, "#2d8fe0", 2);
    t.line(x(22), 121, x(22), 126, "#bff2ff");
    t.plate([[x(12), 138], [x(22), 146], [x(32), 138], [x(32), 146], [x(22), 154], [x(12), 146]], stripe);
    t.seam(x(12), 164, x(32), 164);
    t.seam(x(12), 188, x(32), 188);
    for (const y of [169, 174, 179]) t.line(x(17), y + 2, x(27), y, C.ink);
    t.rect(Math.min(x(20), x(24)), 194, 4, 4, x(0) === 0 ? "#ff5d4d" : "#57e07c");
  });

  // Rear engine block and the main bell.
  part([[40, 174], [84, 174], [80, 198], [44, 198]], ENGINE, (t) => {
    for (let x = 47; x < 80; x += 6) t.rect(x, 184, 3, 12, C.engineLo);
  });
  bell([[51, 195], [73, 195], [79, 214], [45, 214]]);

  // Main hull, pinched at the waist.
  part([[52, 50], [72, 50], [79, 64], [85, 86], [87, 116], [81, 132], [87, 148], [85, 170], [76, 188], [48, 188], [39, 170], [37, 148], [43, 132], [37, 116], [39, 86], [45, 64]], HULL, (t) => {
    for (const x of [(v) => v, (v) => W - v]) {
      // A recessed channel with a light running down it.
      t.poly([[x(40), 86], [x(47), 94], [x(47), 120], [x(43), 128], [x(39), 118]], C.dark[2]);
      t.line(x(43), 92, x(43), 119, "#2d8fe0", 2);
      t.line(x(43), 95, x(43), 107, "#bff2ff");
      t.plate([[x(37), 150], [x(52), 164], [x(52), 172], [x(37), 158]], stripe);
      for (let i = 0; i < 3; i++) t.line(x(42), 137 + i * 4, x(49), 141 + i * 4, C.ink);
      t.seam(x(39), 86, x(52), 74);
      t.seam(x(39), 172, x(50), 180);
    }
  });

  // The raised crown down the middle, with the reactor core.
  part([[62, 54], [69, 66], [75, 92], [72, 130], [77, 148], [71, 172], [62, 182], [53, 172], [47, 148], [52, 130], [49, 92], [55, 66]], CROWN, (t) => {
    t.seam(49, 94, 62, 82);
    t.seam(62, 82, 75, 94);
    t.seam(52, 130, 62, 138);
    t.seam(62, 138, 72, 130);
    t.plate([[47, 146], [62, 158], [77, 146], [77, 156], [62, 169], [47, 156]], stripe);
    t.disc(62, 110, 14, "#7fdcff2e");
    t.disc(62, 110, 11, C.ink);
    t.disc(62, 110, 9.4, STEEL[1]);
    t.disc(62, 110, 7.2, C.ink);
    t.disc(62, 110, 6, "#1d4fa6");
    t.disc(62, 110, 4.2, "#2d8fe0");
    t.disc(61, 109, 2.2, "#effdff");
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      t.rect(62 + Math.cos(a) * 9 - 1, 110 + Math.sin(a) * 9 - 1, 3, 3, C.dark[0]);
    }
    for (const x of [56, 61, 66]) t.rect(x, 126, 2, 4, "#bff2ff");
    t.rect(61, 172, 2, 5, "#bff2ff");
  });

  // Prow and canopy.
  part([[62, 5], [67, 18], [72, 38], [74, 58], [68, 66], [62, 58], [56, 66], [50, 58], [52, 38], [57, 18]], HULL, (t) => {
    t.plate([[62, 5], [66, 17], [62, 14], [58, 17]], stripe);
    t.plate([[50, 52], [56, 56], [56, 66], [50, 58]], stripe);
    t.plate([[74, 52], [68, 56], [68, 66], [74, 58]], stripe);
    t.seam(55, 25, 53, 46);
    t.seam(69, 25, 71, 46);
  });
  part([[62, 20], [66, 30], [68, 44], [66, 50], [62, 53], [58, 50], [56, 44], [58, 30]], GLASS, (t) => {
    t.line(59, 42, 62, 26, "#effdff", 2);
    t.line(56, 40, 68, 40, C.ink);
    t.line(62, 40, 62, 53, C.ink);
  });

  // Sensor spike.
  const spike = sprite(width, height, (p) => {
    p.line(X(62), Y(0), X(62), Y(6), STEEL[1]).rect(Math.round(X(62)), Math.round(Y(0)), 1, 2, "#ff5d4d");
  }, { outline: null });
  stamp(picture, spike, 0, 0);

  // Where the exhaust starts, and the outer sides of the engine pods, in sprite pixels.
  picture.bells = BELLS.map(({ x, y, w }) => ({ x: X(x), y: Y(y), w: w * k }));
  picture.edge = { left: X(12), right: X(112) };
  return picture;
}

/** The same rocket with its engines burning. */
export function burning(team, height = 224, seed = 4) {
  const ship = rocket(team, height);
  const long = Math.round(height * 0.17);
  const p = new Pix(ship.width, height + long);
  ship.bells.forEach((bell, i) => {
    const w = Math.max(4, Math.round(bell.w * 0.9));
    const reach = Math.max(6, Math.round(long * (i === 0 ? 1 : i < 3 ? 0.55 : 0.8)));
    p.disc(bell.x, bell.y + reach * 0.18, w * 0.8, "#2d8fe03a", reach * 0.34);
    stamp(p, flame(w, reach, seed + i * 7, PLASMA), bell.x - w / 2, bell.y - 1);
  });
  stamp(p, ship, 0, 0);
  p.edge = ship.edge;
  return p;
}

/** A sprite turned a quarter turn clockwise, so a nose that pointed up points right. */
export function turned(art) {
  const p = new Pix(art.height, art.width);
  for (let y = 0; y < art.height; y++) {
    for (let x = 0; x < art.width; x++) p.data[x * p.width + (art.height - 1 - y)] = art.data[y * art.width + x];
  }
  return p;
}
