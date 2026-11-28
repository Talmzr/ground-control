# Mars base: tasks and supply chain (design brief)

**Written:** 28 Nov 2026, Tal with Claude Code. **Status:** design brief for the UI, chosen by Tal (ideas A + B). Built on 28 Nov on branch `mars` (stages/mars.js, public/mars/); see the status in the commit log.
**For:** designing the screens in a separate session. The rules are proposals; numbers are starting points to tune.

## The problem it solves

Base today is: carry five modules to five squares, done. There is nothing to *do* once a module is down, the landing site barely matters, and the team never has to work together.

**New idea in one line:** you don't just drop the base, you **build it and bring it to life**. Each module is **assembled** with a short phone task (like the ship voyage), and once running, the modules **feed each other** (ice → water → greenhouse → food → habitat). Every step scores points. The most points wins, as everywhere else in the game.

## Where it sits in the game

| Part | Time |
|--|--|
| Team draw | 15 s |
| Launch | 30 s |
| Ship voyage (13 tasks) | 135 s |
| Landing | 35 s |
| **Mars base** | **70 s** (until the game ends) |

Same rules as the voyage, so players already know them when they land:

- Everyone walks (joystick); one context button at thumb height.
- A task opens full screen at its spot, is **solo**, **5–10 s**, **one gesture**, with a one-line instruction.
- Walking away or **Close** cancels it. Done: green flash and "+10" rises. Fail: red shake, try again at once.
- Points on the big screen and the phone; no target, no ceiling.

## The map (one per team, seen from above)

The existing base design (`public/stage-drafts/art/base.js`, picture `docs/design/stage-drafts/base.png`): red-brown Mars ground from above, the **frozen pool** (ice, top right), the **cliff** (top left), craters, rocks, wheel tracks.

World 960 × 1680 units (as today). Things on it:

| Thing | Where | Look |
|--|--|--|
| Lander | bottom centre (480, 1400) | `landerTop(team)`: the top-down lander, legs to the corners, ramp up. The modules start here |
| 5 plots | a row across the upper half (y 320; on the ridge y 900) | `plot()`: orange corner marks, dashed square, white "+" |
| Ice drill | at the edge of the frozen pool | **new**: a small drill rig on a tripod beside the ice (ICE palette, steel legs, an orange warning light) |
| Supply pads | one small pad beside each running module | **new**: a 24 × 24 dark square with an amber edge where that module's output (battery, food crate) appears |
| Cables and pipes | between modules, drawn once both ends run | as in the base design picture: dark cable with a steel line; **lit** (team colour pulse) while something flows |
| Dust devil | wanders, decoration (and see Moles) | `devil(frame)`, three frames |

**Landing site changes the map** (this makes the vote matter):

| Site | Perk today | Mars supply |
|--|--|--|
| Ice crater | 4 modules, not 5 | Ice pool **next to** the plots: short ice runs. Two drills |
| Flat plain | walk 40% faster | Ice pool far away; long runs, but fast feet |
| Ridge | lander near the plots | **Mineral vein** in the cliff: a second resource for bonus points (optional, see "Later") |

## A. Building: carry, place, assemble

Each of the five modules goes through four states. The look must make the state obvious from across the room:

| State | Big screen and phone look |
|--|--|
| **On the lander** | `moduleArt(name)` sitting on the lander, normal colours |
| **Carried** | half size above the player's head (as today) |
| **Placed, not assembled** | on its plot, **greyed out** (desaturated, 60% opacity) with **orange scaffolding** lines over it and a blinking wrench sign: "needs assembly" |
| **Running** | full colour, a small **green light** on it, its supply pad appears, its cable to the next module lights up when supplied |

Points: placing a module **+5**, assembling it **+10**. A placed module can be assembled by **anyone** (not only who carried it).

### The five assembly tasks

