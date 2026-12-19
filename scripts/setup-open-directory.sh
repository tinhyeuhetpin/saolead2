#!/usr/bin/env bash
set -euo pipefail
# One-time isolated staging operation only; never part of default npm build.
test "${SAOLEAD_DIRECTORY_IMPORT:-}" = "1"
test -n "${SAOLEAD_DATABASE_URL_UNPOOLED:-}"
DATABASE_URL="$SAOLEAD_DATABASE_URL_UNPOOLED" npx --no-install prisma migrate deploy
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
python3 -m venv "$work/venv"
"$work/venv/bin/pip" install --disable-pip-version-check overturemaps==2.2.0
"$work/venv/bin/overturemaps" download --bbox=108.02,11.40,108.75,12.18 --release=2026-12-16.0 -f geojson --type=place -o "$work/places.geojson"
node scripts/import-overture.mjs "$work/places.geojson"
