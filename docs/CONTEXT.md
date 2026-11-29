# Context: how we got here (for Tal and for us)

- `HANDOUT.md`: copy of the professor's project handout (from github.com/fjsuarez/cloud-computing-labs `project/README.md`, 23 Nov). The original wins if they differ.
- `REQUIREMENTS-EXPLAINED.md`: the 7 requirements read as opportunities + room to expand.
- `PLAN.md`: the plan and task list. Edit it, don't fork it.

## Decisions so far (27 Nov)
1. **Direction:** an interactive game the whole class plays live on their phones, with movement and tapping (shake, tilt, vote, walk around). Rejected: plain data dashboards, an AI photo scavenger hunt.
2. **Game:** one space mission in stages: face scan → launch from Earth → ship/flight with faults → asteroid field → landing on a foreign planet → building a base.
3. **Face scan:** a goofy selfie inside a face oval (like banking-app sign-up), wrapped onto the 3D character. MVP first; AI background removal is a stretch.
4. **Teams:** two teams, assigned **at random** by the server.
5. **Maps:** spaceship + foreign-planet vibe, **our own art** (not copied from an existing game: copyright, and the handout asks us to cite what we didn't make).
6. **Data:** live game state in the game server's memory (fast); saved to Cosmos DB at each stage/mission end so the managed-store rule is met and a restart loses nothing. *(Never built that way, and replaced on 28 Nov: see 15.)*
7. **Scope:** the full game is playable on Monday 30 Nov; until 14 Dec we refine the back end and write the report.
8. **Lanes:** Tal = front end (screens, maps, characters, stage visuals). Yasen = cloud + back end (game server, functions, data, Terraform, cost, report). Both = talk, backup recording, Q&A drill.
9. **Pitch framing:** "Audiences at lectures and events sit passive; Ground Control turns any room into a live shared experience on the phones they already carry."

10. **Plan v2 (27 Nov evening):** 4 stages (Launch, Flight, Landing, Base), 5 minutes of play, Azure spend capped at €80.
11. **Flight:** gunners and engineers, swapping at half time. **Faces:** 3D heads in every stage. **Ship:** our own layout, drawing style kept for now. **Azure:** Yasen's subscription (one subscription only, per the handout; changed to Tal's, see 18). **Group:** the two of us.
12. **Plan v3 (27 Nov night):** three random teams in three lanes; a race, first base wins; one secret mole per team working for a rival team (ring); pixel art, with the selfie as a flat 2D face on a round head; ★ extras listed in GAME.md. This replaces "two teams" (4).
13. **Art:** Tal's Ship design V1 (FTL-inspired pixel art, all drawn by our code) is the style for the whole game. The game's ship uses it with its own floor plan (28 Nov).
14. **Faces are 2D (27 Nov, late):** the selfie is drawn flat on a round head; the 3D-head version was built and dropped.
15. **Azure, 28 Nov (branch `azure/optimise`, see AZURE-OPTIMIZATION.md):** Cosmos DB removed (its data had one reader); the director is triggered by a queue message from the game server instead of a 10-second timer; each game's result is one JSON file in Blob Storage. A restart still loses the running game: only finished games are kept. The image is built on the deployer's machine for linux/amd64 (ACR Tasks are paused on free credit).
16. **Who does what, 28 Nov evening (Yasen + Tal, by voice):** Yasen = the presentation and all of Azure/back end. Tal = the game's design, including changes to the stages. **The asteroid-shooting Flight stage is going**; Tal is redesigning what replaces it (his proposal: `docs/design/ship-tasks.md`). To make that safe, each stage's rules now live in their own file (`src/game-server/stages/`, how-to in its README) and the tests run on every push. **Open, because of this:** the director function's only real job today is sending asteroid waves. When the asteroids go it needs a new job (for example: which room breaks next, harder for the team in the lead) or it is removed; a function with no job is exactly what the handout calls collecting logos.
17. **Director function (Yasen, 28 Nov evening): it stays and gets a new job** in the stage that replaces Flight: it chooses what goes wrong next (for example which room breaks), harder for the team in the lead. Tal: when the new stage exists, give it a `director(g, team, ev)` part (stages/README.md); the function side is `src/functions/lib/director.js`.
18. **Azure subscription (by 29 Nov):** the system runs in **Tal's** Azure for Students subscription (region francecentral since 29 Nov, germanywestcentral before; resource group `ground-control-rg`, everything tagged `project=ground-control`). Tal signs in and runs `infra/up.sh` / `infra/down.sh`. This replaces "Yasen's subscription" in 11 and PLAN.md §9.5.
