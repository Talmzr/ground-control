// Stage 1, Launch: the pad at dusk, the team rocket, and its pieces.

import {
  C, LANE, Pix, TEAMS, ball, crew, flame, gradient, hazard, lettering, noise, puff, random, sprite,
  stamp, stars, writeText,
} from "./draft-kit.js";
import { PLASMA, rocket } from "./rocket.js";

/** A lattice tower with work platforms and two arms reaching right. 54 x 270. */
function tower() {
  return sprite(94, 270, (p) => {
    const steel = ["#8a4a3a", "#b4664a", "#5c3030"];
    for (const x of [4, 24]) p.rect(x, 14, 4, 256, steel[0]).rect(x, 14, 1, 256, steel[1]).rect(x + 3, 14, 1, 256, steel[2]);
    for (let y = 18; y < 262; y += 22) {
      p.line(8, y, 24, y + 20, steel[0], 2).line(24, y, 8, y + 20, steel[2], 2);
      p.rect(4, y + 20, 24, 3, steel[0]).rect(4, y + 20, 24, 1, steel[1]);
    }
    // Elevator.
    p.rect(10, 190, 12, 20, C.ink).rect(11, 191, 10, 18, C.metal[0]).rect(13, 194, 6, 8, C.teal[0]);
    for (const [y, end] of [[66, 90], [150, 76]]) {
      p.rect(28, y, end - 28, 6, C.metal[0]).rect(28, y, end - 28, 2, C.metal[1]);
      hazard(p, end - 8, y + 2, 8, 4);
      p.line(28, y + 26, end - 16, y + 6, steel[2], 2);
      for (let x = 0; x < 32; x += 6) p.rect(1 + x, y - 7, 1, 7, C.metal[2]);
      p.rect(1, y - 8, 31, 2, C.metal[1]);
    }
    p.rect(2, 8, 28, 6, C.metal[0]).rect(2, 8, 28, 2, C.metal[1]).rect(15, 0, 2, 8, C.steel[0]);
    p.rect(14, 0, 4, 4, C.red[1]);
  });
}

function floodlight(h = 108) {
  return sprite(26, h, (p) => {
    p.rect(11, 18, 4, h - 20, C.steel[2]).rect(11, 18, 1, h - 20, C.steel[0]);
    p.line(13, h - 46, 4, h - 2, C.steel[2], 2).line(13, h - 46, 22, h - 2, C.steel[2], 2);
    p.rect(2, 4, 22, 16, C.dark[0]).rect(2, 4, 22, 3, C.dark[1]);
    for (const x of [4, 11, 18]) {
      for (const y of [8, 14]) p.rect(x, y, 5, 4, "#ffe9a8").rect(x, y, 5, 1, "#ffffff");
    }
  });
}

function fuelTank() {
  return sprite(52, 60, (p) => {
    for (const x of [10, 24, 38]) p.rect(x, 40, 4, 18, C.steel[2]).rect(x, 40, 1, 18, C.steel[0]);
    p.line(12, 56, 24, 44, C.steel[2], 1).line(40, 56, 28, 44, C.steel[2], 1);
    ball(p, 26, 26, 22, [C.white[2], "#cdd5d8", C.white[0], C.white[1]]);
    p.rect(5, 26, 42, 5, C.teal[0]).rect(5, 26, 42, 1, C.teal[1]).rect(5, 30, 42, 1, C.teal[2]);
    p.rect(23, 1, 6, 5, C.steel[0]).rect(21, 0, 10, 2, C.steel[1]);
  });
}

function van() {
  return sprite(46, 28, (p) => {
    p.rect(2, 6, 32, 15, C.amber[0]).rect(2, 6, 32, 3, C.amber[1]).rect(2, 18, 32, 3, C.amber[2]);
    p.poly([[34, 9], [41, 9], [45, 15], [45, 21], [34, 21]], C.amber[0]);
    p.poly([[36, 11], [40, 11], [43, 15], [36, 15]], C.blue[1]);
    for (const x of [6, 15, 24]) p.rect(x, 10, 6, 5, C.blue[1]).rect(x, 10, 6, 1, "#ffffff");
    for (const x of [10, 36]) p.disc(x, 22, 5, C.ink).disc(x, 22, 2.5, C.metal[0]);
    p.rect(12, 3, 8, 3, C.red[0]).rect(12, 3, 8, 1, C.red[1]);
  });
}

/** A mountain ridge across the lane, its top edge jagged. */
function ridge(p, base, height, colour, lit, seed) {
  const n = noise(seed);
  for (let x = 0; x < LANE.w; x++) {
    const top = Math.round(base - n(x / 46, seed) * height);
    p.rect(x, top, 1, LANE.h - top, colour);
    if (n((x + 3) / 46, seed) < n(x / 46, seed)) p.rect(x, top, 1, 2, lit);
  }
}

export const PAD_TOP = 408; // the rocket stands with its base on this row

