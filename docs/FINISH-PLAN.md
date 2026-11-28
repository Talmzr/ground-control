# Finish plan: presentation-ready for Mon 30 Nov (written 28 Nov, late)

Tal's main (0499485: voyage + Mars base) is the game. Nothing new is added; this list only gets it to a safe demo.
Rubric: demo 15 · architecture story 10 · questions 10 · timing 5 (docs/HANDOUT.md).

## Where we stand
| Part | State |
|--|--|
| Game: Launch → Voyage → Landing → Mars base | Built by Tal, 25 game tests + 6 function tests green |
| Moles in the voyage, director's job, Sick Bay / Watch Room / Lookout | Voyage step 5: being built (Yasen's lane now) |
| Azure (Container Apps, ACR, 3 Functions, Blob, Queues, Event Grid, identities, budget) | Live, but runs the old version (asteroids) |
| Deck (7 slides) | Done; still says "game tick → next event" and has a blank for real spend |
| Backup recording, Q&A drill, timing run | Not started |

## To do, in order (if time runs out, the top still demos)
1. **Step 5** (sabotage + repair, director picks which room breaks, the three task effects, hull removed). Tests green.
2. **Full local game**: 30 bots + 2–3 real phones, three teams, start to podium.
3. **Redeploy main to Azure** (`infra/up.sh`), then the full Azure check: selfie → face, director breaks rooms, debrief file saved, podium.
4. **Deck update**: director = "chooses which room breaks, harder for the leader"; no Flight or asteroid wording; real spend filled from the portal.
5. **Backup recording**: one full game on Azure, big screen + one phone (the handout asks for it).
6. **Q&A sheet**: one page, 10 likely questions with short answers, so both of us can answer any part.
7. **Timing run**: 8 minutes, said out loud, twice.
8. **Monday morning**: set min replicas to 1 an hour before class (no cold start in the demo), back to 0 after.

## Not before Monday (for 14 Dec)
Step 6 cleanup (delete flight.js / base.js, update GAME.md, ship-tasks.md, page READMEs), citation for the traced floor plan, Y9 load test, README report (11 sections), cost estimate vs actual.
