// The three important tasks (10 points): star charts, breaker panel and water pump.

import { C } from "../../ship/art/pixels.js";
import { ball, puff, stamp } from "../../stage-drafts/art/draft-kit.js";
import { AREA, BUTTON, DECK, brackets, clamp, floor, piece, pips, ring, text, title } from "./screen.js";

const TAU = Math.PI * 2;

// ---------- Chart room: watch five stars light up, then tap them in the same order ----------

const TABLE = { x: 90, y: 180, r: 82 };
const SPOTS = [[52, 134], [94, 122], [134, 146], [40, 180], [84, 168], [126, 192], [56, 224], [100, 214], [140, 228], [82, 246]];
const MARS = { x: 136, y: 92 };
const SHOW = 0.55;
const GAP = 0.2;

export const chartRoom = {
  id: "chart-room", room: "CHART ROOM", station: "STAR CHARTS", sign: "CHARTS", name: "PLOT THE ROUTE",
  hint: "WATCH - THEN TAP IN ORDER", points: 10, tier: "important",
  create(rand) {
    const order = [...SPOTS].map((spot) => [rand(), spot]).sort((a, b) => a[0] - b[0]).slice(0, 5).map(([, spot]) => spot);
    const s = { t: 0, tapped: 0, end: null };
    const watchTime = 0.5 + 5 * (SHOW + GAP);
    return {
      state: s,
      order,
      watchTime,
      result: null,
      progress: 0,
      paint(p) {
        floor(p);
        piece(p, (t) => {
          t.dome(TABLE.x, TABLE.y, TABLE.r + 5, "steel");
          t.disc(TABLE.x, TABLE.y, TABLE.r - 3, C.ink);
          t.disc(TABLE.x, TABLE.y, TABLE.r - 5, "#10333f");
        });
        for (const r of [24, 48, 70]) ring(p, TABLE.x, TABLE.y, r, r + 1, "#46c9c633");
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU;
          p.line(TABLE.x, TABLE.y, TABLE.x + Math.cos(a) * 76, TABLE.y + Math.sin(a) * 76, "#46c9c61c");
        }
        for (let i = 0; i < 60; i++) {
          const a = rand() * TAU;
          const d = Math.sqrt(rand()) * 72;
          p.rect(TABLE.x + Math.cos(a) * d, TABLE.y + Math.sin(a) * d, 1, 1, i % 4 ? "#5d8f9a" : "#bfe9e6");
        }
        piece(p, (t) => {
          t.tube(8, 272, 54, 8, "white");
          t.tube(12, 283, 46, 8, "wood");
          t.box(124, 276, 46, 14, "metal");
          t.screen(128, 278, 18, 10, "blue");
        });
      },
      update(dt) {
        s.t += dt;
        if (s.end !== null && s.t > s.end) this.result = "done";
      },
      down(x, y) {
        if (s.t < watchTime || s.tapped >= 5) return;
        const hit = SPOTS.find(([sx, sy]) => Math.hypot(x - sx, y - sy) < 15);
        if (!hit) return;
        if (hit !== order[s.tapped]) return void (this.result = "fail");
        this.progress = ++s.tapped / 5;
        if (s.tapped === 5) s.end = s.t + 0.8;
      },
      draw(p) {
        const watching = s.t < watchTime;
        const lit = watching ? Math.floor((s.t - 0.5) / (SHOW + GAP)) : -1;
        const on = lit >= 0 && lit < 5 && (s.t - 0.5) % (SHOW + GAP) < SHOW ? order[lit] : null;
        for (let i = 1; i < s.tapped; i++) p.line(...order[i - 1], ...order[i], "#ffd57d", 2);
        for (const spot of SPOTS) {
          const [x, y] = spot;
          const at = order.indexOf(spot);
          const done = !watching && at >= 0 && at < s.tapped;
          if (spot === on) {
            p.disc(x, y, 14, "#ffd57d44").disc(x, y, 9, "#ffd57d88");
            p.rect(x - 12, y - 1, 25, 3, "#ffd57d").rect(x - 1, y - 12, 3, 25, "#ffd57d").disc(x, y, 5, "#ffffff");
            title(p, String(at + 1), x + 14, y - 11, C.amber[1]);
          } else {
            const tone = done ? C.amber : C.teal;
            p.disc(x, y, 7, `${tone[0]}44`).rect(x - 6, y, 13, 1, tone[0]).rect(x, y - 6, 1, 13, tone[0]).disc(x, y, 3.2, tone[1]);
            if (done) title(p, String(at + 1), x + 11, y - 9, C.amber[1]);
          }
        }
        if (s.tapped === 5) p.line(...order[4], MARS.x, MARS.y, "#ffd57d", 2);
        p.disc(MARS.x, MARS.y, 19, "#a4525c44");
        ball(p, MARS.x, MARS.y, 15, ["#2c1c2c", "#58323c", "#8e4c46", "#bd7556", "#e0a374"]);
        title(p, "MARS", MARS.x, MARS.y + 22, C.amber[1]);
        title(p, watching ? "WATCH" : s.tapped < 5 ? "YOUR TURN" : "ROUTE SET", 52, 76, watching ? C.teal[1] : C.green[1]);
        pips(p, 90, DECK.y + 31, 5, watching ? Math.max(0, lit + 1) : s.tapped, watching ? C.teal : C.amber);
      },
      pose() {
        Object.assign(s, { t: watchTime + 1, tapped: 3 });
        this.progress = 3 / 5;
      },
    };
  },
};