/** Everything on the launch lane except the rocket and what touches it (the game draws those live). */
export function launchBackdrop() {
  const p = new Pix(LANE.w, LANE.h);
  gradient(p, 0, 0, LANE.w, 400, [
    [0, "#070918"], [0.3, "#111634"], [0.52, "#2c2a58"], [0.7, "#5c3a64"], [0.84, "#a4525c"], [0.93, "#dc7a52"], [1, "#f6b268"],
  ]);
  stars(p, 0, 0, LANE.w, 250, 330, 9, (x, y) => 1 - y / 250);
  ball(p, 262, 62, 19, ["#5b6180", "#8d92ac", "#c9ccdc", "#eef0f8"]);
  for (const [x, y, r] of [[256, 56, 4], [270, 68, 3], [260, 73, 2]]) p.disc(x, y, r, "#7c829f99");

  const wisp = noise(31);
  for (let y = 200; y < 350; y++) {
    for (let x = 0; x < LANE.w; x++) {
      const v = wisp(x / 70, y / 6);
      if (v > 0.66) p.set(x, y, v > 0.73 ? 0xa0786a9c : 0x6052315a);
    }
  }
  ridge(p, 390, 62, "#4c2f55", "#7c4660", 3);
  ridge(p, 408, 40, "#33213f", "#563154", 8);

  // Ground.
  gradient(p, 0, 404, LANE.w, 81, [[0, "#3b2934"], [0.4, "#2a1e2a"], [1, "#171119"]]);
  const rand = random(12);
  for (let i = 0; i < 380; i++) {
    const x = Math.floor(rand() * LANE.w);
    const y = 408 + Math.floor(rand() * 74);
    p.rect(x, y, rand() < 0.2 ? 2 : 1, 1, rand() < 0.5 ? "#4a3440" : "#120d14");
  }

  // Light from the two floodlights.
  p.poly([[30, 306], [150, 380], [196, 418], [92, 420]], "#ffe9a81c");
  p.poly([[292, 306], [172, 380], [126, 418], [230, 420]], "#ffe9a81c");

  // Concrete pad with its flame trench.
  const pad = sprite(220, 44, (s) => {
    s.poly([[14, 1], [206, 1], [219, 17], [1, 17]], C.frameHi);
    s.rect(1, 17, 218, 25, C.frame);
    hazard(s, 1, 18, 218, 6);
    for (let x = 12; x < 214; x += 26) s.rect(x, 26, 1, 16, C.dark[2]);
    s.poly([[86, 42], [90, 27], [130, 27], [134, 42]], C.ink);
    s.poly([[94, 42], [97, 32], [123, 32], [126, 42]], "#7c2f1c");
    s.rect(100, 38, 20, 4, "#d2521f");
    writeText(s, "PAD 1", 40, 34, C.hullHi, 1);
  });
  stamp(p, pad, 50, 398);

  stamp(p, floodlight(), 17, 300);
  stamp(p, floodlight(), 279, 300);
  stamp(p, tower(), 62, 136);
  stamp(p, fuelTank(), 245, 374);
  stamp(p, van(), 14, 434);
  for (const [team, x, y, step] of [["red", 66, 440, 0], ["blue", 80, 446, 1], ["green", 216, 442, 2], ["red", 232, 450, 0]]) {
    p.disc(x + 7, y + 15, 7, "#00000055", 2);
    stamp(p, crew(team, step), x, y);
  }
  return p;
}

function scene() {
  const p = launchBackdrop();
  const ship = rocket("red");
  const left = Math.round(160 - ship.width / 2);
  stamp(p, ship, left, 408 - ship.height);

  // Hold-down clamps, fuel hose and venting vapour.
  for (const x of [left + ship.edge.left - 4, left + ship.edge.right - 6].map(Math.round)) {
    p.rect(x - 1, 394, 12, 14, C.ink).rect(x, 395, 10, 12, C.steel[0]).rect(x, 395, 10, 3, C.steel[1]);
  }
  const hose = [[246, 408], [234, 420], [222, 420], [214, 404], [210, 376], [Math.round(left + ship.edge.right), 370]];
  p.path(hose, C.ink, 6).path(hose, C.teal[0], 4).path(hose.map(([x, y]) => [x - 1, y - 1]), C.teal[1], 1);
  p.rect(left + ship.edge.right - 4, 365, 7, 11, C.ink).rect(left + ship.edge.right - 3, 366, 5, 9, C.metal[0]);
  for (const [r, x, y, s] of [[10, 74, 386, 4], [13, 96, 392, 9], [9, 196, 392, 6], [7, 214, 388, 2]]) stamp(p, puff(r, s), x, y);
  return p.canvas();
}

export function launch() {
  return {
    title: "1 LAUNCH",
    lane: scene(),
    sections: [
      { heading: "TEAM ROCKETS", items: TEAMS.map((t) => ({ label: t.toUpperCase(), art: rocket(t) })) },
      {
        heading: "EXHAUST AND SMOKE",
        items: [
          ...[3, 8, 21].map((seed, i) => ({ label: `FLAME ${i + 1}`, art: flame(30, 52, seed, PLASMA) })),
          { label: "PUFF", art: puff(8, 4) },
          { label: "CLOUD", art: puff(13, 9) },
          { label: "PLUME", art: puff(18, 15) },
        ],
      },
      {
        heading: "COUNTDOWN AND PAD",
        items: [
          ...["3", "2", "1"].map((n) => ({ label: "", art: lettering(n, C.amber[0], 5) })),
          { label: "FLOODLIGHT", art: floodlight(74) },
          { label: "FUEL TANK", art: fuelTank() },
          { label: "CREW VAN", art: van() },
          { label: "CREW", art: crew("red") },
        ],
      },
    ],
  };
}
