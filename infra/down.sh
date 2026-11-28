#!/usr/bin/env bash
# Back to nothing: deletes the resource group and everything in it (photos, results, registry, budget).
#
# Why not `terraform destroy`: it deletes ~50 resources one by one in dependency order (the Container Apps
# environment alone takes minutes), and it then refuses to delete the group because Azure adds things Terraform
# never created (an Application Insights alert "action group"). On 28 Nov it was still waiting after 10 minutes.
# Deleting the resource group lets Azure remove everything at once, in parallel, whatever is inside.
#
# WAIT=1 ./down.sh waits until Azure reports the group gone (a few minutes); by default it returns at once while
# Azure finishes in the background. Billing stops as each resource is deleted.
set -euo pipefail
cd "$(dirname "$0")"
RG="$(terraform output -raw resource_group 2>/dev/null || echo ground-control-rg)"

if [ "$(az group exists -n "$RG")" = "true" ]; then
  echo "Deleting resource group $RG and everything in it..."
  az group delete -n "$RG" --yes --no-wait
  if [ "${WAIT:-0}" = 1 ]; then
    while [ "$(az group exists -n "$RG")" = "true" ]; do sleep 10; done
    echo "Gone."
  else
    echo "Azure is deleting it now. Check with: az group exists -n $RG"
  fi
else
  echo "Resource group $RG does not exist: nothing to delete."
fi
# Everything Terraform knew about is gone with the group, so its local record is too: the next ./up.sh starts clean.
rm -f terraform.tfstate terraform.tfstate.backup .image-tag functions.zip
