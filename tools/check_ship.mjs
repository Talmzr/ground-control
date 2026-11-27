import { readFileSync } from "node:fs";
const dir = process.argv[2];
const { createShip } = await import(dir + "/ship-map.js");
const ship = createShip(JSON.parse(readFileSync(dir + "/ship-map.json")));
const u = ship.unreachable();
console.log("unreachable", JSON.stringify(u), "spawn0", JSON.stringify(ship.spawnPoint(0)));
// every station must be usable from a standable spot in its room
for (const s of ship.data.stations) console.assert(ship.roomAt(s.x, s.y) === s.room, "station outside its room: " + s.id);
console.assert(!u.rooms.length && !u.stations.length, "MAP BROKEN");
let n = 0; for (let i = 0; i < 40; i++) { const p = ship.spawnPoint(i); if (ship.canStand(p.x, p.y)) n++; }
console.log("spawn points ok for 40 players:", n);
