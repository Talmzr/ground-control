// The five support tasks (5 points): medicine, telescope, antenna, cargo and cameras.

import { C, Pix, random } from "../../ship/art/pixels.js";
import { crew, hazard, space, stamp, stars } from "../../stage-drafts/art/draft-kit.js";
import { AREA, DECK, brackets, clamp, floor, piece, pips, ring, text, title } from "./screen.js";

const TAU = Math.PI * 2;
const shuffled = (list, rand) => list.map((v) => [rand(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v);

// ---------- Sick bay: pour three liquids, in order, each up to its line ----------

const LIQUIDS = [C.red, C.amber, C.teal];
const VIAL_X = [36, 90, 144];
const BOTTOM = 214;
const levelY = (v) => BOTTOM - v * 92;
const flaskHalf = (y) => (y < 132 ? 11 : 15 + ((y - 132) / (BOTTOM - 132)) * 33);

function vial(t, x, y, tone) {
  t.box(x - 7, y - 6, 14, 8, "steel");
  t.tube(x - 11, y + 2, 22, 40, "white");
  t.rect(x - 7, y + 14, 14, 25, tone[0]);
  t.rect(x - 7, y + 14, 14, 3, tone[1]);
  t.rect(x - 6, y + 18, 3, 18, tone[1]);
}

export const sickBay = {
  id: "sick-bay", room: "SICK BAY", station: "BIO SCANNER", sign: "SCANNER", name: "MIX THE MEDICINE",
  hint: "HOLD A VIAL - STOP AT THE LINE", points: 5, tier: "support",
  create(rand) {
    const order = shuffled([0, 1, 2], rand);
    const lines = [0.27, 0.54, 0.8].map((v) => v + (rand() - 0.5) * 0.07);
    const s = { t: 0, step: 0, level: 0, pouring: null, layers: [], end: null };
    return {
      state: s,
      order,
      lines,
      vials: VIAL_X,
      result: null,
      progress: 0,
      paint(p) {
        floor(p);
        piece(p, (t) => {
          t.box(12, 66, 156, 34, "white");
          t.rect(16, 70, 148, 26, C.white[1]);
        });
        text(p, "RECIPE", 38, 83, C.ink);
        order.forEach((liquid, i) => {
          const x = 78 + i * 32;
          text(p, String(i + 1), x - 9, 83, C.ink, 2);
          p.rect(x - 1, 73, 12, 20, C.ink).rect(x, 74, 10, 18, C.white[2]).rect(x + 1, 79, 8, 12, LIQUIDS[liquid][0]).rect(x + 2, 80, 2, 10, LIQUIDS[liquid][1]);
        });
        piece(p, (t) => {
          t.box(26, BOTTOM + 3, 128, 9, "steel");
          t.box(8, 272, 164, 16, "white");
          for (const x of VIAL_X) t.disc(x, 273, 14, C.dark[2], 4);
        });
      },
      update(dt) {
        s.t += dt;
        if (s.pouring !== null) {
          s.level += 0.24 * dt;
          const top = s.layers.at(-1);
          top.to = s.level;
          if (s.level > lines[s.step] + 0.065) this.result = "fail"; // it ran over the line
        }
        if (s.end !== null && s.t > s.end) this.result = "done";
      },
      down(x, y) {
        if (s.step > 2 || y < 218) return;
        const i = VIAL_X.findIndex((vx) => Math.abs(x - vx) <= 22);
        if (i < 0) return;
        if (i !== order[s.step]) return void (this.result = "fail");
        s.pouring = i;
        if (s.layers.length <= s.step) s.layers.push({ liquid: i, from: s.level, to: s.level });
      },
      up() {
        if (s.pouring === null) return;
        s.pouring = null;
        const off = s.level - lines[s.step];
        if (off > 0.045) this.result = "fail";
        else if (off >= -0.045) {
          this.progress = ++s.step / 3;
          if (s.step === 3) s.end = s.t + 0.6;
        }
      },
      draw(p) {
        for (let y = 112; y <= BOTTOM; y++) {
          const half = Math.round(flaskHalf(y));
          p.rect(90 - half - 2, y, half * 2 + 4, 1, C.ink).rect(90 - half, y, half * 2, 1, "#cfe4ea");
          const v = (BOTTOM - y) / 92;
          const layer = s.layers.find((l) => v >= l.from && v < l.to);
          if (layer) {
            const tone = LIQUIDS[layer.liquid];
            p.rect(90 - half, y, half * 2, 1, tone[0]).rect(90 - half + 3, y, 4, 1, tone[1]).rect(90 + half - 6, y, 6, 1, tone[2]);
          } else p.rect(90 - half + 3, y, 3, 1, "#ffffff");
        }
        p.rect(75, 108, 30, 5, C.ink).rect(77, 109, 26, 3, C.white[1]).rect(42, BOTTOM, 96, 3, C.ink);
        order.forEach((liquid, i) => {
          const y = Math.round(levelY(lines[i]));
          const half = flaskHalf(y) + 9;
          const live = i === s.step;
          for (let x = 90 - half; x < 90 + half; x += 7) p.rect(x, y, 4, live ? 2 : 1, i < s.step ? C.ink : LIQUIDS[liquid][2]);
          title(p, String(i + 1), 90 + half + 7, y, live ? "#ffffff" : C.metal[0]);
          if (live) p.poly([[90 - half - 9, y - 5], [90 - half - 1, y + 1], [90 - half - 9, y + 6]], LIQUIDS[liquid][0]);
        });
        if (s.pouring !== null) {
          const tone = LIQUIDS[s.pouring];
          const surface = levelY(s.level);
          p.rect(87, 108, 6, surface - 108, tone[0]).rect(88, 108, 2, surface - 108, tone[1]);
          for (let i = 0; i < 5; i++) p.rect(82 + ((i * 5 + Math.floor(s.t * 30)) % 16), surface - 3 - (i % 3) * 3, 2, 2, tone[1]);
          piece(p, (t) => {
            t.tube(96, 100, 34, 17, "white");
            t.rect(99, 104, 22, 9, tone[0]);
            t.box(90, 103, 8, 11, "steel");
          });
        }
        VIAL_X.forEach((x, i) => {
          if (s.pouring === i) return;
          piece(p, (t) => vial(t, x, 230, LIQUIDS[i]));
        });
        if (s.step < 3 && s.pouring === null) brackets(p, VIAL_X[order[s.step]] - 18, 220, 36, 62, C.door[0]);
        text(p, "HOLD TO POUR", 90, DECK.y + 15, C.ink);
        pips(p, 90, DECK.y + 38, 3, s.step);
      },
      pose() {
        const first = { liquid: order[0], from: 0, to: lines[0] };
        Object.assign(s, { t: 3, step: 1, level: lines[1] - 0.09, pouring: order[1], layers: [first, { liquid: order[1], from: lines[0], to: lines[1] - 0.09 }] });
        this.progress = 1 / 3;
      },
    };
  },
};

// ---------- Lookout: pan the telescope and tap the blinking comet ----------

const LENS = { x: 90, y: 178, r: 72 };
const SKY = 360;

export const lookout = {
  id: "lookout", room: "LOOKOUT", station: "TELESCOPE", sign: "SCOPE", name: "SPOT THE COMET",
  hint: "DRAG TO LOOK - TAP THE COMET", points: 5, tier: "support",
  create(rand) {
    const sky = new Pix(SKY, SKY);
    space(sky, 0, 0, SKY, SKY, { seed: 5 + Math.floor(rand() * 40) });
    stars(sky, 0, 0, SKY, SKY, 520, 3 + Math.floor(rand() * 50));
    const a = rand() * TAU;
    const far = 100 + rand() * 30;
    const comet = { x: Math.round(180 + Math.cos(a) * far), y: Math.round(180 + Math.sin(a) * far) };
    const s = { t: 0, x: 180, y: 180, from: null, moved: 0, ripple: null };
    const onScreen = () => ({ x: LENS.x + comet.x - Math.round(s.x), y: LENS.y + comet.y - Math.round(s.y) });
    return {
      state: s,
      comet,
      onScreen,
      result: null,
      progress: 0,
      paint(p) {
        floor(p);
        piece(p, (t) => {
          t.dome(LENS.x, LENS.y, LENS.r + 10, "dark");
          t.disc(LENS.x, LENS.y, LENS.r + 4, C.metal[0]);
          t.disc(LENS.x, LENS.y, LENS.r + 1, C.ink);
          t.tube(8, 264, 34, 14, "metal");
          t.tube(138, 264, 34, 14, "metal");
          t.box(66, 68, 48, 14, "steel");
          t.screen(70, 70, 40, 10, "blue");
        });
        for (let i = 0; i < 12; i++) {
          const k = (i / 12) * TAU;
          p.disc(LENS.x + Math.cos(k) * (LENS.r + 7), LENS.y + Math.sin(k) * (LENS.r + 7), 2, C.steel[1]);
        }
        text(p, "SIGNAL", 90, DECK.y + 15, C.ink);
      },
      update(dt) {
        s.t += dt;
        if (s.ripple) s.ripple.t += dt;
        this.progress = clamp(1 - Math.hypot(comet.x - s.x, comet.y - s.y) / 140);
      },
      down(x, y) {
        s.from = { x, y };
        s.moved = 0;
      },
      move(x, y) {
        if (!s.from) return;
        s.moved += Math.abs(x - s.from.x) + Math.abs(y - s.from.y);
        s.x = clamp(s.x - (x - s.from.x) * 1.25, LENS.r, SKY - LENS.r);
        s.y = clamp(s.y - (y - s.from.y) * 1.25, LENS.r, SKY - LENS.r);
        s.from = { x, y };
      },
      up(x, y) {
        if (s.from && s.moved < 5) {
          const c = onScreen();
          if (Math.hypot(x - c.x, y - c.y) < 17 && Math.hypot(c.x - LENS.x, c.y - LENS.y) < LENS.r) this.result = "done";
          else s.ripple = { x, y, t: 0 };
        }
        s.from = null;
      },
      draw(p) {
        const ox = Math.round(s.x) - LENS.x;
        const oy = Math.round(s.y) - LENS.y;
        const was = p.clip;
        p.clip = (x, y) => Math.hypot(x + 0.5 - LENS.x, y + 0.5 - LENS.y) < LENS.r;
        for (let y = LENS.y - LENS.r; y <= LENS.y + LENS.r; y++) {
          for (let x = LENS.x - LENS.r; x <= LENS.x + LENS.r; x++) p.set(x, y, sky.get(x + ox, y + oy));
        }
        const c = onScreen();
        const bright = s.t % 0.6 < 0.4;
        for (let k = 0; k < 15; k++) {
          const alpha = Math.round((bright ? 190 : 80) * (1 - k / 15)).toString(16).padStart(2, "0");
          p.disc(c.x + 4 + k * 2.1, c.y - 3 - k * 1.3, Math.max(1, 3.8 - k * 0.2), `#8fe8ff${alpha}`);
        }
        if (bright) p.disc(c.x, c.y, 8, "#8fe8ff55").rect(c.x - 9, c.y, 19, 1, "#dff8ff").rect(c.x, c.y - 9, 1, 19, "#dff8ff");
        p.disc(c.x, c.y, bright ? 4.5 : 2.5, bright ? "#ffffff" : "#8fb8d0");
        if (s.ripple && s.ripple.t < 0.4) ring(p, s.ripple.x, s.ripple.y, 3 + s.ripple.t * 30, 4.5 + s.ripple.t * 30, "#ee7b68");
        // Reticle and the shine on the glass.
        ring(p, LENS.x, LENS.y, 26, 27, "#bcd8f344");
        for (const [dx, dy, w, h] of [[-LENS.r, 0, 22, 1], [LENS.r - 22, 0, 22, 1], [0, -LENS.r, 1, 22], [0, LENS.r - 22, 1, 22]]) p.rect(LENS.x + dx, LENS.y + dy, w, h, "#bcd8f399");
        ring(p, LENS.x, LENS.y, LENS.r - 9, LENS.r - 6, "#ffffff22", 4.9, 6.1);
        p.clip = was;
        // Out of view: a faint arrow on the rim points the way.
        const d = Math.hypot(c.x - LENS.x, c.y - LENS.y);
        if (d > LENS.r) {
          const k = Math.atan2(c.y - LENS.y, c.x - LENS.x);
          const at = (turn, r) => [LENS.x + Math.cos(k + turn) * r, LENS.y + Math.sin(k + turn) * r];
          p.poly([at(0, LENS.r - 2), at(-0.1, LENS.r - 13), at(0.1, LENS.r - 13)], bright ? C.amber[1] : C.amber[2]);
        }
        for (let i = 0; i < 12; i++) {
          const on = this.progress * 12 > i;
          p.rect(24 + i * 11, DECK.y + 27, 9, 22, C.ink).rect(25 + i * 11, DECK.y + 28, 7, 20, on ? (i > 8 ? C.green[1] : C.blue[0]) : C.dark[2]);
        }
      },
      pose() {
        Object.assign(s, { t: 1.8, x: clamp(comet.x - 28, LENS.r, SKY - LENS.r), y: clamp(comet.y + 20, LENS.r, SKY - LENS.r) });
        this.progress = clamp(1 - Math.hypot(comet.x - s.x, comet.y - s.y) / 140);
      },
    };
  },
};

// ---------- Signal deck: turn the dial until your wave lies on Mission Control's ----------

const DIAL = { x: 90, y: 329, r: 25 };
const MID = 138;
const wave = (v, x, t) => MID + 34 * Math.sin((0.05 + v * 0.13) * (x - 90) + v * 6 - t * 3);

export const signalDeck = {
  id: "signal-deck", room: "SIGNAL DECK", station: "ANTENNA RELAY", sign: "RELAY", name: "TUNE IN",
  hint: "TURN THE DIAL - MATCH WAVES", points: 5, tier: "support",
  create(rand) {
    const goal = 0.25 + rand() * 0.5;
    const s = { t: 0, v: goal > 0.5 ? goal - 0.33 : goal + 0.33, locked: 0, from: null };
    return {
      state: s,
      goal,
      result: null,
      progress: 0,
      paint(p) {
        floor(p);
        piece(p, (t) => {
          t.box(6, 66, 168, 148, "metal");
          t.rect(12, 72, 156, 132, C.ink);
          t.rect(14, 74, 152, 128, "#0d2a26");
        });
        for (let x = 14 + 19; x < 166; x += 19) p.rect(x, 74, 1, 128, "#46c9a62a");
        for (let y = MID - 48; y <= MID + 48; y += 24) p.rect(14, y, 152, 1, y === MID ? "#46c9a655" : "#46c9a62a");
        p.rect(24, 223, 14, 2, C.amber[0]).rect(41, 223, 6, 2, C.amber[0]);
        text(p, "MISSION", 70, 224, C.ink);
        p.rect(110, 222, 22, 3, C.teal[2]);
        text(p, "YOU", 148, 224, C.ink);
        piece(p, (t) => {
          t.pipe([[42, 288], [42, 262]], "steel", 6);
          t.dome(42, 256, 22, "white");
          t.disc(42, 256, 16, C.white[2]);
          t.disc(43, 257, 12, C.white[0]);
          t.line(42, 256, 56, 242, C.dark[0], 2);
          t.dome(57, 241, 4, "red");
          t.box(92, 238, 78, 48, "steel");
          t.screen(98, 244, 40, 16, "green");
          t.buttons(146, 250, ["green", "amber", "red"], 6);
          t.grill(98, 266, 66, 14);
        });
      },
      update(dt) {
        s.t += dt;
        s.locked = Math.abs(s.v - goal) < 0.03 ? s.locked + dt : 0;
        this.progress = s.locked / 0.8;
        if (s.locked >= 0.8) this.result = "done";
      },
      down(x, y) {
        s.from = { x, y, round: y >= DECK.y - 6, angle: Math.atan2(y - DIAL.y, x - DIAL.x) };
      },
      move(x, y) {
        if (!s.from) return;
        const angle = Math.atan2(y - DIAL.y, x - DIAL.x);
        const turn = ((angle - s.from.angle + Math.PI * 3) % TAU) - Math.PI;
        // Round the dial itself, or a sideways drag anywhere above it.
        s.v = clamp(s.v + (s.from.round ? turn / (TAU * 1.6) : (x - s.from.x) / 300));
        Object.assign(s.from, { x, y, angle });
      },
      up() {
        s.from = null;
      },
      draw(p) {
        const close = Math.abs(s.v - goal) < 0.03;
        for (let x = 15; x < 165; x++) {
          if (Math.floor(x / 4) % 2 === 0) p.line(x, wave(goal, x, s.t), x + 1, wave(goal, x + 1, s.t), C.amber[0], 2);
        }
        for (let x = 15; x < 165; x++) {
          p.line(x, wave(s.v, x, s.t), x + 1, wave(s.v, x + 1, s.t), close ? "#a3d07455" : "#6cc9c633", 6);
          p.line(x, wave(s.v, x, s.t), x + 1, wave(s.v, x + 1, s.t), close ? C.green[1] : C.teal[1], 2);
        }
        title(p, close ? "LOCKING ON" : "NO SIGNAL", 90, 84, close ? C.green[1] : C.red[1]);
        p.disc(156, 84, 5, C.ink).disc(156, 84, 3.5, close && Math.floor(s.t * 8) % 2 ? C.green[1] : C.red[2]);
        const spin = s.v * TAU * 1.6;
        piece(p, (t) => {
          t.dome(DIAL.x, DIAL.y, DIAL.r, "steel");
          t.dome(DIAL.x, DIAL.y, DIAL.r - 7, "metal");
          for (let i = 0; i < 10; i++) {
            const k = spin + (i / 10) * TAU;
            t.disc(DIAL.x + Math.cos(k) * (DIAL.r - 4), DIAL.y + Math.sin(k) * (DIAL.r - 4), 1.8, C.steel[2]);
          }
          t.line(DIAL.x, DIAL.y, DIAL.x + Math.sin(spin) * 16, DIAL.y - Math.cos(spin) * 16, C.door[0], 5);
          t.dome(DIAL.x, DIAL.y, 5, "door");
        });
        for (const [dir, x] of [[-1, 40], [1, 140]]) {
          p.poly([[x + dir * 8, DIAL.y], [x - dir * 3, DIAL.y - 9], [x - dir * 3, DIAL.y + 9]], C.door[0]);
        }
      },
      pose() {
        Object.assign(s, { t: 2.4, v: goal + 0.055 });
      },
    };
  },
};

// ---------- Cargo hold: drag every crate into its slot before the time runs out ----------

const KINDS = ["wood", "steel", "green", "red"];
const SLOTS = [[54, 102], [126, 102], [54, 156], [126, 156]];
const LOOSE = [[30, 216], [72, 262], [110, 214], [148, 258]];
const MARKS = [
  ["#.....#", ".#...#.", "..#.#..", "...#...", "..#.#..", ".#...#.", "#.....#"],
  ["#######", ".......", "#######", ".......", "#######", ".......", "#######"],
  ["..###..", ".#...#.", "#.....#", "#.....#", "#.....#", ".#...#.", "..###.."],
  ["...#...", "...#...", "..#.#..", "..#.#..", ".#...#.", ".#...#.", "#######"],
];
const LIMIT = 9;

export const cargoHold = {
  id: "cargo-hold", room: "CARGO HOLD", station: "CARGO HATCH", sign: "HATCH", name: "SECURE THE CARGO",
  hint: "DRAG EACH CRATE TO ITS SLOT", points: 5, tier: "support",
  create(rand) {
    const slots = shuffled(SLOTS, rand);
    const loose = shuffled(LOOSE, rand);
    const crates = KINDS.map((kind, i) => ({ kind, i, x: loose[i][0], y: loose[i][1], home: loose[i], slot: slots[i], placed: false }));
    const s = { t: 0, crates, held: null };
    const box = (p, c, lifted) => {
      const x = Math.round(c.x) - 19;
      const y = Math.round(c.y) - 17 - (lifted ? 5 : 0);
      if (lifted) p.rect(x + 6, y + 14, 38, 32, "#2a211a55");
      piece(p, (t, layer) => {
        t.box(x, y, 38, 34, c.kind);
        t.panel(x + 4, y + 4, 30, 26, c.kind);
        for (const dx of [1, 34]) t.rect(x + dx, y + 1, 3, 32, C[c.kind][2]);
        layer.bitmap(MARKS[c.i], x + 12, y + 10, { "#": C.ink }, 2);
      }, { shadow: !lifted });
    };
    return {
      state: s,
      result: null,
      progress: 0,
      paint(p) {
        floor(p, AREA.x, AREA.y, AREA.w, AREA.h, C.hall, C.hallTile);
        hazard(p, AREA.x, AREA.y, AREA.w, 9);
        piece(p, (t) => t.box(14, 74, 152, 110, "dark"));
        for (const c of crates) {
          const [x, y] = c.slot;
          p.rect(x - 22, y - 21, 44, 41, C.ink).rect(x - 20, y - 19, 40, 37, `${C[c.kind][0]}55`);
          p.bitmap(MARKS[c.i], x - 7, y - 8, { "#": C[c.kind][1] }, 2);
          brackets(p, x - 22, y - 21, 44, 41, C[c.kind][0], 9);
        }
        for (let x = 10; x < 170; x += 9) p.rect(x, 190, 5, 2, C.door[0]);
        text(p, "TIME", 90, DECK.y + 15, C.ink);
      },
      update(dt) {
        s.t += dt;
        const placed = crates.filter((c) => c.placed).length;
        this.progress = placed / 4;
        if (placed === 4) this.result = "done";
        else if (s.t >= LIMIT) this.result = "fail";
      },
      down(x, y) {
        const c = [...crates].reverse().find((c) => !c.placed && Math.abs(x - c.x) <= 22 && Math.abs(y - c.y) <= 21);
        if (c) s.held = { c, dx: c.x - x, dy: c.y - y };
      },
      move(x, y) {
        if (!s.held) return;
        s.held.c.x = clamp(x + s.held.dx, 24, 156);
        s.held.c.y = clamp(y + s.held.dy, 88, 274);
      },
      up() {
        if (!s.held) return;
        const { c } = s.held;
        s.held = null;
        const near = ([x, y]) => Math.hypot(c.x - x, c.y - y) < 20;
        if (near(c.slot)) Object.assign(c, { x: c.slot[0], y: c.slot[1], placed: true });
        else if (SLOTS.some(near)) [c.x, c.y] = c.home; // the wrong slot: it slides back
      },
      draw(p) {
        for (const c of crates) if (c !== s.held?.c) box(p, c, false);
        for (const c of crates.filter((c) => c.placed)) {
          p.disc(c.x + 17, c.y - 15, 6, C.ink).disc(c.x + 17, c.y - 15, 4.5, C.green[0]).path([[c.x + 14, c.y - 15], [c.x + 16, c.y - 13], [c.x + 20, c.y - 18]], "#ffffff", 2);
        }
        if (s.held) box(p, s.held.c, true);
        const left = clamp(1 - s.t / LIMIT);
        p.rect(20, DECK.y + 27, 140, 22, C.ink).rect(22, DECK.y + 29, 136, 18, C.dark[2]);
        p.rect(22, DECK.y + 29, Math.round(136 * left), 18, left > 0.35 ? C.green[0] : C.red[0]);
        title(p, String(Math.ceil(LIMIT - s.t)), 90, DECK.y + 38, "#ffffff", 2);
      },
      pose() {
        s.t = 4.3;
        for (const c of crates.slice(0, 2)) Object.assign(c, { x: c.slot[0], y: c.slot[1], placed: true });
        Object.assign(crates[2], { x: crates[2].slot[0] + 14, y: 196 });
        s.held = { c: crates[2], dx: 0, dy: 0 };
        this.progress = 0.5;
      },
    };
  },
};

// ---------- Watch room: set the switches, get the camera feeds back ----------

const DEMO_FEEDS = ["BRIDGE", "COMMONS", "POWER BAY", "CARGO HOLD"];
const NAMES = ["ZOE", "LEO", "MIA", "SAM", "ANA", "BEN", "IVY", "MAX"];
const SCREEN = (i) => ({ x: 8 + (i % 2) * 84, y: 66 + Math.floor(i / 2) * 68, w: 80, h: 64 });
const SWITCH_X = [42, 90, 138];

export const watchRoom = {
  id: "watch-room", room: "WATCH ROOM", station: "CAMERA CONSOLE", sign: "CAMERA", name: "REBOOT THE CAMERAS",
  hint: "SET SWITCHES TO THE PATTERN", points: 5, tier: "support",
  /** clue (in the game, play.js): {room, feeds:[{room, players:[{name}]}]} from the server; without it, made-up feeds. */
  create(rand, clue = null) {
    const wanted = [rand() < 0.5, rand() < 0.5, rand() < 0.5];
    const now = wanted.map((w) => !w);
    now[Math.floor(rand() * 3)] = rand() < 0.5;
    if (now.every((n, i) => n === wanted[i])) now[0] = !now[0];
    const real = clue?.feeds?.length === 4;
    const FEEDS = real ? clue.feeds.map((f) => f.room.replace(/-/g, " ").toUpperCase()).map((n) => (n.length > 10 ? n.split(" ")[0] : n)) : DEMO_FEEDS;
    const broken = real ? clue.feeds.findIndex((f) => f.room === clue.room) : Math.floor(rand() * 4);
    const names = shuffled(NAMES, rand);
    const people = FEEDS.map((_, i) => (i === broken ? [[24, 24]] : [[18, 26], [54, 22]].slice(0, 1 + Math.floor(rand() * 2))));
    const s = { t: 0, now, boot: null };
    let next = 0;
    const SPOTS = [[18, 26], [54, 22], [36, 6]]; // shortcut: at most 3 people a feed are drawn
    const cast = real ? clue.feeds.map((f) => f.players.slice(0, 3).map((w, k) => ({ x: SPOTS[k][0], y: SPOTS[k][1], name: String(w.name).slice(0, 5).toUpperCase() }))) : people.map((spots) => spots.map(([x, y]) => ({ x: x + Math.floor(rand() * 8) - 4, y: y + Math.floor(rand() * 8) - 4, name: names[next++] })));
    return {
      state: s,
      wanted,
      result: null,
      progress: now.filter((n, i) => n === wanted[i]).length / 6,
      paint(p) {
        floor(p);
        piece(p, (t) => {
          for (let i = 0; i < 4; i++) {
            const m = SCREEN(i);
            t.box(m.x - 3, m.y - 2, m.w + 6, m.h + 4, "dark");
          }
          t.box(14, 206, 152, 48, "metal");
          t.clutter(8, 262, 164, 28, 63);
        });
        title(p, "PATTERN", 90, 214, C.white[1]);
      },
      update(dt) {
        s.t += dt;
        if (s.boot === null) return;
        s.boot += dt;
        this.progress = 0.5 + clamp(s.boot / 2.8) / 2;
        if (s.boot > 2.8) this.result = "done";
      },
      down(x, y) {
        if (s.boot !== null || y < DECK.y - 4) return;
        const i = SWITCH_X.findIndex((sx) => Math.abs(x - sx) <= 23);
        if (i < 0) return;
        s.now[i] = !s.now[i];
        const right = s.now.filter((n, k) => n === wanted[k]).length;
        this.progress = right / 6;
        if (right === 3) s.boot = 0;
      },
      draw(p) {
        const noise = random(Math.floor(s.t * 14) + 3);
        for (let i = 0; i < 4; i++) {
          const m = SCREEN(i);
          if (s.boot === null || s.boot < 0.35 * (i + 1)) {
            for (let y = m.y; y < m.y + m.h; y += 2) {
              for (let x = m.x; x < m.x + m.w; x += 2) p.rect(x, y, 2, 2, ["#15161d", "#2b2d38", "#4a4d58", "#7a808b"][Math.floor(noise() ** 1.6 * 4)]);
            }
            p.rect(m.x, m.y + ((s.t * 40 + i * 17) % (m.h - 5)), m.w, 4, "#ffffff22");
            title(p, "NO FEED", m.x + m.w / 2, m.y + m.h / 2, C.metal[1]);
            continue;
          }
          floor(p, m.x, m.y, m.w, m.h, "#b9c7c0", "#9fb0a8");
          for (const who of cast[i]) {
            const art = crew("red");
            stamp(p, art, m.x + who.x, m.y + who.y);
            title(p, who.name, m.x + who.x + 7, m.y + who.y - 5);
            if (i === broken) brackets(p, m.x + who.x - 5, m.y + who.y - 11, 26, 32, C.red[1], 6);
          }
          for (let y = m.y; y < m.y + m.h; y += 3) p.rect(m.x, y, m.w, 1, "#0d201a22");
          title(p, FEEDS[i], m.x + m.w / 2, m.y + m.h - 7, C.teal[1]);
          if (i === broken) {
            if (Math.floor(s.t * 5) % 2 === 0) {
              for (const [bx, by, bw, bh] of [[0, 0, m.w, 2], [0, m.h - 2, m.w, 2], [0, 0, 2, m.h], [m.w - 2, 0, 2, m.h]]) p.rect(m.x + bx, m.y + by, bw, bh, C.red[1]);
            }
            title(p, "SABOTAGE", m.x + m.w - 25, m.y + 8, C.red[1]);
          }
        }
        wanted.forEach((on, i) => {
          const x = SWITCH_X[i];
          if (on) p.disc(x, 232, 13, `${C.amber[1]}55`);
          p.disc(x, 232, 10, C.ink).disc(x, 232, 8.5, on ? C.amber[0] : "#2a2c36").disc(x - 3, 229, 2.5, on ? C.amber[1] : C.dark[0]);
          text(p, on ? "UP" : "DOWN", x, 248, C.ink);
          const mine = s.now[i];
          piece(p, (t) => {
            t.box(x - 17, DECK.y + 8, 34, 46, "steel");
            t.rect(x - 4, DECK.y + 14, 8, 34, C.ink);
            t.box(x - 12, DECK.y + (mine ? 11 : 35), 24, 17, mine === on ? "green" : "door");
          });
        });
      },
      pose() {
        Object.assign(s, { t: 3.1, now: [...wanted], boot: 1.2 });
        this.progress = 0.5 + 1.2 / 5.6;
      },
    };
  },
};
