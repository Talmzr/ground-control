// The four critical tasks (15 points): fusion core, both thrusters and the helm.

import { C } from "../../ship/art/pixels.js";
import { flame, hazard, puff, rock, space, stamp, stars } from "../../stage-drafts/art/draft-kit.js";
import { PLASMA, rocket } from "../../stage-drafts/art/rocket.js";
import { AREA, BUTTON, DECK, brackets, clamp, floor, piece, pips, ring, text, title } from "./screen.js";

const TAU = Math.PI * 2;

// ---------- Fusion core: keep the output needle in the green ----------

const BAR = { x: 12, y: 238, w: 156, h: 24 };
const ZONES = [[0, 0.15, C.red], [0.15, 0.35, C.amber], [0.35, 0.65, C.green], [0.65, 0.85, C.amber], [0.85, 1, C.red]];
const SLIDE = { x: 24, w: 132, y: 335 };

export const fusionCore = {
  id: "fusion-core", room: "FUSION CORE", station: "CORE REGULATOR", sign: "REACTOR", name: "KEEP THE CORE STABLE",
  hint: "HOLD THE NEEDLE IN THE GREEN", points: 15, tier: "critical",
  create(rand) {
    const cx = 90;
    const cy = 143;
    const s = { n: 0.5, damper: 0, t: 0, held: 0, dragging: false, a: rand() * TAU, b: rand() * TAU };
    const drift = () => Math.min(0.4, 0.2 + 0.025 * s.t) * ((0.9 * Math.sin(1.7 * s.t + s.a) + 0.7 * Math.sin(3.1 * s.t + s.b)) / 1.4);
    const setDamper = (x) => (s.damper = clamp(((x - SLIDE.x) / SLIDE.w) * 2 - 1, -1, 1));
    return {
      state: s,
      drift,
      result: null,
      progress: 0,
      paint(p) {
        floor(p);
        // Warning ring on the floor, then the eight pylons around the core.
        for (let i = 0; i < 26; i++) ring(p, cx, cy, 74, 79, C.amber[0], (i / 26) * TAU, ((i + 0.55) / 26) * TAU);
        piece(p, (t) => {
          t.dome(cx, cy, 66, "steel");
          t.disc(cx, cy, 56, C.dark[2]);
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * TAU + 0.39;
            t.line(cx, cy, cx + Math.cos(a) * 62, cy + Math.sin(a) * 62, C.metal[2], 13);
            t.line(cx, cy, cx + Math.cos(a) * 60, cy + Math.sin(a) * 60, C.metal[0], 8);
            t.dome(cx + Math.cos(a) * 59, cy + Math.sin(a) * 59, 8, "metal");
          }
          t.dome(cx, cy, 39, "metal");
          t.disc(cx, cy, 31, C.ink);
        });
        piece(p, (t) => {
          t.box(BAR.x - 4, BAR.y - 5, BAR.w + 8, BAR.h + 10, "dark");
          for (const [from, to, tone] of ZONES) {
            t.rect(BAR.x + from * BAR.w, BAR.y, (to - from) * BAR.w, BAR.h, tone[0]);
            t.rect(BAR.x + from * BAR.w, BAR.y, (to - from) * BAR.w, 4, tone[1]);
            t.rect(BAR.x + from * BAR.w, BAR.y + BAR.h - 4, (to - from) * BAR.w, 4, tone[2]);
          }
        });
        title(p, "OUTPUT", 90, 280, C.metal[1]);
        text(p, "DAMPER", 90, DECK.y + 12, C.ink);
        piece(p, (t) => t.box(SLIDE.x - 8, SLIDE.y - 4, SLIDE.w + 16, 9, "dark"), { shadow: false });
        text(p, "-", SLIDE.x - 2, DECK.y + 12, C.ink, 2);
        text(p, "+", SLIDE.x + SLIDE.w + 2, DECK.y + 12, C.ink, 2);
      },
      update(dt) {
        s.t += dt;
        // An unstable core: the further the needle is from the middle, the harder it runs away.
        s.n = clamp(s.n + (drift() + (s.n - 0.5) * 0.7 + s.damper * 0.55) * dt);
        const green = s.n > 0.35 && s.n < 0.65;
        s.held = clamp(s.held + (green ? dt : -dt * 0.5), 0, 6);
        this.progress = s.held / 6;
        if (s.held >= 6) this.result = "done";
        else if (s.n <= 0.02 || s.n >= 0.98) this.result = "fail";
      },
      down(x, y) {
        if (y > 200) {
          s.dragging = true;
          setDamper(x);
        }
      },
      move(x) {
        if (s.dragging) setDamper(x);
      },
      up() {
        s.dragging = false;
      },
      draw(p) {
        const zone = ZONES.find(([from, to]) => s.n >= from && s.n <= to)[2];
        const tone = zone === C.green ? C.teal : zone;
        const beat = Math.sin(s.t * 9) * 1.6;
        p.disc(cx, cy, 36 + beat, `${tone[0]}44`);
        p.disc(cx, cy, 28, tone[2]).disc(cx, cy, 21 + beat, tone[0]).disc(cx - 2, cy - 2, 11 + beat, tone[1]).disc(cx - 4, cy - 4, 4, "#ffffff");
        for (let i = 0; i < 3; i++) {
          const a = s.t * (1.4 + i * 0.5) + i * 2.1;
          ring(p, cx, cy, 24 - i * 6, 25.5 - i * 6, "#ffffffaa", a % TAU, (a % TAU) + 1.2);
        }
        if (zone !== C.green) {
          // Arcs jump to the pylons when the core is unstable.
          for (let i = 0; i < 3; i++) {
            const a = Math.floor(s.t * 11 + i * 5) * 2.4 + i;
            const mid = [cx + Math.cos(a + 0.25) * 40, cy + Math.sin(a + 0.25) * 40];
            p.path([[cx + Math.cos(a) * 22, cy + Math.sin(a) * 22], mid, [cx + Math.cos(a) * 57, cy + Math.sin(a) * 57]], tone[1], 2);
          }
        }
        // How long it has stayed in the green: a light per pylon.
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU - Math.PI / 2 + 0.39;
          const on = s.held / 6 > i / 8;
          p.disc(cx + Math.cos(a) * 59, cy + Math.sin(a) * 59, 3, on ? C.green[1] : C.dark[2]);
        }
        const x = Math.round(BAR.x + s.n * BAR.w);
        p.poly([[x - 6, BAR.y - 12], [x + 6, BAR.y - 12], [x, BAR.y - 3]], "#ffffff").rect(x - 1, BAR.y - 3, 3, BAR.h + 6, "#ffffff");
        p.rect(x - 2, BAR.y - 3, 1, BAR.h + 6, C.ink).rect(x + 2, BAR.y - 3, 1, BAR.h + 6, C.ink);
        const knob = SLIDE.x + ((s.damper + 1) / 2) * SLIDE.w;
        piece(p, (t) => {
          t.box(knob - 11, SLIDE.y - 14, 22, 30, "door");
          for (const dx of [-5, 0, 5]) t.rect(knob + dx, SLIDE.y - 8, 2, 18, C.door[2]);
        });
      },
      pose() {
        Object.assign(s, { t: 3.4, n: 0.57, damper: -0.35, held: 3.2 });
        this.progress = s.held / 6;
      },
    };
  },
};

