#!/usr/bin/env bash
# Fresh clone -> running game. Needs az (logged in), terraform, node + npm, zip. README.md explains each step.
set -euo pipefail
cd "$(dirname "$0")"
: "${TF_VAR_host_key:?first run: export TF_VAR_host_key='<a host password you choose>'}"
TAG="${TAG:-v1}"

terraform init -input=false
# 1. The registry first: the container app cannot start before its image exists.
terraform apply -target=azurerm_container_registry.acr -var "image_tag=$TAG"
# 2. Build the game-server image inside Azure (no local Docker) and push it to our registry.
az acr build --registry "$(terraform output -raw acr_name)" --image "game-server:$TAG" ../src/game-server
# 3. Everything else.
terraform apply -var "image_tag=$TAG"
RG="$(terraform output -raw resource_group)"
# 4. The three functions: pure-JS dependencies, so a zip built here runs on the Linux host.
(cd ../src/functions && npm ci --omit=dev && rm -f ../../infra/functions.zip &&
  zip -qr ../../infra/functions.zip . -x '*.test.js' 'local.settings*')
az functionapp deployment source config-zip -g "$RG" -n "$(terraform output -raw function_app)" --src functions.zip
# 5. Session affinity (not in the azurerm provider). Only matters once max replicas > 1.
az containerapp ingress sticky-sessions set -g "$RG" -n "$(terraform output -raw container_app)" --affinity sticky -o none
echo "Ground Control: $(terraform output -raw game_url)"
