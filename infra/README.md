# Infrastructure: deploy and tear down

Everything in Azure comes from `infra/*.tf` (Terraform, azurerm 4.81). Two scripts do the whole job:
`./up.sh` (fresh clone → working game) and `./down.sh` (back to nothing). Below: what they run, and why.

## What gets created (one new resource group, tagged `project=ground-control`)

| Resource | What it does |
|--|--|
| Resource group `ground-control-rg` | Holds all of it and nothing else; never touches other groups in the subscription |
| Budget (80, mails at 25/50/75 %) | Warns; it does not stop anything |
| Container Registry, Basic | The game-server image (`az acr build`, no local Docker) |
| Container Apps environment (Consumption only) + app `game-server` | The game: pages + WebSocket, 1 vCPU / 2 GiB, 0–1 replica |
| Storage `gcdata…` | Blob container `selfies` (deleted after 1 day) + queues `director-events`, `mission-ended`, `selfie-uploaded`, `avatar-ready`, two `*-poison` |
| Event Grid system topic | "Blob created" in `selfies/raw/` → queue `selfie-uploaded` |
| Cosmos DB serverless, database `groundcontrol` | Containers `missions` (and the `live` summary) and `players` |
| Function app, Flex Consumption + storage `gcfn…` | `avatar`, `director`, `debrief` (`src/functions`) |
| Log Analytics (0.1 GB/day cap) + Application Insights | Logs of the container and the functions |
| 4 managed identities | game, avatar, director, debrief: each with only its own roles (below) |

## Before the first deploy (once)

Tools: Azure CLI, Terraform ≥ 1.9, Node 22+ with npm, `zip`. No Docker.

```bash
az login
az account set --subscription "<subscription id>"          # the host's Azure for Students subscription
az account show --query "{name:name, id:id}" -o table
```

**Pick a region.** Student subscriptions only allow a few regions, set by a policy. See yours:

```bash
az policy assignment list --query "[?contains(displayName,'region')].parameters.listOfAllowedLocations.value" -o tsv
```

Ours (27 Nov 2026): `austriaeast switzerlandnorth denmarkeast belgiumcentral germanywestcentral`. We use
**germanywestcentral** (the default in `variables.tf`): it is in the list, and Flex Consumption with Node is offered
there (`az functionapp list-flexconsumption-runtimes --location germanywestcentral --runtime node -o table`).

**Resource providers.** `Microsoft.App`, `Microsoft.DocumentDB`, `Microsoft.OperationalInsights`,
`Microsoft.EventGrid` and `Microsoft.Insights` were *NotRegistered* on our subscription. Terraform registers the
list in `versions.tf` on the first apply. To do it by hand instead (takes a few minutes):

```bash
for p in Microsoft.App Microsoft.DocumentDB Microsoft.OperationalInsights Microsoft.EventGrid Microsoft.Insights; do
  az provider register --namespace $p; done
az provider show -n Microsoft.App --query registrationState -o tsv       # repeat until "Registered"
```

**Settings** (both stay on your machine; `.gitignore` excludes them):

```bash
cd infra
cp terraform.tfvars.example terraform.tfvars    # put in your subscription id and the budget e-mail
export TF_VAR_host_key='<a host password you choose>'   # the host page's key; never written to a file
```

## Deploy

```bash
./up.sh
```

It runs, in order (each `terraform apply` shows the plan and waits for `yes`):

1. `terraform init`
2. `terraform apply -target=azurerm_container_registry.acr` — the registry first, because the container app cannot start before its image exists
3. `az acr build --registry <acr> --image game-server:v1 ../src/game-server` — builds the Dockerfile inside Azure and pushes it
4. `terraform apply` — everything else
5. `npm ci --omit=dev` in `src/functions`, zip it, `az functionapp deployment source config-zip` — the three functions
6. `az containerapp ingress sticky-sessions set --affinity sticky` — session affinity (not in the azurerm provider; matters only once there is more than one replica)

It ends by printing the game URL. Open it on the big screen; the host page needs the host key.

**Demo day / rehearsal** (no cold start): add `min_replicas = 1` to `terraform.tfvars`, `terraform apply`. Set it
back to 0 (or run `./down.sh`) afterwards: one idle replica bills all the time.

