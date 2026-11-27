# Ground Control: game design v2 (4 stages, 5 minutes)

Clock, cloud side, budget and open choices: [PLAN.md](PLAN.md). Where a choice in PLAN §9 is still open, this file describes option A.

## Before the clock: join and face scan
- **Big screen:** QR code + link, then a lobby where each new character drops in with their face and name.
- **Phone:** name (max 12 characters, filtered) → **face scan**: front camera with an oval, "fit your face in the oval", snap, see it on your character; Retake or Skip (skip = helmet with a visor) → **Arm sensors**, the one tap iPhones need before they share shake and tilt. Phones without sensors get tap and drag instead.

## 0:00 Team draw (15 s)
The host presses **Start** once everyone is in. The big screen shuffles all the faces and deals them into **2 teams at random**, sizes differing by at most 1. Each phone turns its team colour: "YOU ARE TEAM ___". Late joiners go to the smaller team. Nobody picks a team.

## 0:15 Stage 1: Launch (45 s)
- 5-second countdown, then **shake**.
- Team fuel = the **average** shake per player, so a team of 14 is not punished against 15.
- Both rockets rise as they fuel; first to orbit wins, the timer ends it anyway.
- Score: winner +100, other +60.

## 1:00 Stage 2: Flight (90 s)
Each team's ship flies through **one shared asteroid field**. The server splits every team in half:
- **Gunners:** tilt to move your crosshair (it shows your face), tap to fire. Small asteroid = 1 hit.
- **Engineers:** inside the ship, seen from above. An asteroid that gets through hits a room: it flashes red and the hull drains. Walk there with the joystick and **hold FIX for 2 s**.
- **At 0:45 the roles swap**, so everyone shoots and everyone fixes.
- The mission director (timer function) sends the waves, and bigger ones to the team in the lead.
- Score: +5 per asteroid, +10 per fix, hull left at the end.

## 2:30 Stage 3: Landing (45 s)
- **Vote (15 s):** 3 landing sites on the planet; the team's majority decides, ties at random.
- **Brake (20 s):** a bar slides on every phone; tap **BRAKE** in the green zone. The team's average accuracy decides how soft the landing is.
- **Touchdown (10 s):** both landers come down on the big screen.
- Score: up to +100.

## 3:15 Stage 4: Base (90 s)
- Each team on its site. Modules wait by the lander: habitat, solar panel, greenhouse, antenna, rover garage.
- Walk to a module, **hold** to lift it, walk it to a free plot, release.
- The director sends a dust storm now and then: walking slows for a few seconds.
- Score: +40 per module, +100 for a complete base.

## 4:45 Debrief (15 s)
Big screen: score per stage and the **winning team**. Phone: your card (face, team, what you did). The debrief function saves the mission to the database.

## Always
- **Fair teams:** every team score is an average or capped, so sizes do not decide the winner.
- **Disconnects:** the character goes grey; reopening the link brings the same player back.
- **Phones:** portrait, big buttons, nothing to read mid-action. Sound on the big screen, vibration on phones.
- **Test bots:** the host can add bot players, for testing, the load test, and to fill a small team.
- **Nobody sits out:** no knock-outs anywhere.

## After Monday
2-person faults, a giant asteroid for the whole team, real NASA asteroid names, site perks, modules that need several carriers, awards and a hall of fame, a Commander link for the professor.

## Look
Flat 2D seen from above, in the direction of Tal's FTL board: pale tiled floors, thick dark outlines, orange door bars, red striped rooms in alarm, one accent colour per team, near-black stars. Drawn by our own code, no copied art. Characters: a round head with the player's face, a simple body in team colour.
**First:** an original ship layout; today's `ship-map.json` is traced and must be replaced (PLAN §9, choice 4).
