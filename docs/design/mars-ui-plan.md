# Mars UI art: how it was made

**Written:** 28 Nov 2026, Tal with Claude Code. **Source:** [mars-tasks.md](mars-tasks.md). **Branch:** `mars-ui`, from `voyage`.
**Scope (Tal):** art only. No playable screens, no game code, no server changes.

## What the repository gave

| Already there | Reused for |
|--|--|
| `tasks/art/screen.js`: header plate, instruction, deck, buttons | The frame of every Mars task screen, so they match the ship tasks |
| `stage-drafts/art/base.js`: ground, pool, cliff, modules, plot, lander, dust devil | The map |
| `stage-drafts/art/landing.js`: `SOIL`, `ICE` palettes | Mars backgrounds, ice, the drill |
| `ship/art/pixels.js`, `ship/art/kit.js` | Pixel drawing, raised metal, domes, pipes |
| `screen/art.js`: pixel text, panels, characters | Phone and big-screen pictures |
| `screen/lanes.js` voyage lane | Big-screen layout: points largest, rank, time, feed, rising points |
| `play/style.css` | Phone top bar, joystick and chunky button |

## Pictures

In [mars-drafts](mars-drafts/):

![Assembly tasks](mars-drafts/tasks-assembly.png)
![Garage, drill and endings](mars-drafts/tasks-more.png)
![Map pieces](mars-drafts/pieces.png)
![Phone](mars-drafts/phone.png)
![Big screen](mars-drafts/big-screen.png)

## Choices made where the brief says nothing (change any)

| Topic | Choice |
|--|--|
| Flat plain, "ice far away" | Its pool is drawn bottom left, far from the plot row |
| Ice drills | Ice crater: two at the pool edge. Ridge: one. Plain: one, bottom left |
| Supply pads | Below and right of the module |
| Cables | solar to greenhouse to habitat, antenna to habitat |
| Running greenhouse | Shows icons for what it still needs |
| Habitat gauge | The green zone is the top end of the scale |
| Points chip | "+10", as the brief asks, in place of the ship screens' plain number |
| Big screen | Score panel top centre of each lane. The top strip in the picture is a title; the game's race strip is not redrawn |

## For whoever builds it

The pictures are single moments. Controls, timing and win rules are in the brief. The screen code draws a moment from a few values (for example `turns`, `pressure`), which can become the live task's state. The brief's 6 unit snap distance for the garage plug looks tight for a thumb; try it on a phone.
