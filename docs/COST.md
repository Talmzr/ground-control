# Cost, SLA and what saturates first

Region **germanywestcentral** (the only one of our 5 allowed regions we use; see `infra/README.md`).
Prices: **Azure Retail Prices API** (`https://prices.azure.com/api/retail/prices`, public), filter
`armRegionName eq 'germanywestcentral'`, `priceType eq 'Consumption'`, read **27 Nov 2026**, in USD and EUR.
Small unit prices come back as `0.0` in EUR (rounded), so every EUR figure here is **USD × 0.898**, the API's own
ratio (e.g. Container Registry Basic: EUR 0.1496 / USD 0.1666 = 0.898; Environment hour 0.0898 / 0.1).
Tier 0 prices of 0.0 in the API are the free monthly grants. Whether the Azure for Students offer gets all of them
is **not confirmed**, so the table shows the cost with and without them.

## Sizes and why

| Component | Size | Why this size |
|--|--|--|
| game-server (Container Apps, Consumption) | 1 vCPU, 2 GiB, min 0 / max 1 replica | Node runs the game on one core; measured game logic is 0.1–0.2 ms per 100 ms tick for 30–120 players (laptop, `bots`), so 1 vCPU is plenty; 2 GiB is the pair Container Apps requires for 1 vCPU. Max 1 because the live game is in process memory. |
| Container Registry | Basic | One image, a few pushes; Basic includes the storage we need; no geo-replication needed. |
| Functions | Flex Consumption, 512 MB instances, max 10 | The smallest instance; a 256 px JPEG resize needs far less. 10 × 0.25 cores stays inside the student quota of 15 cores. |
| Cosmos DB | Serverless, 1 region | A few thousand RU per game, idle the rest of the time: provisioned throughput (min 400 RU/s, always billed) would cost more. |
| Storage | Standard LRS, Hot, 2 accounts | Selfies (~300 KB each, deleted after a day) and 6 small queues; the second account is the Functions host's own. |
| Logs | Log Analytics PerGB2018, **0.1 GB/day cap**, 30 days | The cap is the cost control: logs can never exceed ~3 GB a month. |

## Monthly estimate

Assumptions for one month (30 days) with the resource group left up the whole time: the game server runs
**40 h** (tests, rehearsals, demo; zero replicas otherwise); ~50 games, of which ~10 with real phones (~30 people);
the director ticks every 10 s all month (259,200 runs).

| Component | Meter (USD, API) | Usage | Without free grants | With free grants |
|--|--|--|--|--|
| Container Apps | vCPU active 0.000024/s, memory active 0.000003/GiB-s; requests 0.40/M | 144,000 vCPU-s + 288,000 GiB-s (40 h × 1 vCPU, 2 GiB); requests ≪ 2 M | €3.88 (≈ €0.097 per hour running) | €0 — free 180,000 vCPU-s, 360,000 GiB-s, 2 M requests/month (pricing page, see below) |
| Container Apps environment | Consumption only: no management fee | — | €0 | €0 |
| Container Registry Basic | 0.1666/day | 30 days | €4.49 | €4.49 (no grant) |
| Functions, Flex on demand | 0.000037/GB-s above 100,000 GB-s; 0.000004 per 10 executions above 250,000 | director: 259,200 runs × 1 s minimum billed × 0.5 GB = 129,600 GB-s; avatar + debrief: a few thousand runs | €4.40 | €0.99 |
| Cosmos DB serverless | 0.305 per 1 M RU; 0.25/GB-month | ~0.36 M RU (director point reads 259 k × 1 RU + ~2 k RU per game × 50); < 0.1 GB | €0.10 | €0.10 |
| Storage (blobs + queues, 2 accounts) | blob write 0.054/10 k, other 0.0043/10 k; queue 0.004/10 k; hot LRS 0.0196/GB | ~250 k queue ops (server polls 2 queues every 2 s while up, host polling), ~260 k host blob ops (timer locks), ~3 k selfie writes, < 1 GB | ≈ €0.22 (op counts are our estimate) | ≈ €0.22 |
| Event Grid | 0.06 per 100 k ops above the first 100 k | a few thousand "blob created" events | €0 | €0 |
| Log Analytics (+ App Insights, which lands in it) | ingestion 2.99/GB above 5 GB; retention 0.13/GB-month | at most 3 GB (the cap) | ≤ €8.05 | €0 |
| Internet egress | 0.087/GB above 100 GB | 10 real-phone games × 0.7 GB (30 players, 300 s, measured state size, see Scale) ≈ 7 GB | €0.55 | €0 |
| **Total** | | | **≈ €21.7** | **≈ €5.8** |

Both are far under the **€80 cap**. The budget in Terraform is **80 in the subscription's billing currency**
(likely USD on a student subscription — unverified; 80 USD ≈ €71.8) with mails at 25 / 50 / 75 %.

Biggest levers: `./down.sh` after every work session removes the registry day rate and the director's 8,640 runs a
day (the two items that bill even when nobody plays); the game server already costs nothing at zero replicas.
For the project window (27 Nov → 14 Dec, 18 days) with the group left up throughout: ~60 % of the table.