// ---------- Port thruster: tap PRIME as each light crosses the line ----------

const LINE = 196;
const COLUMNS = [34, 90, 146];

export const portThruster = {
  id: "port-thruster", room: "PORT THRUSTER", station: "FUEL INJECTORS", sign: "INJECTOR", name: "PRIME THE INJECTORS",
  hint: "TAP PRIME ON THE LINE", points: 15, tier: "critical",
  create() {
    const s = { at: 0, y: 74, t: 0, flash: 0 };
    const prime = () => {
      if (s.at > 2) return;
      if (Math.abs(s.y - LINE) <= 10) {
        s.at++;
        s.y = 74;
        s.flash = 0.25;
        game.progress = s.at / 3;
        if (s.at > 2) s.doneAt = s.t;
      } else game.result = "fail";
    };
    const game = {
      state: s,
      result: null,
      progress: 0,
      buttons: [{ ...BUTTON, label: "PRIME", press: prime }],
      paint(p) {
        floor(p);
        piece(p, (t) => t.pipe([[8, 68], [172, 68]], "steel", 8));
        for (const x of COLUMNS) {
          piece(p, (t) => {
            t.box(x - 20, 74, 40, 146, "metal");
            t.rect(x - 8, 78, 16, 138, C.ink).rect(x - 6, 80, 12, 134, "#22242e");
            for (let y = 84; y < 214; y += 10) t.rect(x - 17, y, 5, 2, C.metal[2]).rect(x + 12, y, 5, 2, C.metal[2]);
            // The engine bell below.
            t.tube(x - 14, 222, 28, 12, "dark");
            t.poly([[x - 12, 234], [x + 12, 234], [x + 21, 266], [x - 21, 266]], C.engine);
            t.poly([[x - 12, 234], [x - 5, 234], [x - 10, 266], [x - 21, 266]], C.engineHi);
            t.poly([[x + 5, 234], [x + 12, 234], [x + 21, 266], [x + 10, 266]], C.engineLo);
            t.box(x - 22, 264, 44, 6, "dark");
          });
        }
        for (let x = 8; x < 172; x += 8) p.rect(x, LINE, 5, 2, C.amber[0]);
      },
      update(dt) {
        s.t += dt;
        s.flash = Math.max(0, s.flash - dt);
        if (s.at > 2) {
          if (s.t > s.doneAt + 0.7) this.result = "done"; // let the engines light first
          return;
        }
        s.y += [78, 108, 146][s.at] * dt;
        if (s.y > 214) s.y = 80;
      },
      draw(p) {
        COLUMNS.forEach((x, i) => {
          const done = i < s.at;
          const live = i === s.at;
          const tone = done ? C.green : live ? C.teal : C.dark;
          p.rect(x - 6, LINE - 10, 12, 22, live ? "#e6a23a66" : "#e6a23a22");
          p.rect(x - 7, LINE, 14, 2, C.amber[live ? 1 : 2]);
          if (live) {
            for (let k = 1; k <= 4; k++) p.rect(x - 4 + k / 2, s.y - 5 - k * 6, 8 - k, 5, `${C.teal[0]}${["aa", "77", "55", "33"][k - 1]}`);
            p.disc(x, s.y, 9, `${C.teal[1]}55`).disc(x, s.y, 6, C.teal[0]).disc(x - 1, s.y - 1, 3, "#ffffff");
            brackets(p, x - 24, 70, 48, 154, C.door[0], 9);
          }
          if (done) p.rect(x - 6, 80, 12, 134, "#6d9d5066");
          p.disc(x, 228, 4, C.ink).disc(x, 228, 3, tone[0]).rect(x - 2, 226, 2, 2, tone[1]);
          p.rect(x - 8, 248, 16, 10, C.ink).rect(x - 7, 249, 14, 8, done ? C.amber[1] : C.dark[2]);
          if (s.at > 2) stamp(p, flame(34, 24, Math.floor(s.t * 14) + i * 7, PLASMA), x - 17, 269);
        });
        pips(p, 90, 284, 3, s.at);
        if (s.flash) p.rect(AREA.x, AREA.y, AREA.w, AREA.h, "#c3f3ec33");
      },
      pose() {
        Object.assign(s, { at: 1, y: 168 });
        this.progress = 1 / 3;
      },
    };
    return game;
  },
};

