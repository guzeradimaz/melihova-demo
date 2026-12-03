#!/usr/bin/env bash
# Deploys site/ to https://guzerchuk.site/demo/melihova/
# Uses the shared ../deploy.sh when this repo sits inside ~/Desktop/lead-demos.
set -euo pipefail
cd "$(dirname "$0")"
[[ -x ../deploy.sh ]] && exec ../deploy.sh melihova "$@"
rsync -az --delete --exclude '.DS_Store' site/ root@217.77.1.166:/var/www/lead-demos/melihova/
ssh root@217.77.1.166 'chown -R www-data:www-data /var/www/lead-demos/melihova'
echo "Deployed: https://guzerchuk.site/demo/melihova/"
