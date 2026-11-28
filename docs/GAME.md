# Ground Control: game design v3 (3 teams, a race, moles, pixel art)

Cloud side, budget, tasks: [PLAN.md](PLAN.md).
**New in v3 (Yasen, 27 Nov):** three teams · the big screen split in three lanes · pixel art · it is a race (since 28 Nov: the team with the most points wins) · one secret mole per team · extra ideas to make it more fun (marked ★).

## The race
Three teams, three lanes on the big screen, one per team. Every team goes through the same 4 stages **at its own speed**: finish a stage's goal and you move on at once, while the others are still stuck. A strip along the top shows the three ships on the route Earth → planet, so the room always sees who is ahead. **The team with the most points wins** (Tal, 28 Nov): leaving launch and landing 1st/2nd/3rd pays 10/5/0, voyage and Mars tasks pay points, and the first teams with every Mars module running get 10/5/0. Mars runs until the game ends, so everyone keeps scoring.

Each stage has a time cap so the game always ends in 5 minutes. A team that hits the cap moves on anyway, with a handicap in the next stage.

| Part | Goal | Cap |
|--|--|--|
| Team draw + secret role | — | 15 s |
| 1 Launch | Fuel to 100 % | 30 s |
| 2 Ship voyage | Solo tasks at 13 stations, for points | 135 s |
| 3 Landing | Touch down | 35 s |
| 4 Mars base | Build the base and keep it running, for points | 70 s (until the game ends) |
| Finish + mole reveal | — | 15 s |

## Before the clock: join and face scan
- Phone: name → selfie in the oval → your photo comes back as **your character's face: a flat (2D) round head** (the avatar function in the cloud cuts the face out and sizes it) → "Arm sensors".
- Big screen: the lobby; each new character drops in with its face and name.

## Team draw and secret role (15 s)
- Host presses Start. The big screen deals all the faces into **3 random teams**, sizes differing by at most 1.
- Every phone shows a "CLASSIFIED" card: hold to reveal. Most say **CREW**. One per team says **MOLE: you secretly work for Team ___**. Everyone has to hold to read, so nobody can spot the mole by watching phones.

## The moles
- **Who:** one random player per team. Moles form a ring: the mole in Red works for Blue, the mole in Blue for Green, the mole in Green for Red.
- **What they want:** their secret team must finish ahead of the team they sit in. They play normally and sabotage when nobody is looking.
- **How:** the mole's phone looks like everyone else's, plus a hidden gesture (press and hold the team badge) that fires one sabotage. It recharges for 20 s.

| Stage | Sabotage |
|--|--|
| Launch | **Vent fuel:** the team's fuel drops |
| Ship voyage | Not built yet (the old Flight stage had **cut a wire**) |
| Landing | **False reading:** the green zone shifts on teammates' phones for 3 s |
| Mars base | **Loose bolts:** the nearest running module stops and must be started again (no points the second time) |

- **The clue:** the lane flashes "SABOTAGE!" the moment it happens. The team knows when and where, not who.
- **Catching the mole:** every phone has the team roster. Tap a face to mark a suspect, any time, without stopping play. When more than half of a team marks the same person, the verdict fires:
  - right: the mole's sabotage is switched off for the rest of the game and the team gets a 5-second boost;
  - wrong: the innocent player is frozen for 5 s and the mole's sabotage recharges at once. One verdict per team per stage.
- **Nobody sits out:** a caught mole keeps playing as crew.
- **★ The reveal:** at the end the big screen unmasks the three moles one by one. Awards: **best mole** (most damage, never caught), **best detective** (first to mark the real mole).
- Teams with fewer than 4 players get no mole.

## Stage 1: Launch
Shake to fuel. Team fuel = average shake per player (fair for uneven teams). At 100 % the rocket lifts off and the team's lane scrolls up into space.
★ **Rhythm bonus:** a beat pulses on the phones; shakes on the beat count double, so a team that finds the rhythm together launches first.

## Stage 2: Flight
The team's ship flies up its lane through asteroids. Half the team are **gunners** (tilt to aim, tap to fire), half are **engineers** (walk inside the ship, hold FIX 2 s on the room that was hit). Roles swap at half time. Distance covered per second depends on the hull: a damaged ship flies slower.
★ **Ricochet:** an asteroid you shoot splits, and the pieces drift into the next lane. Good shooting is also an attack.
★ **Whole-room events** from the mission director, same for all three teams: **SOLAR FLARE** (put your phone face down for 3 s or your ship takes damage: the whole room slams phones on desks), **SILENT RUNNING** (hold the phone perfectly still for 3 s).