// ---------- Power bay: flip the five breakers until both rows match ----------

const LEVER_X = (i) => 26 + i * 32;

export const powerBay = {
  id: "power-bay", room: "POWER BAY", station: "BREAKER PANEL", sign: "BREAKER", name: "RESET THE BREAKERS",
  hint: "MAKE BOTH ROWS MATCH", points: 10, tier: "important",
  create(rand) {
    const wanted = Array.from({ length: 5 }, () => rand() < 0.5);
    const now = wanted.map((w) => (rand() < 0.5 ? !w : w));
    // At least three switches start wrong.
    for (let i = 0; now.filter((n, k) => n !== wanted[k]).length < 3; i++) now[i] = !wanted[i];
    const s = { t: 0, now, end: null };
    return {
      state: s,
      wanted,
      result: null,
      progress: now.filter((n, i) => n === wanted[i]).length / 5,
      paint(p) {
        floor(p);
        piece(p, (t) => {
          t.panel(7, 66, 166, 222, "metal");
          for (const y of [86, 128]) t.box(12, y - 14, 156, 30, "steel");
          t.box(12, 160, 156, 120, "dark");
          for (let i = 0; i < 5; i++) t.rect(LEVER_X(i) - 5, 188, 10, 66, C.ink);
          for (const x of [14, 164]) for (const y of [70, 280]) t.dome(x, y, 3, "steel");
        });
        title(p, "WANTED", 90, 77, C.white[1]);
        title(p, "NOW", 90, 119, C.white[1]);
        for (let i = 0; i < 5; i++) {
          text(p, "ON", LEVER_X(i), 178, C.green[1]);
          text(p, "OFF", LEVER_X(i), 266, C.metal[0]);
        }
      },
      update(dt) {
        s.t += dt;
        if (s.end !== null && s.t > s.end) this.result = "done";
      },
      down(x, y) {
        if (s.end !== null || y < 150 || y > 296) return;
        const i = [0, 1, 2, 3, 4].find((k) => Math.abs(x - LEVER_X(k)) <= 15);
        if (i === undefined) return;
        s.now[i] = !s.now[i];
        const right = s.now.filter((n, k) => n === wanted[k]).length;
        this.progress = right / 5;
        if (right === 5) s.end = s.t + 0.6;
      },
      draw(p) {
        const lamp = (x, y, on, tone) => {
          if (on) p.disc(x, y, 11, `${tone[1]}44`);
          p.disc(x, y, 8, C.ink).disc(x, y, 6.5, on ? tone[0] : "#2a2c36");
          p.disc(x - 2, y - 2, 2, on ? tone[1] : C.dark[0]);
        };
        for (let i = 0; i < 5; i++) {
          const x = LEVER_X(i);
          lamp(x, 92, wanted[i], C.amber);
          lamp(x, 134, s.now[i], C.green);
          const ok = s.now[i] === wanted[i];
          p.rect(x - 7, 148, 14, 4, ok ? C.green[0] : C.red[0]).rect(x - 7, 148, 14, 1, ok ? C.green[1] : C.red[1]);
          const y = s.now[i] ? 196 : 246;
          piece(p, (t) => {
            t.tube(x - 3, Math.min(y, 221), 6, Math.abs(y - 221) + 1, "metal");
            t.box(x - 12, y - 10, 24, 20, s.now[i] ? "door" : "steel");
            t.rect(x - 8, y - 2, 16, 2, s.now[i] ? C.door[2] : C.steel[2]);
            t.rect(x - 8, y + 3, 16, 2, s.now[i] ? C.door[2] : C.steel[2]);
            t.dome(x, 221, 4, "dark");
          });
        }
        if (s.end !== null && Math.floor(s.t * 12) % 2) brackets(p, 9, 68, 162, 218, C.green[1], 14);
        const right = s.now.filter((n, k) => n === wanted[k]).length;
        text(p, "ROWS MATCHED", 90, DECK.y + 15, C.ink);
        pips(p, 90, DECK.y + 38, 5, right);
      },
      pose() {
        s.now = wanted.map((w, i) => (i === 1 || i === 3 ? !w : w));
        this.progress = 3 / 5;
      },
    };
  },
};

// ---------- Hydroponics: pump water into the tank and stop in the green band ----------

const TANK = { x: 14, y: 104, w: 92, h: 176 };
const LOW = 0.68;
const HIGH = 0.84;
const MAX = 0.9;
const atLevel = (v) => TANK.y + TANK.h - v * TANK.h;
const HANDLE = { x: 142, top: 112, bottom: 186 };

