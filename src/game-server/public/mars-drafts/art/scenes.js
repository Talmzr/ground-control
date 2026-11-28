// Made-up moments of three teams on Mars, one for each landing site, used by the phone and projector art.

import { PLOT_X, onLander, padOf } from "./map.js";

const placed = (kind, plot, state, y = 320) => ({ kind, state, x: PLOT_X(plot), y });
const waiting = (kind, i) => ({ kind, state: "lander", ...onLander(i) });
const mate = (id, name, x, y, extra = {}) => ({ id, name, x, y, ...extra });

/** Ice crater: four modules, two drills beside the plots. */
export function iceScene(change = {}) {
  const modules = [placed("habitat", 0, "running"), placed("solar", 1, "running"), placed("greenhouse", 2, "placed"), { kind: "antenna", state: "carried", x: 0, y: 0 }];
  const pad = padOf(modules[1]);
  return {
    team: "red", site: "ice", modules, plots: [0, 1, 2, 3], drills: [{ x: 742, y: 150 }, { x: 893, y: 218 }],
    items: [{ kind: "battery", x: pad.x, y: pad.y }],
    crew: [mate("p1", "ZOE", 470, 450), mate("p2", "LEO", 742, 232), mate("p3", "MIA", 560, 860, { carry: "antenna", moving: true }), mate("p4", "SAM", 270, 560, { carry: "battery" })],
    devil: { x: 180, y: 1000 },
    ...change,
  };
}

/** Flat plain: the ice is far away; the greenhouse is growing. */
export function plainScene(change = {}) {
  const modules = [placed("habitat", 0, "running"), placed("solar", 1, "running"), placed("greenhouse", 2, "running"), placed("antenna", 3, "running"), placed("garage", 4, "placed")];
  const pad = padOf(modules[1]);
  return {
    team: "blue", site: "plain", modules, plots: [0, 1, 2, 3, 4], drills: [{ x: 262, y: 1530 }],
    items: [{ kind: "battery", x: pad.x - 14, y: pad.y }, { kind: "battery", x: pad.x + 16, y: pad.y + 6 }],
    flow: ["solar", "greenhouse", "antenna"], growing: 0.62,
    crew: [mate("p5", "ANA", 262, 1450), mate("p6", "BEN", 340, 1010, { carry: "ice", moving: true }), mate("p7", "IVY", 760, 470), mate("p8", "MAX", 190, 460)],
    devil: { x: 780, y: 1180 },
    ...change,
  };
}

/** Ridge: plots near the lander; a mole has just loosened the solar panel's bolts. */
export function ridgeScene(change = {}) {
  const modules = [placed("habitat", 0, "running", 900), placed("solar", 1, "placed", 900), placed("greenhouse", 2, "running", 900), waiting("antenna", 3), { kind: "garage", state: "carried", x: 0, y: 0 }];
  const pad = padOf(modules[2]);
  return {
    team: "green", site: "ridge", modules, plots: [0, 1, 2, 3, 4], drills: [{ x: 760, y: 160 }],
    items: [{ kind: "food", x: pad.x, y: pad.y }], bolts: "solar", wants: ["ice"],
    crew: [mate("p9", "MAX", 320, 1050), mate("p10", "EVA", 700, 330, { carry: "ice", moving: true }), mate("p11", "TOM", 520, 1130, { carry: "garage" }), mate("p12", "KIM", 150, 1030)],
    devil: { x: 190, y: 420 },
    ...change,
  };
}
