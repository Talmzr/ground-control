// The gun console: the shooting from the old Flight stage, unchanged, as one task. Rocks spawn every 1.2 s and
// fall the lane in 4 s; drag (or tilt) to aim, FIRE hits the nearest rock within 0.09 of the crosshair, at most
// four shots a second (the numbers in game.js). One turn lasts 10 s: +2 per hit, -5 per rock that gets through.

import { C } from "../../ship/art/pixels.js";
import { flame, rock, space, stamp, stars } from "../../stage-drafts/art/draft-kit.js";
import { blast, spark } from "../../stage-drafts/art/flight.js";
import { PLASMA, rocket } from "../../stage-drafts/art/rocket.js";
import { AREA, clamp, piece, text, title } from "./screen.js";

const EVERY = 1.2;
const FALL = 4;
const HIT = 0.09;
const TURN = 10;
const LH = AREA.h - 30; // y = 0 is the top of the lane, 1 is the ship
const SELF = "#ffe14d";
const sx = (x) => AREA.x + x * AREA.w;
const sy = (y) => AREA.y + y * LH;

export const gunConsole = {
  id: "commons", room: "COMMONS", station: "GUN CONSOLE", sign: "GUNS", name: "SHOOT THE ASTEROIDS",
  hint: "DRAG TO AIM - TAP FIRE", points: 2, tier: "gunnery",
  /** `link` (in the game) = { rocks(), points(), aim({x, y}), fire() }: the server owns the rocks and the score, and
   *  the turn ends when the server says so. Without it the screen plays on its own, as on /tasks/. */
  create(rand, link = null) {
    const s = { t: 0, next: 0.1, rocks: [], aim: { x: 0.5, y: 0.5 }, hits: 0, misses: 0, hull: 100, fired: -1, shot: null, blasts: [], shake: 0, from: null, finger: 0, base: null, steer: [0, 0], id: 0 };
    const rocks = [9, 10, 11].map((r, i) => rock(r, 3 + i * 4));
    const ship = rocket("red", 46);
    const spawn = (x, y) => s.rocks.push({ id: s.id++, x, y });
    const fire = () => {
      if (s.t - s.fired < 0.25) return;
      s.fired = s.t;
      if (link) {
        link.fire();
        s.shot = { x: sx(s.aim.x), y: sy(s.aim.y), t: 0 };
        return;
      }
      const near = s.rocks
        .map((a) => ({ a, d: Math.hypot(a.x - s.aim.x, a.y - s.aim.y) }))
        .filter((h) => h.d <= HIT)
        .sort((a, b) => a.d - b.d)[0];
      const to = near ? near.a : s.aim;
      s.shot = { x: sx(to.x), y: sy(to.y), t: 0 };
      if (!near) return;
      s.rocks = s.rocks.filter((a) => a !== near.a);
      s.hits++;
      s.blasts.push({ x: sx(near.a.x), y: sy(near.a.y), t: 0 });
    };
    const centre = () => (s.base = null);
    return {
      state: s,
      result: null,
      award: null,
      progress: 0,
      buttons: [
        { x: 14, y: 307, w: 108, h: 44, label: "FIRE", press: fire, scale: 3 },
        { x: 130, y: 307, w: 38, h: 44, label: "CENTRE", tone: C.steel, press: centre, scale: 1 },
      ],
      paint(p) {
        space(p, AREA.x, AREA.y, AREA.w, AREA.h, { seed: 23 });
        stars(p, AREA.x, AREA.y, AREA.w, AREA.h, 90, 14);
      },
      update(dt) {
        s.t += dt;
        if (link) {
          // Server mode: rocks and points come from the game; the turn ends on the server's taskEnd.
          s.rocks = link.rocks().map((a) => ({ id: Number(String(a.id).replace(/\D/g, "")) || 0, x: a.x, y: a.y }));
          if (s.shot) s.shot.t += dt;
          s.aim = { x: clamp(s.aim.x + s.steer[0] * dt * 0.8), y: clamp(s.aim.y + s.steer[1] * dt * 0.8) };
          link.aim(s.aim);
          this.award = `+${link.points()}`;
          this.progress = Math.min(1, s.t / TURN);
          return;
        }
        s.next -= dt;
        s.shake = Math.max(0, s.shake - dt);
        if (s.next <= 0 && s.t < TURN - 1.5) {
          s.next = EVERY;
          spawn(0.1 + rand() * 0.8, 0);
        }
        for (const a of s.rocks) a.y += dt / FALL;
        for (const a of s.rocks.filter((a) => a.y >= 1)) {
          s.misses++;
          s.hull = Math.max(20, s.hull - 8);
          s.shake = 0.35;
          s.blasts.push({ x: sx(a.x), y: sy(1), t: 0 });
        }
        s.rocks = s.rocks.filter((a) => a.y < 1);
        if (s.shot) s.shot.t += dt;
        for (const b of s.blasts) b.t += dt;
        s.blasts = s.blasts.filter((b) => b.t < 0.44);
        s.aim = { x: clamp(s.aim.x + s.steer[0] * dt * 0.8), y: clamp(s.aim.y + s.steer[1] * dt * 0.8) };
        const points = s.hits * 2 - s.misses * 5;
        this.award = points < 0 ? String(points) : `+${points}`;
        this.progress = s.t / TURN;
        if (s.t >= TURN) this.result = "done";
      },
      down(x, y) {
        if (y < AREA.y + AREA.h) s.from = { x, y };
      },
      move(x, y) {
        if (!s.from) return;
        s.aim = { x: clamp(s.aim.x + ((x - s.from.x) / AREA.w) * 1.3), y: clamp(s.aim.y + ((y - s.from.y) / LH) * 1.3) };
        s.from = { x, y };
        s.finger = s.t + 1; // the finger wins over tilt for a second
      },
      up() {
        s.from = null;
      },
      tilt(gamma, beta) {
        if (s.t < s.finger) return;
        s.base ??= beta;
        s.aim = { x: clamp(0.5 + gamma / 35), y: clamp(0.5 + (beta - s.base) / 30) };
      },
      keys(held) {
        s.steer = [
          (held.has("ArrowRight") ? 1 : 0) - (held.has("ArrowLeft") ? 1 : 0),
          (held.has("ArrowDown") ? 1 : 0) - (held.has("ArrowUp") ? 1 : 0),
        ];
        if (held.has(" ")) fire();
      },
      draw(p) {
        const was = p.clip;
        p.clip = (x, y) => x >= AREA.x && x < AREA.x + AREA.w && y >= AREA.y && y < AREA.y + AREA.h;
        const jolt = s.shake ? Math.round(Math.sin(s.shake * 70) * 3) : 0;
        for (const a of s.rocks) {
          const art = rocks[a.id % 3];
          const x = Math.round(sx(a.x));
          const y = Math.round(sy(a.y));
          for (const dx of [-3, 2, 6]) p.rect(x + dx, y - art.height, 1, art.height - 6, "#e6c4a044");
          // A dashed line to where it will hit the hull.
          for (let yy = y + 14; yy < sy(1) - 4; yy += 7) p.rect(x, yy, 1, 3, "#ee7b6866");
          stamp(p, art, x - art.width / 2, y - art.height / 2);
        }
        const shipX = 90 + jolt;
        const nose = sy(1) - 14;
        stamp(p, flame(12, 14, Math.floor(s.t * 20) + 1, PLASMA), shipX - 6, sy(1) + 22);
        stamp(p, ship, shipX - ship.width / 2, nose);
        if (s.shot && s.shot.t < 0.14) {
          p.line(shipX, nose + 2, s.shot.x, s.shot.y, "#c6443c88", 5).line(shipX, nose + 2, s.shot.x, s.shot.y, "#ee7b68", 3).line(shipX, nose + 2, s.shot.x, s.shot.y, "#ffffff", 1);
        }
        for (const b of s.blasts) {
          const art = blast(Math.min(3, Math.floor(b.t / 0.11)));
          stamp(p, art, b.x - art.width / 2, b.y - art.height / 2);
        }
        if (s.shake) stamp(p, spark(Math.floor(s.t * 12)), shipX + 4, nose + 16);
        // The crosshair, the size of the hit radius.
        const x = Math.round(sx(s.aim.x));
        const y = Math.round(sy(s.aim.y));
        const rx = HIT * AREA.w;
        const ry = HIT * LH;
        for (let i = 0; i < 64; i++) if (i % 4 < 2) p.rect(x + Math.cos((i / 64) * Math.PI * 2) * rx, y + Math.sin((i / 64) * Math.PI * 2) * ry, 2, 2, SELF);
        for (const [dx, dy, w, h] of [[-rx - 5, -1, 9, 2], [rx - 3, -1, 9, 2], [-1, -ry - 5, 2, 9], [-1, ry - 3, 2, 9], [-1, -1, 2, 2]]) p.rect(x + dx, y + dy, w, h, SELF);
        p.clip = was;

        const bar = (bx, part, color, name) => {
          p.rect(bx - 1, AREA.y + 3, 82, 13, C.ink).rect(bx, AREA.y + 4, 80, 11, "#22242e").rect(bx, AREA.y + 4, Math.round(80 * clamp(part)), 11, color);
          title(p, name, bx + 40, AREA.y + 10);
        };
        bar(AREA.x + 4, s.hull / 100, s.hull > 50 ? C.green[0] : C.red[0], "HULL");
        bar(AREA.x + 88, 1 - s.t / TURN, C.blue[0], "TIME");
        title(p, `HITS ${s.hits}`, AREA.x + 24, AREA.y + 24, C.amber[1]);
        // The two hull guns; this seat has the port one.
        for (const [gx, mine] of [[AREA.x + 10, true], [AREA.x + AREA.w - 18, false]]) {
          piece(p, (t) => {
            t.tube(gx + 2, 262, 4, 18, "dark");
            t.box(gx - 2, 276, 12, 16, mine ? "door" : "steel");
          });
        }
        text(p, "PORT GUN", AREA.x + 48, 288, SELF);
      },
      pose() {
        Object.assign(s, { t: 4.2, hits: 2, rocks: [{ id: 0, x: 0.3, y: 0.55 }, { id: 1, x: 0.74, y: 0.34 }, { id: 2, x: 0.52, y: 0.12 }], aim: { x: 0.31, y: 0.56 }, id: 3 });
        s.blasts = [{ x: sx(0.62), y: sy(0.7), t: 0.15 }];
        this.progress = s.t / TURN;
      },
    };
  },
};
