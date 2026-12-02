#!/usr/bin/env bash
# Back up game data from the private PostgreSQL schema. Supabase Auth is backed up separately.
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL muss auf die Supabase-Spieldatenbank zeigen.}"
umask 077
out="${1:-backups}"
mkdir -p "$out"
stamp=$(date -u +%Y%m%dT%H%M%SZ)
temporary=$(mktemp "$out/.nam-$stamp.XXXXXX")
trap 'rm -f -- "$temporary"' EXIT
destination="$out/nam-$stamp.sql"

pg_dump --dbname="$DATABASE_URL" --schema=nam_game --strict-names --file="$temporary"
test -s "$temporary"
ln -- "$temporary" "$destination"
echo "Backup: $destination"
