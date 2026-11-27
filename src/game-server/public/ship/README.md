# Ship map (stage 2)

The ship from the team's blueprint, ready to build stage 2 on.

## Run it

From the repository root:

```bash
python -m http.server 8000 --bind 127.0.0.1 --directory src/game-server/public
```

Open <http://localhost:8000/ship/>. Walk with the arrow keys, WASD, or by dragging. `V` switches between the whole ship (big screen) and the follow camera (phone). `G` shows doorways, stations and coordinates.

## Files

| File | What it holds |
|--|--|
| `ship-map.json` | The map. Edit this to change the ship |
| `ship-map.js` | Walking, collisions, rooms, stations, spawn points. No DOM |
| `ship-render.js` | Canvas drawing in the blueprint style, plus the player figure |
| `index.html` | Walk-around demo |

## Coordinates

World units, origin top-left, 1600 x 960 (the blueprint artboard). `move {x, y}` in [PLAN.md](../../../../docs/PLAN.md) section 5 should use these units. The player's position is the point at its feet, with a collision radius of 5 (`playerRadius`, which also sizes the figure). The demo walks at 120 units per second.

## Rooms and stations

Use the room id in `fault {faultId, room}`. Each room has one station, `<room id>-station`, where a fault is fixed. Station names and positions are placeholders.

`port-thruster`, `starboard-thruster`, `sick-bay`, `fusion-core`, `watch-room`, `power-bay`, `signal-deck`, `hydroponics`, `cargo-hold`, `commons` (spawn), `lookout`, `chart-room`, `bridge`

## Using it

```js
import { createShip } from "./ship-map.js";
const ship = createShip(mapData); // parsed ship-map.json

ship.spawnPoint(playerIndex);            // { x, y }
ship.move(position, dx, dy);             // new { x, y }, slides along walls
ship.roomAt(x, y);                       // room id, or null in a corridor
ship.stationAt(x, y);                    // station within reach, or null
ship.isValidMove(from, to, maxDistance); // server check on a phone's move
```

The files are ES modules. A Node game server needs `"type": "module"` in its `package.json`.

After editing the map, open the demo and run `ship.unreachable()` in the browser console. Both lists should be empty.

## Differences from the blueprint

- Walls are opened where a corridor meets a room, so players can see the way through.
- Rooms have new names. The shapes and positions are the blueprint's.
- One doorway was added between Signal Deck and Hydroponics (`addedToBlueprint` in the JSON). As drawn, that room had no entrance.
- The corridor below the Commons leads nowhere, as drawn.
- The mock-up's footer caption is left out.

## Source

Converted from the team's design-tool export, whose caption reads "traced from image". **Open item:** record what that image was. The handout asks us to cite what we did not make, and [PLAN.md](../../../../docs/PLAN.md) section 8 says maps are our own.
