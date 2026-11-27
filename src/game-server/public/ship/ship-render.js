// Canvas drawing in the blueprint style. All coordinates are world units.

export const STYLE = {
  space: "#10477a",
  grid: "rgba(255,255,255,0.07)",
  gridSize: 20,
  room: "#17568e",
  corridor: "#1c5c95",
  wall: "#ffffff",
  hull: "#a9cdee",
  font: "15px monospace",
};

function trace(ctx, points) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

function shape(ctx, points, { fill, stroke, width, dash = [] }) {
  trace(ctx, points);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.lineJoin = "round";
  ctx.setLineDash(dash);
  ctx.stroke();
  ctx.setLineDash([]);
}

/** Blue backdrop and grid covering the visible rectangle of the world. */
export function drawBackground(ctx, { left, top, width, height }) {
  const g = STYLE.gridSize;
  ctx.fillStyle = STYLE.space;
  ctx.fillRect(left, top, width, height);
  ctx.fillStyle = STYLE.grid;
  for (let x = Math.floor(left / g) * g; x < left + width; x += g) ctx.fillRect(x, top, 1, height);
  for (let y = Math.floor(top / g) * g; y < top + height; y += g) ctx.fillRect(left, y, width, 1);
}

export function drawShip(ctx, data) {
  for (const points of data.hull) shape(ctx, points, { stroke: STYLE.hull, width: 2 });
  for (const points of data.thrusters) shape(ctx, points, { stroke: STYLE.hull, width: 1.5, dash: [6, 4] });
  for (const c of data.corridors) shape(ctx, c.points, { fill: STYLE.corridor, stroke: STYLE.wall, width: 2 });
  for (const r of data.rooms) shape(ctx, r.points, { fill: STYLE.room, stroke: STYLE.wall, width: 4 });

  // Doorways: paint over the wall so the openings are visible.
  ctx.fillStyle = STYLE.corridor;
  for (const d of data.doors) ctx.fillRect(d.x + 2, d.y + 2, d.w - 4, d.h - 4);

  ctx.strokeStyle = STYLE.hull;
  ctx.lineWidth = 2;
  for (const o of data.obstacles) {
    ctx.beginPath();
    ctx.ellipse(o.x, o.y, o.rx - 1, o.ry - 1, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = STYLE.wall;
  ctx.font = STYLE.font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const r of data.rooms) {
    // Long names go on two lines so they stay inside the room.
    const lines = r.name.length > 12 ? r.name.split(" ") : [r.name];
    lines.forEach((line, i) => ctx.fillText(line, r.label.x, r.label.y + (i - (lines.length - 1) / 2) * 17));
  }
}

/** Overlay for building: doorways in yellow, stations in orange. */
export function drawDebug(ctx, data) {
  ctx.lineWidth = 1;
  ctx.strokeStyle = "#ffe066";
  for (const d of data.doors) ctx.strokeRect(d.x, d.y, d.w, d.h);
  ctx.fillStyle = "#ff9f43";
  ctx.font = "9px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  for (const s of data.stations) {
    ctx.fillRect(s.x - 4, s.y - 4, 8, 8);
    ctx.fillText(s.name, s.x, s.y - 6);
  }
}

/**
 * A crew member: team-coloured suit with the player's face (an image) in the helmet.
 * (x, y) is the feet. `radius` is the collision radius; the figure is sized to match.
 */
export function drawPlayer(ctx, { x, y, color, name = "", face = null }, radius) {
  const size = radius / 11; // the figure below is drawn 22 units wide
  const headY = -14;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);

  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath();
  ctx.ellipse(0, 7, 10, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(-8, -6, 16, 14, 5);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, headY, 11, 0, Math.PI * 2);
  ctx.fillStyle = "#f4d3b0";
  ctx.fill();
  ctx.clip();
  if (face) {
    ctx.drawImage(face, -11, headY - 11, 22, 22);
  } else {
    // Default face for players who skip the selfie.
    ctx.fillStyle = "#1b2a3a";
    ctx.fillRect(-5, headY - 3, 3, 3);
    ctx.fillRect(2, headY - 3, 3, 3);
    ctx.fillRect(-4, headY + 4, 8, 2);
  }
  ctx.restore();

  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, headY, 11, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  if (name) {
    ctx.fillStyle = "#ffffff";
    ctx.font = "7px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(name, x, y + (headY - 13) * size);
  }
}