export const hydroponics = {
  id: "hydroponics", room: "HYDROPONICS", station: "WATER PUMP", sign: "PUMP", name: "PUMP THE WATER",
  hint: "PUMP - PRESS DONE IN GREEN", points: 10, tier: "important",
  create(rand) {
    const s = { t: 0, level: 0.14, handle: HANDLE.top, from: null, splash: 0 };
    const game = {
      state: s,
      result: null,
      progress: 0,
      low: LOW,
      high: HIGH,
      buttons: [{ ...BUTTON, label: "DONE", tone: C.green, press: () => (game.result = s.level >= LOW && s.level <= HIGH ? "done" : "fail") }],
      paint(p) {
        floor(p);
        piece(p, (t) => {
          t.pipe([[106, 264], [142, 264], [142, 214]], "blue", 12);
          t.box(122, 196, 40, 34, "blue");
          t.dome(142, 213, 11, "white");
          t.box(TANK.x - 6, TANK.y - 8, TANK.w + 12, TANK.h + 16, "steel");
          t.rect(TANK.x, TANK.y, TANK.w, TANK.h, "#22303a");
        });
        // The planter on top of the tank.
        piece(p, (t) => t.box(TANK.x - 4, 86, TANK.w + 8, 12, "wood"));
        piece(p, (t) => {
          for (let x = TANK.x + 4; x < TANK.x + TANK.w; x += 11) {
            const h = 6 + Math.floor(rand() * 9);
            t.line(x, 86, x, 86 - h, C.green[2], 2);
            t.dome(x - 4, 86 - h + 3, 5, "green");
            t.dome(x + 3, 86 - h, 5.5, "green");
            if (rand() < 0.45) t.dome(x + 4, 86 - h - 2, 2.4, rand() < 0.5 ? "red" : "amber");
          }
        }, { shadow: false });
      },
      update(dt) {
        s.t += dt;
        s.splash = Math.max(0, s.splash - dt);
        this.progress = clamp(s.level / LOW);
        if (s.level > MAX) this.result = "fail";
      },
      down(x, y) {
        if (x > 108 && y < AREA.y + AREA.h) s.from = y;
      },
      move(x, y) {
        if (s.from === null) return;
        const before = s.handle;
        s.handle = clamp(s.handle + (y - s.from), HANDLE.top, HANDLE.bottom);
        s.from = y;
        const pushed = s.handle - before; // only the stroke down moves water
        if (pushed > 0) {
          s.level += (pushed / (HANDLE.bottom - HANDLE.top)) * 0.1;
          s.splash = 0.25;
        }
      },
      up() {
        s.from = null;
      },
      draw(p) {
        const top = Math.round(atLevel(Math.min(1, s.level)));
        p.rect(TANK.x, atLevel(HIGH), TANK.w, atLevel(LOW) - atLevel(HIGH), "#6d9d5066");
        for (let x = TANK.x; x < TANK.x + TANK.w; x++) {
          const wave = Math.round(Math.sin(x / 7 + s.t * 5) * (s.splash ? 3 : 1));
          const y = top + wave;
          p.rect(x, y, 1, TANK.y + TANK.h - y, "#4d86c8cc").rect(x, y, 1, 2, "#bcd8f3");
          p.rect(x, y + 14, 1, Math.max(0, TANK.y + TANK.h - y - 14), "#2f5f8655");
        }
        for (let i = 0; i < 7; i++) {
          const y = TANK.y + TANK.h - ((s.t * 22 + i * 29) % Math.max(8, TANK.y + TANK.h - top));
          p.rect(TANK.x + 8 + i * 12, y, 2, 2, "#dfe8ffaa");
        }
        for (let x = TANK.x; x < TANK.x + TANK.w; x += 8) {
          p.rect(x, atLevel(HIGH), 4, 1, C.green[1]).rect(x, atLevel(LOW), 4, 1, C.green[1]).rect(x, atLevel(MAX), 5, 2, C.red[1]);
        }
        title(p, "STOP HERE", TANK.x + TANK.w / 2, (atLevel(LOW) + atLevel(HIGH)) / 2, "#ffffff");
        title(p, "MAX", TANK.x + TANK.w - 14, atLevel(MAX) - 7, C.red[1]);
        p.rect(TANK.x + 4, TANK.y + 3, 3, TANK.h - 6, "#ffffff33");
        const h = Math.round(s.handle);
        piece(p, (t) => {
          t.tube(HANDLE.x - 4, h, 8, 202 - h, "metal");
          t.tube(HANDLE.x - 22, h - 6, 44, 12, "door");
        });
        // Up and down arrows beside the handle.
        p.poly([[142, 92], [149, 101], [135, 101]], C.door[0]).poly([[142, 247], [149, 238], [135, 238]], C.door[0]);
        if (s.splash && s.from !== null) stamp(p, puff(4, Math.floor(s.t * 9), ["#bcd8f3", "#ffffff", "#78a5d8", "#46699a"]), 100, 248);
      },
      pose() {
        Object.assign(s, { t: 2, level: 0.74, handle: 150 });
        this.progress = 1;
      },
    };
    return game;
  },
};
