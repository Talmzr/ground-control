// Stage 2, Flight: the asteroid field around the rocket, shots, hits and repair signs.

import {
  C, LANE, Pix, TEAMS, ball, random, rock, space, sprite, stamp, stars,
} from "./draft-kit.js";
import { burning } from "./rocket.js";

/** A laser bolt pointing up. */
export function bolt(team) {
  const [base, light] = C[team];
  return sprite(9, 24, (p) => {
    p.poly([[4.5, 0], [8, 6], [6, 23], [3, 23], [1, 6]], `${base}77`);
    p.poly([[4.5, 1], [7, 6], [5.5, 19], [3.5, 19], [2, 6]], base);
    p.rect(3, 4, 3, 11, light).rect(4, 3, 1, 9, "#ffffff");
  }, { outline: null });
}

/** Four moments of an asteroid blowing apart. */
export function blast(step) {
  const rand = random(step * 13 + 2);
  return sprite(56, 56, (p) => {
    const ring = (r, colour, lumps, size) => {
      for (let i = 0; i < lumps; i++) {
        const a = (i / lumps) * Math.PI * 2 + rand();
        p.disc(28 + Math.cos(a) * r, 28 + Math.sin(a) * r, size * (0.7 + rand() * 0.6), colour);
      }
    };
    if (step === 0) {
      ring(6, "#ffc04a", 8, 5);
      p.disc(28, 28, 9, "#fff3c0").disc(28, 28, 5, "#ffffff");
      for (let i = 0; i < 4; i++) p.line(28, 28, 28 + Math.cos(i * 1.57 + 0.5) * 20, 28 + Math.sin(i * 1.57 + 0.5) * 20, "#fff3c0", 2);
    } else if (step === 1) {
      ring(14, "#c2421c", 12, 7);
      ring(11, "#f0772a", 10, 6);
      ring(6, "#ffc04a", 8, 5);
      p.disc(28, 28, 5, "#fff3c0");
    } else if (step === 2) {
      ring(20, "#7a3326", 11, 5);
      ring(18, "#c2421c", 9, 4);
      ring(12, "#5b4a55", 8, 5);
      ring(7, "#f0772a", 4, 3);
    } else {
      ring(22, "#4a4456", 8, 3.4);
      ring(13, "#2f2b3c", 6, 3);
    }
    for (let i = 0; i < 12; i++) {
      const a = rand() * Math.PI * 2;
      const r = 10 + step * 5 + rand() * 6;
      p.rect(Math.round(28 + Math.cos(a) * r), Math.round(28 + Math.sin(a) * r), 2, 2, step < 2 ? "#ffe39a" : "#a68a70");
    }
  }, { outline: step === 0 ? null : C.ink });
}

export function spark(seed) {
  const rand = random(seed);
  return sprite(24, 24, (p) => {
    for (let i = 0; i < 7; i++) {
      const a = rand() * Math.PI * 2;
      const r = 5 + rand() * 6;
      p.line(12 + Math.cos(a) * 3, 12 + Math.sin(a) * 3, 12 + Math.cos(a) * r, 12 + Math.sin(a) * r, i % 2 ? "#ffe39a" : "#8fe8ff", 1);
    }
    p.rect(10, 11, 5, 2, "#ffffff").rect(11, 10, 2, 5, "#ffffff");
  }, { outline: null });
}

