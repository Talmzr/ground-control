# Wire protocol (phones, big screen, host ↔ game server)

One WebSocket per page at `/ws`, JSON messages, each with a `type`. Rules live in `src/game-server/game.js` and, per stage, `src/game-server/stages/`; this file is the contract the pages are built against. Change it here first, in the same PR.

## Connecting
Page → server, first message:
```json
{"type": "hello", "role": "player" | "screen" | "host", "name": "Ana", "token": "<saved token or omit>", "key": "<host key, host only>"}
```
Server → page: `{"type":"welcome","role":"player","playerId":"p7","token":"…"}`. A phone saves the token (localStorage) and sends it again after a reload: it gets the same player back. `{"type":"error","message":"…"}` on a wrong host key or a full game.

## Phone → server (only counted when the player's team is in the right stage)
| Message | Stage | Notes |
|--|--|--|
| `{"type":"shake","power":0..1}` | launch | at most one counted per 0.08 s |
| `{"type":"aim","x":0..1,"y":0..1}` | flight, gunner | lane units: x left→right, y 0 = top of the lane, 1 = the ship |
| `{"type":"fire"}` | flight, gunner | hits the nearest asteroid within 0.09 of the aim; 0.25 s between shots |
| `{"type":"move","x":…,"y":…}` | flight engineer, base | world units, 960 × 1680; the server rejects moves that are too far or through a wall. Send about 10 a second |
| `{"type":"hold","targetId":"<room>-station"}` | flight, engineer | stand at the station of a faulted room for 2 s |
| `{"type":"hold","targetId":<module id>}` | base | lift a module within 50 units |
| `{"type":"release"}` | flight, base | stop fixing / put the module down (on a free plot within 60 units it is placed) |
| `{"type":"vote","siteId":"ice"|"plain"|"ridge"}` | landing, vote | |
| `{"type":"brake"}` | landing, brake | once; the server reads the bar itself |
| `{"type":"task","room":"power-bay"}` | voyage | take the task at the station you stand at (one player per station, two at the gun console in `commons`) |
| `{"type":"taskDone","room":"power-bay"}` | voyage | finished it; accepted only after the task's minimum time |
| `{"type":"taskCancel"}` | voyage | closed it; no cooldown starts |
| `{"type":"aim",…}` / `{"type":"fire"}` | voyage | as in flight, only while holding a gun console seat |
| `{"type":"move",…}` | voyage | everyone walks; leaving the station's range cancels a running task |
| `{"type":"hold","targetId":"<room>-station"}` / `{"type":"release"}` | voyage | repair a broken room: stand at its station and hold for 2 s (any teammate; no points, counts as a fix) |
| `{"type":"sabotage"}` | any of the 4 | moles only, 20 s recharge. In the voyage it breaks the room the mole stands in (a corridor or an already broken room: nothing, and the recharge is not used) |
| `{"type":"suspect","playerId":"p3"|null}` | any | mark or clear your suspect (a teammate) |

## Mars base (stages/mars.js; replaces the old base once proven)
Phone → server, while the team is in `base`:

| Message | Meaning |
|--|--|
| `{"type":"move",…}` | walk (world 960 × 1680; plain ×1.4, a running garage ×1.15) |
| `{"type":"hold","targetId":"m2"\|"i7"}` | lift a module (`m…`, from the lander or the ground) or an item (`i…`: ice, battery, food) within 60 units; one thing at a time |
| `{"type":"release"}` | a module on a free plot is placed (+5 the first time), elsewhere it lies on the ground; ice or a battery at a running greenhouse that lacks it is delivered (+5), food at a running habitat (+15, +5 more with the antenna running); otherwise it is put down |
| `{"type":"task","room":"habitat"\|"solar"\|"greenhouse"\|"antenna"\|"garage"\|"drill"}` | start a placed module (+10 the first time) or drill ice (+2, the block goes straight into your hands), within 60 units, hands empty; answers and `taskDone` / `taskCancel` / `taskEnd` as in the voyage |

