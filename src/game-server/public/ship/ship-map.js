// Ship map logic: walking, rooms, stations and spawn points.
// No DOM access, so the phone, the big screen and the game server can all import it.

const STEP = 2; // world units between collision samples; the thinnest wall is about 2.6
const STATION_RANGE = 30;
const DIRECTIONS = Array.from({ length: 16 }, (_, i) => {
  const a = (i / 16) * Math.PI * 2;
  return [Math.cos(a), Math.sin(a)];
});
const SLIDE_ANGLES = [0, 0.5, -0.5, 1, -1, 1.35, -1.35];

function inPolygon(points, x, y) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i];
    const [xj, yj] = points[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function createShip(data) {
  const radius = data.playerRadius;
  const floors = [...data.rooms, ...data.corridors].map((area) => {
    const xs = area.points.map((p) => p[0]);
    const ys = area.points.map((p) => p[1]);
    return {
      points: area.points,
      left: Math.min(...xs),
      right: Math.max(...xs),
      top: Math.min(...ys),
      bottom: Math.max(...ys),
    };
  });

  // One cell per world unit, filled in on first use: 0 unknown, 1 floor, 2 not floor.
  const { width, height } = data.size;
  const cells = new Uint8Array(width * height);

  function isFloor(x, y) {
    if (x < 0 || y < 0 || x >= width || y >= height) return false;
    const i = Math.floor(y) * width + Math.floor(x);
    if (!cells[i]) {
      const px = Math.floor(x) + 0.5;
      const py = Math.floor(y) + 0.5;
      const floor =
        data.doors.some((d) => px >= d.x && px <= d.x + d.w && py >= d.y && py <= d.y + d.h) ||
        floors.some(
          (f) => px >= f.left && px <= f.right && py >= f.top && py <= f.bottom && inPolygon(f.points, px, py),
        );
      cells[i] = floor ? 1 : 2;
    }
    return cells[i] === 1;
  }

  // An obstacle is a rectangle {x, y, w, h} (top-left corner) or an ellipse {x, y, rx, ry} (centre).
  function hitsObstacle(x, y, r) {
    return data.obstacles.some((o) =>
      o.w === undefined
        ? ((x - o.x) / (o.rx + r)) ** 2 + ((y - o.y) / (o.ry + r)) ** 2 < 1
        : Math.hypot(Math.max(o.x - x, 0, x - o.x - o.w), Math.max(o.y - y, 0, y - o.y - o.h)) < r,
    );
  }

  /** Can a player's circle sit at (x, y) without touching a wall or furniture? */
  function canStand(x, y, r = radius) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || hitsObstacle(x, y, r) || !isFloor(x, y)) return false;
    for (let d = r; d > 0; d -= STEP) {
      if (!DIRECTIONS.every(([cx, cy]) => isFloor(x + cx * d, y + cy * d))) return false;
    }
    return true;
  }

  /** Walk from a position by (dx, dy), sliding along walls. Returns the new position. */
  function move(from, dx, dy) {
    let { x, y } = from;
    const length = Math.hypot(dx, dy);
    if (!length) return { x, y };
    const steps = Math.ceil(length / STEP);
    const sx = dx / steps;
    const sy = dy / steps;
    for (let i = 0; i < steps; i++) {
      const angle = SLIDE_ANGLES.find((a) => {
        const k = Math.cos(a);
        return canStand(
          x + (sx * Math.cos(a) - sy * Math.sin(a)) * k,
          y + (sx * Math.sin(a) + sy * Math.cos(a)) * k,
        );
      });
      if (angle === undefined) break;
      const k = Math.cos(angle);
      const nx = x + (sx * Math.cos(angle) - sy * Math.sin(angle)) * k;
      y += (sx * Math.sin(angle) + sy * Math.cos(angle)) * k;
      x = nx;
    }
    return { x, y };
  }

  /** Server-side check for a `move {x, y}` message: close enough and not through a wall. */
  function isValidMove(from, to, maxDistance) {
    const distance = Math.hypot(to.x - from.x, to.y - from.y);
    if (!(distance <= maxDistance) || !canStand(to.x, to.y)) return false;
    const steps = Math.ceil(distance / STEP);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      // Half radius: two honest positions can cut slightly across a corner.
      if (!canStand(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t, radius / 2)) return false;
    }
    return true;
  }

  /** Id of the room containing (x, y), or null in a corridor or outside. */
  function roomAt(x, y) {
    return data.rooms.find((r) => inPolygon(r.points, x, y))?.id ?? null;
  }

  /** The station close enough to use from (x, y). Never reaches through a wall. */
  function stationAt(x, y) {
    const room = roomAt(x, y);
    return (
      data.stations.find((s) => s.room === room && Math.hypot(s.x - x, s.y - y) <= STATION_RANGE) ?? null
    );
  }

  const spawns = [];
  for (let x = 0; x < width; x += 24) {
    for (let y = 0; y < height; y += 24) {
      if (roomAt(x, y) === data.spawn.room && canStand(x, y, radius + 4)) spawns.push({ x, y });
    }
  }
  const fromCentre = (p) => Math.hypot(p.x - data.spawn.x, p.y - data.spawn.y);
  spawns.sort((a, b) => fromCentre(a) - fromCentre(b));

  /** Starting position for the n-th player. */
  function spawnPoint(n) {
    return { ...spawns[n % spawns.length] };
  }

  /** Map self-check: rooms and stations nobody can walk to from the first spawn point. */
  function unreachable(grid = 4) {
    const start = spawnPoint(0);
    const queue = [[start.x, start.y]];
    const seen = new Set([`${start.x},${start.y}`]);
    const rooms = new Set();
    const stations = new Set();
    while (queue.length) {
      const [x, y] = queue.pop();
      rooms.add(roomAt(x, y));
      const station = stationAt(x, y);
      if (station) stations.add(station.id);
      for (const [nx, ny] of [[x + grid, y], [x - grid, y], [x, y + grid], [x, y - grid]]) {
        const key = `${nx},${ny}`;
        if (seen.has(key)) continue;
        seen.add(key);
        if (canStand(nx, ny)) queue.push([nx, ny]);
      }
    }
    return {
      rooms: data.rooms.filter((r) => !rooms.has(r.id)).map((r) => r.id),
      stations: data.stations.filter((s) => !stations.has(s.id)).map((s) => s.id),
    };
  }

  return { data, canStand, move, isValidMove, roomAt, stationAt, spawnPoint, unreachable };
}