// One sign per repair station, 13 x 12.
const SIGNS = {
  HELM: ["....#####....", "..#########..", ".###..#..###.", ".##...#...##.", "##...###...##", "#############", "##..#####..##", ".##.##.##.##.", ".###.#.#.###.", "..#########..", "....#####....", "............."],
  SCOPE: ["...........##", ".........####", ".......######", ".....######..", "...######....", ".######......", "##.##........", ".....##......", ".....###.....", "....#.#.#....", "...#..#..#...", "..#...#...#.."],
  CHARTS: ["......#......", ".....###.....", "..#..###..#..", "...#.###.#...", "....##.##....", "#####...#####", "#####...#####", "....##.##....", "...#.###.#...", "..#..###..#..", ".....###.....", "......#......"],
  SCANNER: ["....#####....", "....#####....", "....#####....", "....#####....", "#############", "#############", "#############", "....#####....", "....#####....", "....#####....", "....#####....", "............."],
  PUMP: ["......#......", ".....###.....", ".....###.....", "....#####....", "...#######...", "..#########..", "..##.######..", ".##.########.", ".##.########.", "..#########..", "...#######...", "....#####...."],
  FILTER: [".....###.....", "....####.....", "....###......", "##...##......", "####..#..####", "#############", "####..#..####", "......##...##", "......###....", ".....####....", ".....###.....", "............."],
  HATCH: ["#############", "###.......###", "#.##.....##.#", "#..##...##..#", "#...##.##...#", "#....###....#", "#....###....#", "#...##.##...#", "#..##...##..#", "#.##.....##.#", "###.......###", "#############"],
  CAMERA: [".............", "....#####....", "..###...###..", ".##..###..##.", "##..#####..##", "#...##.##...#", "##..#####..##", ".##..###..##.", "..###...###..", "....#####....", ".............", "............."],
  BREAKER: ["......#####..", ".....#####...", "....#####....", "...#####.....", "..##########.", ".....######..", ".....#####...", "....####.....", "...####......", "...##........", "..##.........", "..#.........."],
  RELAY: ["#...........#", ".#..#...#..#.", "#..#.....#..#", "#..#.###.#..#", "#..#.###.#..#", ".#..#.#.#..#.", "#.....#.....#", "......#......", ".....###.....", ".....#.#.....", "....##.##....", "...#######..."],
  REACTOR: ["...#######...", "...#######...", "....#####....", ".....###.....", ".............", ".....###.....", "##...###...##", "####.....####", "#####...#####", ".####...####.", "..###...###..", "............."],
  INJECTOR: ["..#########..", "..#########..", "....#####....", "....#####....", "....#####....", "...#######...", "....#####....", ".....###.....", "......#......", "..#...#...#..", ".#....#....#.", "#...........#"],
  VALVE: ["....#####....", "..##..#..##..", ".#....#....#.", "#.....#.....#", "#....###....#", "#############", "#....###....#", "#.....#.....#", ".#....#....#.", "..##..#..##..", "....#####....", "............."],
};

/** Which sign each ship room shows when it needs a repair (ship-map.json room ids, in the same order as SIGNS). */
export const ROOM_SIGN = {
  "bridge": "HELM", "lookout": "SCOPE", "chart-room": "CHARTS", "sick-bay": "SCANNER", "hydroponics": "PUMP",
  "commons": "FILTER", "cargo-hold": "HATCH", "watch-room": "CAMERA", "power-bay": "BREAKER", "signal-deck": "RELAY",
  "fusion-core": "REACTOR", "port-thruster": "INJECTOR", "starboard-thruster": "VALVE",
};

/** A repair badge: the station's sign inside a warning frame. */
export function badge(name) {
  return sprite(31, 31, (p) => {
    p.rect(2, 1, 27, 29, C.amber[0]).rect(1, 2, 29, 27, C.amber[0]).rect(2, 1, 27, 2, C.amber[1]).rect(2, 28, 27, 2, C.amber[2]);
    p.rect(4, 4, 23, 23, C.ink).rect(5, 5, 21, 21, C.metal[1]).rect(5, 24, 21, 2, C.metal[0]);
    p.bitmap(SIGNS[name], 9, 9, { "#": C.icon });
  });
}

