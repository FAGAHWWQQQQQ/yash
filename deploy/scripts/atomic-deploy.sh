#!/bin/bash
set -euo pipefail
IFS=$'\n\t'

REPO_ROOT="/home3/bhuyatzn/repos/site-repo"
STAGING="/home3/bhuyatzn/deploy/staging"
RELEASES="/home3/bhuyatzn/deploy/releases"
CURRENT="/home3/bhuyatzn/new.bhuays.in"
TS="$(date +%Y%m%d%H%M%S)"
RELEASE="$RELEASES/$TS"

mkdir -p "$STAGING" "$RELEASES"

# Clean staging
rm -rf "$STAGING"/*
rsync -a --delete --exclude=".git" "$REPO_ROOT"/ "$STAGING"/

# Optional: inject server-only env if you keep it outside git
# if [ -f /home3/bhuyatzn/deploy/env/.env ]; then
#   cp /home3/bhuyatzn/deploy/env/.env "$STAGING"/
# fi

mkdir -p "$RELEASE"
rsync -a "$STAGING"/ "$RELEASE"/

# Atomic swap via symlink update
ln -sfn "$RELEASE" "$CURRENT"

# Retain last 5 releases
ls -1dt "$RELEASES"/* | tail -n +6 | xargs -r rm -rf
