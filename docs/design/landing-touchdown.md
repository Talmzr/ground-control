# Landing touchdown on the phone: art description

**Written:** 29 Nov 2026, Tal with Claude Code. **Status:** approved with the extras, and drawn (29 Nov). Nothing is wired into the game: [LANDING-IMPLEMENTATION.md](../LANDING-IMPLEMENTATION.md). Pictures: [soft](landing/storyboard-soft.png), [crash](landing/storyboard-crash.png), [pieces](landing/pieces.png), [sites](landing/sites.png). Wording is "CRASH!"; no sound was made.
**Changed while drawing:** the first two seconds are the planet scene of [landing.png](stage-drafts/landing.png) itself, and after a crash the astronaut stands up beside the wreck, not out of the top hatch.
**Task:** fix plan, part C1: the lander coming down, parachute, dust on touchdown, a "soft landing / crash" moment and a touchdown sound.
**This page covers the art.** Wiring it into the game is a later step.

Marks used below: **[Must]** the task needs it. **[Extra]** my suggestion, cut it if you like.

## 1. Style and frame

| Rule | Value |
|--|--|
| Look | The same pixel art as the ship, Mars and the landing stage drawings: `pixels.js` palette, ink outline `#15141b`, three flat tones, light from the upper left, dithering only on sky and ground |
| Ground colours | The stage's `SOIL` (rust) and `ICE` (blue-white) ramps, so the touchdown matches the site cards and the Mars map that follows |
| Art canvas | 216 x 264 art pixels, shown at 2x on the phone |
| Always visible | The bottom centre 184 x 168 (the view on a small 375 x 667 phone). Everything important stays inside it; taller phones just see more sky |
| Anchor | Ground fixed to the bottom, sky grows upwards |
| Team | Chute stripes, lander bands, flag and antenna in the team colour |

## 2. The timeline

The brake lasts up to 6 s. The result arrives when everyone has tapped or time runs out, so the ending is one **3-second piece** that starts at that moment. It plays on the landing screen, or over the start of Mars if the stage has just ended. Today a full-screen colour flash announces the result; this ending takes its place when it is wired in.

### While braking (up to 6 s)

| Time | What you see |
|--|--|
| 0 to 2 s | High up. Black sky and stars, the pink atmosphere band low down, the chosen site small below. Lander swings under its open chute |
| 2 to 4 s | Sky warms to dusty rose. Far hills rise into view. The site is mid-sized |
| 4 to 6 s | Low. The full-size ground slides up. The lander's shadow appears, small and faint |
| When you tap BRAKE | A burst from the engine, a small upward bob, a "BRAKED" stamp, then a steady small flame |

The chute swings once every 1.6 s, in step with the brake bar. The brake bar stays where it is today and the lander flies below it, drawn at half size on small phones so both fit. The ending uses the whole picture at full size.

### The ending: soft landing

| Time | What happens |
|--|--|
| 0.0 to 0.3 | Chute lines let go. The canopy folds and drifts up and out of frame. Engine at full flame |
| 0.3 to 0.6 | Final drop. The shadow grows and darkens. Dust starts streaming sideways under the flame |
| 0.6 | **Contact.** Flame cuts. Legs bend, body dips 3 px |
| 0.6 to 1.2 | A low dust ring rolls out from both feet and thins away. Legs spring back |
| 0.9 | The green "SOFT LANDING!" plate drops in and bounces once |
| 1.2 | Hatch slides up, warm light inside, a short ladder unfolds |
| 1.4 to 1.9 | **[Extra]** Your astronaut hops out in an arc and lands with a squash |
| 1.9 to 2.6 | **[Extra]** Cheer hop, mitts up. A team flag unfurls beside them. Two small sparkles |
| 2.6 to 3.0 | A dust curtain sweeps across and clears to Mars |

### The ending: crash

