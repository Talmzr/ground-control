# Ship voyage tasks: design ideas (28 Nov 2026)

The design ideas behind the ship voyage. **Built** (28 Nov): `src/game-server/stages/voyage.js`, the phone and big screen, and the task screens below. Where this page and [../VOYAGE-IMPLEMENTATION.md](../VOYAGE-IMPLEMENTATION.md) differ, that file and the code win: in particular there is **no 100-point target** (each team collects as many points as it can in 135 s) and every task has **its own cooldown** (4 to 30 s).

## The designs

Drawn and playable on their own in [src/game-server/public/tasks/](../../src/game-server/public/tasks/) (front end only; no game rules changed). The gun console is the old Flight shooting, as one 10 second turn; in the game it plays against the server's rocks.

![The critical and important tasks](ship-tasks/tasks-main.png)

![The gun console, the support tasks and the ship](ship-tasks/tasks-support.png)

## The change

The Flight stage (asteroid shooting for the whole team) is gone (deleted 28 Nov). Shooting becomes **one task** among 13, at a gun console in Commons. Its time goes to a **ship voyage**: everyone walks the ship on their phone and does tasks in the rooms.

| Part | Before | After |
|--|--|--|
| Team draw | 15 s | 15 s |
| 1 Launch | 45 s | **30 s** |
| 2 Flight (shooting) | 90 s | removed |
| 2 **Ship voyage** (tasks) | — | **135 s** |
| 3 Landing | 45 s | **35 s** |
| 4 Base | 90 s | **70 s** |
| Finish | 15 s | 15 s |

## Rules

- **Every task is solo**, 5 to 10 seconds, one gesture, a one-line instruction when you reach the station.
- ~~The ship needs 100 points to reach Mars. Tasks come back after a short cooldown.~~ Built instead: no target, no ceiling; each task cools down for its own time, then pays again.
- Points follow how critical the task is for arriving:

| Tier | Points | Rooms |
|--|--|--|
| Critical | 15 | Fusion Core, Port Thruster, Starboard Thruster, Bridge |
| Important | 10 | Chart Room, Power Bay, Hydroponics |
| Gunnery | 2 per asteroid hit (a missed asteroid costs 5) | Commons gun console |
| Support | 5 | Sick Bay, Lookout, Signal Deck, Cargo Hold, Watch Room |

- Big screen: the ship's interior; a room with a task available lights up with its repair sign and its points.
- Moles: a sabotage breaks the room the mole is standing in; the cloud director breaks rooms too. A teammate repairs it by holding 2 s at its station. Sick Bay wakes frozen teammates, Watch Room shows who stood where at the last sabotage.
- Walking away from the station cancels the task. Done: green flash and "+15" rises. Failed: red shake, try again.

## The 13 tasks

| Room · station | Task | Phone design idea | Points |
|--|--|--|--|
| Fusion Core · Core regulator | **Keep the core stable** | A glowing core; under it an output bar (red, amber, green, amber, red) whose needle drifts and speeds up. Drag a damper slider against the drift to keep the needle in the green for 6 s. | 15 |
| Port Thruster · Fuel injectors | **Prime the injectors** | Three injectors side by side, each with a track; a light runs down it. Tap PRIME when the light crosses the line. One injector at a time, each faster. | 15 |
| Starboard Thruster · Thrust valve | **Open the valve** | A big red valve wheel. Swipe round it in circles for three full turns; it creeps back if you stop. | 15 |
| Bridge · Helm | **Steer** | Top-down view of a winding lane through an asteroid field with a small rocket. Tilt the phone to keep it in the lane for 5 s. | 15 |
| Chart Room · Star charts | **Plot the route** | A star map; five stars light up in order (watch), then tap them back in the same order (repeat). Ends at Mars. | 10 |
| Power Bay · Breaker panel | **Reset the breakers** | A row of wanted lights, a row of current lights, five big lever switches. Flip until the rows match. | 10 |
| Hydroponics · Water pump | **Pump the water** | A tank with plants on top and a green "stop here" band below an overflow line; a pump handle beside it. Pump up and down, press DONE in the green. | 10 |
| Commons · Gun console (new: in the alcove at the bottom of Commons, by the hull guns) | **Shoot the asteroids** | View through the hull guns: rocks coming in, a dashed line where each will hit. Drag to aim, tap FIRE. Two seats: port gun and starboard gun, one player each. | 2 per hit |
| Sick Bay · Bio scanner | **Mix the medicine** | A recipe card with three coloured liquids in order; three vials and a flask with fill lines. Hold to pour each one and stop at its line. Also wakes a teammate frozen by a wrong accusation. | 5 |
| Lookout · Telescope | **Spot the comet** | A round telescope view of a star field; pan it and tap the blinking comet. The team's rocks then fall 30% slower for 20 s. | 5 |
| Signal Deck · Antenna relay | **Tune in** | An oscilloscope with Mission Control's wave (dashed) and yours; turn a dial until they line up. | 5 |
| Cargo Hold · Cargo hatch | **Secure the cargo** | Loose crates and a grid of slots; drag each crate into its slot before the timer runs out. | 5 |
| Watch Room · Camera console | **Reboot the cameras** | Three switches to match a pattern, then four camera feeds come back. Shows where everyone stood at the last sabotage: a mole clue. | 5 |

## Look

FTL-style pixel art from the ship art kit (`public/ship/art/pixels.js`) and the stage designs: the ship's light plate header with the room name, its repair sign as the icon (Commons needs a new one, a crosshair, since its old sign was the air filter), a points chip in the tier colour, an amber instruction line, and one chunky pixel button at thumb height.