## Stage 3: Landing
Vote one of 3 sites (10 s), then every phone gets a sliding bar: tap BRAKE in the green zone. The team's average decides: soft landing = straight to the base; hard landing = a crater and a few seconds digging out (everyone taps).
★ Each site changes the base stage: **Ice crater** (4 modules instead of 5), **Flat plain** (walk faster), **Ridge** (the lander is closer to the plots).

## Stage 4: Base
**Build it and bring it to life** (28 Nov; rules: [design/mars-tasks.md](design/mars-tasks.md), art: `public/mars-drafts`, code: `stages/mars.js`). Carry each module from the lander to a plot near it (+5), then anyone starts it with a short task on the phone (+10): seal the habitat airlock, unfold and aim the solar panel, plant the greenhouse seeds, aim the antenna at Earth, plug in the garage rover. Then keep it running: drill ice (+2), Solar makes batteries; ice + battery to the greenhouse (+5 each) grows food in 10 s; food to the habitat (+15, +5 more with the antenna). A running garage makes the team 15% faster. The first teams with every module running get 10 / 5 / 0; everyone keeps scoring until the game ends. A mole's "loose bolts" stops the nearest running module (starting it again pays nothing).
★ **Dust devil:** the director sends one across the lane; anyone it touches drops what they carry.
★ **Finished teams** do not just wait: their taps send fireworks over their base, and they can watch the others struggle.

## Finish (15 s)
Podium 1-2-3 with finish times, then the mole reveal, then awards. ★ Each phone gets a **hero card** with a title earned in the game ("Trigger happy", "Butterfingers", "The Mechanic", "Human metronome").
★ **Mission poster:** a pixel-art team photo of all the faces standing at their base, saved in the cloud, with a link to keep it.

## Also ★
- **Chiptune soundtrack** made by code on the big screen: each team has its own instrument, and a team's layer joins the music as it reaches each stage, so the room hears the race.
- **Mission Control button** for the professor: once per game he can send a meteor shower at the team in the lead.

## What to design, stage by stage (pixel art, our own drawings; heads are flat 2D discs with the selfie on them)
One palette for the whole game, plus one accent colour per team (red, blue, green). Big screen: 3 lanes, each a tall strip, with the race strip on top.

| Part | Big-screen lane | Phone screen | Sprites and effects | Sound |
|--|--|--|--|--|
| Join + draw | Lobby of characters; the 3-team shuffle | Name, face oval, face reveal, "CLASSIFIED" card | Round 2D head with the selfie on it, pixel body in 3 colours, team badges | Blip per face, drum roll, stamp |
| 1 Launch | Launch pad, tower, sky turning to stars | Fuel gauge, beat pulse, big SHAKE | Rocket (3 colours), flame, smoke, countdown digits | Rumble, beat, lift-off |
| 2 Flight | Ship cut-away (our 13-room ship) flying through asteroids | Gunner: crosshair pad + FIRE. Engineer: joystick + FIX | Asteroids in 3 sizes + fragments, laser, explosion, room alarm stripes, sparks, repair icons per station | Laser, hit, alarm, fixed |
| 3 Landing | Planet from orbit with 3 sites, then the descent | 3 site cards, brake bar | Lander, parachute, dust, crater | Wind, thrusters, thud |
| 4 Mars base | Mars from above: lander, plots, ice pool, drills, cables, supply pads, growth ring, points and time left, feed ([design/mars-drafts](design/mars-drafts/)) | Top bar with points and time; joystick + one button that says what it does (LIFT, PLACE +5, ASSEMBLE +10, DRILL, DELIVER +5, DELIVER FOOD +15, BUSY); arrow to the next useful thing; 6 task screens | 5 modules in 4 states, ice drill, ice / battery / food crate, dust devil | Clank, storm, fanfare |
| Finish | Podium, mole reveal, awards | Hero card | Mask-off animation, fireworks, poster frame | Fanfare, sting |
| Always | Race strip: Earth, route, planet, 3 ship icons | Roster with suspect marks, hidden mole gesture | "SABOTAGE!" flash, frozen and boost effects | Sabotage sting |

**The pixel-art style is Tal's Ship design V1** (`src/game-server/public/ship-design-v1`, pictures in `docs/design/ship-design-v1`): layered hull plates, tiled floors, sliding orange doors, furniture in all 13 rooms, small crew, red alarm rooms. Every other scene (launch pad, asteroids, planet, base) is drawn with the same tools (`art/pixels.js`, `art/kit.js`) and palette. The game's ship in `public/ship` uses that design and its floor plan (28 Nov).

## Build order (the top of the list always demos)
1. Join, heads with the selfie, 3-team draw, 3 lanes, race strip, bots
2. The 4 stages, plain versions, racing
3. Moles: roles, sabotage, suspects, reveal
4. ★ extras, in this order: whole-room events, ricochet, rhythm bonus, hero cards, soundtrack, poster, Mission Control button
