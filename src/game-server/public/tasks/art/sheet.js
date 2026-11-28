// Contact sheets for docs/design/ship-tasks/: eight phone screens' worth per sheet, 4 across.

import { C, Pix } from "../../ship/art/pixels.js";
import { createShipArt } from "../../ship/art/renderer.js";
import { TASKS, createRunner } from "./index.js";
import { H, TIERS, W, text, title } from "./screen.js";

const GAP = 12;

/** A still of one task part-way through. */
export function posed(task) {
  const runner = createRunner(task);
  runner.game.pose();
  return runner.render().picture.canvas();
}

/** The key to the tiers, in the same frame as a screen. */
function legend() {
  const p = new Pix(W, H);
  p.rect(0, 0, W, H, "#161926").rect(0, 0, W, 2, C.frameHi);
  title(p, "SHIP TASKS", W / 2, 26, "#ffffff", 3);
  title(p, "13 ROOMS - 13 TASKS", W / 2, 48, C.amber[1]);
  let y = 72;
  for (const [key, tier] of Object.entries(TIERS)) {
    const [base, light, shade] = tier.tones;
    p.rect(10, y - 2, W - 20, 13, base).rect(10, y - 2, W - 20, 2, light).rect(10, y + 9, W - 20, 2, shade);
    title(p, tier.name, W / 2, y + 5);
    y += 20;
    for (const task of TASKS.filter((t) => t.tier === key)) {
      text(p, task.room, W / 2, y, "#d9d4ca");
      y += 11;
    }
    y += 7;
  }
  return p.canvas();
}

/** The ship, with each task's points at its station. */
async function shipMap() {
  const data = await (await fetch(new URL("../../ship/ship-map.json", import.meta.url))).json();
  const canvas = document.createElement("canvas");
  canvas.width = W * 4 + GAP * 2; // two slots and the gap between them
  canvas.height = H * 2;
  const ctx = canvas.getContext("2d");
  // The part of the map with the ship on it, fitted to the width.
  const view = { x: 70, y: -5, w: 1555, h: 900 };
  const scale = canvas.width / view.w;
  const left = -view.x * scale;
  const top = (canvas.height - view.h * scale) / 2 - view.y * scale;
  ctx.fillStyle = "#090a11";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, left, top);
  createShipArt(data).draw(ctx, { scale, time: 1, names: true });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  for (const task of TASKS) {
    // The gun console is new: the alcove at the bottom of Commons, by the hull guns.
    const at = task.id === "commons" ? { x: 1078, y: 600 } : data.stations.find((s) => s.room === task.id);
    const chip = new Pix(25, 13);
    const [base, light, shade] = TIERS[task.tier].tones;
    chip.rect(1, 1, 23, 11, base).rect(1, 1, 23, 2, light).rect(1, 10, 23, 2, shade).outline(C.ink);
    title(chip, task.tier === "gunnery" ? "+2" : String(task.points), 12.5, 6.5);
    ctx.drawImage(chip.canvas(), Math.round(at.x * scale + left - 25), Math.round(at.y * scale + top - 13), 50, 26);
  }
  return canvas;
}

export async function sheet(number) {
  // Sheet 1: seven tasks and the key. Sheet 2: six tasks and the ship, which is two slots wide.
  const cards = number === 2 ? [...TASKS.slice(7).map(posed), await shipMap()] : [...TASKS.slice(0, 7).map(posed), legend()];
  const view = document.createElement("canvas");
  view.width = 4 * W * 2 + 5 * GAP * 2;
  view.height = 2 * H * 2 + 3 * GAP * 2;
  const g = view.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.fillStyle = "#0b0d15";
  g.fillRect(0, 0, view.width, view.height);
  cards.forEach((card, i) => {
    const x = GAP * 2 + (i % 4) * (W * 2 + GAP * 2);
    const y = GAP * 2 + Math.floor(i / 4) * (H * 2 + GAP * 2);
    const wide = card.width > W * 2 ? card.width : W * 2;
    g.fillStyle = C.frameHi;
    g.fillRect(x - 4, y - 4, wide + 8, H * 2 + 8);
    g.fillStyle = C.ink;
    g.fillRect(x - 2, y - 2, wide + 4, H * 2 + 4);
    g.drawImage(card, x, y, wide, H * 2);
  });
  return view;
}