// ---------- Starboard thruster: wind the valve open, three turns ----------

const WHEEL = { x: 90, y: 207, r: 55 };

export const starboardThruster = {
  id: "starboard-thruster", room: "STARBOARD THRUSTER", station: "THRUST VALVE", sign: "VALVE", name: "OPEN THE VALVE",
  hint: "SWIPE ROUND IN CIRCLES", points: 15, tier: "critical",
  create() {
    const s = { turns: 0, held: null, t: 0 };
    const angle = (x, y) => Math.atan2(y - WHEEL.y, x - WHEEL.x);
    return {
      state: s,
      result: null,
      progress: 0,
      paint(p) {
        floor(p);
        piece(p, (t) => {
          t.pipe([[4, 207], [175, 207]], "steel", 26);
          t.pipe([[90, 207], [90, 132]], "steel", 12);
          for (const x of [14, 156]) t.box(x, 189, 10, 36, "metal");
        });
        piece(p, (t) => {
          t.dome(90, 105, 33, "metal");
          t.disc(90, 105, 25, C.ink);
          t.disc(90, 105, 23, C.white[0]);
        });
        ring(p, 90, 105, 17, 22, C.amber[0], 4.2, 5.2);
        ring(p, 90, 105, 17, 22, C.green[0], 0.3, 1.9);
        ring(p, 90, 105, 17, 22, C.red[0], 5.2, TAU);
        piece(p, (t) => t.clutter(8, 252, 44, 34, 17));
        piece(p, (t) => t.clutter(128, 252, 44, 34, 29));
        text(p, "TURNS", 90, DECK.y + 15, C.ink);
      },
      update(dt) {
        s.t += dt;
        if (s.held === null && s.turns < 3) s.turns = Math.max(0, s.turns - 0.22 * dt); // it creeps back
        this.progress = s.turns / 3;
        if (s.turns >= 3) this.result = "done";
      },
      down(x, y) {
        if (Math.hypot(x - WHEEL.x, y - WHEEL.y) < WHEEL.r + 30) s.held = angle(x, y);
      },
      move(x, y) {
        if (s.held === null) return;
        const a = angle(x, y);
        const d = ((a - s.held + Math.PI * 3) % TAU) - Math.PI; // clockwise is positive on screen
        s.turns = clamp(s.turns + d / TAU, 0, 3);
        s.held = a;
      },
      up() {
        s.held = null;
      },
      draw(p) {
        // Gauge needle: from seven o'clock round to five.
        const n = -2.4 + (s.turns / 3) * 4.4;
        p.line(90, 105, 90 + Math.sin(n) * 19, 105 - Math.cos(n) * 19, C.red[0], 3).disc(90, 105, 4, C.ink);
        const spin = s.turns * TAU;
        const { x, y, r } = WHEEL;
        piece(p, (t, layer) => {
          for (let i = 0; i < 6; i++) {
            const a = spin + (i / 6) * TAU;
            t.line(x, y, x + Math.cos(a) * (r - 6), y + Math.sin(a) * (r - 6), C.red[2], 10);
            t.line(x - 1, y - 1, x + Math.cos(a) * (r - 7) - 1, y + Math.sin(a) * (r - 7) - 1, C.red[0], 6);
          }
          ring(layer, x, y, r - 12, r, C.red[2]);
          ring(layer, x - 1, y - 1, r - 11, r - 2, C.red[0]);
          ring(layer, x - 1, y - 1, r - 6, r - 3, C.red[1], 4.6, 6.2);
          for (let i = 0; i < 6; i++) {
            const a = spin + ((i + 0.5) / 6) * TAU;
            t.dome(x + Math.cos(a) * (r - 6), y + Math.sin(a) * (r - 6), 3.5, "red");
          }
          t.dome(x, y, 15, "metal");
          t.dome(x, y, 6, "dark");
        });
        // Which way to wind.
        for (let i = 0; i < 9; i++) ring(p, x, y, r + 5, r + 8, C.door[0], 0.35 + i * 0.16, 0.43 + i * 0.16);
        const head = 1.95;
        const at = (a, d) => [x + Math.sin(a) * d, y - Math.cos(a) * d];
        p.poly([at(head - 0.04, r + 1), at(head - 0.04, r + 12), at(head + 0.17, r + 6)], C.door[0]);
        // Steam escapes harder as it opens.
        for (let i = 0; i < Math.floor(s.turns * 2); i++) {
          const phase = (s.t * 1.3 + i / 6) % 1;
          stamp(p, puff(3 + phase * 7, i + 1), (i % 2 ? 150 : 6) + Math.sin(i) * 5, 180 - phase * 70);
        }
        pips(p, 90, DECK.y + 38, 3, Math.floor(s.turns + 0.001));
      },
      pose() {
        Object.assign(s, { turns: 1.7, t: 2.2, held: 0 });
        this.progress = s.turns / 3;
      },
    };
  },
};

