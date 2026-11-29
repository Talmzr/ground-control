#!/usr/bin/env bash
# Fresh clone -> running game. Needs az (logged in), terraform and Docker (engine running). README.md explains each step.
# Works the same on Linux, macOS and Windows (Git Bash), on Intel or ARM: the image is always built for linux/amd64.
set -euo pipefail
cd "$(dirname "$0")"
: "${TF_VAR_host_key:?first run: export TF_VAR_host_key='<a host password you choose>'}"
TAG="${TAG:-$(date -u +%Y%m%d-%H%M%S)}" # a new tag per build, so every deploy is a new revision
export MSYS_NO_PATHCONV=1                # Git Bash: pass the paths below to Docker unchanged
here() { (cd "$1" && (pwd -W 2>/dev/null || pwd)); } # a folder path Docker understands on every OS

docker info >/dev/null 2>&1 || { echo "Start Docker first (Docker Desktop on Windows/macOS)."; exit 1; }
# Resource providers, registered and waited for here: on the first deploy (28 Nov) Terraform's own registration
# left Microsoft.Insights NotRegistered and Application Insights failed. Already-registered ones return at once.
for p in Microsoft.App Microsoft.ContainerRegistry Microsoft.EventGrid Microsoft.Insights Microsoft.ManagedIdentity \
  Microsoft.OperationalInsights Microsoft.Storage Microsoft.Web; do
  az provider register --namespace "$p" --wait -o none
done
terraform init -input=false

# 1. The registry, and the right for you to push to it: the container app cannot start before its image exists.
terraform apply -var "image_tag=$TAG" -target=azurerm_container_registry.acr -target=azurerm_role_assignment.deployer_push
ACR="$(terraform output -raw acr_name)"
IMAGE="$ACR.azurecr.io/game-server:$TAG"

# 2. Build the game-server image here (ACR Tasks are paused on free-credit subscriptions) and push it.
#    The push is retried because a new role assignment can take a minute or two to take effect.
for try in 1 2 3 4 5; do
  az acr login --name "$ACR" &&
    docker buildx build --platform linux/amd64 --tag "$IMAGE" --push ../src/game-server && break
  [ "$try" = 5 ] && { echo "Image push failed 5 times."; exit 1; }
  echo "Push refused (role not active yet?), retrying in 30 s..."; sleep 30
done
echo "$TAG" > .image-tag # git-ignored; the tag of the image now in the registry

# 3. Everything else. A role assignment can take a minute or two to work, and Event Grid checks its right to write
#    to the queue at once (first deploy, 28 Nov: "Managed Identity Authorization Error"), so one failed apply is
#    retried after a minute; the second run only creates what is still missing.
terraform apply -var "image_tag=$TAG" ||
  { echo "Apply failed (roles still propagating?), retrying in 60 s..."; sleep 60; terraform apply -var "image_tag=$TAG"; }
RG="$(terraform output -raw resource_group)"

# The provider also writes an AzureWebJobsStorage connection string with an empty key next to the identity setting
# (AzureWebJobsStorage__accountName). The host then tries the empty key, gets 403 from its own storage and never
# starts, so no function ever runs (found on the 28 Nov evening deploy). Remove it after every apply.
az functionapp config appsettings delete -g "$RG" -n "$(terraform output -raw function_app)" \
  --setting-names AzureWebJobsStorage -o none

# 4. The three functions, packaged inside a Linux container so the zip is the same from any laptop.
rm -f functions.zip
docker run --rm -v "$(here ../src/functions):/src:ro" -v "$(here .):/out" node:24-alpine sh -euc '
  apk add --no-cache zip >/dev/null
  cp -r /src /tmp/fn && cd /tmp/fn && rm -rf node_modules
  npm ci --omit=dev --no-audit --no-fund
  zip -qr /out/functions.zip . -x "*.test.js" "local.settings*"'
az functionapp deployment source config-zip -g "$RG" -n "$(terraform output -raw function_app)" --src functions.zip

echo "Ground Control: $(terraform output -raw game_url)"
echo "Host link (private, nothing to type): $(terraform output -raw game_url)/host/#<key in infra/.env>  (docs/HOST-KEY.md copies it for you)"