State, per team in `base`: `"mars":true`, `"need":4|5`, `"plots":[{id,x,y,module}]`, `"modules":[{"id":"m0","kind":"habitat","x":…,"y":…,"state":"lander|carried|ground|placed|running","carrier":null|"p3","busy":false}]`, `"drills":[{x,y,busy}]`, `"items":[{"id":"i7","kind":"ice|battery|food","x":…,"y":…,"carrier":null|"p3"}]`, `"greenhouse":{"ice":false,"battery":true,"grow":null|6.2}` (seconds left). A player's `carrying` is the id they hold.
Events: `placed {team, module, kind, playerId, points}`, `running {team, kind, playerId}`, `scored {team, playerId, what, points}` (what = place, start, drill, ice, battery, food), `delivered {team, playerId, kind, points}`, `grown {team}`, `bolts {team, kind}` (sabotage stopped a module), `bonus {team, stage:"base", place, points}` and `finished {team, time, place}` when every module runs (10 / 5 / 0 by order; the team keeps playing).

## Host → server
`{"type":"host","action":"start"}` · `{"type":"host","action":"addBots","n":10}` · `{"type":"host","action":"reset"}` · `{"type":"host","action":"teams","n":1|2|3}` (lobby only; kept across resets; one team has no mole)

## Server → every page, 10 times a second
```json
{"type":"state","phase":"lobby|running|over","clock":12.3,"total":300,
 "teams":[{"id":"red","stage":"lobby|draw|launch|flight|landing|base|done","stageTime":3.1,"progress":2.41,
   "fuel":0..100,"distance":0..100,"faults":["sick-bay"],
   "voyage":{"points":186,"stations":{"power-bay":{"taken":1},"bridge":{"cooling":6.5},"commons":{"taken":1,"cooling":[2.1]},"lookout":{"broken":true}},"rocks":[{"id":"a9","x":0.4,"y":0.7}]},
   "asteroids":[{"id":"a9","x":0.4,"y":0.7}],
   "site":null|"ice"|"plain"|"ridge","landing":"vote|brake|touchdown","landingAt":10.0,"votes":[ice,plain,ridge],"braked":4,"shifted":false,
   "modules":[{"id":0,"kind":"habitat|solar|greenhouse|antenna|garage","x":…,"y":…,"carrier":null|"p3","placed":false}],
   "plots":[{"id":0,"x":…,"y":…,"module":null|0}],"need":5,"finish":null|187.2,"boosted":false}],
 "players":[{"id":"p7","name":"Ana","team":"red","role":"gunner|engineer|null","x":…,"y":…,"aim":{"x":0.5,"y":0.5},
   "carrying":null|2,"holding":null|"sick-bay-station","task":null|"power-bay","frozen":false,"avatar":null|"/avatar/<uuid>","connected":true,"bot":false}],
 "events":[…]}
```
- `progress` = stage number (draw 0, launch 1, flight 2, landing 3, base 4, done 5) + how far through it: use it for the race strip.
- Brake bar: position = triangle wave of `stageTime - landingAt` with period 1.6 s (`barPosition` in game.js); green zone centred on 0.5. While `shifted` is true, phones draw the green zone in the wrong place (a mole's false reading).
- `voyage` (only while the team is in the voyage): the team's points; only stations that are not free are listed (`taken` = players at it, `cooling` = seconds left; the gun console has one value per cooling seat; `broken` = the room is broken: no task until a teammate repairs it, a cooldown keeps running); `rocks` exist only while someone sits at the gun console (x, y as in flight).
- `points` (every team): the team's score for the whole game. **The team with the most points wins.** Leaving launch, landing and base 1st / 2nd / 3rd pays 10 / 5 / 0 (`CONFIG.placePoints`); voyage tasks add theirs.
- The state never says who the moles are, nor whether a room broke because of a mole or the director: both send `broke` and `sabotaged`.

`events` since the last state, for sounds and animations: `started`, `team {playerId, team}`, `stage {team, stage}`, `fault {team, room}`, `fixed {team, room, playerId}`, `impact {team, asteroid}`, `hit {team, asteroid, playerId}`, `swap {team}`, `site {team, site}`, `touchdown {team, soft, accuracy}`, `placed {team, module, playerId}`, `sabotaged {team, stage}`, `verdict {team, playerId, right}`, `finished {team, time, place}`, `over {result}`.
Placing points: `bonus {team, stage, place, points}`. Voyage events: `taskStart {team, playerId, room}`, `taskDone {team, playerId, room, points}`, `ready {team, room}` (a cooldown ended), `broke {team, room}` (then `sabotaged {team, stage}`, whether a mole or the director broke it), `repaired {team, room, playerId}`, and `hit`, `impact` at the gun console.
`over.result` = `{podium:[{team, place, finish, progress, points}], moles:[{playerId, name, team, forTeam, sabotages, caught, caughtBy, won}], awards:{shaker, gunner, mechanic, builder}}`.

## Server → one phone
`{"type":"secret","role":"crew"|"mole","forTeam":null|"blue","off":false}` after the team draw, on a late join, and after a verdict (`off` = the mole was caught and can no longer sabotage).

Voyage, to the phone that asked:
```json
{"type":"task","room":"power-bay","ok":true,"seed":48213}
{"type":"task","room":"power-bay","ok":false,"why":"far|busy|cooling|broken|frozen|holding"}
{"type":"taskEnd","room":"commons","points":6,"why":"done|cancelled|broke|timeout|stageOver"}
{"type":"clue","room":"bridge"|null,"feeds":[{"room":"bridge","players":[{"id":"p3","x":1500,"y":400}]}]}
```
`seed` starts the task screen (`createRunner(task, seed)`). `taskEnd` comes after `taskDone` (with the points paid) and whenever the server ends a task itself (`broke`: its room broke).
`clue` comes just before `task ok` for the Watch Room: four rooms in random order, the room a mole last broke (`room`) and three others, with the teammates who stood in each at that moment (no mole sabotage yet: `room` is null and the feeds show where everyone is now). Only that phone gets it.
Two more task effects: finishing Sick Bay unfreezes every frozen teammate; finishing Lookout makes the team's rocks fall 30% slower for 20 s. During the voyage a right verdict gives +50% points for 5 s and a wrong one freezes the accused for 15 s (5 s in the other stages).

`{"type":"rejoin"}` when the host resets the game: the phone forgets its player id and sends `hello` again (ids start again at `p1`, so an old one may now be someone else's).

## Selfie
`POST /selfie` with headers `content-type: image/jpeg`, `x-token: <token>`, body = a JPEG up to 300 KB → `204`. The player's `avatar` in the state then points at the picture, at an unguessable address (`/avatar/<uuid>`, a new one for every picture; the old one stops working). In Azure the server also copies it to Blob Storage; when the avatar function has made the 256 px head texture, `avatar` changes to the texture's new address and the server deletes both copies from Blob Storage.

## Limits
At most 120 players and 10 watchers (screens + host pages; the 11th gets `{"type":"error","message":"Too many screens connected"}` and is closed). A socket that sends no `hello` within 10 s is closed. A wrong host key gets an error and receives nothing.

## Try it
```bash
cd src/game-server && npm install && npm start     # http://localhost:8080
npm test                                           # rules, moles, a full 30-bot game
```
Connect as host, `addBots` 30, `start`: the bots play a whole game, which is enough to build and test any page.

## Cloud messages (game server ↔ functions, only when deployed)
Queues carry plain JSON text (host.json `messageEncoding: none`). Names are the Terraform names in `infra/main.tf`.

| Where | Who writes → who reads | Body |
|--|--|--|
| Blob `selfies/raw/<missionId>.<playerId>.jpg` | game server → Event Grid → queue `selfie-uploaded` → **avatar** | the selfie (deleted by the server once the face is back) |
| Blob `selfies/face/<missionId>.<playerId>.jpg` | **avatar** → game server | 256 × 256 JPEG head texture (deleted once downloaded) |
| Queue `avatar-ready` | **avatar** → game server | `{missionId, playerId, face}` |
| Queue `game-tick` | game server (every 10 s while a game runs; 60 s time-to-live) → **director** | `{missionId, phase, clock, updatedAt, teams:[{id, stage, stageTime, progress, points, broken:["lookout"], open:["bridge", …]}]}` (`open` = rooms that can break: voyage only, not broken, never the gun console); the director ignores one older than 30 s |
| Queue `director-events` | **director** → game server | `{missionId, at, breaks:{red:["power-bay"], blue:[]}}`: for teams in the voyage for at least 15 s, a 60% chance of one break for a clear leader (20+ points ahead of the next team), 25% for the others, never above 2 broken rooms. The server applies at most one break per team per event, ignores unknown rooms, the gun console and a team already at 2, and ignores another mission's or anything older than 20 s. Without Azure only moles break rooms |
| Queue `mission-ended` | game server (retried up to 3 times) → **debrief** | `{missionId, endedAt, result, players:[{id, name, team, bot, stats}]}` (`result` as in `over`) |
| Blob `results/<missionId>.json` | **debrief** | `{id, endedAt, podium, moles, awards, playerCount, players:[{playerId, name, team, place, bot, stats, awards, mole}]}`: the record of each game |

`missionId` is a fresh UUID for every game (`host reset` starts a new one).