/** Deep space with the destination planet, speed lines and far rocks: the flight lane without the rocket. */
export function flightBackdrop() {
  const back = new Pix(LANE.w, LANE.h);
  space(back, 0, 0, LANE.w, LANE.h, { seed: 23 });
  stars(back, 0, 0, LANE.w, LANE.h, 420, 14);
  // The destination, far ahead.
  back.disc(264, 40, 33, "#a4525c22").disc(264, 40, 29, "#a4525c33");
  ball(back, 264, 40, 25, ["#2c1c2c", "#58323c", "#8e4c46", "#bd7556", "#e0a374"]);
  for (const [y, w] of [[34, 30], [46, 38], [53, 22]]) back.rect(264 - w / 2, y, w, 2, "#5c2f3a77");
  // Speed lines.
  const rand = random(41);
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(rand() * LANE.w);
    const y = Math.floor(rand() * LANE.h);
    const long = 6 + Math.floor(rand() * 22);
    back.rect(x, y, 1, long, "#a9b0cc2e").rect(x, y + long - 3, 1, 3, "#dfe8ff55");
  }
  // Far, dim rocks.
  const dim = ["#191724", "#242133", "#312c42", "#3e3750", "#4a415c"];
  for (const [x, y, r, s] of [[24, 40, 10, 61], [150, 24, 7, 62], [196, 96, 5, 63], [18, 262, 8, 64], [280, 360, 11, 65], [36, 420, 6, 66]]) {
    stamp(back, rock(r, s, dim), x, y);
  }
  return back;
}

function scene() {
  const back = flightBackdrop();
  const front = new Pix(LANE.w, LANE.h);
  // Thin streaks behind each rock, showing which way it flies.
  const trail = (x, y, r) => {
    for (const [across, long] of [[0.45, 1.3], [0.95, 2], [1.45, 1.5]]) {
      const sx = Math.round(x + r * across) + 2;
      const top = Math.round(y - r * long * 0.8);
      front.rect(sx, top, 1, Math.round((y + r * 0.5 - top) * 0.4), "#e6c4a022");
      front.rect(sx, top + Math.round((y + r * 0.5 - top) * 0.4), 1, Math.round((y + r * 0.5 - top) * 0.6), "#e6c4a055");
    }
  };
  for (const [x, y, r, s] of [[6, 66, 38, 1], [262, 150, 32, 5], [122, 88, 19, 7], [46, 214, 14, 9], [190, 52, 9, 12], [96, 178, 7, 15], [288, 262, 12, 18], [12, 330, 10, 22]]) {
    trail(x, y, r);
    stamp(front, rock(r, s), x, y);
  }
  // A rock just hit, breaking into pieces.
  stamp(front, blast(1), 177, 150);
  for (const [x, y, r, s] of [[166, 142, 5, 31], [236, 164, 6, 32], [222, 208, 4, 33], [170, 200, 3, 34], [242, 134, 3, 35]]) {
    stamp(front, rock(r, s), x, y);
  }
  for (const [x, y] of [[156, 242], [186, 208], [135, 150]]) stamp(front, bolt("red"), x, y);

  const ship = burning("red", 200);
  const shipX = Math.round(158 - ship.width / 2);
  const shipY = LANE.h - ship.height - 3;
  stamp(back, ship, shipX, shipY);
  stamp(back, front, 0, 0);
  // Where a rock has just struck the hull.
  const side = Math.round(shipX + ship.edge.right);
  stamp(back, spark(4), side - 12, shipY + 106);
  stamp(back, spark(9), side - 17, shipY + 120);
  stamp(back, rock(6, 51), side + 2, shipY + 94);
  return back.canvas();
}

export function flight() {
  return {
    title: "2 FLIGHT",
    lane: scene(),
    sections: [
      {
        heading: "ASTEROIDS AND FRAGMENTS",
        items: [
          { label: "LARGE", art: rock(34, 1) },
          { label: "MEDIUM", art: rock(20, 7) },
          { label: "SMALL", art: rock(11, 9) },
          ...[31, 32, 33, 35].map((s, i) => ({ label: "", art: rock(4 + (i % 3), s) })),
        ],
      },
      {
        heading: "SHOTS AND HITS",
        items: [
          ...TEAMS.map((t) => ({ label: t.toUpperCase(), art: bolt(t) })),
          ...[0, 1, 2, 3].map((n) => ({ label: `BLAST ${n + 1}`, art: blast(n) })),
          { label: "SPARK", art: spark(4) },
        ],
      },
      { heading: "REPAIR SIGNS - ONE PER STATION", perRow: 7, items: Object.keys(SIGNS).map((name) => ({ label: name, art: badge(name) })) },
    ],
  };
}
