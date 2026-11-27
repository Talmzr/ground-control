# Ship map (stage 2)

Our own ship, ready to build the Flight stage on: a rocket standing on its tail, nose up, with decks on both sides of a central spine and the Commons in the middle.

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

World units, origin top-left, 960 x 1680 (tall, so two ships fit side by side on the big screen and one fills a phone). `move {x, y}` in [PLAN.md](../../../../docs/PLAN.md) section 5 should use these units. The player's position is the point at its feet, with a collision radius of 5 (`playerRadius`, which also sizes the figure). The demo walks at 120 units per second.

## Rooms and stations

Use the room id in `fault {faultId, room}`. Each room has one station, `<room id>-station`, where a fault is fixed. Station names and positions are placeholders.

Nose to tail: `bridge`, `lookout`, `chart-room`, `sick-bay`, `hydroponics`, `commons` (spawn), `cargo-hold`, `watch-room`, `power-bay`, `signal-deck`, `fusion-core`, `port-thruster`, `starboard-thruster`. These are the same 13 room ids, names and station names as the first draft; only the floor plan changed.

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

## Layout and source

The layout is our own design (27 Nov 2026) and replaces the first draft, which was traced from a reference image. It is generated, not drawn: left and right sides mirror each other, every side room has a door to the spine, and side doors between decks make loops so the spine is not the only way through.

Checks run on it (Node, `ship.unreachable()`): no unreachable rooms or stations, 40 distinct spawn points in the Commons.

The drawing style is unchanged (`ship-render.js`).