**New game-server code:** `TAG=v2 ./up.sh` (a new tag makes a new revision), or just steps 3–4 with `-var image_tag=v2`.
**New function code:** step 5 only.

## Tear down

```bash
./down.sh
```

`terraform destroy` deletes the resource group with everything in it: selfies, Cosmos data, registry, budget.
Do it after every work session (PLAN.md §5). `up.sh` brings it back in ~15 minutes (an estimate: not yet timed).

## Check spend

Portal → **Cost Management → Cost analysis**, scope = resource group `ground-control-rg`, group by *Service name*,
daily. Costs show up with a delay of up to a day. The budget is under **Cost Management → Budgets**. Write what you
see into `docs/COST.md` ("What we actually spent"). Check the day after the first deploy that no
*Container Apps Environment Management* line appears (docs/COST.md explains why).

## Who needs which role

| Who | Role | Scope | Why |
|--|--|--|--|
| The host (runs `up.sh`) | **Owner** (a student subscription's owner has it) | subscription | registers providers, creates the resource group, and creates role assignments for the identities (needs `Microsoft.Authorization/roleAssignments/write`, which Contributor lacks) |
| Teammates | **Contributor** | the resource group | redeploy function code, `az acr build`, look at logs and data; they cannot run the full `terraform apply` (role assignments) |

Add a teammate by **object ID** (student accounts cannot look each other up by e-mail). The teammate runs
`az ad signed-in-user show --query id -o tsv` and sends the ID; the host runs:

```bash
az role assignment create --assignee-object-id <teammate-object-id> --assignee-principal-type User \
  --role Contributor --scope $(az group show -n ground-control-rg --query id -o tsv)
```

The resource group is recreated by each `up.sh`, so this is repeated after every redeploy.

## Identities and roles (least privilege; no keys anywhere)

Both storage accounts refuse keys (`shared_access_key_enabled = false`), Cosmos refuses keys
(`local_authentication_enabled = false`), the registry has no admin user, Application Insights accepts only
Entra ID. The only secret is the host key: a Terraform variable marked sensitive, stored as a Container App secret.

| Identity | Role | Scope |
|--|--|--|
| game (container) | AcrPull | registry |
| | Storage Blob Data Contributor | container `selfies` (write raw/, read face/) |
| | Storage Queue Data Message Processor | queues `director-events`, `avatar-ready` |
| | Storage Queue Data Message Sender | queue `mission-ended` |
| | Cosmos DB Built-in Data Contributor | container `missions` (the live summary) |
| avatar | Storage Blob Data Contributor | container `selfies` |
| | Storage Queue Data Contributor | queues `selfie-uploaded`, `selfie-uploaded-poison` |
| | Storage Queue Data Message Sender | queue `avatar-ready` |
| | Cosmos DB Built-in Data Contributor | container `players` |
| director | Storage Queue Data Message Sender | queue `director-events` |
| | Cosmos DB Built-in Data **Reader** | container `missions` |
| debrief | Storage Queue Data Contributor | queues `mission-ended`, `mission-ended-poison` |
| | Cosmos DB Built-in Data Contributor | containers `missions`, `players` |
| function host (system identity) | Storage Blob Data Owner, Storage Queue Data Contributor | its own storage account `gcfn…` only |
| | Monitoring Metrics Publisher | Application Insights |
| Event Grid topic (system identity) | Storage Queue Data Message Sender | queue `selfie-uploaded` |

One function app hosts three functions, yet each function has its own identity: every binding uses its own
connection prefix (`Avatar__…`, `Director__…`, `Debrief__…`) with `__clientId` pointing at that function's
user-assigned identity. Queue triggers get *Contributor* on their queue and its poison queue (not just *Processor*)
because the runtime creates and writes the poison queue itself.

## Decisions (and why)

**Function plan: Flex Consumption.** It is offered in germanywestcentral for this subscription with Node 22/24/26
(checked with `az functionapp list-flexconsumption-runtimes`, 27 Nov), Microsoft calls it "the recommended serverless
hosting plan for Azure Functions" (learn.microsoft.com/azure/azure-functions/flex-consumption-plan), and it runs
entirely on managed identities (host storage, deployment package, telemetry). The classic Consumption plan needs a
storage-account connection string for its content file share (`WEBSITE_CONTENTAZUREFILECONNECTIONSTRING`, which does not accept an identity: Functions app-settings docs, not re-read 27 Nov), i.e. a key in the app settings, which would break
"no keys where an identity works". Student subscriptions get a Flex quota of 15 cores per region (same page); we
cap the app at 10 × 512 MB = 2.5 cores.

**Avatar trigger: Blob created → Event Grid → queue → function.** Flex has no polling blob trigger; its blob
trigger needs an Event Grid webhook carrying a function system key that exists only after the code is deployed
(a second apply, and a key in Terraform state). Delivering the Event Grid event to a storage queue needs no key,
is created in the same apply, and gives the same retry → poison behaviour as our other queues.

**Avatar → game server: queue `avatar-ready`.** The function writes `selfies/face/<mission>.<player>.jpg` and a
small message; the game server, which already reads `director-events`, reads this queue too, downloads the 256 px
face once and serves it from memory at the same `/avatar/<player>` URL. No callback secret, nothing for the
function to reach on the public internet, and a message waits if the server is restarting.

**Director's input: a Cosmos document `missions/live`.** The game server upserts it every 5 s while a game runs
(~60 small writes per game); the director does one 1-RU point read every 10 s through a Cosmos input binding, so
the function needs no SDK and only a read role. It costs cents (docs/COST.md) and Cosmos was already needed for
debrief. If the summary is older than 30 s (no game, or the server asleep at zero replicas) the director does nothing.

**Image library: jpeg-js** (pure JavaScript, no native code), plus a 20-line centre-crop and box-filter resize in
`src/functions/lib/face.js`. `sharp` would be faster but ships native binaries per OS, so a zip built on a Mac
would not run on the Linux host without a remote build.

## Scale (the handout's "scaling answer")

`max_replicas = 1` on purpose: the live game is in the game server's memory, so a second replica would run a
second, separate game and split the room. The first thing to saturate is that one replica's broadcast: the state
grows with players and goes to every page 10 times a second (measured: 120 players ≈ 24 KB × 10/s × 121 pages ≈
30 MB/s; docs/COST.md "Scale"). Next steps, in order: compress and thin the messages, then move game state out of
process (Azure Web PubSub or Redis), then raise max replicas, where session affinity (step 6) keeps each phone on
its replica.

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

## Not verified (nothing was deployed when this was written, 27 Nov 2026)

Checked: `terraform validate` and `terraform fmt -check` pass with azurerm 4.81.0; unit tests of the three
functions and of the game-server changes pass; the allowed regions, Flex availability and Node versions, and the
provider registration states were read from the subscription with read-only `az` commands. Everything else is
untested against Azure, in particular:

- `terraform plan` / `apply` were never run: names, quotas (e.g. Cosmos serverless capacity in germanywestcentral), provider registration timing and role-propagation delays are unproven. If the first apply fails on a role or an image pull right after creating identities, wait a minute and run `terraform apply` again.
- `storage_use_azuread = true` with key-less storage accounts: that the deploying user (Owner, no data roles) can create the containers and queues through ARM without data-plane errors.
- The flex app settings: that `AzureWebJobsStorage__accountName` + system identity is accepted alongside the provider's own deployment-storage settings, and that one connection prefix per function (`<Prefix>__credential`, `__clientId`, `__queueServiceUri`, `__accountEndpoint`) is read by both the queue and the Cosmos extensions.
- Event Grid → storage queue with a system-assigned delivery identity, and whether Event Grid Base64-encodes the queue message (the code accepts both).
- The Cosmos input binding returning nothing (not an error) when `missions/live` does not exist yet.
- `az functionapp deployment source config-zip` on Flex with a zip that already contains `node_modules`.
- The game server's `cloud.js` against real Blob, queues and Cosmos (it was only started with fake settings: it starts and keeps serving, warnings only).
- Image pull by the user-assigned identity on the first revision; WebSockets through Container Apps ingress; scale from zero on a WebSocket connection.
- `az containerapp ingress sticky-sessions set`, and whether a later `terraform apply` resets it.
- The 1-day lifecycle rule and the budget mails.
- The time `up.sh` takes.
