// Every room's equipment, drawn by us in the manner of FTL. Coordinates are world
// units on the rocket floor plan (ship-map.json). The pieces are Tal's (Ship design V1);
// only their places, and a few sizes and turns, changed for the new rooms.

import { C } from "./pixels.js";
import { createFurnisher } from "./kit.js";

// ---- pieces used in more than one room ----

function crate(t, x, y, w, h, name = "wood") {
  const [, light, shade] = C[name];
  t.box(x, y, w, h, name);
  t.rect(x + 3, y + 3, w - 6, h - 6, shade);
  t.rect(x + 4, y + 4, w - 8, h - 8, C[name][0]);
  t.line(x + 4, y + 4, x + w - 4, y + h - 4, shade, 2);
  t.rect(x + 4, y + 4, w - 8, 1, light);
}

function barrel(t, x, y, r, name) {
  t.dome(x, y, r, name);
  t.disc(x, y, r * 0.55, C[name][2]);
  t.disc(x - 0.5, y - 0.5, r * 0.4, C[name][0]);
  t.rect(x - 1, y - 1, 3, 3, C.dark[2]);
}

function planter(t, x, y, w, h, seed) {
  t.box(x, y, w, h, "steel");
  t.rect(x + 2, y + 2, w - 4, h - 4, "#4a3526");
  const across = w >= h;
  for (let i = 0, at = 5; at < (across ? w : h) - 4; i++, at += 7) {
    const wobble = ((i * 5 + seed) % 3) - 1;
    const px = across ? x + at : x + w / 2 + wobble;
    const py = across ? y + h / 2 + wobble : y + at;
    t.disc(px, py, 4.2, C.green[2]);
    t.disc(px - 1, py - 1, 2.8, C.green[0]);
    t.rect(px - 2, py - 3, 2, 2, C.green[1]);
    if ((i + seed) % 3 === 0) t.rect(px + 1, py, 2, 2, C.red[1]);
    if ((i + seed) % 4 === 1) t.rect(px - 1, py + 1, 2, 2, C.amber[1]);
  }
}

function pot(t, x, y, r) {
  t.dome(x, y, r, "wood");
  t.disc(x, y, r - 2.5, "#4a3526");
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    t.line(x, y, x + Math.cos(a) * (r + 1), y + Math.sin(a) * (r + 1), C.green[i % 2 ? 0 : 2], 3);
    t.rect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), 1, 1, C.green[1]);
  }
  t.disc(x, y, 2, C.green[1]);
}

/** A seat with arms. `back` is the side the backrest is on: "down" or "left". */
function chair(t, x, y, r, name, back = "down") {
  const turn = back === "left";
  // Draw as if the back is at the bottom, then swap the axes for a side-on chair.
  const at = (dx, dy, w, h) => (turn ? [x - dy - h, y + dx, h, w] : [x + dx, y + dy, w, h]);
  const part = (colour, ...shape) => t.box(...at(...shape), colour);
  const gap = (...shape) => t.rect(...at(...shape), C.ink);
  part(name, -r + 4, -r + 1, r * 2 - 8, r * 2 - 5); // seat
  for (const side of [-r, r - 4]) part("dark", side, -r + 3, 4, r * 2 - 6);
  part(name, -r + 2, r - 5, r * 2 - 4, 6); // backrest
  gap(-r + 4, -r + 3, 1, r * 2 - 8);
  gap(r - 5, -r + 3, 1, r * 2 - 8);
  gap(-r + 2, r - 6, r * 2 - 4, 1);
}

/** A cabinet of slots with blinking lamps. */
function rack(t, x, y, w, h, seed) {
  t.box(x, y, w, h, "dark");
  for (let i = 3, n = 0; i < h - 3; i += 4, n++) {
    t.rect(x + 2, y + i, w - 4, 2, C.dark[2]);
    t.light(x + 3 + ((n * 3 + seed) % Math.max(1, w - 7)), y + i, n % 3 ? C.green[1] : C.amber[1], 0.6 + ((n + seed) % 4) * 0.35, (n * seed) / 7);
  }
}

