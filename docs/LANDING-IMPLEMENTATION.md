# Landing animation: how to put it in the game

**Status:** drawn and wired in (29 Nov): phone brake and ending (`play/view.js`, `play/play.js`), dotted way down on the big screen (`screen/lanes.js`), `thud` at contact. After an early brake the ending loops its last scene (2.1 to 2.6 s) until Mars, then the dust curtain clears to Mars. Still to check on a real phone.

**Task (fix plan C1):** show the landing animation on the phone, and use **all** of the landing stage design, [landing.png](design/stage-drafts/landing.png). Today only parts of it are used. Do not redraw the art.

Look: [soft storyboard](design/landing/storyboard-soft.png) · [crash storyboard](design/landing/storyboard-crash.png) · [all pieces](design/landing/pieces.png) · [the three sites](design/landing/sites.png) · [description](design/landing-touchdown.md). Playing preview: `/landing-art/` on the game server.

## What the art gives you

```js
import { drawBrake, drawEnding, prepare, wayDown, ENDING_SECONDS, CLEARING_FROM } from "/landing-art/art/timeline.js";
import { suitOf } from "/suit/art/sprites.js";
```

| Call | When | Arguments |
|--|--|--|
| `prepare(w, h, { team, suit, who })` | Once, when the landing stage begins | `w`, `h`: the phone view in CSS pixels. It builds the pieces a frame at a time, so none is built mid-animation |
| `drawBrake(ctx, w, h, { team, site, t, brakedAt, barBottom })` | Every frame while braking | `team`: id. `t`: `team.stageTime - team.landingAt + since`. `brakedAt`: the `t` at which this phone tapped BRAKE, else `null`. `barBottom`: `Math.round(h * 0.38) + 70` |
| `drawEnding(ctx, w, h, { team, site, soft, accuracy, t, suit, who })` | For 3 s from the `touchdown` event | `soft`, `accuracy`: from the event. `t`: seconds since it. `suit`: `suitOf(player)`. `who`: `{ image }` once the selfie has loaded, else `{ kind: "grin" }` (or `"flat"`, `"wow"`) |

Each call draws one whole frame and keeps no state. The art picks its own pixel scale.

## Phone changes (`play/view.js` `drawLanding`, `play/play.js`)

1. **Vote:** unchanged.
2. **Brake:** replace the backdrop, chute and lander with `drawBrake`, then draw the brake bar and its words on top, as now.
3. **Ending:** keep its own record from the `touchdown` event (the event's fields, the team, the site and a start time) and draw `drawEnding` on the view while `t < 3`.
   - When time runs out, **the touchdown and the change to Mars arrive in the same tick.** The `stage` event handler clears `touchdown` today, so the ending must be kept separately and play over the Mars view.
   - From `t >= CLEARING_FROM` (2.8) only thinning dust is drawn: draw the Mars view first. Before that the ending covers the whole view.
   - While it plays, skip the "SOFT LANDING / HARD LANDING" flash and the Mars stage flash: the art has its own plates.
4. Remove the old touchdown picture (site card with the lander) from `drawLanding`.

If everyone brakes early, the ending starts at once, wherever the descent has got to. That is intended.

## Using all of landing.png

| On landing.png | Phone today | Big screen today | What to do |
|--|--|--|--|
| Planet, moon, three sites with pins and names | Yes, with the top cut off | Yes | Phone: `drawBrake` pans over all of it |
| Ship waiting in orbit | No | Yes | In `drawBrake` |
| Dotted way down to the site | No | No | In `drawBrake`. **Big screen:** in `screen/lanes.js` `landing()`, scale the context by 2 and call `wayDown(ctx, from, to, t)` in the backdrop's pixels, from the lander to `(SITES[id].x + 48, SITES[id].y + 40)` |
| Lander in team colours | Yes | Yes | In the new art |
| Braking flame | No | Yes | In the new art |
| Striped parachutes | Yes | Yes | In the new art, with release and tear |
| Crater | No | Yes | New one for each site |
| Dust | No | Yes | New, in each site's colours |
| Hard landing | Yes | Yes | Phone: a new wreck. Big screen: unchanged |
| Three site cards | Vote buttons and touchdown | Touchdown | Vote buttons unchanged; on the phone the touchdown becomes a full scene |

## Done when

- The phone shows the descent while braking, with the bar still easy to read, on a small (375 px) and a large phone.
- Both endings play, including when the stage ends at the same moment.
- The big screen shows the dotted way down.
- Checked on a real phone: smooth, and the player's own astronaut appears.
- Tests pass.

## Not included

- **Touchdown sound:** the task mentions one; none was made. `screen/sound.js` already has a `thud`.
- The animation has been checked on a desktop only (about 4 to 10 ms a frame once the pieces are built).
- One change to existing art code: `stage-drafts/art/landing.js` now exports `crystal` and `peak`.
