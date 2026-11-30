# Infrastructure: deploy and tear down

Everything in Azure comes from `infra/*.tf` (Terraform, azurerm 4.81). Two scripts do the whole job:
`./up.sh` (fresh clone → working game) and `./down.sh` (back to nothing). Below: what they run, and why.

## What gets created (one new resource group, tagged `project=ground-control`)

| Resource | What it does |
|--|--|
| Resource group `ground-control-rg` | Holds all of it and nothing else; never touches other groups in the subscription |
| Budget (80, mails at 25/50/75 %) | Warns; it does not stop anything. Optional (`budget_enabled`), see "Check spend" |
| Container Registry, Basic | The game-server image, built on the deployer's machine and pushed |
| Container Apps environment (Consumption only) + app `game-server` | The game: pages + WebSocket, 1 vCPU / 2 GiB, 0–1 replica |
| Storage `gcdata…` | Blob containers `selfies` (photos, deleted as soon as the game server has them in memory) and `results` (one JSON file per game) + queues `game-tick`, `director-events`, `mission-ended`, `selfie-uploaded`, `avatar-ready`, three `*-poison` |
| Event Grid system topic | "Blob created" in `selfies/raw/` → queue `selfie-uploaded` |
| Function app, Flex Consumption + storage `gcfn…` | `avatar`, `director`, `debrief` (`src/functions`), all queue-triggered |
| Log Analytics (0.1 GB/day cap) + Application Insights | Logs of the container and the functions |
| 4 managed identities | game, avatar, director, debrief: each with only its own roles (below) |

## Before the first deploy (once)

Tools: **Azure CLI, Terraform ≥ 1.9, Docker** (engine running; Docker Desktop on Windows/macOS). Node and `zip`
are not needed on your machine: the image and the functions package are both built inside Linux containers.
The scripts are bash: on Windows run them from Git Bash.

```bash
az login
az account set --subscription "<subscription id>"          # the host's Azure for Students subscription
az account show --query "{name:name, id:id}" -o table
```

**Pick a region.** Student subscriptions only allow a few regions, set by a policy. See yours:

```bash
az policy assignment list --query "[?contains(displayName,'region')].parameters.listOfAllowedLocations.value" -o tsv
```