// ---------- Bridge: steer through the lane ----------
// Tilt only (Yasen, 29 Nov): no drag or buttons on the phone. Arrow keys stay for testing on a laptop.
// The run waits for the first tilt reading (or key), so a phone whose sensor is still off does not crash at once.

const SHIP_Y = 240;

export const bridge = {
  id: "bridge", room: "BRIDGE", station: "HELM", sign: "HELM", name: "STEER",
  hint: "TILT TO STEER - STAY IN LANE", points: 15, tier: "critical",
  create(rand) {
    const s = { t: 0, gone: 0, x: 90, tilt: null, steer: 0, live: false };
    const a = rand() * TAU;
    /** The middle of the lane, `d` pixels along the course. */
    const middle = (d) => {
      const ease = clamp((d - 50) / 90);
      return 90 + ease * (34 * Math.sin(d / 52 + a) + 13 * Math.sin(d / 23 + a * 2));
    };
    const HALF = 31;
    const rocks = Array.from({ length: 6 }, (_, i) => rock(6 + (i % 3) * 3, 71 + i));
    const ship = rocket("red", 42);
    return {
      state: s,
      middle,
      shipY: SHIP_Y,
      result: null,
      progress: 0,
      paint(p) {
        space(p, AREA.x, AREA.y, AREA.w, AREA.h, { seed: 31 });
        text(p, "TILT YOUR PHONE", 90, DECK.y + 20, C.ink);
        text(p, "TO STEER", 90, DECK.y + 40, C.ink);
        for (const x of [20, 146]) {
          piece(p, (t) => {
            t.box(x, DECK.y + 17, 14, 26, "dark");
            t.screen(x + 2, DECK.y + 21, 10, 15, "blue");
          });
        }
      },
      update(dt) {
        s.live = s.live || s.tilt !== null || s.steer !== 0;
        if (!s.live) return;
        s.t += dt;
        s.gone += 66 * dt;
        if (s.tilt !== null) s.x += (clamp(90 + s.tilt * 2.8, 14, 166) - s.x) * Math.min(1, dt * 7);
        s.x = clamp(s.x + s.steer * 90 * dt, 16, 164);
        this.progress = s.t / 5;
        if (Math.abs(s.x - middle(s.gone)) > HALF - 7) this.result = "fail";
        else if (s.t >= 5) this.result = "done";
      },
      /** Sideways tilt in degrees. */
      tilt(gamma) {
        s.tilt = gamma;
      },
      keys(held) {
        s.steer = (held.has("ArrowRight") ? 1 : 0) - (held.has("ArrowLeft") ? 1 : 0);
      },
      draw(p) {
        const was = p.clip;
        p.clip = (x, y) => x >= AREA.x && x < AREA.x + AREA.w && y >= AREA.y && y < AREA.y + AREA.h;
        const off = Math.floor((s.gone * 0.35) % AREA.h); // two copies of one star field, scrolling
        for (const top of [AREA.y + off - AREA.h, AREA.y + off]) stars(p, AREA.x, top, AREA.w, AREA.h, 50, 9);
        for (let y = AREA.y; y < AREA.y + AREA.h; y++) {
          const d = s.gone + (SHIP_Y - y);
          const m = middle(d);
          p.rect(m - HALF, y, HALF * 2, 1, "#78a5d81f");
          if (((Math.floor(d / 7) % 2) + 2) % 2) p.rect(m - HALF - 1, y, 2, 1, C.amber[0]).rect(m + HALF - 1, y, 2, 1, C.amber[0]);
          if (((Math.floor(d / 11) % 2) + 2) % 2) p.rect(m, y, 1, 1, "#bcd8f355");
        }
        for (let k = Math.floor((s.gone - 70) / 19); k * 19 < s.gone + 220; k++) {
          const d = k * 19;
          const y = SHIP_Y - (d - s.gone);
          for (const side of [-1, 1]) {
            const art = rocks[(((k * 5 + (side > 0 ? 3 : 0)) % 6) + 6) % 6];
            const out = HALF + art.width / 2 + 1 + (((k * 13 + side * 7) % 9) + 9) % 9;
            stamp(p, art, middle(d) + side * out - art.width / 2, y - art.height / 2);
          }
        }
        stamp(p, flame(10, 16, Math.floor(s.t * 20) + 1, PLASMA), s.x - 5, SHIP_Y + 18);
        stamp(p, ship, s.x - ship.width / 2, SHIP_Y - 21);
        // The bridge window frame and its consoles.
        piece(p, (t) => {
          t.box(AREA.x, 276, AREA.w, 18, "metal");
          for (let i = 0; i < 4; i++) t.screen(AREA.x + 8 + i * 44, 279, 26, 12, ["teal", "amber", "green", "blue"][i]);
        }, { shadow: false });
        p.poly([[4, 62], [34, 62], [4, 104]], C.frame).poly([[176, 62], [146, 62], [176, 104]], C.frame);
        p.line(34, 62, 4, 104, "#8fd0ee", 3).line(146, 62, 176, 104, "#8fd0ee", 3);
        p.clip = was;
        title(p, `${Math.max(0, Math.ceil(5 - s.t))}`, 90, 78, "#ffffff", 3);
      },
      pose() {
        Object.assign(s, { t: 2.3, gone: 190 });
        s.x = middle(s.gone) - 5;
        this.progress = s.t / 5;
      },
    };
  },
};
