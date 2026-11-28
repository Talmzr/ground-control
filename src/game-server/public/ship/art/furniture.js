// Every room's equipment, drawn by us in the manner of FTL. Coordinates are world
// units on the blueprint.

import { C } from "./pixels.js";
import { createFurnisher } from "./kit.js";

// ---- pieces used in more than one room ----

/** An engine lying left to right: glowing coil, banded housing, intake. */
function engine(t, x, y, w, h) {
  t.box(x, y + 3, 9, h - 6, "dark");
  t.rect(x + 3, y + 7, 4, h - 14, C.amber[0]);
  t.rect(x + 4, y + 10, 2, h - 20, C.amber[1]);
  t.tube(x + 9, y, w - 18, h, "steel");
  for (let bx = x + 14; bx < x + w - 14; bx += 11) t.tube(bx, y - 1, 5, h + 2, "metal");
  t.box(x + w - 9, y + 4, 9, h - 8, "metal");
  t.grill(x + w - 7, y + 8, 5, h - 16);
  t.light(x + w - 6, y + 5, C.teal[1], 1.1, x / 97);
  t.anim({ type: "heat", x: x + 3, y: y + 7, w: 4, h: h - 14 });
}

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

// ---- rooms ----

const ROOMS = {
  "port-thruster"({ piece }) {
    piece("engine-a", (t) => engine(t, 370, 72, 66, 38));
    piece("engine-b", (t) => engine(t, 370, 153, 42, 40));
    piece("feed-pipes", (t) => {
      t.pipe([[378, 115], [378, 147]], "metal", 7);
      t.pipe([[391, 115], [391, 130], [404, 130], [404, 147]], "steel", 6);
      t.dome(378, 131, 5, "red");
    });
    piece("top-pipe", (t) => {
      t.pipe([[419, 48], [462, 48]], "steel", 7);
      t.box(434, 43, 8, 12, "metal");
    });
    piece("injectors", (t) => {
      t.box(470, 43, 78, 20, "metal");
      for (const x of [476, 497, 518]) {
        t.tube(x, 45, 13, 15, "dark");
        t.rect(x + 4, 48, 5, 9, C.amber[0]);
        t.rect(x + 5, 49, 2, 4, C.amber[1]);
        t.anim({ type: "heat", x: x + 4, y: 48, w: 5, h: 9 });
      }
      t.buttons(536, 49, ["green", "red"]);
      t.light(540, 55, C.green[1], 0.9);
    });
    piece("fuel-tanks", (t) => {
      barrel(t, 538, 150, 12, "amber");
      barrel(t, 538, 180, 12, "amber");
      t.pipe([[538, 163], [538, 167]], "steel", 5);
    });
    piece("wall-gear", (t) => t.clutter(502, 189, 20, 13, 3));
    piece("side-gear", (t) => t.clutter(540, 76, 12, 54, 8));
  },

  "starboard-thruster"({ piece }) {
    piece("engine-a", (t) => engine(t, 390, 673, 62, 39));
    piece("engine-b", (t) => engine(t, 390, 765, 54, 40));
    piece("feed-pipes", (t) => {
      t.pipe([[398, 717], [398, 759]], "metal", 7);
      t.pipe([[412, 717], [412, 736], [426, 736], [426, 759]], "steel", 6);
      t.dome(398, 738, 5, "red");
    });
    piece("valve", (t) => {
      t.pipe([[454, 831], [566, 831]], "steel", 8);
      t.box(474, 824, 12, 13, "metal");
      t.box(556, 822, 12, 15, "metal");
      t.disc(535, 826, 11, C.red[2]);
      t.disc(535, 826, 9, C.red[0]);
      t.disc(535, 826, 5.5, C.dark[2]);
      t.line(527, 826, 543, 826, C.red[1], 2);
      t.line(535, 818, 535, 834, C.red[1], 2);
      t.disc(535, 826, 2.5, C.metal[1]);
    });
    piece("fuel-tanks", (t) => {
      barrel(t, 556, 685, 11, "amber");
      barrel(t, 556, 712, 11, "amber");
    });
    piece("top-gear", (t) => t.clutter(526, 670, 17, 14, 21));
    piece("side-gear", (t) => t.clutter(556, 781, 13, 36, 12));
  },

  "sick-bay"({ piece, decal }) {
    decal((t) => {
      t.rect(695, 196, 10, 30, "#d9605433");
      t.rect(685, 206, 30, 10, "#d9605433");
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
    piece("pod-a", (t) => pod(t, 690, 86, 30, 52));
    piece("pod-b", (t) => pod(t, 724, 226, 50, 28));
    piece("scanner", (t) => {
      t.box(581, 84, 62, 15, "white");
      t.screen(586, 86, 20, 11);
      t.screen(618, 86, 20, 11);
      t.dome(612, 91, 6, "teal");
      t.pipe([[590, 101], [590, 103]], "white", 5);
      t.pipe([[634, 101], [634, 103]], "white", 5);
      t.anim({ type: "scan", x: 586, y: 86, w: 20, h: 11 });
    });
    piece("medicine", (t) => {
      t.box(578, 138, 16, 62, "white");
      for (const y of [143, 163, 183]) {
        t.rect(580, y, 12, 14, C.white[2]);
        t.rect(584, y + 2, 4, 10, C.red[0]);
        t.rect(581, y + 5, 10, 4, C.red[0]);
      }
    });
    piece("monitor", (t) => {
      t.box(603, 224, 28, 23, "white");
      t.rect(606, 227, 22, 15, C.ink);
      t.rect(607, 228, 20, 13, "#123b32");
      t.buttons(607, 243, ["red", "green", "amber"], 5);
      t.anim({ type: "ecg", x: 607, y: 228, w: 20, h: 13 });
    });
    piece("drip", (t) => {
      t.pipe([[678, 94], [678, 122]], "steel", 3);
      t.box(673, 92, 11, 13, "blue");
      t.dome(678, 125, 4, "steel");
    });
    piece("bottles", (t) => {
      for (const [x, name] of [[648, "teal"], [658, "blue"], [668, "green"]]) barrel(t, x, 90, 4.5, name);
    });
  },

  "fusion-core"({ piece, decal }) {
    decal((t) => {
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        const b = ((i + 0.55) / 28) * Math.PI * 2;
        t.line(256 + Math.cos(a) * 41, 462 + Math.sin(a) * 41, 256 + Math.cos(b) * 41, 462 + Math.sin(b) * 41, C.amber[0], 4);
      }
    });
    piece("reactor", (t) => {
      t.dome(256, 462, 35, "steel");
      t.disc(256, 462, 28, C.dark[2]);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.39;
        t.line(256, 462, 256 + Math.cos(a) * 32, 462 + Math.sin(a) * 32, C.metal[2], 7);
        t.line(256, 462, 256 + Math.cos(a) * 31, 462 + Math.sin(a) * 31, C.metal[0], 4);
        t.dome(256 + Math.cos(a) * 31, 462 + Math.sin(a) * 31, 4, "metal");
      }
      t.dome(256, 462, 20, "metal");
      t.disc(256, 462, 15, C.ink);
      t.disc(256, 462, 13.5, C.teal[2]);
      t.disc(256, 462, 9, C.teal[0]);
      t.disc(255, 461, 4.5, C.teal[1]);
      t.anim({ type: "core", x: 256, y: 462, r: 13 });
    });
    piece("coolant", (t) => {
      for (const x of [261, 275]) {
        t.tube(x, 280, 11, 38, "white");
        t.rect(x + 3, 289, 5, 20, C.teal[0]);
        t.rect(x + 3, 289, 2, 20, C.teal[1]);
        t.box(x - 1, 278, 13, 5, "steel");
        t.box(x - 1, 316, 13, 5, "steel");
      }
    });
    piece("regulator", (t) => {
      t.box(204, 321, 16, 48, "metal");
      t.screen(206, 326, 12, 14);
      t.screen(206, 343, 12, 10, "amber");
      t.buttons(207, 358, ["green", "red", "teal"]);
      t.light(212, 363, C.amber[1], 0.8);
    });
    piece("coolant-pipes", (t) => {
      t.pipe([[208, 375], [208, 466], [219, 466]], "steel", 7);
      t.pipe([[218, 375], [218, 424], [232, 436]], "teal", 5);
      t.box(204, 400, 9, 14, "metal");
    });
    piece("pump", (t) => {
      t.panel(259, 509, 27, 20, "metal");
      t.dome(268, 519, 6, "steel");
      t.light(277, 514, C.green[1], 1.2);
      t.light(277, 521, C.amber[1], 0.7);
    });
    piece("upper-gear", (t) => t.clutter(321, 331, 14, 34, 31));
    piece("lower-gear", (t) => t.clutter(321, 447, 14, 29, 33));
  },

  "watch-room"({ piece }) {
    piece("monitor-wall", (t) => {
      for (const x of [515, 531, 547]) {
        t.screen(x, 391, 15, 15);
        t.anim({ type: "static", x: x + 2, y: 393, w: 11, h: 11 });
      }
    });
    piece("console", (t) => {
      t.box(571, 407, 16, 34, "steel");
      t.screen(573, 411, 12, 13, "green");
      t.buttons(574, 429, ["red", "amber"], 5);
      t.light(578, 435, C.green[1], 0.7);
    });
    piece("screen-bank", (t) => {
      t.box(572, 449, 15, 96, "dark");
      for (let i = 0; i < 4; i++) {
        t.screen(573, 452 + i * 23, 13, 19);
        t.anim({ type: "static", x: 575, y: 454 + i * 23, w: 9, h: 15 });
      }
    });
    piece("chair", (t) => chair(t, 537, 434, 8, "blue"));
    piece("recorder", (t) => rack(t, 479, 535, 28, 25, 5));
    piece("locker", (t) => {
      t.panel(479, 416, 20, 24, "metal");
      t.rect(488, 420, 1, 16, C.metal[2]);
    });
    piece("desk-gear", (t) => t.clutter(508, 545, 12, 15, 41));
  },

  "power-bay"({ piece, decal }) {
    decal((t) => {
      t.path([[622, 505], [622, 538]], C.dark[0], 3);
      t.path([[668, 552], [676, 540], [680, 538]], C.dark[0], 3);
      t.path([[628, 470], [636, 478], [636, 500], [622, 508]], "#8a4330", 2);
    });
    const transformer = (t, x) => {
      t.box(x, 387, 19, 26, "steel");
      for (let i = 0; i < 4; i++) t.box(x + 3, 391 + i * 5, 13, 3, "metal");
      t.dome(x + 5, 387 + 3, 2.5, "red");
    };
    piece("transformer-a", (t) => transformer(t, 615));
    piece("transformer-b", (t) => transformer(t, 637));
    piece("batteries", (t) => {
      for (const x of [723, 739, 755]) {
        t.box(x, 389, 13, 25, "dark");
        t.rect(x + 4, 386, 5, 3, C.metal[0]);
        t.rect(x + 3, 392, 7, 19, C.ink);
        t.anim({ type: "charge", x: x + 4, y: 393, w: 5, h: 17, phase: x / 31 });
      }
    });
    piece("breakers", (t) => {
      t.box(616, 541, 52, 17, "metal");
      for (let i = 0; i < 5; i++) {
        t.rect(620 + i * 9, 544, 6, 11, C.dark[2]);
        t.rect(621 + i * 9, i % 2 ? 550 : 545, 4, 4, C.metal[1]);
        t.light(622 + i * 9, i % 2 ? 545 : 551, i === 3 ? C.red[1] : C.green[1], 1 + i * 0.3, i / 3);
      }
    });
    piece("generator", (t) => {
      t.tube(679, 526, 32, 20, "amber");
      for (const x of [684, 694, 704]) t.tube(x, 524, 4, 23, "dark");
    });
    piece("coils", (t) => {
      t.box(615, 434, 12, 66, "dark");
      for (let y = 438; y < 496; y += 9) t.tube(614, y, 14, 6, "amber");
    });
    piece("fuse-box", (t) => {
      t.panel(719, 476, 14, 30, "metal");
      t.light(725, 482, C.amber[1], 0.5);
      t.light(725, 497, C.green[1], 1.7);
    });
  },

  "signal-deck"({ piece, decal }) {
    decal((t) => {
      t.path([[598, 604], [606, 610], [622, 610], [630, 604]], "#44515f66", 2);
      t.path([[686, 692], [700, 684], [708, 678]], C.dark[0], 3);
      t.path([[606, 662], [616, 668], [616, 686], [624, 692]], "#46699a", 2);
    });
    for (let i = 0; i < 4; i++) piece(`server-${i}`, (t) => rack(t, 590 + i * 17, 585, 14, 18, i + 2));
    piece("relay", (t) => {
      t.box(689, 584, 43, 13, "steel");
      t.screen(692, 585, 16, 10);
      t.buttons(712, 589, ["green", "amber", "red"], 5);
      t.light(726, 588, C.red[1], 0.6);
      t.anim({ type: "wave", x: 694, y: 587, w: 12, h: 6 });
    });
    piece("dish", (t) => {
      t.dome(718, 668, 14, "white");
      t.disc(718, 668, 10, C.white[2]);
      t.disc(718.5, 668.5, 7.5, C.white[0]);
      t.line(718, 668, 726, 660, C.dark[0], 2);
      t.dome(727, 659, 3, "red");
    });
    piece("transmitter", (t) => {
      t.box(624, 686, 60, 13, "metal");
      t.screen(628, 688, 18, 10, "green");
      for (let i = 0; i < 4; i++) t.dome(654 + i * 7, 692, 2.8, "dark");
      t.anim({ type: "wave", x: 630, y: 690, w: 14, h: 6 });
    });
    piece("junction", (t) => {
      t.panel(591, 653, 15, 17, "metal");
      t.light(597, 660, C.teal[1], 0.9);
    });
  },

  "hydroponics"({ piece, decal }) {
    decal((t) => t.path([[870, 646], [870, 640], [866, 636]], "#46699a", 3));
    piece("bed-top", (t) => planter(t, 762, 556, 62, 17, 1));
    piece("bed-bottom", (t) => planter(t, 761, 652, 77, 13, 4));
    piece("seedlings", (t) => pot(t, 768, 581, 5));
    piece("water-pump", (t) => {
      t.box(860, 648, 15, 17, "blue");
      t.dome(867, 656, 5, "white");
      t.light(862, 650, C.teal[1], 0.9);
    });
    piece("water-pipe", (t) => t.pipe([[844, 661], [855, 661]], "blue", 5));
  },

  "cargo-hold"({ piece }) {
    piece("crate-a", (t) => crate(t, 633, 715, 23, 22));
    piece("crate-b", (t) => crate(t, 659, 715, 18, 17, "steel"));
    piece("crate-c", (t) => crate(t, 618, 797, 26, 24));
    piece("crate-d", (t) => crate(t, 647, 801, 22, 20, "green"));
    piece("crate-e", (t) => crate(t, 620, 780, 17, 14, "steel"));
    piece("hatch", (t) => {
      t.box(741, 715, 61, 12, "steel");
      for (let x = 744; x < 798; x += 10) t.poly([[x, 718], [x + 5, 718], [x + 1, 724], [x - 3, 724]], C.amber[0]);
      t.light(796, 719, C.green[1], 1.3);
    });
    piece("barrels", (t) => {
      barrel(t, 791, 809, 11, "blue");
      barrel(t, 767, 811, 10, "red");
      barrel(t, 793, 785, 10, "blue");
    });
    piece("loader", (t) => {
      t.box(783, 749, 19, 20, "amber");
      t.rect(787, 753, 11, 8, C.dark[2]);
      t.box(777, 752, 6, 4, "dark");
      t.box(777, 762, 6, 4, "dark");
    });
  },

  "commons"({ piece }, data) {
    // The five tables from the blueprint; their collision is already on the map.
    data.obstacles.filter((o) => o.id.startsWith("table-")).forEach((o, n) => {
      piece(`${o.id}-stools`, (t) => {
        for (const [dx, dy] of [[-40, -31], [40, -31], [-40, 31], [40, 31]]) {
          t.dome(o.x + dx, o.y + dy, 6.5, "steel");
          t.disc(o.x + dx, o.y + dy, 3.5, C.blue[0]);
        }
      });
      piece(o.id, (t) => {
        t.disc(o.x, o.y, o.rx - 1, C.steel[2], o.ry - 1);
        t.disc(o.x, o.y - 1, o.rx - 3, C.steel[1], o.ry - 4);
        t.disc(o.x, o.y - 1, o.rx - 7, C.metal[0], o.ry - 8);
        t.disc(o.x, o.y - 1, o.rx - 20, C.metal[1], o.ry - 18);
        const places = [[-22, -9], [21, -8], [-18, 11], [20, 12]];
        places.forEach(([dx, dy], i) => {
          if ((i + n) % 4 === 3) return;
          t.disc(o.x + dx, o.y + dy, 6, C.white[2]);
          t.disc(o.x + dx, o.y + dy - 1, 5, C.white[1]);
          t.disc(o.x + dx, o.y + dy - 1, 2.6, C[["green", "amber", "red", "wood"][(i + n) % 4]][0]);
          t.rect(o.x + dx + 7, o.y + dy - 3, 4, 5, C[(i + n) % 2 ? "blue" : "red"][0]);
        });
        t.dome(o.x, o.y - 1, 5, n % 2 ? "teal" : "amber");
      });
    });
    piece("galley", (t) => {
      t.box(1004, 219, 126, 19, "wood");
      t.rect(1008, 223, 118, 9, C.metal[0]);
      for (let i = 0; i < 4; i++) {
        t.dome(1016 + i * 13, 227, 4.5, "dark");
        t.disc(1016 + i * 13, 227, 2, C[i % 2 ? "amber" : "red"][0]);
      }
      t.screen(1070, 221, 20, 13);
      t.box(1096, 221, 12, 13, "red");
      t.dome(1117, 227, 5, "white");
    });
    piece("fridge", (t) => {
      t.panel(970, 220, 26, 24, "white");
      t.rect(990, 226, 2, 12, C.steel[2]);
    });
    piece("water", (t) => {
      t.box(1137, 220, 18, 20, "white");
      t.dome(1146, 229, 6.5, "blue");
    });
    piece("plant-nw", (t) => planter(t, 910, 292, 15, 48, 2));
    piece("plant-sw", (t) => planter(t, 910, 431, 15, 44, 5));
    piece("plant-ne", (t) => pot(t, 1238, 320, 8));
    piece("plant-se", (t) => pot(t, 1206, 503, 8));
    piece("vending", (t) => {
      t.box(940, 495, 23, 19, "red");
      t.screen(943, 498, 11, 12);
      t.buttons(957, 500, ["amber"]);
      t.buttons(957, 505, ["white"]);
    });
    piece("bench-w", (t) => t.panel(1000, 546, 38, 11, "blue"));
    piece("bench-e", (t) => t.panel(1117, 546, 38, 11, "blue"));
    piece("air-filter", (t) => {
      t.box(1230, 397, 19, 47, "steel");
      t.disc(1239.5, 414, 8.5, C.ink);
      t.disc(1239.5, 414, 7.5, C.dark[2]);
      t.grill(1233, 427, 13, 13);
      t.anim({ type: "fan", x: 1239, y: 414, r: 7 });
    });
  },

  "lookout"({ piece, decal }) {
    decal((t) => {
      t.disc(1298, 268, 33, "#46699a1f", 36);
      t.path([[1306, 216], [1360, 271]], "#8fd0ee66", 5);
    });
    piece("sofa", (t) => {
      t.box(1258, 232, 15, 56, "red");
      for (const y of [236, 253, 270]) t.box(1263, y, 9, 14, "red");
    });
    piece("side-table", (t) => {
      t.dome(1286, 226, 7.5, "wood");
      t.rect(1283, 223, 5, 5, C.white[0]);
    });
    piece("telescope", (t) => {
      t.dome(1345, 301, 5.5, "dark");
      t.line(1344, 300, 1355, 290, C.metal[2], 7);
      t.line(1344, 299, 1354, 290, C.metal[1], 3);
      t.dome(1356, 290, 3.5, "teal");
    });
    piece("lockers", (t) => t.clutter(1352, 309, 11, 20, 51));
  },

  "chart-room"({ piece, decal }) {
    decal((t) => t.disc(1290, 516, 19, "#46c9c61f"));
    piece("holo-table", (t) => {
      t.dome(1290, 516, 14, "steel");
      t.disc(1290, 516, 10.5, C.ink);
      t.disc(1290, 516, 9.5, "#12414d");
      t.anim({ type: "holo", x: 1290, y: 516, r: 9 });
    });
    piece("shelves", (t) => {
      t.box(1308, 487, 47, 9, "wood");
      for (let i = 0; i < 10; i++) t.rect(1311 + i * 4, 489, 3, 5, C[["blue", "red", "white", "green"][(i * 3) % 4]][0]);
    });
    piece("chart-console", (t) => {
      t.box(1362, 488, 14, 42, "metal");
      t.screen(1364, 492, 10, 16, "blue");
      t.screen(1364, 511, 10, 10);
      t.light(1368, 524, C.teal[1], 1);
    });
    piece("rolled-maps", (t) => {
      t.tube(1348, 546, 12, 5, "white");
      t.tube(1346, 553, 13, 5, "wood");
      t.tube(1343, 560, 14, 5, "white");
    });
  },

  "bridge"({ piece }) {
    piece("nose-top", (t) => {
      t.poly([[1511, 345], [1517, 345], [1564, 384], [1564, 388], [1554, 388], [1511, 354]], C.steel[0]);
      t.line(1513, 347, 1561, 386, C.steel[1], 2);
      for (const [x, y] of [[1519, 352], [1531, 362], [1543, 372]]) {
        t.poly([[x, y], [x + 9, y + 7], [x + 6, y + 10], [x - 3, y + 3]], C.teal[0]);
        t.light(x + 2, y + 3, C.teal[1], 0.9, x / 41);
      }
    });
    piece("nose-front", (t) => {
      t.box(1553, 390, 15, 52, "steel");
      t.screen(1555, 394, 11, 20);
      t.screen(1555, 418, 11, 20, "blue");
      t.anim({ type: "wave", x: 1557, y: 401, w: 7, h: 6 });
    });
    piece("nose-bottom", (t) => {
      t.poly([[1564, 443], [1564, 446], [1518, 482], [1511, 482], [1511, 474], [1553, 443]], C.steel[0]);
      t.line(1514, 479, 1560, 444, C.steel[2], 2);
      for (const [x, y] of [[1545, 453], [1532, 463], [1519, 473]]) {
        t.poly([[x, y], [x + 8, y - 6], [x + 11, y - 3], [x + 3, y + 3]], C.amber[0]);
        t.light(x + 3, y - 2, C.amber[1], 1.2, x / 29);
      }
    });
    piece("pilot-seat", (t) => chair(t, 1537, 417, 8, "blue", "left"));
    piece("captain-seat", (t) => chair(t, 1486, 456, 10, "red", "left"));
    piece("port-desk", (t) => {
      t.box(1461, 343, 43, 14, "metal");
      t.screen(1465, 345, 15, 10);
      t.screen(1484, 345, 15, 10, "green");
    });
    piece("starboard-desk", (t) => {
      t.box(1461, 470, 40, 14, "metal");
      t.screen(1465, 472, 14, 10, "amber");
      t.buttons(1484, 476, ["green", "red", "teal"], 5);
    });
    piece("locker", (t) => t.panel(1459, 366, 12, 32, "metal"));
  },

  // Corridors get floor grilles and thin wall fittings, so nothing narrows the path.
  "corridor-west"({ decal }) {
    decal((t) => {
      for (const y of [290, 470, 560]) t.grill(392, y, 20, 12);
      t.path([[386, 440], [386, 600]], C.metal[2], 3);
      t.path([[386, 270], [386, 372]], C.metal[2], 3);
      t.box(384, 316, 6, 22, "red");
    });
  },
  "corridor-north"({ decal }) {
    decal((t) => {
      for (const x of [470, 560, 760]) t.grill(x, x > 740 ? 342 : 330, 26, 14);
      t.path([[440, 314], [618, 314]], C.metal[2], 3);
      t.path([[684, 314], [730, 314]], C.metal[2], 3);
      t.box(516, 312, 26, 6, "steel");
    });
  },
  "corridor-east"({ decal }) {
    decal((t) => {
      t.grill(1292, 388, 14, 24);
      t.grill(1352, 418, 24, 14);
      t.path([[1346, 350], [1346, 402]], C.metal[2], 3);
    });
  },
};

/** Paint all furniture onto `layer`. Returns lamps, animations and any overlaps. */
export function paintFurniture(data, layer) {
  const { room, fx } = createFurnisher(data, layer);
  for (const [id, furnish] of Object.entries(ROOMS)) furnish(room(id), data);
  return fx;
}