Every task uses the same frame as the ship tasks (`public/tasks/art/screen.js`): 180 × 360 art pixels on the phone, plate header with the module name and station, its sign (13 × 12 pixel icon in an amber frame), a points chip ("+10", amber for "important"), an amber one-line instruction, the play area, one chunky button at the bottom, the progress strip. Background inside the play area: **Mars red-brown** (SOIL palette from `landing.js`), not the ship's space, so Mars tasks feel like a different place.

| Module | Task name | Instruction | What you do | What it looks like | Win / fail |
|--|--|--|--|--|--|
| **Habitat** | Seal the airlock | ROTATE, THEN HOLD | Turn the round hatch wheel (circular swipe) a full turn to lock it, then **hold** the button to pressurise | Top: the habitat dome from above (as `moduleArt("HABITAT")`, larger) with its door open. Middle: a round hatch wheel (steel, 6 spokes, red rim) like the Starboard Thruster wheel but white/teal. Under it a pressure gauge (half-circle, needle, green zone at the top) | Wheel locked + needle held in the green for 2 s. Releasing early: the needle falls back (no fail, just slower). 5–7 s |
| **Solar** | Unfold and aim | SWIPE OUT, TURN TO THE SUN | Swipe left and right to unfold the two folded panel wings, then drag a dial until the panel faces the sun | Dark blue panel cells (as in `moduleArt("SOLAR")`) folded like a book; each swipe opens one wing with a hinge animation. Then a small **sun** (amber disc with rays) moves along the top; an angle bar under the panel shows "% POWER", green when aligned | Both wings open and alignment ≥ 90% for 1 s. 5–6 s |
| **Greenhouse** | Plant the seeds | TAP THE POTS IN ORDER | Six soil pots light up one after another (watch), then tap them back in the same order | The greenhouse from above (`moduleArt("GREENHOUSE")`): glass roof frame, two rows of three pots. A pot lights with a green sprout when it flashes. Your taps plant a seed (brown dot → small sprout) | Right order: all six sprout and grow a leaf. Wrong pot: the soil puffs, the order replays. 6–8 s |
| **Antenna** | Aim at Earth | KEEP EARTH IN THE RING | Drag the dish's aim ring onto Earth, a small blue-green dot that drifts across a starry sky, and keep it there until the signal bar fills | Top half: night sky with stars (`space`/`stars` from `draft-kit.js`), a small Earth (blue disc, green blobs, as on the race strip). A dashed circle = where the dish points. Bottom: the dish from the side (white bowl, steel mast) turning as you drag. Signal bar with 5 bars | Signal full: 4 s total inside the ring. Leaving the ring drains it slowly. 5–7 s |
| **Garage** | Charge the rover | PLUG IN, THEN HOLD | Drag the cable plug from the wall to the rover's socket, then hold until the battery is full | Side view: corrugated garage wall (`moduleArt("GARAGE")` colours: grey ribs, orange stripe), a small six-wheel rover in team colour, a coiled orange cable with a plug. Battery icon on the rover fills in 5 segments | Plug seated (snaps when within 6 px) + battery full (3 s hold). Dropping the plug elsewhere: it springs back. 5–6 s |

