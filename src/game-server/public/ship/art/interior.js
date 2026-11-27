// The inside of the ship: floors, walls, windows, room symbols and room names.
// Ship design V1 by Tal, moved onto the rocket floor plan: only SIGNS and WINDOWS are placed for it.

import { C, Mask, Pix, textWidth, writeText } from "./pixels.js";

const TILE = 30;
const WALL = 4;

/** Where each room's symbol sits, and its name split into lines. */
export const SIGNS = {
  "bridge": { icon: [480, 174], name: [480, 205], lines: ["BRIDGE"], symbol: "wheel" },
  "lookout": { icon: [345, 369], name: [345, 400], lines: ["LOOKOUT"], symbol: "scope" },
  "chart-room": { icon: [615, 369], name: [615, 400], lines: ["CHART ROOM"], symbol: "compass" },
  "sick-bay": { icon: [320, 569], name: [320, 600], lines: ["SICK BAY"], symbol: "cross" },
  "hydroponics": { icon: [640, 569], name: [640, 600], lines: ["HYDROPONICS"], symbol: "leaf" },
  "commons": { icon: [480, 869], name: [480, 900], lines: ["COMMONS"], symbol: "crew" },
  "cargo-hold": { icon: [320, 1064], name: [320, 1095], lines: ["CARGO HOLD"], symbol: "crate" },
  "watch-room": { icon: [640, 1064], name: [640, 1095], lines: ["WATCH ROOM"], symbol: "eye" },
  "power-bay": { icon: [320, 1254], name: [320, 1285], lines: ["POWER BAY"], symbol: "bolt" },
  "signal-deck": { icon: [640, 1254], name: [640, 1285], lines: ["SIGNAL DECK"], symbol: "antenna" },
  "fusion-core": { icon: [480, 1474], name: [480, 1505], lines: ["FUSION CORE"], symbol: "trefoil" },
  "port-thruster": { icon: [265, 1440], name: [265, 1470], lines: ["PORT", "THRUSTER"], symbol: "engine" },
  "starboard-thruster": { icon: [695, 1440], name: [695, 1470], lines: ["STARBOARD", "THRUSTER"], symbol: "engine" },
};

/** The three-bladed radiation sign. */
function radiation() {
  return Array.from({ length: 13 }, (_, y) =>
    Array.from({ length: 13 }, (_, x) => {
      const r = Math.hypot(x - 6, y - 6);
      const turn = ((Math.atan2(6 - y, x - 6) * 180) / Math.PI + 360 - 90) % 120;
      return r < 1.5 || (r > 2.8 && r < 6.6 && (turn < 33 || turn > 87)) ? "#" : ".";
    }).join(""),
  );
}

const SYMBOLS = {
  engine: [
    "......#......", ".....###.....", "....#####....", "....##.##....", "....#...#....", "....##.##....",
    "...#######...", "..#########..", "..##.###.##..", ".............", "....#.#.#....", "......#......",
  ],
  cross: [
    "....#####....", "....#####....", "....#####....", "....#####....", "#############", "#############",
    "#############", "#############", "....#####....", "....#####....", "....#####....", "....#####....",
  ],
  trefoil: radiation(),
  eye: [
    ".............", "....#####....", "..###...###..", ".##..###..##.", "##..#####..##", "#...##.##...#",
    "##..#####..##", ".##..###..##.", "..###...###..", "....#####....", ".............",
  ],
  bolt: [
    "......#####..", ".....#####...", "....#####....", "...#####.....", "..##########.", ".....######..",
    ".....#####...", "....####.....", "...####......", "...##........", "..##.........", "..#..........",
  ],
  antenna: [
    "#...........#", ".#..#...#..#.", "#..#.....#..#", "#..#.###.#..#", "#..#.###.#..#", ".#..#.#.#..#.",
    "#.....#.....#", "......#......", ".....###.....", ".....#.#.....", "....##.##....", "...#######...",
  ],
  leaf: [
    "........#####", ".....########", "...#####.####", "..#####.#####", ".#####.#####.", ".####.#...##.",
    ".###.#######.", ".##.#######..", "..#.#####....", "..#..........", ".#...........", "#............",
  ],
  crate: [
    "#############", "###.......###", "#.##.....##.#", "#..##...##..#", "#...##.##...#", "#....###....#",
    "#....###....#", "#...##.##...#", "#..##...##..#", "#.##.....##.#", "###.......###", "#############",
  ],
  crew: [
    "..###...###..", ".#####.#####.", ".#####.#####.", "..###...###..", ".............", ".#####.#####.",
    "######.######", "######.######", "######.######", "######.######",
  ],
  scope: [
    "...........##", ".........####", ".......######", ".....######..", "...######....", ".######......",
    "##.##........", ".....##......", ".....###.....", "....#.#.#....", "...#..#..#...", "..#...#...#..",
  ],
  compass: [
    "......#......", ".....###.....", "..#..###..#..", "...#.###.#...", "....##.##....", ".####...####.",
    "#####...#####", ".####...####.", "....##.##....", "...#.###.#...", "..#..###..#..", ".....###.....",
    "......#......",
  ],
  wheel: [
    "....#####....", "..#########..", ".###..#..###.", ".##...#...##.", "##...###...##", "#############",
    "##..#####..##", "##...###...##", ".##..#.#..##.", ".###.#.#.###.", "..#########..", "....#####....",
  ],
};