The default in `variables.tf` is **germanywestcentral**, where the live system runs (resource group
`ground-control-rg`, since 30 Nov in Yasen's Azure for Students subscription). The host subscription blocks
francecentral; that region was used on Tal's subscription on 29 Nov (closest to Spain) and is fine wherever it is
allowed: set `location` in `terraform.tfvars` to any region in your list. Check that Flex Consumption offers Node 24
there: `az functionapp list-flexconsumption-runtimes --location <region> --runtime node -o table`.

**Resource providers.** `Microsoft.App`, `Microsoft.OperationalInsights`, `Microsoft.EventGrid` and
`Microsoft.Insights` were *NotRegistered* on our subscription. Terraform registers the list in `versions.tf` on the
first apply. To do it by hand instead (takes a few minutes):

```bash
for p in Microsoft.App Microsoft.OperationalInsights Microsoft.EventGrid Microsoft.Insights; do
  az provider register --namespace $p; done
az provider show -n Microsoft.App --query registrationState -o tsv       # repeat until "Registered"
```

**Settings** (both stay on your machine; `.gitignore` excludes them):

```bash
cd infra
cp terraform.tfvars.example terraform.tfvars    # put in your subscription id and the budget e-mail (+ location if needed)
```

Nothing else: there is no password or key to set (see "Identities and roles").

## Deploy

```bash
./up.sh
```

It runs, in order (each `terraform apply` shows the plan and waits for `yes`):

1. `terraform init`
2. `terraform apply -target=…acr -target=…deployer_push` — the registry first (the container app cannot start
   before its image exists), and the **AcrPush** role for you, so you can push to it
3. `az acr login`, then `docker buildx build --platform linux/amd64 --push` — builds `src/game-server/Dockerfile` on
   your machine, always for x86-64 Linux (the Container Apps hosts), also from an ARM laptop, and pushes it with a
   new tag (date and time). Retried for up to ~2 minutes while the new role takes effect. **Why not `az acr build`:**
   Microsoft has paused ACR Tasks runs on subscriptions funded by free credits (ACR Tasks overview, updated 23 Nov 2026)
4. `terraform apply` — everything else, pointing the app at that tag
5. Packages `src/functions` inside a `node:24-alpine` container (`npm ci --omit=dev`, zip without tests), then
   `az functionapp deployment source config-zip` — the three functions

It ends by printing the game URL. Open `<URL>/screen/` on the big screen: it opens a lobby, shows its code and QR,
and is that lobby's host (Start, Reset). Phones join at `/play/`. The old `/host/` page redirects to `/screen/`.

**Demo day / rehearsal** (no cold start): add `min_replicas = 1` to `terraform.tfvars` and run `./up.sh` again.
Set it back to 0 (or run `./down.sh`) afterwards: one idle replica bills all the time.

**Any change** (code or settings): run `./up.sh` again. Docker reuses its cache, so a rebuild takes seconds, and the
new tag makes a new revision. `image_tag` has no default on purpose: a bare `terraform apply` refuses to run instead
of pointing the app at an image that does not exist (the tag in use is in `infra/.image-tag`).

## Tear down

```bash
./down.sh
```

It deletes the resource group with everything in it (photos, results, registry, budget) in one Azure call, which
removes everything in parallel, and returns at once (`WAIT=1 ./down.sh` waits until it is gone, a few minutes).
Not `terraform destroy`: it deletes ~50 resources one by one and then refuses to delete the group because Azure
adds an alert "action group" Terraform did not create (28 Nov: still stuck after 10 minutes). Do it after every
work session (PLAN.md §5). `up.sh` brings it back in about 20 minutes (first deploy, 28 Nov).

## Check spend

Portal → **Cost Management → Cost analysis**, scope = resource group `ground-control-rg`, group by *Service name*,
daily. Costs show up with a delay of up to a day. Write what you see into `docs/COST.md` ("What we actually spent").
Check the day after the first deploy that no *Container Apps Environment Management* line appears.

**Caveat:** Microsoft's "Understand Cost Management data" page (updated 2 Jun 2026) lists **Azure for Students
(MS-AZR-0170P) as not supported**. So cost analysis may be empty and the budget may be refused on the first apply.
If it is refused, set `budget_enabled = false` in `terraform.tfvars` and run `./up.sh` again; then read the remaining
credit in the Azure for Students page of the portal before and after the work and record the difference.

## Who needs which role

| Who | Role | Scope | Why |
|--|--|--|--|
| The host (runs `up.sh`) | **Owner** (a student subscription's owner has it) | subscription | registers providers, creates the resource group, and creates role assignments for the identities (needs `Microsoft.Authorization/roleAssignments/write`, which Contributor lacks); Terraform also gives the host **AcrPush** on the registry |
| Teammates | **Contributor** | the resource group | redeploy function code, look at logs and data; they cannot run the full `terraform apply` (role assignments) |

Add a teammate by **object ID** (student accounts cannot look each other up by e-mail). The teammate runs
`az ad signed-in-user show --query id -o tsv` and sends the ID; the host runs:

```bash
az role assignment create --assignee-object-id <teammate-object-id> --assignee-principal-type User \
  --role Contributor --scope $(az group show -n ground-control-rg --query id -o tsv)
```

The resource group is recreated by each `up.sh`, so this is repeated after every redeploy.

## Identities and roles (least privilege; no keys anywhere)

Both storage accounts refuse keys (`shared_access_key_enabled = false`), the registry has no admin user,
Application Insights accepts only Entra ID, and the container app has no secrets: **there is no secret at all**.
(The host key was removed on 30 Nov: lobbies replaced it, and each big screen gets a random per-lobby token in memory.)

| Identity | Role | Scope |
|--|--|--|
| game (container) | AcrPull | registry |
| | Storage Blob Data Contributor | container `selfies` (write raw/, read face/, delete both) |
| | Storage Queue Data Message Sender | queues `game-tick`, `mission-ended` |
| | Storage Queue Data Message Processor | queues `director-events`, `avatar-ready` |
| avatar | Storage Blob Data Contributor | container `selfies` |
| | Storage Queue Data Contributor | queues `selfie-uploaded`, `selfie-uploaded-poison` |
| | Storage Queue Data Message Sender | queue `avatar-ready` |
| director | Storage Queue Data Contributor | queues `game-tick`, `game-tick-poison` |
| | Storage Queue Data Message Sender | queue `director-events` |
| debrief | Storage Queue Data Contributor | queues `mission-ended`, `mission-ended-poison` |
| | Storage Blob Data Contributor | container `results` |
| function host (system identity) | Storage Blob Data Owner, Storage Queue Data Contributor | its own storage account `gcfn…` only |
| | Monitoring Metrics Publisher | Application Insights |
| Event Grid topic (system identity) | Storage Queue Data Message Sender | storage account `gcdata…` (a queue-scoped role was refused by Event Grid's delivery check; it only delivers to `selfie-uploaded`) |
| the deployer (you) | AcrPush | registry |

One function app hosts three functions, yet each function has its own identity: every binding uses its own
connection prefix (`Avatar__…`, `Director__…`, `Debrief__…`) with `__clientId` pointing at that function's
user-assigned identity, and the code's blob client (`src/functions/lib/blob.js`) signs in with the same one.
Queue triggers get *Contributor* on their queue and its poison queue (not just *Processor*) because the runtime
creates and writes the poison queue itself.

## Decisions (and why)

**Function plan: Flex Consumption.** It is offered in germanywestcentral with Node 24 (the runtime we use; checked
with `az functionapp list-flexconsumption-runtimes`, 27 Nov; francecentral too, 29 Nov), Microsoft calls it "the recommended serverless
hosting plan for Azure Functions" (learn.microsoft.com/azure/azure-functions/flex-consumption-plan), and it runs
entirely on managed identities (host storage, deployment package, telemetry). The classic Consumption plan needs a
storage-account connection string for its content file share, i.e. a key in the app settings. Flex scales each
queue-triggered function on its own instances, from zero (Flex docs, "per-function scaling"), so an idle function
costs nothing; the price is a cold start on the first message after a quiet spell.

**Every function is queue-triggered.** One pattern to explain, one failure story (retry 5 times, then the poison
queue), and nothing runs when nobody plays. `host.json` sets `maxPollingInterval` to 2 s: by default a warm
instance waits up to 1 minute between polls of an empty queue (queue trigger docs).

**Avatar trigger: Blob created → Event Grid → queue → function.** Flex has no polling blob trigger; its blob
trigger needs an Event Grid webhook carrying a function system key that exists only after the code is deployed
(a second apply, and a key in Terraform state). Delivering the event to a storage queue needs no key, is created in
the same apply, and gives the same retry → poison behaviour as our other queues.

**Avatar → game server: queue `avatar-ready`.** The function writes `selfies/face/<mission>.<player>.jpg` and a
small message; the game server downloads the face once, serves it from memory, and deletes both blobs. No callback
secret, nothing for the function to reach on the public internet, and a message waits if the server is restarting.

**Director's input: queue `game-tick`.** While a game runs, the game server sends a 300-byte summary every 10 s
(60 s time-to-live: an unread one is useless). The director decides and answers on `director-events`; it ignores
summaries older than 30 s and the server ignores events older than 20 s or from another game. Before 28 Nov this was
a Cosmos DB document read by a 10-second timer: 259,200 runs a month whether or not anyone played, and a database
whose only job was to hold one document. Why the director is a function at all: it is the game's "dungeon master",
decoupled from the game loop, and can be changed and redeployed without restarting a running game.

**Results: one file per game, `results/<missionId>.json`, in Blob Storage.** Nothing queries across games, so a
database adds a service, roles and an SLA figure for no query. Blob Storage is the managed store (requirement 4).
If we ever add a cross-game leaderboard, that query is the reason to bring in a table or document database.

**Photos leave Blob Storage within seconds.** The server keeps each photo in memory (it serves it to the pages),
so once the face is back it deletes the raw and face blobs; a new game deletes whatever is left. The 1-day lifecycle
rule is only the backstop for a server that stopped mid-game (Azure runs it about once a day, so up to ~2 days).

**Image library: jpeg-js** (pure JavaScript, no native code), plus a 20-line centre-crop and box-filter resize in
`src/functions/lib/face.js`.

## Scale (the handout's "scaling answer")

`max_replicas = 1` on purpose: the live game is in the game server's memory, so a second replica would run a
second, separate game and split the room. The first thing to saturate is that one replica's broadcast: the state
grows with players and goes to every page 10 times a second (measured: 120 players ≈ 24 KB × 10/s × 121 pages ≈
30 MB/s; docs/COST.md "Scale"). Screens are capped at 10 connections. Next steps, in order: compress and round the
state once per tick; then move the connections and fan-out to Azure Web PubSub, the step that lets the game scale
beyond one process.

## Re-running a failed debrief

A mission that failed 5 times waits in `mission-ended-poison`. Give yourself queue access once, then move it back:

```bash
ACC=$(az storage account list -g ground-control-rg --query "[?starts_with(name,'gcdata')].name" -o tsv)
az role assignment create --assignee $(az ad signed-in-user show --query id -o tsv) \
  --role "Storage Queue Data Contributor" --scope $(az storage account show -n $ACC --query id -o tsv)
az storage message get --queue-name mission-ended-poison --account-name $ACC --auth-mode login --query "[0].content" -o tsv > msg.json
az storage message put --queue-name mission-ended --account-name $ACC --auth-mode login --content "$(cat msg.json)"
```

(`get` hides the message for 30 s; delete it from the poison queue with `az storage message delete` once debrief ran.)

## Verified, and what is still open

**Verified in Azure (30 Nov 2026):** the full deploy with `up.sh` in germanywestcentral, and the class demo: one real
game with 18 players, 50 function runs all successful (17 avatar, 32 director, 1 debrief), and debrief wrote
`results/<missionId>.json`. Scale from zero on the first request took 6.7 s, later requests ~0.2 s. Tests: 50 game-server
and 6 function tests pass. Most items in the list below (written 28 Nov, before the first deploy) are therefore
answered by working deploys; still open: the lifecycle rule and the budget mails firing, how long a function's first
message waits after it scaled to zero, and whether an open WebSocket keeps a replica from scaling to zero.

The 28 Nov list of things not yet tested against Azure:

- `terraform plan` / `apply`: names, quotas, provider registration timing, role-propagation delays. If an apply fails on a role or an image pull right after creating identities, wait a minute and run `./up.sh` again.
- Whether the budget is accepted on Azure for Students (see "Check spend").
- `storage_use_azuread = true` with key-less storage accounts: that the deployer (Owner, no data roles) can create the containers and queues through ARM without data-plane errors.
- The Flex app settings: `AzureWebJobsStorage__accountName` + system identity alongside the provider's own deployment-storage settings, and one connection prefix per function read by the queue extension.
- Event Grid → storage queue with a system-assigned delivery identity, and whether Event Grid Base64-encodes the queue message (the code accepts both).
- `config-zip` on Flex with a zip that already contains `node_modules`.
- The game server's `cloud.js` against real Blob and queues.
- Image pull by the user-assigned identity on the first revision; WebSockets through Container Apps ingress; scale from zero on a WebSocket connection; whether an open WebSocket keeps a replica from scaling to zero (the scale docs do not say; irrelevant with `min_replicas = 1`).
- How long the first message waits when a function has scaled to zero (cold start + scale controller): to be measured.
- The lifecycle rule and the budget mails.
- The time `up.sh` takes.
