# Ship design V1

Our ship drawn with an FTL-inspired look: layered hull plates, tiled floors, sliding orange doors, furniture in all 13 rooms, small crew and a fault alarm.

**Status:** saved as version 1. The game's current ship in [`../ship/`](../ship/) uses a newer floor plan, and this design is not applied to it yet.

## Run it

From the repository root:

```bash
python -m http.server 8000 --bind 127.0.0.1 --directory src/game-server/public
```

Open <http://localhost:8000/ship-design-v1/>. Walk with the arrow keys, WASD, or by dragging. `V` switches between the player's view and the fully lit big screen, `F` toggles the sample alarm, `N` shows or hides room names.

## What a player sees

- A following camera (`VIEW` in `index.html`) and a fixed circle of light (`VISION`), sized like the view in Among Us.
- The light does not flicker, cast shadows or change colour.
- A room is black unless the player is standing in it. Crew outside the circle or in another room are not drawn.

Hiding happens on the player's screen only. A game server should also avoid sending positions a player cannot see, if that matters for the game.

Pictures are in [docs/design/ship-design-v1](../../../../docs/design/ship-design-v1/).

## Files

| File | What it holds |
|--|--|
| `ship-map.json` | The floor plan this design is drawn on, with every piece of furniture listed under `obstacles` |
| `index.html` | Walk-around demo |
| `art/renderer.js` | `createShipArt(map).draw(ctx, state)`: doors, flames, lamps, alarms and crew over the still layers. Pass `viewer` for a player's lit view |
| `art/light.js` | The circle of light and hidden rooms |
| `art/furniture.js` | Each room's equipment, placed in world units |
| `art/kit.js` | Furniture building blocks; reports pieces that cover a door, station, label or wall |
| `art/hull.js`, `art/interior.js`, `art/space.js` | Hull, floors and walls, background |
| `art/crew.js` | Crew sprites, with an optional face image |
| `art/pixels.js` | Pixel drawing, pixel font and colours |

Walking and collision come from [`../ship/ship-map.js`](../ship/ship-map.js). Obstacles are rectangles `{x, y, w, h}` or ellipses `{x, y, rx, ry}`.

## Moving it to another floor plan

The hull plates, windows, engine nozzles, room symbols and furniture are placed by coordinates, so a different floor plan needs them placed again. The drawing tools, floors, walls, doors, crew and alarms read the map or are independent of it.

After moving furniture, replace the furniture entries under `obstacles` (keep the five tables) with the output of `JSON.stringify(art.footprints)` in the browser console. Then reload and run `art.problems` and `ship.unreachable()`. All lists should be empty.

## Sources

- **Floor plan:** the first draft (commit `e98afcb`), which was traced from a reference image. Record that image and cite it, or move the design to our own floor plan, before submission.
- **Style:** inspired by FTL: Faster Than Light by Subset Games ([reference board](../../../../docs/design/ftl-references.html)). All art here is drawn by our code; no FTL images or files are included.
