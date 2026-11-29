# Ground Control

A whole room flies one space mission on their phones: selfie → your face on your character → launch from Earth → tasks on the ship's voyage → land on Mars → build a base. Three random teams race in three lanes on the big screen; each stage pays up to a fixed share of 500 points, by points per player, so team size gives no advantage (moles are switched off for now). Phones only, plus one big screen on the projector.

Cloud Computing group project (IE, Segovia): Tal Mizrahi, Yasen Dzhenkov.

**Start here: [docs/CONTEXT.md](docs/CONTEXT.md)** (decisions so far), then [docs/GAME.md](docs/GAME.md) (how the game plays) and [docs/PLAN.md](docs/PLAN.md) (stages, architecture, event-driven parts, message contract, tasks). Handout: [docs/HANDOUT.md](docs/HANDOUT.md).

## How to run it

**Play the live version:** open `/screen/` on the big screen and `/play/` on the phones at our Azure address (on the deck's demo slide). Starting a game needs the host key: ask us.

**On your own laptop** (needs Docker; no Azure, no key):
```
git clone https://github.com/yasendzhenkov/ground-control && cd ground-control/src/game-server
docker build -t ground-control . && docker run --rm -p 8080:8080 ground-control
```
Then open http://localhost:8080/screen/ (big screen), http://localhost:8080/host/ (Start, Add bots, Reset) and http://localhost:8080/play. Without Docker: `npm ci && node server.js` in the same folder (Node 24). Phones over plain http get no camera, shake or tilt (iOS allows them only on https), so locally play with bots, or arrow keys on a laptop. Selfie faces and the director need the Azure functions; without them the game still runs.

**Your own copy in Azure:** follow [infra/README.md](infra/README.md): `az login`, fill `terraform.tfvars`, set a host key, `./up.sh`; `./down.sh` removes it all.

Layout (from the handout): `infra/` Terraform · `src/<component>/` one folder per component · `docs/` diagram, evidence, plan.

The full report (11 sections from the handout) will replace this README before 14 Dec.

## Report outline (to write before 14 Dec)
Where each of the handout's 11 sections already has material, and what is still missing.

| # | Section | Material today | Still to do |
|--|--|--|--|
| 1 | Problem | [PLAN.md](docs/PLAN.md) §1 | Rewrite as the report's paragraph |
| 2 | Architecture | [PLAN.md](docs/PLAN.md) §3 (diagram), [AZURE-OPTIMIZATION.md](docs/AZURE-OPTIMIZATION.md) | Diagram as an image; one line per component with "why not the obvious alternative" |
| 3 | Azure ↔ AWS | [PLAN.md](docs/PLAN.md) §3 table | Copy in |
| 4 | Deploy and tear down | [infra/README.md](infra/README.md) | Exact commands from a fresh clone, checked by someone who is not the host |
| 5 | Cost | [COST.md](docs/COST.md) (estimate, sources, date) | Actual spend from the subscription ($1.67 of $100 on 29 Nov) and why it differs |
| 6 | Reliability | [COST.md](docs/COST.md): composite SLA, redundancy per store, failed events | Copy in |
| 7 | Security | [infra/README.md](infra/README.md): who needs which role, identities and roles | Copy in |
| 8 | Scale | [COST.md](docs/COST.md) and [infra/README.md](infra/README.md): what saturates first | Load test in Azure for the number |
| 9 | Limitations | Running game lost on a restart (PLAN.md §3) | Full list after the demo |
| 10 | Team | [PLAN.md](docs/PLAN.md) §7 | Table of who did what |
| 11 | AI acknowledgement | [AI-LOG.md](docs/AI-LOG.md) | Course format (Session 1) |

Also before 14 Dec: cite the reference image the ship floor plan was traced from (`src/game-server/public/ship/README.md`, "Layout and source": source not recorded yet).
