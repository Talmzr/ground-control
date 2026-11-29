# Next step: build the ship voyage

**Status (28 Nov, late): built.** Steps 0-5 are on `main`; step 6 cleanup is done except tuning points and cooldowns (Flight and the old Base deleted, docs updated). The floor-plan citation is still a TODO: its source image was never recorded (`src/game-server/public/ship/README.md`). This file stays as the record of the rules and the [Proposed] values.

**Written:** 28 Nov 2026, Tal with Claude Code. **Updated the same night:** new scoring (no points target, a cooldown for each task).
**Checked against:** `main` at `e3d8039` (game code unchanged since `265f34e`). Yasen reports that a 30-player game with Flight passed end to end on Azure in that commit.
**For:** the next working session and anyone else implementing it (back end: Yasen's side).
**Demo:** Monday 30 Nov.

**The job:** replace the asteroid Flight stage with the **ship voyage**: everyone walks the ship on their phone and does tasks in 13 rooms, **collecting as many points as the team can**. The 13 task screens already exist and are playable on their own; nothing connects them to the game yet.

**This file overrides `docs/design/ship-tasks.md` where they differ**, in particular its "100 points to reach Mars" and "short cooldown".

---

## Start here (instructions for the next session)

1. Pull `main`. Read this whole file, then the files under "Read" below. Check them against the code: Yasen commits often.
2. Nothing in this file has been built. Do section 9 in order, starting with step 0 (a known bug).
3. Ask Tal about point 1 of section 10 (what points win) before building that part. Everything else marked **[Proposed]** can be built as written, as `CONFIG` values.
4. Work on a branch. Ask Tal before pushing to `main`.
5. Report at the end: what works, what was not tested, and every [Proposed] value you used.

---

## 0. Read this first

### Decided and proposed

| Label | Meaning |
|--|--|
| **[Decided]** | From Tal directly, `docs/design/ship-tasks.md` or `docs/CONTEXT.md` 16–17. Build it |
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
- **There is no points target and no ceiling.** Each team collects as many points as it can.
- **A finished task cannot be done again at once. After its own cooldown it needs doing again and pays points again.**
- **Cooldowns differ by how often the job would really need doing.** Asteroids keep coming, so the gun is ready again much sooner than an engine.
- Walking away from the station (or closing the task) **cancels** it. Success: green flash and "+15" rises. Failure: red shake, try again.
- [Proposed, follows from having no target] A team stays in the voyage for the full 135 s, counted from when that team entered it, then goes to Landing.

### 3.2 The 13 tasks: points and cooldowns

Task id = room id. Station id = `<room id>-station`. Points and tasks are [Decided]. **Cooldowns are [Proposed]**, except that the gun must come back faster than the engines, and 10 s for an engine, which is Tal's example. Minimum times are [Proposed].

| Room id | Station | Task | Tier | Points | **Cooldown** | Why it comes back then | Minimum time the server accepts |
|--|--|--|--|--|--|--|--|
| `commons` | Gun console | Shoot the asteroids | gunnery | +2 a hit, −5 a miss | **none** (30 Nov, B5; +1 a hit from the same player's 3rd hit in a row) | Rocks never stop | server-run (3.5) |
| `bridge` | Helm | Steer | critical | 15 | **8 s** | The ship keeps drifting | 4.5 s |
| `port-thruster` | Fuel injectors | Prime the injectors | critical | 15 | **10 s** | Engines need regular care | 3 s |
| `starboard-thruster` | Thrust valve | Open the valve | critical | 15 | **10 s** | Engines need regular care | 2 s |
| `fusion-core` | Core regulator | Keep the core stable | critical | 15 | **12 s** | The core drifts again | 5.5 s |
| `lookout` | Telescope | Spot the comet | support | 5 | **15 s** | New objects keep appearing | 0.5 s |
| `power-bay` | Breaker panel | Reset the breakers | important | 10 | **18 s** | Breakers trip now and then | 1 s |
| `hydroponics` | Water pump | Pump the water | important | 10 | **20 s** | Plants drink slowly | 1.5 s |
| `signal-deck` | Antenna relay | Tune in | support | 5 | **20 s** | The signal wanders slowly | 1 s |
| `chart-room` | Star charts | Plot the route | important | 10 | **25 s** | A route lasts a while | 4.5 s |
| `sick-bay` | Bio scanner | Mix the medicine | support | 5 | **25 s** | Medicine lasts a while | 3 s |
| `cargo-hold` | Cargo hatch | Secure the cargo | support | 5 | **30 s** | Secured cargo stays put | 1.5 s |
| `watch-room` | Camera console | Reboot the cameras | support | 5 | **30 s** | Cameras rarely fail | 3 s |

Put the table in one place, for example `CONFIG.voyage.tasks[room] = {points, cooldown, minSeconds}`.

### 3.3 Scoring, cooldowns and seats

| Rule | |
|--|--|
| Points | Added when a task is done. No target, no ceiling, never below 0 |
| Cooldown | Starts when the task is **completed**. It belongs to the station on that team's ship: until it ends **nobody** on the team can do that task. A cancel or time-out starts no cooldown |
| Seats [Proposed] | One player at a time at each station, so a job just done cannot be done again beside it |
| Gun console | 2 seats, port and starboard [Decided]; each seat cools down on its own |
| Race progress [Proposed] | `progress = stageTime / 135`. Points are shown beside it, not mixed into it |
| On screens | The team's points as a large number; "+15" pop-ups as designed; each cooling station shows the seconds left |

**What the points win [Proposed, ask Tal first].** Every team gets the same 135 s, so without a rule, points would not change who wins. Proposal: in Base, a team walks faster by its voyage points: `speed × (1 + min(0.5, points / 800))`. It needs the same factor in `stages/base.js`, in the phone's movement prediction (`play.js`) and in the bots. Make 800 a `CONFIG` value, and show the bonus when Base starts.

**Large teams.** With one player per station there are 14 places per team (12 stations and 2 gun seats). In an earlier simulation with a 15 s cooldown, quick players waited idle 21% of the time in a team of 10, 60% in a team of 20 and 80% in a team of 40. It has not been re-run with the cooldowns above. If the room is large, tell Tal: shorter cooldowns for bigger teams is the smallest change.

### 3.4 Life of a task (server is in charge)

```
free ──take──▶ taken ──done──▶ cooling (that task's cooldown) ──▶ free
                 │
                 └─cancel / walked away / disconnected / frozen / room broke / 30 s passed ──▶ free
```

- **Take** is accepted only if: the team is in the voyage; the player is not frozen and holds no other task; `ship.stationAt(p.x, p.y)` is that station; the room is not broken; the station is not taken or cooling.
- **Done** is accepted only if the player holds that task and at least the minimum time has passed. The server adds the points and starts the cooldown.
- A failed attempt stays on the phone (the screen restarts itself). No message is needed.
- Cancel if the player's position leaves the station's range. [Proposed] Time out after 30 s.
- **Limit to state in the report:** the mini-games run on the phone, so the server cannot prove a task was really played; it checks position, seat and time only.

### 3.5 Gun console

**[Decided]** It is the old Flight shooting as a task. **Move the station:** in `ship-map.json` change `commons-station` to name `Gun console`, `x: 1078, y: 540` (just inside Commons at the lower alcove door; needs the fix in section 1). A station must be inside a room polygon, so it cannot sit in the alcove itself. No new furniture is needed; the station's corner marks show it.

- Reuse the logic in `stages/flight.js`: `aim {x, y}`, `fire`, 4 shots a second, hit radius 0.09, a rock every 1.2 s, 4 s to fall.
- +2 for a hit, −5 for a rock that reaches the bottom.
- [Proposed] Rocks exist only while at least one seat is taken. Both seats share them. A turn lasts **10 s**; rocks still falling when the last seat empties vanish without penalty. The seat then cools down for 4 s.
- The task is complete when the turn ends (no minimum-time check).

### 3.6 Moles

- **[Decided]** A sabotage **breaks the room the mole is standing in** (`ship.roomAt`). Same hidden gesture, same 20 s recharge, same "SABOTAGE!" flash for the team.
- In a corridor nothing happens and the recharge is not used (`sabotage()` returns `false`).
- [Proposed] A broken room cannot be used; a task running there is cancelled. **Any teammate repairs it** by standing at its station and holding for 2 s (`hold` / `release`, `cfg.fixSeconds`, as in Flight). A repair gives no points and counts in `stats.fixes`. A cooldown that was running continues.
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

`hull` came from Flight, and nothing in the voyage uses it. [Proposed] Remove it: from `launch.js` (a launch on the cap sets `hull = 70`), the phone and big-screen bars, `summary()` in `cloud.js` and the director.

### 3.9 The director's new job

**[Decided]** The director function stays and chooses what goes wrong (for example which room breaks), harder for the team in the lead.

`summary()` in `cloud.js` sends, per team: `{id, stage, stageTime, progress, points, broken: [...], open: [rooms that can break]}`.

`decide()` in `src/functions/lib/director.js` answers on `director-events`:

```json
{"missionId": "…", "at": 1796000000000, "breaks": {"red": ["power-bay"], "blue": []}}
```

[Proposed] rules, once per summary (every 10 s), only for teams in the voyage with `stageTime ≥ 15`:

- Clear leader (at least 20 points ahead of the next team): 60% chance of one breakdown. Others: 25%.
- Never more than 2 broken rooms per team. Choose from `open` at random. Never the gun console.
- Remove the `flare` and `silent` events: no page shows them today.

`voyage.director(g, team, ev)` treats the message as input: ignore unknown rooms, apply at most one break per team per event, respect the limit of 2. The server keeps ignoring other missions and events older than 20 s. **Without Azure the game must still work** (only moles break rooms then). Queues, roles and Terraform do not change.

### 3.10 Other cases

- Late joiner: smallest team, spawns in Commons.
- Disconnect or reset: free the seat.
- When the 135 s end, running tasks are dropped without points and the team goes to Landing.
- Results and awards keep their four keys (`shaker`, `gunner` = hits, `mechanic` = repairs, `builder`). Add `stats.tasks` and `stats.points`, and each team's voyage points in `result.podium`, so the results file records them. [Proposed] Show the team points on the podium.

---

## 4. Server work

New file `src/game-server/stages/voyage.js`, using the parts in `stages/README.md`:

| Part | Does |
|--|--|
| `fields()` | `points: 0, seats: {}, cooling: {}, broken: new Set(), rocks: [], lastSabotage: null` |
| `enter` | Clear points, seats, cooldowns, broken rooms and rocks |
| `place` | `role = null`, no task, `g.ship.spawnPoint(index)` |
| `tick` | Count down cooldowns, move and spawn rocks, handle task time-outs and walk-aways, repairs, gun turns; return `late` (the stage ends on the cap only) |
| `progress` | `stageTime / cap` |
| `input` | `move`, `task`, `taskDone`, `taskCancel`, `hold`, `aim`, `fire` |
| `sabotage` | 3.6 |
| `director` | 3.9 |
| `leave` | Free the player's seat |
| `view` | The `voyage` object in section 5 |

Changes outside the stage file:

- `game.js`: new caps, total and task table; a way to send a message to **one phone** (the state goes to everyone, and today only `secret` is private), for example `g.tell(playerId, msg)` plus `game.drainPrivate()`; add `task` to each player in `snapshot()`; stats `tasks`, `points`.
- `stages/base.js`: the speed bonus from voyage points, if Tal accepts it.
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
{"type":"taskEnd","room":"commons","points":6,"why":"done|cancelled|broke|timeout|stageOver"}
{"type":"clue","room":"bridge","feeds":[{"room":"bridge","players":[{"id":"p3","x":1500,"y":400}]}]}
```

### State, 10 times a second

Per team, only stations that are not free are listed, to keep the message small. `cooling` is the seconds left; the gun console has one value per busy seat:

```json
"voyage": {"points": 186,
  "stations": {"power-bay": {"taken": 1}, "bridge": {"cooling": 6.5}, "commons": {"taken": 1, "cooling": [2.1]}, "lookout": {"broken": true}},
  "rocks": [{"id": "a9", "x": 0.4, "y": 0.7}]}
```

Per player, add `"task": null | "power-bay"`.

### Events

New: `taskStart {team, playerId, room}`, `taskDone {team, playerId, room, points}`, `ready {team, room}` (a cooldown ended), `broke {team, room}`, `repaired {team, room, playerId}`. Keep `hit`, `impact`, `sabotaged`, `stage`. Remove `fault`, `fixed`, `swap`, `wave`, `room`.

---

## 6. Phone (`public/play`)

1. **Walking view for everyone** (today only engineers): `V.drawShipView` with all teammates, `alarm` = broken rooms. Replace the HULL/PLANET bars with the **team's points** and the time left.
2. **Points chips** on free stations, in the tier colour, plus an arrow to the nearest useful one. A cooling station shows a grey chip with the seconds left. The chip drawing is in `tasks/art/sheet.js` (`shipMap`); move it into a shared function.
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
- If the server answers with `taskEnd` first (broke, timed out, stage over), close at once.
- The screens show a fixed "+points". With a boost the server may pay more: show the server's number on the walking view.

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
- Around it: the **team's points** as the largest number, its rank among the three, the time left, and the latest "+15 NAME" lines.
- Free station: sign (`A.badge(room)`) and points chip, lit. Cooling: dim, with the seconds left. Broken: red alarm (`art.draw` `alarm`). Teammates as heads moving on the map.
- `+15` rising from the room on `taskDone`; alarm sound on `broke`; update `onEvent` in `screen/main.js`; race strip label VOYAGE.
- One art instance drawn three times per frame shares its door animation. Check the frame rate on the presentation laptop.

---

## 8. Tests

| Add or change | Check |
|--|--|
| Map | The gun console station is reachable from spawn (section 1) |
| Take | Refused when far, frozen, broken, busy, cooling; accepted otherwise |
| Done | Refused too early or without the task; points added once |
| Cooldown | Each task has its own; refused during it for every teammate; free again after it and pays again; a cancel starts none |
| No ceiling | Points keep rising past 100; the stage ends only on the cap |
| Gun | +2, −5, floor 0, no rocks without a gunner, seat back after 4 s |
| Base bonus | Speed factor from points, capped (if accepted) |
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
| 1 | Protocol, `voyage.js` (walk, take, done, points, per-task cooldowns, gun), bots, tests. Flight stays in the list | Yes |
| 2 | Phone: walking for all, station button, task overlay, gun server mode | Yes |
| 3 | Big screen lane | Yes |
| 4 | What points win (once Tal has answered). Switch the stage list, full game with bots, then real phones, deploy to Azure. Then change any slide in `docs/presentation/slides/` that names Flight or the director's job, and tell Yasen | Yes |
| 5 | Sabotage and repair, director's new job, the three extra effects | If steps 0–4 are solid; sabotage first |
| 6 | Update `GAME.md`, `PLAN.md`, `ship-tasks.md`, page READMEs, delete Flight, tune points and cooldowns; cite the image the ship's floor plan was traced from | After the demo is safe |

**If step 5 is not done:** moles have no move in the voyage and the director has no job. Do not present either as working; a function with no job counts against the Azure grade (`docs/CONTEXT.md` 16).

**Done means:** a full game with three teams on real phones against the Azure address, tests green, and the protocol, game and plan documents matching the code.

---

## 10. For Tal to confirm

1. **What the points win.** Proposed: faster walking in Base, up to +50% (3.3). **Ask before building.**
2. The cooldown for each task (3.2).
3. One player per station, even in large teams (3.3).
4. Every team stays the full 135 s (3.1).
5. Total 285 s; 45 shakes to fill the rocket.
6. Gun: 10 s turns, rocks only while someone sits there.
7. Broken rooms: unusable, repaired by a 2 s hold, no points.
8. Boost +50%; freeze 15 s.
9. Sick Bay, Watch Room and Lookout effects (3.7).
10. Hull removed.
11. Director chances (60% leader, 25% others, at most 2 broken); flare and silence removed.

---

## Appendix A: walking distances

Real shortest paths on `ship-map.json` at 120 units a second, measured on 28 Nov in a browser. Between two stations: median 9.2 s, shortest 1.2 s, longest 18.4 s. From spawn to the farthest (Cargo Hold) 15.6 s. A walk takes about as long as a task, so nearby stations with short cooldowns (Bridge, the gun) can be farmed: watch for it in the playtest and tune the cooldowns.

The idle figures in 3.3 come from a model, not a playtest: tasks 5–10 s, 85% success, one player per station, 15 s cooldown.

## Appendix B: task screens as played by a script

Time for a perfect scripted player (people are slower): Fusion Core 6.0 s, Port Thruster 4.1, Starboard Thruster 5.0, Bridge 5.0, Chart Room 7.4, Power Bay 1.8–2.3, Hydroponics 4.2, Gun 10, Sick Bay 4.7–5.0, Lookout 1.0–1.5, Signal Deck 1.5, Cargo Hold 3.2, Watch Room 3.8–4.3. None of the screens has been tried on a real phone; tilt is untested.