/** The same engine stood upright for the rocket: intake at the top, glowing coil at the bottom. */
function engineDown(t, x, y, w, h) {
  t.box(x + 3, y + h - 9, w - 6, 9, "dark");
  t.rect(x + 7, y + h - 7, w - 14, 4, C.amber[0]);
  t.rect(x + 10, y + h - 6, w - 20, 2, C.amber[1]);
  t.tube(x, y + 9, w, h - 18, "steel");
  for (let by = y + 14; by < y + h - 14; by += 11) t.tube(x - 1, by, w + 2, 5, "metal");
  t.box(x + 4, y, w - 8, 9, "metal");
  t.grill(x + 8, y + 2, w - 16, 5);
  t.light(x + 5, y + 3, C.teal[1], 1.1, x / 97);
  t.anim({ type: "heat", x: x + 7, y: y + h - 7, w: w - 14, h: 4 });
}

/** A strip lying along a sloped wall from a to b: t0..t1 along it, d0..d1 in from it. */
function band([ax, ay], [bx, by], t0, t1, d0, d1) {
  const len = Math.hypot(bx - ax, by - ay);
  const [ux, uy] = [(bx - ax) / len, (by - ay) / len];
  const [nx, ny] = [uy, -ux]; // right of a->b; callers pick a, b so this points into the room
  const at = (t, d) => [ax + (bx - ax) * t + nx * d, ay + (by - ay) * t + ny * d];
  return [at(t0, d0), at(t1, d0), at(t1, d1), at(t0, d1)];
}

// ---- rooms ----

