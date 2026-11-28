// The inside of the ship: floors, walls, windows, room symbols and room names.

import { C, Mask, Pix, textWidth, writeText } from "./pixels.js";

const TILE = 30;
const WALL = 4;

/** Where each room's symbol sits, and its name split into lines. */
export const SIGNS = {
  "port-thruster": { icon: [470, 112], name: [470, 141], lines: ["PORT", "THRUSTER"], symbol: "engine" },
  "starboard-thruster": { icon: [490, 723], name: [490, 754], lines: ["STARBOARD", "THRUSTER"], symbol: "engine" },
  "sick-bay": { icon: [652, 156], name: [652, 187], lines: ["SICK BAY"], symbol: "cross" },
  "fusion-core": { icon: [276, 360], name: [276, 391], lines: ["FUSION", "CORE"], symbol: "trefoil" },
  "watch-room": { icon: [521, 468], name: [521, 499], lines: ["WATCH", "ROOM"], symbol: "eye" },
  "power-bay": { icon: [668, 466], name: [668, 497], lines: ["POWER", "BAY"], symbol: "bolt" },
  "signal-deck": { icon: [658, 624], name: [658, 652], lines: ["SIGNAL", "DECK"], symbol: "antenna" },
  "hydroponics": { icon: [812, 593], name: [818, 624], lines: ["HYDROPONICS"], symbol: "leaf" },
  "cargo-hold": { icon: [710, 752], name: [710, 783], lines: ["CARGO", "HOLD"], symbol: "crate" },
  "commons": { icon: [1071, 502], name: [1071, 531], lines: ["COMMONS"], symbol: "crew" },
  "lookout": { icon: [1297, 263], name: [1300, 296], lines: ["LOOKOUT"], symbol: "scope" },
  "chart-room": { icon: [1322, 524], name: [1314, 546], lines: ["CHART", "ROOM"], symbol: "compass" },
  "bridge": { icon: [1496, 396], name: [1496, 427], lines: ["BRIDGE"], symbol: "wheel" },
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
  [[1303, 213], [1366, 275]],
  [[1523, 336], [1573, 377]],
  [[1576.5, 390], [1576.5, 440]],
  [[1573, 452], [1525, 491]],
  [[1084, 209], [1150, 209]],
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
