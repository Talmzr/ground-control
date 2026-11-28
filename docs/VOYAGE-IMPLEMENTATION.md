# Next step: build the ship voyage

**Written:** 28 Nov 2026 (evening), Tal with Claude Code. **Checked against:** `main` at `e3d8039` (game code unchanged since `265f34e`). Yasen reports that a 30-player game with Flight passed end to end on Azure in that commit.
**For:** the people and agents implementing it (back end: Yasen's side).
**Demo:** Monday 30 Nov.

**The job:** replace the asteroid Flight stage with the **ship voyage**: everyone walks the ship on their phone and does 13 room tasks to bring the ship to Mars. The 13 task screens already exist and are playable on their own; nothing connects them to the game yet.

---

## 0. Read this first

### Decided and proposed

| Label | Meaning |
|--|--|
| **[Decided]** | From `docs/design/ship-tasks.md`, `docs/CONTEXT.md` 16–17, or Tal directly. Build it |
| **[Proposed]** | A default written for this brief because the design does not say. **Tal has not confirmed it.** Build it as a value in `CONFIG` so it is easy to change, and list it when you report back |

Tal owns the game design; Yasen owns the back end and Azure (`docs/CONTEXT.md` 16). Where `ship-tasks.md` says the rules are Yasen's lane, point 16 is newer.

### Rules for whoever builds it

1. **Keep a demo that works.** Stages are plug-ins. Build `stages/voyage.js` next to `flight.js` and change the list in `stages/index.js` only when the voyage works from phone to big screen. If it is not solid by Sunday evening, demo with Flight.
2. **Do not change the ship's look or turn it.** `public/ship` is Tal's design, lying nose to the right, on phones and on the big screen. Do **not** run `tools/gen_ship.py` (it writes an old upright plan over the map).
3. **Do not redesign the task screens.** `public/tasks` is the approved front end; add only the hooks in section 6.
4. Edit `docs/PROTOCOL.md` first for any new message or field (project rule). Tests run on every push: keep them green.
5. No secrets in the repo. AI use goes in `docs/AI-LOG.md` and commit trailers.

### Read

`docs/design/ship-tasks.md` (design and pictures) · `src/game-server/stages/README.md` (stage plug-ins) · `docs/PROTOCOL.md` · `src/game-server/public/tasks/README.md` (task screens).

---

## 1. Fix first: part of the Commons is blocked

**A bug in `main`, introduced with the ship change in `265f34e`.** The stool collision circles seal the bottom of Commons: nobody can walk below y = 500, so the door to the lower alcove cannot be reached. The gun console goes there.

**Fix:** in `public/ship/ship-map.json`, delete the two obstacles `commons-table-3-stools-3` and `commons-table-3-stools-4` (the stools stay drawn; players can pass over those two). Checked in a browser: the lower Commons and alcove become reachable and all stations stay reachable.

**Add a test** that a player walking from spawn reaches the new gun console station. The old check (`unreachable()`) only needs one point per room, which is why this slipped through. `art.problems` will then also list `table-3-stools` as walkable; that is expected.

---

## 2. The game's new shape

| Part | Now | New [Decided] | Where |
|--|--|--|--|
| Team draw | 15 s | 15 s | `CONFIG.caps.draw` |
| Launch | 45 s | **30 s** | `caps.launch` |
| Flight | 90 s | **removed** | |
| **Voyage** | — | **135 s** | `caps.voyage` |
| Landing | 45 s | **35 s** | `caps.landing` |
| Base | to the end | **70 s** | no cap; ends with the game |
| Finish | 15 s | 15 s | result screens |

- **[Proposed]** `CONFIG.total` = 285 (15 + 30 + 135 + 35 + 70). Teams that move faster get more Base time, as today.
- **[Proposed]** `shakesToFill` 60 → 45, because Launch drops to 30 s (at 60, bot teams of 30–120 need 26 s on average and some only launch on the 30 s cap).
- Landing fits 35 s as it is (vote ≤ 10 s, brake ≤ 12 s, touchdown ≤ 8 s).
- The caps are repeated in `public/play/play.js` (`CAPS`, `STAGE_NAMES`), the big screen has `STAGE_NAME` (`lanes.js`) and the race-strip labels (`screen/main.js`). Rename Flight to **VOYAGE** everywhere.

---

## 3. Voyage rules

### 3.1 The basics [Decided]

- Each team has **its own copy of the ship**. Only teammates appear on it.
- **Everyone walks.** No gunner or engineer roles and no role swap (`p.role` is `null`).
- **Every task is solo**, about 5–10 s, one gesture, with a one-line instruction.
- The team collects **points** to reach Mars. A task comes back after a short cooldown.
- Walking away from the station (or closing the task) **cancels** it. Success: green flash and "+15" rises. Failure: red shake, try again.
- A team leaves the voyage when it reaches the goal, or when the 135 s cap passes.

### 3.2 The 13 tasks [Decided, except the server's minimum time]

Task id = room id. Station id = `<room id>-station`.

| Room id | Station | Task | Tier | Points | Minimum time the server accepts [Proposed] |
|--|--|--|--|--|--|
| `fusion-core` | Core regulator | Keep the core stable | critical | 15 | 5.5 s |
| `port-thruster` | Fuel injectors | Prime the injectors | critical | 15 | 3 s |
| `starboard-thruster` | Thrust valve | Open the valve | critical | 15 | 2 s |
| `bridge` | Helm | Steer | critical | 15 | 4.5 s |
| `chart-room` | Star charts | Plot the route | important | 10 | 4.5 s |
| `power-bay` | Breaker panel | Reset the breakers | important | 10 | 1 s |
| `hydroponics` | Water pump | Pump the water | important | 10 | 1.5 s |
| `commons` | Gun console | Shoot the asteroids | gunnery | +2 a hit, −5 a miss | server-run (3.5) |
| `sick-bay` | Bio scanner | Mix the medicine | support | 5 | 3 s |
| `lookout` | Telescope | Spot the comet | support | 5 | 0.5 s |
| `signal-deck` | Antenna relay | Tune in | support | 5 | 1 s |
| `cargo-hold` | Cargo hatch | Secure the cargo | support | 5 | 1.5 s |
| `watch-room` | Camera console | Reboot the cameras | support | 5 | 3 s |

### 3.3 Goal, cooldown and seats

**[Decided] in the design: "the ship needs 100 points". This does not work as a fixed number.** In a simulation, a team of 10 passes 100 points about 37 s into a 135 s stage, a team of 20 after about 29 s (one player per station, 15 s cooldown). Appendix A has the method.

| Setting | Value [Proposed] |
|--|--|
| Crew size used below | `round(all players / 3)`, taken once when the first team enters the voyage, **the same for all three teams** |
| **Goal** | `max(100, 24 × crew)` |
| **Cooldown** | 15 s per seat, starting when a task is completed (a cancel frees the seat at once) |
| **Seats per station** | `ceil(crew / 8)` players may do that room's task at the same time, each on their own phone |
| Gun console | always 2 seats (port and starboard) [Decided] |
| Race progress | `progress = points / goal` |
| On screens | "TO MARS 46%" with the raw points beside it; "+15" pop-ups stay as designed |

Simulated arrival with these values (quick players | slow players):

| Crew | Goal | Arrives after |
|--|--|--|
| 2 | 100 | 82 s \| 113 s (only 58% arrive) |
| 4 | 100 | 53 s \| 87 s |
| 10 | 240 | 53 s \| 83 s |
| 20 | 480 | 57 s \| 98 s |
| 40 | 960 | 70 s \| 110 s |

Real first-time players may be slower than the "slow" case. **Tune `24` after the first playtest.**

### 3.4 Life of a task (server is in charge)

```
free ──take──▶ taken ──done──▶ cooling (15 s) ──▶ free
                 │
                 └─cancel / walked away / disconnected / frozen / room broke / 30 s passed ──▶ free
```

- **Take** is accepted only if: the team is in the voyage; the player is not frozen and holds no other task; `ship.stationAt(p.x, p.y)` is that station; the room is not broken; a seat is free.
- **Done** is accepted only if the player holds that task and at least the minimum time has passed. The server adds the points.
- A failed attempt stays on the phone (the screen restarts itself). No message is needed.
- Cancel if the player's position leaves the station's range. [Proposed] Time out after 30 s.
- Points never go below 0.
- **Limit to state in the report:** the mini-games run on the phone, so the server cannot prove a task was really played; it checks position, seat and time only.

### 3.5 Gun console

**[Decided]** It is the old Flight shooting as a task. **Move the station:** in `ship-map.json` change `commons-station` to name `Gun console`, `x: 1078, y: 540` (just inside Commons at the lower alcove door; needs the fix in section 1). A station must be inside a room polygon, so it cannot sit in the alcove itself. No new furniture is needed; the station's corner marks show it.

- Reuse the logic in `stages/flight.js`: `aim {x, y}`, `fire`, 4 shots a second, hit radius 0.09, a rock every 1.2 s, 4 s to fall.
- +2 for a hit, −5 for a rock that reaches the bottom.
- [Proposed] Rocks exist only while at least one seat is taken. Both seats share them. A turn lasts **10 s**; rocks still falling when the last seat empties vanish without penalty. The seat then cools down like any other.
- The task is complete when the turn ends (no minimum-time check).

### 3.6 Moles

- **[Decided]** A sabotage **breaks the room the mole is standing in** (`ship.roomAt`). Same hidden gesture, same 20 s recharge, same "SABOTAGE!" flash for the team.
- In a corridor nothing happens and the recharge is not used (`sabotage()` returns `false`).
- [Proposed] A broken room cannot be used; a task running there is cancelled. **Any teammate repairs it** by standing at its station and holding for 2 s (`hold` / `release`, `cfg.fixSeconds`, as in Flight). A repair gives no points and counts in `stats.fixes`.
- At each mole sabotage, remember where every teammate stood (for the Watch Room).
- Accusing is unchanged. [Proposed] During the voyage a right verdict's boost gives +50% points for 5 s, and a wrong verdict freezes for **15 s** (not 5) so that Sick Bay is worth doing.
- Moles can do tasks like anyone else.
- Nothing sent to every screen may say who the moles are, or whether a breakdown came from a mole or the director.

### 3.7 What three support tasks also do

| Task | [Decided] | Exact effect [Proposed] |
|--|--|--|
| Sick Bay | Wakes a teammate frozen by a wrong accusation | Unfreezes every frozen teammate |
| Watch Room | A mole clue: where everyone stood at the last sabotage | The player who is doing it gets a private `clue` with four rooms (the broken one and three others) and who stood in each. No sabotage yet: show where everyone is now. This can point straight at a mole who was alone in the room; that is intended unless Tal says otherwise |
| Lookout | Warns the gunners of the next wave | There are no waves any more: for the next 20 s the team's rocks fall 30% slower |

### 3.8 Hull

`hull` came from Flight. [Proposed] Remove it: if a team launches on the cap (today `hull = 70`), set a `damaged` flag instead, which raises that team's voyage goal by 10%. Remove `hull` from the phone and big-screen bars, `summary()` in `cloud.js` and the director.

### 3.9 The director's new job

**[Decided]** The director function stays and chooses what goes wrong (for example which room breaks), harder for the team in the lead.

`summary()` in `cloud.js` sends, per team: `{id, stage, stageTime, progress, broken: [...], open: [rooms that can break]}`.

`decide()` in `src/functions/lib/director.js` answers on `director-events`:

```json
{"missionId": "…", "at": 1796000000000, "breaks": {"red": ["power-bay"], "blue": []}}
```

[Proposed] rules, once per summary (every 10 s), only for teams in the voyage with `stageTime ≥ 15`:

- Clear leader (more than 0.05 progress ahead): 60% chance of one breakdown. Others: 25%.
- Never more than 2 broken rooms per team. Choose from `open` at random. Never the gun console.
- Remove the `flare` and `silent` events: no page shows them today.

`voyage.director(g, team, ev)` treats the message as input: ignore unknown rooms, apply at most one break per team per event, respect the limit of 2. The server keeps ignoring other missions and events older than 20 s. **Without Azure the game must still work** (only moles break rooms then). Queues, roles and Terraform do not change.

### 3.10 Other cases

- Late joiner: smallest team, spawns in Commons. Crew size and goal do not change.
- Disconnect or reset: free the seat.
- Cap passed before the goal: the team goes to Landing anyway.
- Results and awards keep their four keys (`shaker`, `gunner` = hits, `mechanic` = repairs, `builder`). Add `stats.tasks` and `stats.points` so the results file records them.

---

## 4. Server work

New file `src/game-server/stages/voyage.js`, using the parts in `stages/README.md`:

| Part | Does |
|--|--|
| `fields()` | `points: 0, goal: 100, seats: {}, broken: new Set(), rocks: [], lastSabotage: null` |
| `enter` | Fix crew size, goal and seats; clear seats, cooldowns, broken rooms and rocks |
| `place` | `role = null`, no task, `g.ship.spawnPoint(index)` |
| `tick` | Move and spawn rocks, handle task time-outs and walk-aways, repairs, gun turns; return `points >= goal || late` |
| `progress` | `points / goal` |
| `input` | `move`, `task`, `taskDone`, `taskCancel`, `hold`, `aim`, `fire` |
| `sabotage` | 3.6 |
| `director` | 3.9 |
| `leave` | Free the player's seat |
| `view` | The `voyage` object in section 5 |

Changes outside the stage file:

- `game.js`: new caps and total; a way to send a message to **one phone** (the state goes to everyone, and today only `secret` is private), for example `g.tell(playerId, msg)` plus `game.drainPrivate()`; add `task` to each player in `snapshot()`; stats `tasks`, `points`.
- `server.js`: deliver the private messages to that player's socket.
- `bots.js`: a voyage branch: pick a free station (nearer and worth more is better), walk with `path()`, take it, wait 5–10 s, finish 85% of the time, otherwise cancel; aim and fire at the gun console; some bots repair broken rooms; mole bots sabotage while inside a room.
- When switching `stages/index.js`: delete `flight.js` after moving the gun logic.

---

## 5. Protocol (add to `docs/PROTOCOL.md` first)

### Phone → server

| Message | Meaning |
|--|--|
| `{"type":"task","room":"power-bay"}` | Take the task at the station you stand at |
| `{"type":"taskDone","room":"power-bay"}` | Finished it |
| `{"type":"taskCancel"}` | Closed it |
| `{"type":"hold","targetId":"power-bay-station"}` / `{"type":"release"}` | Repair a broken room |
| `{"type":"aim",…}` / `{"type":"fire"}` | Only while holding a gun seat |
| `move`, `sabotage`, `suspect` | As today |

### Server → one phone

```json
{"type":"task","room":"power-bay","ok":true,"seed":48213}
{"type":"task","room":"power-bay","ok":false,"why":"far|busy|cooling|broken|frozen"}
{"type":"taskEnd","room":"commons","points":6,"why":"done|cancelled|broke|timeout"}
{"type":"clue","room":"bridge","feeds":[{"room":"bridge","players":[{"id":"p3","x":1500,"y":400}]}]}
```

### State, 10 times a second

Per team, only rooms that are not completely free are listed, to keep the message small:

```json
"voyage": {"points": 86, "goal": 240, "seats": 2,
  "stations": {"power-bay": {"taken": 1}, "bridge": {"cooling": [8.5]}, "lookout": {"broken": true}},
  "rocks": [{"id": "a9", "x": 0.4, "y": 0.7}]}
```

Per player, add `"task": null | "power-bay"`.

### Events

New: `taskStart {team, playerId, room}`, `taskDone {team, playerId, room, points}`, `broke {team, room}`, `repaired {team, room, playerId}`, `arrived {team}`. Keep `hit`, `impact`, `sabotaged`. Remove `fault`, `fixed`, `swap`, `wave`, `room`.

---

## 6. Phone (`public/play`)

1. **Walking view for everyone** (today only engineers): `V.drawShipView` with all teammates, `alarm` = broken rooms. Replace the HULL/PLANET bars with one **TO MARS** bar.
2. **Points chips** on available stations, in the tier colour, plus an arrow to the nearest useful one. The chip drawing is in `tasks/art/sheet.js` (`shipMap`); move it into a shared function.
3. **One action button** near a station: `START +15`; `HOLD TO REPAIR` if broken; disabled `BUSY` or `WAIT 8` otherwise.
4. **Task overlay:** on `task ok`, cover the screen with a 180 × 360 canvas (pixelated, full height) and run the existing screen. A close button sends `taskCancel`. Hide the joystick.
5. Remove the gunner and engineer code: roles, `swap`, tilt-by-role, FIRE controls (they live in the task screen now).

### Running a task screen

`public/tasks/index.html` (`play()`) is a complete working example.

```js
import { TASKS, createRunner } from "/tasks/art/index.js";
const runner = createRunner(TASKS.find((t) => t.id === room), seed);
// pointer events, converted to art pixels (0..180, 0..360): runner.down/move/up(x, y)
// every frame:
runner.step(dt);
const { picture, shake } = runner.render();
ctx.putImageData(new ImageData(new Uint8ClampedArray(picture.data.buffer), 180, 360), shake, 0);
// helm and gun console: runner.game.tilt?.(gamma, beta)
```

- When `runner.status` first becomes `"done"`: send `taskDone`, close the overlay after 0.8 s (before its "tap to play again" accepts a tap). `"fail"` restarts by itself.
- If the server answers with `taskEnd` first (broke, timed out), close at once.

### Two screens need server data (small changes in `public/tasks`)

| Screen | Today | Needed |
|--|--|--|
| Gun console (`gunnery.js`) | Makes its own rocks and score | A server mode: take rocks and points from the team state, send `aim` (10 a second) and `fire`, draw other gunner's crosshair if wanted, end on `taskEnd`. The standalone mode must keep working |
| Watch Room (`support.js`) | Random names and rooms | Show the `clue` feeds; pass them in, for example `createRunner(task, seed, data)` → `task.create(random, data)` |

All other screens work unchanged with the server's seed.

---

## 7. Big screen (`public/screen`)

[Decided] The lane shows the ship's interior; **a room with a task available lights up with its repair sign and its points.**

- New `voyage(g)` scene in `lanes.js`, replacing `flight(g)`.
- Draw the ship **as it is, not rotated.** A lane is 640 × 970: show world rectangle x 70–1625, y −5–895, scaled to the width (about 0.41, 370 px tall). `screen/main.js` already builds `ship.art`.
- Around it: a large TO MARS bar, points and goal, the latest "+15 NAME" lines.
- Available station: sign (`A.badge(room)`) and points chip, lit. Broken: red alarm (`art.draw` `alarm`). Teammates as heads moving on the map.
- `+15` rising from the room on `taskDone`; alarm sound on `broke`; update `onEvent` in `screen/main.js`; race strip label VOYAGE.
- One art instance drawn three times per frame shares its door animation. Check the frame rate on the presentation laptop.

---

## 8. Tests

| Add or change | Check |
|--|--|
| Map | The gun console station is reachable from spawn (section 1) |
| Take | Refused when far, frozen, broken, busy, cooling; accepted otherwise |
| Done | Refused too early or without the task; points added once |
| Goal | Same for the three teams; team leaves at the goal and at the cap |
| Cooldown and seats | Seat count by crew size; seat back after 15 s; cancel frees at once |
| Gun | +2, −5, floor 0, no rocks without a gunner |
| Sabotage and repair | Room under the mole breaks; corridor does nothing; repair after 2 s |
| Director | Clamped and validated; rewrite the director tests (one in `game.test.js`, two in `functions.test.js`) |
| Secrets | `snapshot()` never says who the moles are; the clue goes to one phone |
| Full game | 30 bots finish within `total`; run also with 6 and 120 |
| Plug-in test | Filter out `voyage` instead of `flight` |

`tools/phone-check.mjs` and `tools/phone-watch.mjs` expect gunners and engineers: update them or note that they are out of date.

---

## 9. Order of work

| Step | Content | Needed for Monday |
|--|--|--|
| 0 | Fix the blocked Commons (section 1) | Yes |
| 1 | Protocol, `voyage.js` (walk, take, done, goal, cooldown, gun), bots, tests. Flight stays in the list | Yes |
| 2 | Phone: walking for all, station button, task overlay, gun server mode | Yes |
| 3 | Big screen lane | Yes |
| 4 | Switch the stage list, full game with bots, then real phones, deploy to Azure. Then change any slide in `docs/presentation/slides/` that names Flight or the director's job, and tell Yasen | Yes |
| 5 | Sabotage and repair, director's new job, the three extra effects | If steps 0–4 are solid; sabotage first |
| 6 | Update `GAME.md`, `PLAN.md`, page READMEs, delete Flight, tune the goal; cite the image the ship's floor plan was traced from | After the demo is safe |

**If step 5 is not done:** moles have no move in the voyage and the director has no job. Do not present either as working; a function with no job counts against the Azure grade (`docs/CONTEXT.md` 16).

**Done means:** a full game with three teams on real phones against the Azure address, tests green, and the protocol, game and plan documents matching the code.

---

## 10. For Tal to confirm

1. Goal `24 × crew` (at least 100) in place of a fixed 100.
2. 15 s cooldown; `ceil(crew / 8)` players per station.
3. Total 285 s; 45 shakes to fill the rocket.
4. Gun: 10 s turns, rocks only while someone sits there.
5. Broken rooms: unusable, repaired by a 2 s hold, no points.
6. Boost +50%; freeze 15 s.
7. Sick Bay, Watch Room and Lookout effects (3.7).
8. Hull replaced by a 10% higher goal.
9. Director chances (60% leader, 25% others, at most 2 broken); flare and silence removed.

---

## Appendix A: how the balance numbers were made

A simulation on 28 Nov in a headless browser, 200–300 runs per row. **It is a model, not a playtest.**

- Walking distances: real shortest paths on `ship-map.json` at 120 units a second. Between two stations: median 9.2 s, shortest 1.2 s, longest 18.4 s. From spawn to the farthest (Cargo Hold) 15.6 s.
- Quick players: tasks 5–10 s, 85% success, 1.5 s to start. Slow players: 8–14 s, 70% success, 4 s to start, 80% walking speed.
- Each idle player picks a free station, preferring more points and shorter walks. Gun turns score a random −2 to +8.

A walk takes about as long as a task. If the stage feels slow, raise the walking speed for the voyage and raise the goal with it.

## Appendix B: task screens as played by a script

Time for a perfect scripted player (people are slower): Fusion Core 6.0 s, Port Thruster 4.1, Starboard Thruster 5.0, Bridge 5.0, Chart Room 7.4, Power Bay 1.8–2.3, Hydroponics 4.2, Gun 10, Sick Bay 4.7–5.0, Lookout 1.0–1.5, Signal Deck 1.5, Cargo Hold 3.2, Watch Room 3.8–4.3. None of the screens has been tried on a real phone; tilt is untested.