Signs (13 × 12, drawn like the ship's repair signs): **airlock** (circle with a cross bar), **sun** (disc with 8 rays), **sprout** (two leaves on a stem), **dish** (bowl with a dot), **plug** (two prongs), and for B below **drill** (vertical bit with sparks), **crate** (box with a cross).

## B. Bring it to life: the supply chain (light version)

Once modules run, they need things from each other. Things are **carried**, one at a time, like a module (shown above the head, half size). Each delivery scores.

```
 ICE POOL ──drill──▶ ice block ──carry──▶ GREENHOUSE ◀──carry── battery ◀── SOLAR (running)
                                              │ (ice + battery: grows for 10 s)
                                              ▼
                                         food crate ──carry──▶ HABITAT  (+15, the big one)
 ANTENNA (running): sends a "report" for every food delivered (+5 for the team, automatic)
 GARAGE (running): the team walks 15% faster on Mars (the rover helps carry)
```

| Step | Who / where | Rule | Points |
|--|--|--|--|
| Drill ice | at the ice drill | Task (below); gives one **ice block** to carry | +2 |
| Battery | appears on Solar's pad every 8 s while Solar runs (at most 2 waiting) | Pick up with LIFT | 0 |
| Deliver to the greenhouse | stand at the greenhouse, DELIVER | needs 1 ice + 1 battery (any order, from anyone); then it **grows for 10 s** | +5 each delivery |
| Food crate | appears on the greenhouse pad when grown | Pick up | 0 |
| Deliver food | to the habitat | the habitat must be running | **+15** |
| Antenna bonus | automatic while the antenna runs | each food delivered also "reports home" | +5 |

So a team that builds smartly (solar and greenhouse first) and splits up (some drill, some carry) scores far more than one that just places modules.

### The ice drill task

| | |
|--|--|
| Name | DRILL THE ICE |
| Instruction | TAP WHEN THE BIT GLOWS |
| What you do | A drill bit spins down into the ice; it heats up in cycles (red → white glow). Tap DRILL when it glows white; three good taps break a block loose |
| Look | Side view: blue-white ice layers (ICE palette from `landing.js`, cracks in light cyan), the drill rig from the side (steel tripod, orange motor box with a warning light), the bit going down a little with each good tap, ice chips flying (2 × 2 white pixels). On success the block pops up: a cyan cube with a white highlight |
| Win / fail | 3 good taps. A tap at the wrong moment: the bit sticks for 1 s (no fail). 4–6 s |
| Cooldown | none per player; one player at a time per drill |

### Carried items (new small sprites, 16 × 16, outlined in ink like the modules)

| Item | Look |
|--|--|
| Ice block | cyan cube, white top-left highlight, a crack line |
| Battery | amber cylinder, green charge band, steel caps |
| Food crate | wooden box (wood palette) with green leaves sticking out of the top |

## The phone during Mars

- **Walking view** as today (top-down, follows you), but the ground is the base design (already in the game).
- Top bar: team points (as in the voyage), time left.
- **One context button**, its text says what will happen: `LIFT` (module or item), `PLACE +5`, `ASSEMBLE +10`, `DRILL`, `DELIVER +5`, `DELIVER FOOD +15`, `BUSY`, or nothing.
- An **arrow** points at the most useful next thing: a placed module that needs assembly, a waiting battery or food crate, or the drill.
- On a module that is not running yet, a small label "NEEDS ICE + BATTERY" (greenhouse) / "NEEDS FOOD" (habitat) tells what it wants.

## The big screen during Mars

The existing base lane, plus:

- **Points** as the largest number at the top of the lane, the rank among the teams, time left (as in the voyage lane).
- Module states as in the table above: grey with orange scaffolding → full colour with a green light.
- Cables between running modules **pulse** in the team colour when something is delivered.
- Supply pads show waiting batteries and food crates.
- "+15 ANA" lines (newest first) and a "+15" rising from the habitat on each food delivery.
- When the greenhouse grows: a small progress ring over it (10 s).

## Moles on Mars

The same hidden gesture, 20 s recharge, "SABOTAGE!" flash:

- **Loose bolts:** the nearest running module **stops** (back to grey with scaffolding) and needs assembling again (no points the second time, so it only costs time). Replaces today's "module pops back to the lander".
- Moles can carry, drill and assemble like anyone.

## Later (only if A + B work)

- **Dust storm (idea C):** the director function on Azure sends a storm; 10 s warning on every phone; players must stand inside the habitat or hold a module down; unsecured items blow away. Gives the director a real job on Mars.
- **Ridge minerals:** a vein in the cliff; mine and carry to the garage for +10.

## Proposed numbers (to tune in play)

| What | Value |
|--|--|
| Place a module | +5 |
| Assemble a module | +10 |
| Drill ice | +2 |
| Deliver ice or battery to the greenhouse | +5 each |
| Deliver food to the habitat | +15 (+5 more with the antenna running) |
| Greenhouse grow time | 10 s |
| Battery every | 8 s, at most 2 waiting |
| Garage running | walk +15% |
| Mars time | 70 s |
