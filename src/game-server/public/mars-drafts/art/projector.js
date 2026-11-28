// Pictures of the big screen on Mars: three lanes of 640 x 970 under a strip, in the look of the voyage lane
// (public/screen/lanes.js): the team's points largest, rank and time left, a feed of what was just done.

import { C, TEAM, panel, text } from "../../screen/art.js";
import { LH, LW, at, drawMap } from "./map.js";
import { iceScene, plainScene, ridgeScene } from "./scenes.js";

export function lane(ctx, { scene, points, rank, time, feed = [], pop = null, banner = null }) {
  const team = TEAM[scene.team];
  const fill = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  drawMap(ctx, scene, { labelSize: 2 });
  fill(0, 0, LW, 56, team.dark);
  fill(0, 0, LW, 48, team.color);
  text(ctx, `${team.name} TEAM`, 18, 24, 4, "#ffffff", "left");
  text(ctx, "MARS BASE", LW - 18, 24, 4, "#ffffff", "right");

  // The score sits top centre, clear of the ice, the plots and the lander.
  panel(ctx, 194, 62, 226, 86, "#15141bdd");
  text(ctx, points, 307, 90, 7, C.amber[1]);
  text(ctx, rank, 208, 129, 3, "#ffffff", "left");
  text(ctx, "POINTS", 307, 129, 2, "#ffffff");
  text(ctx, time, 406, 129, 3, "#ffffff", "right");

  // The latest deliveries and builds, newest first.
  feed.forEach((line, i) => {
    ctx.globalAlpha = Math.max(0.35, 1 - i * 0.28);
    text(ctx, line, LW - 22, LH - 112 + i * 36, 3, "#ffffff", "right");
    ctx.globalAlpha = 1;
  });
  if (pop) {
    const s = at(pop.x, pop.y);
    text(ctx, pop.text, s.x, s.y - 58, 6, C.amber[1]);
  }
  if (banner) {
    panel(ctx, 130, 420, 380, 70, C.red[0]);
    text(ctx, banner, 320, 456, 6, "#ffffff");
  }
}

export function lanes() {
  const ice = iceScene({ devil: { x: 180, y: 1010 } });
  const plain = plainScene();
  const ridge = ridgeScene();
  return [
    { scene: ice, points: 132, rank: "3RD", time: "0:47", feed: ["+5 MIA", "+10 ZOE", "+2 LEO"] },
    { scene: plain, points: 214, rank: "1ST", time: "0:33", feed: ["+15 ANA", "+5 BEN", "+5 IVY"], pop: { x: plain.modules[0].x, y: plain.modules[0].y, text: "+15" } },
    { scene: ridge, points: 188, rank: "2ND", time: "0:26", feed: ["+10 TOM", "+2 EVA", "+5 KIM"], banner: "SABOTAGE!" },
  ];
}

/** The whole 1920 x 1080 picture. */
export function projector(ctx) {
  ctx.fillStyle = C.ink;
  ctx.fillRect(0, 0, 1920, 1080);
  ctx.fillStyle = "#2a2c35";
  ctx.fillRect(0, 98, 1920, 6);
  text(ctx, "MARS BASE - BRING IT TO LIFE", 960, 52, 6, "#ffffff");
  text(ctx, "ICE - WATER - FOOD - HOME", 40, 52, 3, C.amber[1], "left");
  panel(ctx, 1700, 18, 190, 66, "#2a2c35");
  text(ctx, "0:33", 1795, 52, 6, "#ffffff");
  lanes().forEach((info, i) => {
    ctx.save();
    ctx.translate(i * LW, 1080 - LH);
    ctx.beginPath();
    ctx.rect(0, 0, LW, LH);
    ctx.clip();
    lane(ctx, info);
    ctx.restore();
  });
  ctx.fillStyle = C.ink;
  ctx.fillRect(LW - 3, 1080 - LH, 6, LH);
  ctx.fillRect(LW * 2 - 3, 1080 - LH, 6, LH);
}