/** Panes of glass set into the frame: lines just outside the outer walls. */
const WINDOWS = [
  [[389, 152], [465, 76]], [[571, 152], [495, 76]], // bridge, both sides of the nose
  [[253, 313], [287, 274]], [[707, 313], [673, 274]], // lookout, chart room
  [[203, 490], [221, 466]], [[757, 490], [739, 466]], // sick bay, hydroponics
  [[317, 717], [367, 667]], [[643, 717], [593, 667]], // commons, upper corners
  [[317, 883], [367, 933]], [[643, 883], [593, 933]], // commons, lower corners
  [[196, 1195], [196, 1265]], [[764, 1195], [764, 1265]], // power bay, signal deck
];

function paintFloor(pix, area, color, line, step) {
  const xs = area.points.map((p) => p[0]);
  const ys = area.points.map((p) => p[1]);
  const left = Math.floor(Math.min(...xs));
  const top = Math.floor(Math.min(...ys));
  const right = Math.max(...xs);
  const bottom = Math.max(...ys);
  // Centre the grid so the cut tiles are equal on both sides.
  const start = (from, to) => from + Math.round(((to - from) % step) / 2);
  pix.poly(area.points, color);
  pix.clip = Mask.from(pix.width, pix.height, (p) => p.poly(area.points, C.ink)).has;
  for (let x = start(left, right); x < right; x += step) pix.rect(x, top, 1, bottom - top, line);
  for (let y = start(top, bottom); y < bottom; y += step) pix.rect(left, y, right - left, 1, line);
  pix.clip = null;
}

/** Every walkable pixel. */
export function floorMask(data) {
  return Mask.from(data.size.width, data.size.height, (p) => {
    for (const area of [...data.rooms, ...data.corridors]) p.poly(area.points, C.ink);
    for (const d of data.doors) p.rect(d.x, d.y, d.w, d.h, C.ink);
  });
}

/** The floors with the dark frame around them, and the walls as a separate layer. */
export function paintInterior(data, floor) {
  const { width, height } = data.size;
  const deck = new Pix(width, height);
  const edge = floor.grow(12);
  const frame = floor.grow(9);
  deck.where((x, y) => edge.has(x, y) && !floor.has(x, y), C.ink);
  deck.where((x, y) => frame.has(x, y) && !floor.has(x, y), C.frame);
  const lip = floor.grow(4);
  deck.where((x, y) => frame.has(x, y) && !lip.has(x, y) && !frame.has(x, y - 2), C.frameHi);

  for (const [[x0, y0], [x1, y1]] of WINDOWS) {
    deck.line(x0, y0, x1, y1, C.ink, 9).line(x0, y0, x1, y1, "#2f5f86", 5).line(x0, y0, x1, y1, "#8fd0ee", 2);
  }

  // Doorways go down first, so the floors on either side lie over them.
  for (const d of data.doors) deck.rect(d.x, d.y, d.w, d.h, C.hall);

  const walls = new Pix(width, height);
  for (const area of data.corridors) {
    paintFloor(deck, area, C.hall, C.hallTile, TILE / 2);
    walls.poly(area.points, 0).stroke(area.points, C.ink, WALL);
  }
  for (const area of data.rooms) {
    paintFloor(deck, area, C.floor, C.tile, TILE);
    walls.poly(area.points, 0).stroke(area.points, C.ink, WALL);
  }
  for (const d of data.doors) walls.rect(d.x, d.y, d.w, d.h, 0);

  // Walls cast a short shadow onto the floor below and to the right of them.
  const wall = (x, y) => walls.get(x, y) !== 0;
  deck.where((x, y) => !wall(x, y) && floor.has(x, y) && [1, 2, 3, 4].some((k) => wall(x, y - k)), "#3a2f2426");
  deck.where((x, y) => !wall(x, y) && floor.has(x, y) && [1, 2].some((k) => wall(x - k, y)), "#3a2f241c");
  return { deck, walls };
}

/** One symbol per room, drawn big and grey. `color` changes it for alarms. */
export function paintSymbol(pix, room, color = C.icon) {
  const sign = SIGNS[room];
  const rows = SYMBOLS[sign.symbol];
  const w = rows[0].length * 2;
  const h = rows.length * 2;
  const layer = new Pix(w + 6, h + 6, sign.icon[0] - w / 2 - 3, sign.icon[1] - h / 2 - 3);
  layer.bitmap(rows, layer.ox + 3, layer.oy + 3, { "#": color }, 2);
  layer.outline(C.ink);
  pix.blit(layer);
}

export function paintNames(pix, color = C.label) {
  for (const sign of Object.values(SIGNS)) {
    sign.lines.forEach((line, i) => writeText(pix, line, sign.name[0], sign.name[1] + i * 17, color, 2));
  }
}

/** Boxes taken by symbols and names, used to check that furniture stays clear of them. */
export function signBoxes(room) {
  const { icon, name, lines } = SIGNS[room];
  const wide = Math.max(...lines.map((l) => textWidth(l, 2)));
  return [
    { what: "symbol", x: icon[0] - 14, y: icon[1] - 14, w: 28, h: 28 },
    { what: "name", x: name[0] - wide / 2, y: name[1] - 7, w: wide, h: 14 + (lines.length - 1) * 17 },
  ];
}
