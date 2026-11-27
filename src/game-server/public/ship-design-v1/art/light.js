// What one player can see: a fixed circle of light around them. Nothing about it
// flickers, casts shadows or changes colour. A room the player is not standing in
// stays black.

const DARK = "5,6,11";
const UNSEEN = 0.955; // darkness outside the circle
const FULL = 0.72; // share of the radius that is fully lit before the soft edge

export function createLighting(data) {
  const inside = (points, x, y) => {
    let result = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [xi, yi] = points[i];
      const [xj, yj] = points[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) result = !result;
    }
    return result;
  };

  /** Index of the room containing (x, y), or -1 in a corridor. */
  const roomAt = (x, y) => data.rooms.findIndex((room) => inside(room.points, x, y));

  /** Is `target` in the viewer's sight? Used to hide other crew. */
  function canSee(viewer, target, radius) {
    const there = roomAt(target.x, target.y);
    if (there >= 0 && there !== roomAt(viewer.x, viewer.y)) return false;
    return Math.hypot(target.x - viewer.x, target.y - viewer.y) <= radius;
  }

  const outline = (ctx, points) => {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  };

  /**
   * Darken a finished drawing down to what the viewer can see. `redrawDoors` paints the
   * doors again, so that those in sight stay whole beside a hidden room.
   */
  function shade(ctx, { viewer, radius, redrawDoors }) {
    const here = roomAt(viewer.x, viewer.y);
    const { x, y } = viewer;

    const edge = ctx.createRadialGradient(x, y, radius * FULL, x, y, radius);
    edge.addColorStop(0, `rgba(${DARK},0)`);
    edge.addColorStop(1, `rgba(${DARK},${UNSEEN})`);
    ctx.fillStyle = edge;
    ctx.fillRect(x - 4000, y - 4000, 8000, 8000);

    // Rooms the viewer is not in go black.
    ctx.fillStyle = `rgb(${DARK})`;
    data.rooms.forEach((room, i) => {
      if (i === here) return;
      outline(ctx, room.points);
      ctx.fill();
    });

    // Doors of the viewer's room, or of the corridors when standing in one.
    const mine = (id) => (here >= 0 ? id === data.rooms[here].id : data.corridors.some((c) => c.id === id));
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, radius * 0.9, 0, Math.PI * 2);
    ctx.clip();
    redrawDoors((door) => door.between.some(mine));
    ctx.restore();
  }

  return { shade, canSee };
}
