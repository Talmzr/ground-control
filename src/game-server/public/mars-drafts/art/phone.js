// Pictures of the phone on Mars: the top bar, the walking view and the one context button, in the look of the
// game's phone page (public/play/style.css). 360 x 780.

import { C, TEAM, text } from "../../screen/art.js";
import { LH, LW, at, drawMap, onLander, PLOT_X, padOf } from "./map.js";
import { iceScene, plainScene, ridgeScene } from "./scenes.js";

export const PW = 360;
export const PH = 780;
const VIEW = { y: 74, h: 486 };

const TONES = { orange: ["#ee9234", "#ffc473", "#a5561a"], grey: ["#948e84", "#aea89d", "#6f6a62"], green: C.green };

/** A chunky button with its words on one or two lines. */
function bigButton(ctx, x, y, w, h, lines, tone, down = false) {
  const [base, light, shade] = TONES[tone];
  const fill = (px, py, pw, ph, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(px, py, pw, ph);
  };
  fill(x - 4, y - 4, w + 8, h + 8, C.ink);
  fill(x, y, w, h, base);
  fill(x, y, w, 6, down ? shade : light);
  fill(x, y, 6, h, down ? shade : light);
  fill(x, y + h - 6, w, 6, down ? light : shade);
  fill(x + w - 6, y, 6, h, down ? light : shade);
  lines.forEach((line, i) => {
    const size = line.length > 7 ? 3 : 4;
    text(ctx, line, x + w / 2, y + h / 2 + (i - (lines.length - 1) / 2) * 42, size, "#ffffff");
  });
}

export function phone(ctx, { scene, points, time, button, arrow = null, flash = null }) {
  const team = TEAM[scene.team];
  const fill = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  fill(0, 0, PW, PH, C.ink);

  // The walking view follows the player.
  const me = scene.crew.find((c) => c.self);
  const centre = at(me.x, me.y);
  const zoom = 2;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const ox = clamp(PW / 2 - centre.x * zoom, PW - LW * zoom, 0);
  const oy = clamp(VIEW.y + VIEW.h / 2 - centre.y * zoom, VIEW.y + VIEW.h - LH * zoom, VIEW.y);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, VIEW.y, PW, VIEW.h);
  ctx.clip();
  ctx.translate(Math.round(ox), Math.round(oy));
  ctx.scale(zoom, zoom);
  drawMap(ctx, scene, { arrow });
  ctx.restore();

  // Top bar: team badge, points, time left.
  fill(0, 0, PW, VIEW.y - 4, C.ink);
  fill(0, VIEW.y - 4, PW, 4, team.color);
  fill(8, 10, 90, 50, "#000000");
  fill(11, 13, 84, 44, team.color);
  fill(11, 13, 84, 4, team.light);
  fill(11, 53, 84, 4, team.dark);
  text(ctx, team.name, 53, 35, 3, "#ffffff");
  text(ctx, points, 188, 29, 5, C.amber[1]);
  text(ctx, "POINTS", 188, 58, 1.5, "#ffffff");
  fill(272, 14, 80, 44, "#2a2c35");
  text(ctx, time, 312, 36, 3, "#ffffff");

  // Controls: the joystick and the one button that says what will happen.
  const top = VIEW.y + VIEW.h;
  fill(0, top, PW, PH - top, C.ink);
  fill(0, top, PW, 4, team.color);
  fill(12, top + 20, 158, 184, "#393b42");
  fill(16, top + 24, 150, 176, "#22242e");
  ctx.fillStyle = "#000000";
  ctx.fillRect(63, top + 66, 56, 56);
  fill(67, top + 70, 48, 48, C.hull);
  fill(67, top + 70, 48, 4, C.hullHi);
  text(ctx, "DRAG TO WALK", 91, top + 184, 1.5, "#8e949e", "center", null);
  if (button) bigButton(ctx, 188, top + 24, 156, 176, button.lines, button.tone ?? "orange", button.down);

  if (flash) {
    fill(0, 0, PW, PH, "rgba(138,41,38,0.86)");
    text(ctx, flash.title, PW / 2, PH / 2 - 30, 6, "#ffffff");
    text(ctx, flash.sub, PW / 2, PH / 2 + 40, 3, "#ffffff");
  }
}

/** The player, added to a scene's crew. */
const withMe = (scene, x, y, carry) => ({ ...scene, crew: [...scene.crew, { id: "me", name: "YOU", x, y, carry, self: true }] });
const without = (scene, ...ids) => ({ ...scene, crew: scene.crew.filter((c) => !ids.includes(c.id)) });

/** The eight moments on the phone sheet, each with the word it is showing. */
export function phones() {
  const lander = iceScene();
  lander.modules[3] = { kind: "antenna", state: "lander", ...onLander(3) };
  const place = iceScene();
  const assemble = iceScene();
  const deliver = plainScene({ growing: null, wants: ["ice", "battery"] });
  const food = ridgeScene({ bolts: null });
  food.items = [];
  const busy = plainScene();
  const hit = ridgeScene();
  const habitat = food.modules[0];
  const drill = busy.drills[0];
  return [
    { name: "LIFT", scene: withMe(without(lander, "p3"), 592, 1366), points: 112, time: "1:04", button: { lines: ["LIFT"] }, arrow: onLander(3) },
    { name: "PLACE", scene: withMe(without(place, "p3"), 640, 410, "antenna"), points: 127, time: "0:51", button: { lines: ["PLACE", "+5"] }, arrow: { x: PLOT_X(3), y: 320 } },
    { name: "ASSEMBLE", scene: withMe(without(assemble, "p1"), 430, 430), points: 132, time: "0:47", button: { lines: ["ASSEMBLE", "+10"] }, arrow: assemble.modules[2] },
    { name: "DRILL", scene: withMe(without(iceScene(), "p2"), 735, 232), points: 148, time: "0:39", button: { lines: ["DRILL"], tone: "orange", down: true }, arrow: { x: 742, y: 150 } },
    { name: "DELIVER", scene: withMe(deliver, 470, 428, "ice"), points: 171, time: "0:33", button: { lines: ["DELIVER", "+5"] }, arrow: deliver.modules[2] },
    { name: "DELIVER FOOD", scene: withMe(without(food, "p12"), habitat.x + 40, habitat.y + 100, "food"), points: 196, time: "0:21", button: { lines: ["DELIVER", "FOOD", "+15"] }, arrow: habitat },
    { name: "BUSY", scene: withMe(without(busy, "p6"), drill.x + 112, drill.y - 40), points: 204, time: "0:17", button: { lines: ["BUSY"], tone: "grey" }, arrow: busy.modules[4] },
    { name: "SABOTAGE", scene: withMe(hit, padOf(hit.modules[1]).x + 20, 1010), points: 188, time: "0:26", button: { lines: ["ASSEMBLE", "+10"] }, flash: { title: "SABOTAGE!", sub: "LOOSE BOLTS" } },
  ];
}