| Time | What happens |
|--|--|
| 0.0 to 0.3 | Chute tears away. The flame coughs twice with black puffs |
| 0.3 to 0.6 | The lander drops too fast, already tilting. Short speed lines above it |
| 0.6 | **Impact.** One orange-white flash frame. The picture shakes for 0.4 s |
| 0.6 to 1.3 | A tall dust and rock burst. Chunks fly in arcs. Cracks shoot out along the ground. The crater opens |
| 0.9 | The red "CRASH!" plate slams in at a slight angle and jitters |
| 1.1 | The lander settles, tipped about 20 degrees into the crater, one leg snapped |
| 1.4 to 2.0 | The torn chute floats down and drapes over one side |
| 1.6 to 2.6 | Smoke rises, sparks flicker, the beacon blinks red. **[Extra]** Your astronaut pops out of the top hatch, dazed, stars circling, then raises one mitt: still alive |
| 2.6 to 3.0 | The same dust curtain to Mars. The plate's second line reads "DIGGING OUT" |

```
 SOFT                                  CRASH
+--------------------------+          +--------------------------+
|      [ SOFT LANDING! ]   |          |        [ CRASH! ]        |
|       team brake 82%     |          |        DIGGING OUT       |
|                          |          |            ~ smoke       |
|          _/lander\_      |          |      * o *  ~   .        |
|    flag   | hatch |      |          |        __/\ lander tipped|
|     |> o  /       \      |          |   . __/____\__chute      |
|=====|=/\===^=====^=======|          |====\__ crater ___/=======|
|  . . dust ring . .       |          |   rocks   cracks   rocks |
+--------------------------+          +--------------------------+
```

## 3. Every piece of art

### 3.1 Sky and distance [Must]

| Piece | Description | Size / frames |
|--|--|--|
| Descent sky | Three bands that blend with dithering: black space with stars, a thin glowing pink atmosphere, a dusty rose lower sky | 216 x 528, scrolled |
| Moon | The small grey moon from the landing backdrop, upper left, leaves the frame as you descend | reused |
| Orbiting ship | Your team's ship, tiny, drifting away at the top in the first second | reused |
| Wind streaks | Pale short dashes rushing upwards, shorter and fewer as you slow | 3 shapes |

### 3.2 The three landing grounds [Must]

Each in three distances (small, middle, full), so the ground comes closer in drawn steps and never as a blurry stretched picture.

| Site | Far layer | Landing spot | Props |
|--|--|--|--|
| **Ice crater** | Jagged blue-white ice wall | A round frozen pool with thin white cracks and a bright rim | 4 tall crystals, frost speckles, one crystal glint |
| **Flat plain** | Low rust hills, very flat horizon | Wide pale-orange flat with faint ripple lines | 3 rounded rocks, pebbles, a small old crater |
| **Ridge** | Two big peaks, dark right faces | A flat rock ledge with a light front edge | Boulders at the foot, a steep drop at one side |

Full size: 216 x 96 each. Middle 144 x 64, small 72 x 32. Each has a **crash version** of the spot (broken ice with dark water; blown-out soil; split ledge).

### 3.3 Lander [Must]

Based on the lander you already have (64 x 56: cream cabin, round blue window, orange hatch, gold-foil base, grey legs, team bands, red beacon, small dish).

| State | Description | Frames |
|--|--|--|
| Gliding | Upright, swaying 2 px under the chute, beacon blinking | 2 |
| Engine | Three-tongue flame, orange to white core, flickering | 3 |
| Brake burst | Ignition spark, a flame twice as long with a soft glow, fade | 3 |
| Coughing | Broken flame with two black puffs | 2 |
| Touchdown | Legs bent and body low, then a small rebound | 2 |
| Resting | Flame off, window lit warm, foot pads flat on the ground | 1 |
| Hatch open | Door slid up, warm yellow interior, a three-rung ladder | 3 |
| **Wrecked** | Drawn fresh, not a skewed copy: tipped 20 degrees, left leg snapped and lying beside it, antenna bent, dish hanging by its arm, cracked window, three torn foil patches showing dark metal, scorch marks | 2 (spark on / off) |

### 3.4 Parachute [Must]

Your striped canopy (84 x 62, team colour and white).

| State | Description | Frames |
|--|--|--|
| Open | Swings left, centre, right; the hem ripples; lines stay tight | 3 |
| Released | Lines go slack, canopy buckles into a fold and spins away upwards | 4 |
| Torn | One panel ripped, two lines flapping | 1 |
| Draped | Collapsed cloth with deep folds over the lander's side and the ground | 2 (settling) |

