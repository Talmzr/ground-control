# Ground Control: game design v3 (3 teams, a race, moles, pixel art)

Cloud side, budget, tasks: [PLAN.md](PLAN.md). Messages: [PROTOCOL.md](PROTOCOL.md). **Mobile only** (Yasen, 28 Nov): every player uses a phone, plus one big screen on the projector.
**New in v3 (Yasen, 27 Nov):** three teams · the big screen split in three lanes · pixel art · it is a race (since 28 Nov: the team with the most points wins) · one secret mole per team · extra ideas to make it more fun (marked ★).

## The race
Three teams, three lanes on the big screen, one per team. Every team goes through the same 4 stages **at the same time**: since 29 Nov (Yasen) every stage runs its full time for every team, and finishing early pays points instead of an earlier start. A strip along the top shows the three ships on the route Earth → planet, so the room always sees who is ahead. **Points, no caps** (Tal, 29 Nov; numbers in `CONFIG`). Every point a team earns adds to one total, and **the team with the most points wins**.

| Stage | Points |
|--|--|
| Launch | 1st full tank 50, 2nd 40, 3rd 30 (`launchPoints`); tanks never filled rank after the full ones, fullest first |
| Ship (voyage) | every task point, for the whole 180 s |
| Landing | each player's own brake: bright green (middle) 10, light green 5, red 0 (`landingPoints`) |
| Mars | every Mars point, until the game ends |

The podium also shows the points each team earned in each stage.

Each stage has a fixed time, the same for every team, so the game always lasts 305 s (about 5:05; landing went from 35 s to 10 s on 29 Nov).

| Part | Goal | Cap |
|--|--|--|
| Team draw | — | 15 s |
| 1 Launch | Fill the tank fastest (25) | 15 s |
| 2 Ship voyage | Collect as many task points as possible | 180 s |
| 3 Landing | Brake accurately (50) | 10 s (vote 4 s, brake 6 s) |
| 4 Mars base | Build the base and keep it running, for points | 85 s (until the game ends) |
| Finish + mole reveal | — | 15 s |

## Before the clock: join and face scan
- Phone: name → selfie in the oval → your photo shows **behind the glass of your astronaut's helmet** (Tal's "porthole with legs", [design](design/astronaut-suit.md), [how it works](SUIT-IMPLEMENTATION.md)) → "Arm sensors". No selfie: dark glass with dot eyes and a mouth; bots a green line.
- **Suit colour:** each player gets a random one of twelve (from those least used); in the lobby the phone shows all twelve and a tap changes it at once on every screen. The phone remembers it for the next game. It locks when the host starts; late joiners keep their random colour.
- **Antenna = team:** grey until the team draw, then red, blue or green.
- Big screen: the lobby; each new astronaut drops in with its face and name.

## Team draw and secret role (15 s)
- Host presses Start. The big screen deals all the faces into **3 random teams**, sizes differing by at most 1.
- Every phone shows a "CLASSIFIED" card: hold to reveal. Most say **CREW**. One per team says **MOLE: you secretly work for Team ___**. Everyone has to hold to read, so nobody can spot the mole by watching phones.

## The moles (switched off for now: `CONFIG.moles`, Yasen 29 Nov; the code stays for later)
- **Who:** one random player per team. Moles form a ring: the mole in Red works for Blue, the mole in Blue for Green, the mole in Green for Red.
- **What they want:** their secret team must finish ahead of the team they sit in. They play normally and sabotage when nobody is looking.
- **How:** the mole's phone looks like everyone else's, plus a hidden gesture (press and hold the team badge) that fires one sabotage. It recharges for 20 s.

| Stage | Sabotage |
|--|--|
| Launch | **Vent fuel:** the team's fuel drops |
| Ship voyage | **Break a room:** the room the mole stands in breaks (in a corridor nothing happens). Its task stops; any teammate repairs it by holding 2 s at its station |
| Landing | **False reading:** the green zone shifts on teammates' phones for 3 s |
| Mars base | **Loose bolts:** the nearest running module stops and must be started again (no points the second time) |

