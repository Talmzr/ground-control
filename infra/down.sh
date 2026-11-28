#!/usr/bin/env bash
# Back to nothing: deletes the resource group and everything in it (photos, results, registry, budget).
set -euo pipefail
cd "$(dirname "$0")"
terraform destroy -var "host_key=${TF_VAR_host_key:-destroy-only}" -var "image_tag=destroy-only"
rm -f .image-tag functions.zip