### 3.5 Dust, impact and smoke [Must]

All dust is drawn in the site's own colours (white-blue on ice, tan on rust).

| Effect | Description | Size / frames |
|--|--|--|
| Engine wash | Low wisps pushed left and right along the ground | 120 x 20, 4 |
| Soft dust ring | Two rolling clouds from the feet, flattening and breaking into dots | 160 x 36, 6 |
| Impact flash | One frame of orange-white around the contact point | full width, 1 |
| Crash burst | A tall column that mushrooms, then falls as clumps | 150 x 110, 8 |
| Rock chunks | Six shapes with ink outlines, thrown in arcs, resting where they fall | 4 to 10 px, 6 shapes x 2 turns |
| Wreck debris | Two bolts, a foil scrap, a hull panel, a snapped foot pad | 5 pieces |
| Ground cracks | Dark zigzags growing from the crater | 3 |
| Crater | A wider version of your pit: raised bright rim, dark bowl, spray lines | 128 x 48, 2 |
| Smoke | Dark grey puffs rising and thinning | 3 sizes, 4 |
| Sparks | Small yellow-white crosses | 3 |
| Settling haze | A few slow dots drifting after either ending | 2 |
| Dust curtain | A wall of dust that covers the view, then thins: the way into Mars | full view, 5 |
| Shadow | Soft oval under the lander that grows and darkens | 4 sizes |

### 3.6 Result plates and screen marks [Must]

| Piece | Description |
|--|--|
| **SOFT LANDING!** plate | A ship-style cream panel with corner rivets and a green stripe; large white pixel letters with an ink outline. Drops in, bounces once |
| **CRASH!** plate | A red panel with yellow-and-black hazard edges and a dent in one corner. Slams in tilted, jitters twice |
| Second line | "TEAM BRAKE 82%" with a ten-block meter (red, amber, green), or "DIGGING OUT" after a crash |
| BRAKED stamp | Small amber stamp beside the lander after your tap |
| Site tag **[Extra]** | A chip with the site's pin colour and name at the top while braking |
| Height ladder **[Extra]** | A thin ruler on the right edge with a lander marker sliding down |

### 3.7 Your astronaut [Extra]

Your own suit colour, selfie and team antenna, drawn at walking size (26 x 33) so they match the game.

| Pose | Description | Frames |
|--|--|--|
| Hop out | Crouch in the hatch, leap with boots tucked, land and squash | 3 |
| Cheer | Both mitts up beside the helmet, small bounce, antenna whipping | 2 |
| Dazed | Helmet tilted, mitts hanging, antenna bent over. Without a selfie: cross eyes and a wavy mouth | 2 |
| Stars | Three small yellow stars circling the helmet | 4 |
| Still alive | One mitt raised | 1 |
| Team flag | Short metal pole; the cloth unrolls and waves, with the team's shape on it (triangle, circle, square) | 4 |

## 4. Sound (not art)

The task asks for a touchdown sound. I will make it only if you say so. Soft: engine hiss fading, a double thump, three rising notes. Crash: a low boom, a crunch, a metal clank, two falling notes.

## 5. What you will get to approve

1. A **preview page** that plays both endings at phone size, with buttons for site and team.
2. Pictures in `docs/design/landing/`: a soft storyboard, a crash storyboard, a sheet of all pieces and a sheet of the three sites.
3. The drawing code, kept apart from the game in `src/game-server/public/landing-art/`.

## 6. Order of work

The demo is Monday 30 Nov, so I would draw in this order and show you after each group:

1. Lander states, chute, dust, both result plates, on the flat plain: a complete soft and crash ending.
2. Ice crater and ridge grounds, descent sky.
3. Extras: astronaut, flag, site tag, height ladder.

## 7. To decide

1. **Wording:** "CRASH!" as the task says, or "HARD LANDING" as the game says today. Recommended: "CRASH!".
2. **Astronaut and flag:** include them? Recommended: yes, they make the moment personal.
3. **Sound:** should I make it too?