- **The clue:** the lane flashes "SABOTAGE!" the moment it happens. The team knows when and where, not who.
- **Catching the mole:** every phone has the team roster. Tap a face to mark a suspect, any time, without stopping play. When more than half of a team marks the same person, the verdict fires:
  - right: the mole's sabotage is switched off for the rest of the game and the team gets a 5-second boost;
  - wrong: the innocent player is frozen for 5 s (15 s in the voyage, where Sick Bay can wake them) and the mole's sabotage recharges at once. One verdict per team per stage.
- **Nobody sits out:** a caught mole keeps playing as crew.
- **★ The reveal:** at the end the big screen unmasks the three moles one by one. Awards: **best mole** (most damage, never caught), **best detective** (first to mark the real mole).
- Teams with fewer than 4 players get no mole.

## Stage 1: Launch
Shake to fuel. The tank needs 22 shakes per player (22 × the team's size), so every player shakes about the same in any team. 1st, 2nd and 3rd full tank get 50, 40 and 30 points. Every rocket lifts off together when the 15 s are up (30 s until 29 Nov). A phone that sends no shake in its first 4 s gets a TAP button instead (that phone only; a tap counts as a medium shake); phones that shake stay shake-only. Motion needs HTTPS on iPhones (a plain-http LAN address gives no sensor data).
★ **Rhythm bonus:** a beat pulses on the phones; shakes on the beat count double, so a team that finds the rhythm together launches first.

## Stage 2: Ship voyage
Rules and numbers: [VOYAGE-IMPLEMENTATION.md](VOYAGE-IMPLEMENTATION.md); code: `stages/voyage.js`; task screens: `public/tasks`. Every team has its own copy of the ship (Tal's Ship design V1) and **everyone walks it** on the phone. The voyage always runs the full 180 s; finishing every task does not end it early (Tal, 29 Nov). At each of the 13 stations a solo task of 5-10 s pays 5, 10 or 15 points; then that station cools down (4-30 s, depending on the job) before it pays again. No target and no ceiling: collect as many points as the team can.
- **Gun console** (Commons, two seats): the asteroid shooting, a 10 s turn, +2 a hit, −5 for a rock that reaches the ship. No cooldown, so anyone can take a seat again at once; from a player's 3rd hit in a row (no teammate hit in between) each hit pays half (+1), so it pays to take turns.
- **Broken rooms:** a mole's sabotage or the cloud director breaks a room. Its task stops and nobody can use it until a teammate holds 2 s at its station (no points; counts as a fix). Every screen shows a break the same way, so nobody can tell a mole's from the director's.
- **Three support tasks do more:** Sick Bay wakes every frozen teammate; Watch Room shows that player alone four camera feeds: who stood where at the last sabotage; Lookout makes the team's rocks fall 30% slower for 20 s.
- **The director** (an Azure Function, every 10 s) chooses which room breaks, more often for the team clearly in the lead. Without Azure only moles break rooms.

## Stage 3: Landing
Vote one of 3 sites (4 s; a tie lands on the leftmost tied site), then every phone gets a sliding bar: tap BRAKE in the green zone (6 s). Each player's own brake adds to the team: bright green 10, light green 5, red 0. The team's average still decides a soft landing or a crater (no points). Every team reaches Mars together when the 10 s are up.
★ Each site changes the base stage: **Ice crater** (4 modules instead of 5), **Flat plain** (walk faster), **Ridge** (the lander is closer to the plots).

## Stage 4: Base
**Build it and bring it to life** (28 Nov; rules: [design/mars-tasks.md](design/mars-tasks.md), art: `public/mars-drafts`, code: `stages/mars.js`). Carry each module from the lander to a plot near it (+5), then anyone starts it with a short task on the phone (+10): seal the habitat airlock, unfold and aim the solar panel, plant the greenhouse seeds, aim the antenna at Earth, plug in the garage rover. Then keep it running: drill ice (+2), Solar makes batteries; ice + battery to the greenhouse (+5 each) grows food in 10 s; food to the habitat (+15, +5 more with the antenna). A running garage makes the team 15% faster. The first teams with every module running get 10 / 5 / 0; everyone keeps scoring until the game ends. A mole's "loose bolts" stops the nearest running module (starting it again pays nothing).
★ **Dust devil** (not built): the director sends one across the lane; anyone it touches drops what they carry.
★ **Finished teams** do not just wait: their taps send fireworks over their base, and they can watch the others struggle.

## Finish (15 s)
Podium 1-2-3 with finish times, then the mole reveal, then awards. ★ Each phone gets a **hero card** with a title earned in the game ("Trigger happy", "Butterfingers", "The Mechanic", "Human metronome").
★ **Mission poster:** a pixel-art team photo of all the faces standing at their base, saved in the cloud, with a link to keep it.

## Also ★
- **Chiptune sound** made by code, no audio files: on the big screen a quiet ambient bed per stage and a short sound per event (launch, task done, gun hit and miss, room broken, repaired, landing, Mars module started, points, podium), rate-limited for 30 players; light sounds on the phones (tap, task done, alarm, secret card), off with one tap. Not built: a team's own instrument joining as it reaches each stage.
- **Mission Control button** for the professor: once per game he can send a meteor shower at the team in the lead.

## What to design, stage by stage (pixel art, our own drawings; heads are flat 2D discs with the selfie on them)
One palette for the whole game, plus one accent colour per team (red, blue, green). Big screen: 3 lanes, each a tall strip, with the race strip on top.

| Part | Big-screen lane | Phone screen | Sprites and effects | Sound |
|--|--|--|--|--|
| Join + draw | Lobby of characters; the 3-team shuffle | Name, face oval, face reveal, "CLASSIFIED" card | Astronaut with the selfie behind the glass, suit colour per player, antenna in the team colour | Blip per face, drum roll, stamp |
| 1 Launch | Launch pad, tower, sky turning to stars | Fuel gauge, beat pulse, big SHAKE | Rocket (3 colours), flame, smoke, countdown digits | Rumble, beat, lift-off |
| 2 Ship voyage | The team's ship from inside (not rotated): station signs with points or seconds left, red broken rooms, teammates' heads, "+15" pop-ups, points and rank | Walking view of the ship, one button (START +15, HOLD TO REPAIR, WAIT 8, BUSY), arrow to a free station, 13 task screens | Room alarm stripes, repair signs, the gun console's rocks and laser | Task done, laser, rock hit, alarm, repaired |
| 3 Landing | Planet from orbit with 3 sites, then the descent | 3 site cards, brake bar | Lander, parachute, dust, crater | Wind, thrusters, thud |
| 4 Mars base | Mars from above: lander, plots, ice pool, drills, cables, supply pads, growth ring, points and time left, feed ([design/mars-drafts](design/mars-drafts/)) | Top bar with points and time; joystick + one button that says what it does (LIFT, PLACE +5, ASSEMBLE +10, DRILL, DELIVER +5, DELIVER FOOD +15, BUSY); arrow to the next useful thing; 6 task screens | 5 modules in 4 states, ice drill, ice / battery / food crate, dust devil | Clank, storm, fanfare |
| Finish | Podium, mole reveal, awards | Hero card | Mask-off animation, fireworks, poster frame | Fanfare, sting |
| Always | Race strip: Earth, route, planet, 3 ship icons | Roster with suspect marks, hidden mole gesture | "SABOTAGE!" flash, frozen and boost effects | Sabotage sting |

**The pixel-art style is Tal's Ship design V1** (`src/game-server/public/ship-design-v1`, pictures in `docs/design/ship-design-v1`): layered hull plates, tiled floors, sliding orange doors, furniture in all 13 rooms, small crew, red alarm rooms. Every other scene (launch pad, asteroids, planet, base) is drawn with the same tools (`art/pixels.js`, `art/kit.js`) and palette. The game's ship in `public/ship` uses that design and its floor plan (28 Nov).

## Build order (the top of the list always demos)
1. Join, heads with the selfie, 3-team draw, 3 lanes, race strip, bots (done)
2. The 4 stages, racing (done: launch, ship voyage, landing, Mars base)
3. Moles: roles, sabotage, suspects, reveal (done)
4. ★ extras: sound (done), hero cards (done); not built: rhythm bonus, ricochet, dust devil, poster, Mission Control button