const ROOMS = {
  "bridge"({ piece }) {
    // Consoles along both sloped walls of the nose, as on the V1 bridge.
    piece("nose-port", (t) => {
      const strip = band([480, 70], [380, 170], 0.36, 0.86, 3, 12);
      t.poly(strip, C.steel[0]);
      t.line(...strip[0], ...strip[1], C.steel[1], 2);
      for (const k of [0.45, 0.6, 0.75]) {
        const [p0, p1, p2, p3] = band([480, 70], [380, 170], k, k + 0.08, 5, 11);
        t.poly([p0, p1, p2, p3], C.teal[0]);
        t.light(Math.round(p0[0]), Math.round(p0[1]), C.teal[1], 0.9, k);
      }
    });
    piece("nose-starboard", (t) => {
      const strip = band([580, 170], [480, 70], 0.14, 0.64, 3, 12);
      t.poly(strip, C.steel[0]);
      t.line(...strip[3], ...strip[2], C.steel[2], 2);
      for (const k of [0.2, 0.35, 0.5]) {
        const [p0, p1, p2, p3] = band([580, 170], [480, 70], k, k + 0.08, 5, 11);
        t.poly([p0, p1, p2, p3], C.amber[0]);
        t.light(Math.round(p1[0]), Math.round(p1[1]), C.amber[1], 1.2, k);
      }
    });
    piece("nose-front", (t) => {
      t.box(470, 84, 20, 11, "steel");
      t.screen(472, 85, 16, 9, "blue");
      t.anim({ type: "wave", x: 474, y: 87, w: 12, h: 5 });
    });
    piece("pilot-seat", (t) => chair(t, 480, 130, 8, "blue"));
    piece("captain-seat", (t) => chair(t, 420, 196, 10, "red"));
    piece("port-desk", (t) => {
      t.box(386, 222, 46, 14, "metal");
      t.screen(390, 224, 15, 10);
      t.screen(409, 224, 15, 10, "green");
    });
    piece("starboard-desk", (t) => {
      t.box(528, 222, 46, 14, "metal");
      t.screen(532, 224, 14, 10, "amber");
      t.buttons(552, 228, ["green", "red", "teal"], 5);
    });
    piece("locker", (t) => t.panel(560, 178, 14, 32, "metal"));
  },

  "lookout"({ piece, decal }) {
    decal((t) => {
      t.disc(290, 314, 24, "#46699a14", 26);
      t.path([[257, 318], [290, 279]], "#8fd0ee66", 5);
    });
    piece("sofa", (t) => {
      t.box(330, 274, 56, 15, "red");
      for (const x of [334, 351, 368]) t.box(x, 279, 14, 9, "red");
    });
    piece("side-table", (t) => {
      t.dome(402, 284, 7.5, "wood");
      t.rect(399, 281, 5, 5, C.white[0]);
    });
    piece("telescope", (t) => {
      t.dome(300, 322, 5.5, "dark");
      t.line(299, 321, 288, 309, C.metal[2], 7);
      t.line(299, 320, 289, 309, C.metal[1], 3);
      t.dome(287, 307, 3.5, "teal");
    });
    piece("lockers", (t) => t.clutter(423, 276, 13, 44, 51));
    piece("wall-gear", (t) => t.clutter(254, 372, 12, 56, 52));
    piece("floor-gear", (t) => t.clutter(372, 424, 52, 12, 53));
  },

  "chart-room"({ piece, decal }) {
    decal((t) => t.disc(565, 318, 19, "#46c9c61f"));
    piece("holo-table", (t) => {
      t.dome(565, 318, 14, "steel");
      t.disc(565, 318, 10.5, C.ink);
      t.disc(565, 318, 9.5, "#12414d");
      t.anim({ type: "holo", x: 565, y: 318, r: 9 });
    });
    piece("shelves", (t) => {
      t.box(592, 274, 47, 9, "wood");
      for (let i = 0; i < 10; i++) t.rect(595 + i * 4, 276, 3, 5, C[["blue", "red", "white", "green"][(i * 3) % 4]][0]);
    });
    piece("chart-console", (t) => {
      t.box(692, 362, 14, 42, "metal");
      t.screen(694, 366, 10, 16, "blue");
      t.screen(694, 385, 10, 10);
      t.light(698, 398, C.teal[1], 1);
    });
    piece("wall-gear", (t) => t.clutter(524, 392, 12, 42, 54));
    piece("rolled-maps", (t) => {
      t.tube(680, 410, 12, 5, "white");
      t.tube(678, 417, 13, 5, "wood");
      t.tube(675, 424, 14, 5, "white");
    });
  },

  "sick-bay"({ piece, decal }) {
    decal((t) => {
      t.rect(385, 495, 10, 30, "#d9605433");
      t.rect(375, 505, 30, 10, "#d9605433");
    });
    const pod = (t, x, y, w, h) => {
      const tall = h > w;
      t.tube(x, y, w, h, "white");
      t.box(x + 4, y + 4, w - 8, h - 8, "blue");
      t.rect(x + 6, y + 6, w - 12, h - 12, C.blue[1]);
      if (tall) {
        t.box(x + 8, y + 8, w - 16, 9, "white");
        t.box(x + 6, y + h * 0.48, w - 12, h * 0.42, "teal");
      } else {
        t.box(x + 8, y + 8, 9, h - 16, "white");
        t.box(x + w * 0.48, y + 6, w * 0.42, h - 12, "teal");
      }
      t.line(x + 7, y + h - 12, x + 12, y + 7, "#ffffffaa", 1);
    };
    piece("pod-a", (t) => pod(t, 206, 540, 30, 52));
    piece("pod-b", (t) => pod(t, 380, 606, 50, 28));
    piece("scanner", (t) => {
      t.box(236, 464, 62, 15, "white");
      t.screen(241, 466, 20, 11);
      t.screen(273, 466, 20, 11);
      t.dome(267, 471, 6, "teal");
      t.anim({ type: "scan", x: 241, y: 466, w: 20, h: 11 });
    });
    piece("medicine", (t) => {
      t.box(420, 466, 16, 46, "white");
      for (const y of [471, 491]) {
        t.rect(422, y, 12, 14, C.white[2]);
        t.rect(426, y + 2, 4, 10, C.red[0]);
        t.rect(423, y + 5, 10, 4, C.red[0]);
      }
    });
    piece("monitor", (t) => {
      t.box(208, 608, 28, 23, "white");
      t.rect(211, 611, 22, 15, C.ink);
      t.rect(212, 612, 20, 13, "#123b32");
      t.buttons(212, 627, ["red", "green", "amber"], 5);
      t.anim({ type: "ecg", x: 212, y: 612, w: 20, h: 13 });
    });
    piece("drip", (t) => {
      t.pipe([[247, 548], [247, 576]], "steel", 3);
      t.box(242, 546, 11, 13, "blue");
      t.dome(247, 579, 4, "steel");
    });
    piece("bottles", (t) => {
      for (const [x, name] of [[380, "teal"], [390, "blue"], [400, "green"]]) barrel(t, x, 470, 4.5, name);
    });
  },

  "hydroponics"({ piece }) {
    piece("bed-top-a", (t) => planter(t, 528, 466, 58, 16, 1));
    piece("bed-top-b", (t) => planter(t, 656, 466, 68, 16, 3));
    piece("bed-side", (t) => planter(t, 548, 500, 15, 44, 2));
    piece("bed-bottom-a", (t) => planter(t, 528, 620, 52, 14, 4));
    piece("bed-bottom-b", (t) => planter(t, 700, 620, 54, 14, 6));
    piece("seedlings", (t) => pot(t, 692, 532, 6));
    piece("water-pump", (t) => {
      t.box(740, 528, 15, 17, "blue");
      t.dome(747, 536, 5, "white");
      t.light(742, 530, C.teal[1], 0.9);
    });
    piece("water-pipe", (t) => t.pipe([[722, 540], [735, 540]], "blue", 5));
  },

  "commons"({ piece }, data) {
    // The two tables on the map; their collision is already under `obstacles`.
    data.obstacles.filter((o) => o.id.startsWith("table-")).forEach((o, n) => {
      const sx = Math.round(o.rx * 0.9);
      const sy = Math.round(o.ry * 0.92);
      piece(`${o.id}-stools`, (t) => {
        for (const [dx, dy] of [[-sx, -sy], [sx, -sy], [-sx, sy], [sx, sy]]) {
          t.dome(o.x + dx, o.y + dy, 6.5, "steel");
          t.disc(o.x + dx, o.y + dy, 3.5, C.blue[0]);
        }
      });
      piece(o.id, (t) => {
        t.disc(o.x, o.y, o.rx - 1, C.steel[2], o.ry - 1);
        t.disc(o.x, o.y - 1, o.rx - 3, C.steel[1], o.ry - 4);
        t.disc(o.x, o.y - 1, o.rx - 7, C.metal[0], o.ry - 8);
        t.disc(o.x, o.y - 1, o.rx - 16, C.metal[1], o.ry - 14);
        const places = [[-17, -7], [16, -6], [-14, 8], [15, 9]];
        places.forEach(([dx, dy], i) => {
          if ((i + n) % 4 === 3) return;
          t.disc(o.x + dx, o.y + dy, 5, C.white[2]);
          t.disc(o.x + dx, o.y + dy - 1, 4, C.white[1]);
          t.disc(o.x + dx, o.y + dy - 1, 2, C[["green", "amber", "red", "wood"][(i + n) % 4]][0]);
        });
        t.dome(o.x, o.y - 1, 4, n % 2 ? "teal" : "amber");
      });
    });
    piece("galley", (t) => {
      t.box(386, 664, 62, 17, "wood");
      t.rect(390, 668, 54, 8, C.metal[0]);
      for (let i = 0; i < 3; i++) {
        t.dome(397 + i * 12, 672, 4.5, "dark");
        t.disc(397 + i * 12, 672, 2, C[i % 2 ? "amber" : "red"][0]);
      }
      t.box(431, 668, 12, 9, "red");
    });
    piece("air-filter", (t) => {
      t.box(514, 664, 19, 40, "steel");
      t.disc(523.5, 677, 8.5, C.ink);
      t.disc(523.5, 677, 7.5, C.dark[2]);
      t.grill(517, 689, 13, 12);
      t.anim({ type: "fan", x: 523, y: 677, r: 7 });
    });
    piece("fridge", (t) => {
      t.panel(538, 664, 26, 24, "white");
      t.rect(558, 670, 2, 12, C.steel[2]);
    });
    piece("plant-nw", (t) => planter(t, 314, 742, 15, 40, 2));
    piece("plant-sw", (t) => planter(t, 314, 818, 15, 40, 5));
    piece("plant-ne", (t) => planter(t, 631, 742, 15, 40, 7));
    piece("plant-se", (t) => planter(t, 631, 818, 15, 40, 3));
    piece("pot-nw", (t) => pot(t, 354, 716, 8));
    piece("pot-ne", (t) => pot(t, 606, 716, 8));
    piece("vending", (t) => {
      t.box(390, 918, 23, 19, "red");
      t.screen(393, 921, 11, 12);
      t.buttons(407, 923, ["amber"]);
      t.buttons(407, 928, ["white"]);
    });
    piece("bench-w", (t) => t.panel(418, 926, 30, 11, "blue"));
    piece("bench-e", (t) => t.panel(516, 926, 38, 11, "blue"));
  },

  "cargo-hold"({ piece }) {
    piece("crate-a", (t) => crate(t, 352, 966, 23, 22));
    piece("crate-b", (t) => crate(t, 378, 966, 18, 17, "steel"));
    piece("crate-c", (t) => crate(t, 400, 966, 26, 24));
    piece("crate-d", (t) => crate(t, 206, 1100, 26, 24));
    piece("crate-e", (t) => crate(t, 235, 1104, 22, 20, "green"));
    piece("crate-f", (t) => crate(t, 208, 1080, 17, 14, "steel"));
    piece("hatch", (t) => {
      t.box(236, 964, 61, 12, "steel");
      for (let x = 239; x < 293; x += 10) t.poly([[x, 967], [x + 5, 967], [x + 1, 973], [x - 3, 973]], C.amber[0]);
      t.light(291, 968, C.green[1], 1.3);
    });
    piece("barrels", (t) => {
      barrel(t, 414, 1110, 11, "blue");
      barrel(t, 390, 1114, 10, "red");
      barrel(t, 416, 1086, 10, "blue");
    });
    piece("loader", (t) => {
      t.box(210, 1030, 19, 20, "amber");
      t.rect(214, 1034, 11, 8, C.dark[2]);
      t.box(229, 1033, 6, 4, "dark");
      t.box(229, 1043, 6, 4, "dark");
    });
  },

  "watch-room"({ piece }) {
    piece("monitor-wall", (t) => {
      for (const x of [588, 604, 620, 636]) {
        t.screen(x, 964, 15, 15);
        t.anim({ type: "static", x: x + 2, y: 966, w: 11, h: 11 });
      }
    });
    piece("console", (t) => {
      t.box(740, 1018, 16, 34, "steel");
      t.screen(742, 1022, 12, 13, "green");
      t.buttons(743, 1040, ["red", "amber"], 5);
      t.light(747, 1046, C.green[1], 0.7);
    });
    piece("screen-bank", (t) => {
      t.box(742, 1058, 15, 66, "dark");
      for (let i = 0; i < 3; i++) {
        t.screen(743, 1060 + i * 21, 13, 19);
        t.anim({ type: "static", x: 745, y: 1062 + i * 21, w: 9, h: 15 });
      }
    });
    piece("chair", (t) => chair(t, 622, 996, 8, "blue"));
    piece("recorder", (t) => rack(t, 526, 1098, 28, 25, 5));
    piece("locker", (t) => {
      t.panel(526, 966, 20, 24, "metal");
      t.rect(535, 970, 1, 16, C.metal[2]);
    });
    piece("desk-gear", (t) => t.clutter(560, 1110, 12, 15, 41));
  },

  "power-bay"({ piece, decal }) {
    decal((t) => {
      t.path([[210, 1262], [210, 1276]], C.dark[0], 3);
      t.path([[401, 1183], [401, 1288]], "#8a4330", 2);
    });
    const transformer = (t, x) => {
      t.box(x, 1154, 19, 26, "steel");
      for (let i = 0; i < 4; i++) t.box(x + 3, 1158 + i * 5, 13, 3, "metal");
      t.dome(x + 5, 1157, 2.5, "red");
    };
    piece("transformer-a", (t) => transformer(t, 356));
    piece("transformer-b", (t) => transformer(t, 378));
    piece("batteries", (t) => {
      for (const x of [404, 420]) {
        t.box(x, 1157, 13, 25, "dark");
        t.rect(x + 4, 1154, 5, 3, C.metal[0]);
        t.rect(x + 3, 1160, 7, 19, C.ink);
        t.anim({ type: "charge", x: x + 4, y: 1161, w: 5, h: 17, phase: x / 31 });
      }
    });
    piece("breakers", (t) => {
      t.box(236, 1154, 52, 17, "metal");
      for (let i = 0; i < 5; i++) {
        t.rect(240 + i * 9, 1157, 6, 11, C.dark[2]);
        t.rect(241 + i * 9, i % 2 ? 1163 : 1158, 4, 4, C.metal[1]);
        t.light(242 + i * 9, i % 2 ? 1158 : 1164, i === 3 ? C.red[1] : C.green[1], 1 + i * 0.3, i / 3);
      }
    });
    piece("generator", (t) => {
      t.tube(396, 1290, 32, 20, "amber");
      for (const x of [401, 411, 421]) t.tube(x, 1288, 4, 23, "dark");
    });
    piece("coils", (t) => {
      t.box(205, 1196, 12, 62, "dark");
      for (let y = 1200; y < 1254; y += 9) t.tube(204, y, 14, 6, "amber");
    });
    piece("fuse-box", (t) => {
      t.panel(206, 1280, 14, 30, "metal");
      t.light(212, 1286, C.amber[1], 0.5);
      t.light(212, 1301, C.green[1], 1.7);
    });
  },

  "signal-deck"({ piece, decal }) {
    decal((t) => {
      t.path([[724, 1169], [724, 1280], [732, 1288]], C.dark[0], 3);
    });
    for (let i = 0; i < 4; i++) piece(`server-${i}`, (t) => rack(t, 530 + i * 17, 1154, 14, 18, i + 2));
    piece("relay", (t) => {
      t.box(676, 1154, 43, 13, "steel");
      t.screen(679, 1155, 16, 10);
      t.buttons(699, 1159, ["green", "amber", "red"], 5);
      t.light(713, 1158, C.red[1], 0.6);
      t.anim({ type: "wave", x: 681, y: 1157, w: 12, h: 6 });
    });
    piece("dish", (t) => {
      t.dome(742, 1300, 14, "white");
      t.disc(742, 1300, 10, C.white[2]);
      t.disc(742.5, 1300.5, 7.5, C.white[0]);
      t.line(742, 1300, 750, 1292, C.dark[0], 2);
      t.dome(751, 1291, 3, "red");
    });
    piece("transmitter", (t) => {
      t.box(530, 1302, 56, 13, "metal");
      t.screen(534, 1304, 18, 10, "green");
      for (let i = 0; i < 4; i++) t.dome(560 + i * 7, 1308, 2.8, "dark");
      t.anim({ type: "wave", x: 536, y: 1306, w: 14, h: 6 });
    });
    piece("junction", (t) => {
      t.panel(526, 1270, 15, 17, "metal");
      t.light(532, 1277, C.teal[1], 0.9);
    });
  },

  "fusion-core"({ piece, decal }) {
    const [cx, cy] = [410, 1398];
    decal((t) => {
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        const b = ((i + 0.55) / 28) * Math.PI * 2;
        t.line(cx + Math.cos(a) * 41, cy + Math.sin(a) * 41, cx + Math.cos(b) * 41, cy + Math.sin(b) * 41, C.amber[0], 4);
      }
    });
    piece("reactor", (t) => {
      t.dome(cx, cy, 35, "steel");
      t.disc(cx, cy, 28, C.dark[2]);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.39;
        t.line(cx, cy, cx + Math.cos(a) * 32, cy + Math.sin(a) * 32, C.metal[2], 7);
        t.line(cx, cy, cx + Math.cos(a) * 31, cy + Math.sin(a) * 31, C.metal[0], 4);
        t.dome(cx + Math.cos(a) * 31, cy + Math.sin(a) * 31, 4, "metal");
      }
      t.dome(cx, cy, 20, "metal");
      t.disc(cx, cy, 15, C.ink);
      t.disc(cx, cy, 13.5, C.teal[2]);
      t.disc(cx, cy, 9, C.teal[0]);
      t.disc(cx - 1, cy - 1, 4.5, C.teal[1]);
      t.anim({ type: "core", x: cx, y: cy, r: 13 });
    });
    piece("coolant", (t) => {
      for (const x of [520, 534]) {
        t.tube(x, 1362, 11, 38, "white");
        t.rect(x + 3, 1371, 5, 20, C.teal[0]);
        t.rect(x + 3, 1371, 2, 20, C.teal[1]);
        t.box(x - 1, 1360, 13, 5, "steel");
        t.box(x - 1, 1398, 13, 5, "steel");
      }
    });
    piece("regulator", (t) => {
      t.box(556, 1374, 16, 44, "metal");
      t.screen(558, 1379, 12, 14);
      t.screen(558, 1396, 12, 10, "amber");
      t.buttons(559, 1410, ["green", "red", "teal"]);
      t.light(564, 1414, C.amber[1], 0.8);
    });
    piece("coolant-pipes", (t) => {
      t.pipe([[526, 1408], [526, 1420], [510, 1420]], "steel", 7);
      t.pipe([[540, 1408], [540, 1426]], "teal", 5);
    });
    piece("pump", (t) => {
      t.panel(380, 1488, 27, 20, "metal");
      t.dome(389, 1498, 6, "steel");
      t.light(398, 1493, C.green[1], 1.2);
      t.light(398, 1500, C.amber[1], 0.7);
    });
    piece("lower-gear", (t) => t.clutter(566, 1478, 14, 26, 33));
  },

  "port-thruster"({ piece }) {
    piece("engine-a", (t) => engineDown(t, 198, 1388, 38, 66));
    piece("engine-b", (t) => engineDown(t, 288, 1372, 38, 42));
    piece("injectors", (t) => {
      t.box(194, 1354, 42, 13, "metal");
      for (const x of [197, 211]) {
        t.tube(x, 1355, 11, 11, "dark");
        t.rect(x + 3, 1357, 5, 7, C.amber[0]);
        t.rect(x + 4, 1358, 2, 3, C.amber[1]);
        t.anim({ type: "heat", x: x + 3, y: 1357, w: 5, h: 7 });
      }
      t.light(228, 1359, C.green[1], 0.9);
    });
    piece("feed-pipes", (t) => {
      t.pipe([[307, 1416], [307, 1430]], "metal", 7);
      t.dome(307, 1434, 5, "red");
    });
    piece("fuel-tank-a", (t) => barrel(t, 214, 1508, 10.5, "amber"));
    piece("fuel-tank-b", (t) => barrel(t, 316, 1506, 10.5, "amber"));
    piece("top-gear", (t) => t.clutter(296, 1354, 36, 12, 3));
  },

  "starboard-thruster"({ piece }) {
    piece("engine-a", (t) => engineDown(t, 724, 1388, 38, 66));
    piece("engine-b", (t) => engineDown(t, 634, 1372, 38, 42));
    piece("valve", (t) => {
      t.pipe([[728, 1357], [760, 1357]], "steel", 6);
      t.disc(757, 1360, 7, C.red[2]);
      t.disc(757, 1360, 5.5, C.red[0]);
      t.disc(757, 1360, 3, C.dark[2]);
      t.line(752, 1360, 762, 1360, C.red[1], 2);
      t.line(757, 1355, 757, 1365, C.red[1], 2);
      t.disc(757, 1360, 1.5, C.metal[1]);
    });
    piece("feed-pipes", (t) => {
      t.pipe([[653, 1416], [653, 1430]], "metal", 7);
      t.dome(653, 1434, 5, "red");
    });
    piece("fuel-tank-a", (t) => barrel(t, 644, 1506, 10.5, "amber"));
    piece("fuel-tank-b", (t) => barrel(t, 746, 1508, 10.5, "amber"));
    piece("top-gear", (t) => t.clutter(624, 1354, 40, 12, 21));
  },

  // The spines get floor grilles and thin wall fittings, so nothing narrows the path.
  "spine-upper"({ decal }) {
    decal((t) => {
      for (const y of [294, 444, 600]) t.grill(470, y, 20, 12);
      t.path([[456, 382], [456, 520]], C.metal[2], 3);
      t.box(502, 400, 6, 22, "red");
    });
  },
  "spine-lower"({ decal }) {
    decal((t) => {
      for (const y of [990, 1140, 1290]) t.grill(470, y, 20, 12);
      t.path([[504, 1072], [504, 1206]], C.metal[2], 3);
      t.box(452, 1100, 6, 22, "red");
    });
  },
};

/** Paint all furniture onto `layer`. Returns lamps, animations and any overlaps. */
export function paintFurniture(data, layer) {
  const { room, fx } = createFurnisher(data, layer);
  for (const [id, furnish] of Object.entries(ROOMS)) furnish(room(id), data);
  return fx;
}