**One price to watch:** the API lists *Azure Container Apps – Environment Management Hour*, USD 0.10/h
(€0.0898), effective **1 Nov 2026**. The pricing page (<https://azure.microsoft.com/pricing/details/container-apps/>,
read 27 Nov) says the Management meter *"applies to the Dedicated plan, private endpoint, and planned
maintenance"*, none of which we use (no `workload_profile`, no private endpoint, no maintenance window). If it ever
showed up on a Consumption environment it would be ~€65 a month on its own, so **check Cost Management the day after
the first deploy** (README: "Check spend").

Earlier figure corrected: PLAN.md §5 said ≈ €0.136 per running hour for the game server; the API meters above
give ≈ €0.097 (USD 0.000024 × 3600 + 2 × 0.000003 × 3600 = USD 0.108).

## What we actually spent
Filled in from Cost Management after the demo (README: "Check spend"), with why it differs from the estimate.

## Composite SLA

Source for every figure: **Service Level Agreements for Microsoft Online Services, November 17, 2026**
(<https://www.microsoft.com/licensing/docs/view/Service-Level-Agreements-SLA-for-Online-Services>, the .docx read 27 Nov 2026).

| Service | SLA | Section |
|--|--|--|
| Azure Container Apps | 99.95 % | "Azure Container Apps" |
| Azure Container Registry (Basic) | 99.9 % | "Azure Container Registry" |
| Azure Functions, Flex Consumption | 99.95 % | "Azure Functions" (Flex Consumption, Premium, Dedicated) |
| Storage, LRS, Hot, read and write | 99.9 % | "Storage Accounts" (queues are storage transactions too) |
| Event Grid | 99.99 % | "Event Grid" |
| Cosmos DB, single region, no zones | **99.99 % — unverified for serverless**: the SLA defines *Serverless Resources*, but its 99.99 % table is headed *"Service Credit for Provisioned Throughput Resources"*; we found no serverless figure. Used below as an assumption. | "Azure Cosmos DB" |

Paths (a hop through the same storage account is counted every time: pessimistic):

| Path | Chain | Composite |
|--|--|--|
| **Main: phone → Container Apps → game server**, warm (min replicas 1, demo day) | Container Apps | **99.95 %** |
| Main, waking from zero (pulls the image) | Container Apps × Registry | 99.85 % |
| Selfie upload | Container Apps × Blob | 99.85 % (if Blob fails the game still shows the raw photo from memory) |
| avatar | Blob write × Event Grid × queue × Functions × blob read × blob write × Cosmos* × queue | 99.43 % |
| director | Container Apps × Cosmos* (summary) × Functions × Cosmos* (read) × queue × queue | 99.68 % |
| debrief | Container Apps × queue × Functions × Cosmos* | 99.79 % |

\* Cosmos taken as 99.99 % (see above).

What the SLA does not cover, stated plainly: the game state lives in **one replica's memory**. If that replica
restarts, the running game is lost (players reconnect to a new lobby). No SLA figure includes that.

## Redundancy choice per data store

| Store | Choice | Why |
|--|--|--|
| Blob (selfies) | LRS: 3 copies in one datacenter | Selfies live one day by design (lifecycle rule); losing one costs a retake. ZRS/GRS would protect data we delete anyway. |
| Queues | LRS, same account | Messages live seconds; a lost director event is "no event that tick". |
| Cosmos DB | One region, no availability zones, default periodic backup | Hall-of-fame data is nice to keep, not critical; serverless keeps it near zero cost. Multi-region would double writes and is, per Microsoft's serverless docs, not offered for serverless accounts (not re-checked 27 Nov). |
| Live game | Process memory, no copy | Speed (10 updates a second to every phone); the trade-off above. |

## Failed events (PLAN.md §4)

| Event | Retry | After that |
|--|--|--|
| Blob created → Event Grid | Event Grid retries delivery to the queue up to 10 times within 60 min | dropped; the player keeps the raw photo |
| selfie-uploaded → avatar | 5 tries (host.json `maxDequeueCount`) | `selfie-uploaded-poison`; player keeps the raw photo. A file that is not a JPEG is logged and skipped at once (retrying cannot fix it). |
| director tick | none (timer) | no event that tick; the server also ignores events older than 20 s |
| mission-ended → debrief | 5 tries | `mission-ended-poison`; re-run by moving the message back (README) |
| director-events / avatar-ready → game server | redelivered after 30 s, 5 tries | dropped and logged |

## Scale: what saturates first

Measured locally with the bots (`game.js` + `bots.js`, full games, 27 Nov), state message size and what one
replica must send (state × 10 per second × every connected page):

| Players | State, average | Game logic per tick | Sent per second | Per 300 s game |
|--|--|--|--|--|
| 30 | 7.1 KB | 0.13 ms | 2.3 MB/s | 0.7 GB |
| 60 | 12.8 KB | 0.09 ms | 8.0 MB/s | 2.4 GB |
| 120 (our cap) | 23.9 KB | 0.18 ms | 29.6 MB/s (≈ 237 Mbit/s) | 8.9 GB |

The game rules are cheap; the **broadcast grows with players²** and is the first thing to saturate the single
replica (its network and the CPU spent in `ws.send`). The exact break point on a Container Apps replica is
**not measured yet** (task Y9: load test with simulated phones in Azure). What we would do: turn on WebSocket
compression (`perMessageDeflate`), send each phone only its own team (÷3) at 5 Hz, and only then scale out, which
first needs the game state out of process memory (Azure Web PubSub or Redis) because a second replica today would
run a second, separate game.
