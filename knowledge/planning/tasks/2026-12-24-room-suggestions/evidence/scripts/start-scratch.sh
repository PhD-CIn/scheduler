#!/usr/bin/env bash
# Starts the app on a throwaway database, so proofs never touch apps/api/dev.db.
set -euo pipefail
scripts="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$scripts/../../../../../.." && pwd)"
db="${TMPDIR:-/tmp}/scheduler-scratch.db"

for port in 3001 5173; do
  if node -e "require('node:net').connect($port,'localhost').on('connect',()=>process.exit(0)).on('error',()=>process.exit(1))"; then
    echo "Port $port is already in use. Stop your own 'pnpm dev' first." >&2
    exit 1
  fi
done

export DATABASE_URL="file:$db"
rm -f "$db"
cd "$root"
pnpm --filter api db:setup
pnpm --filter api exec tsx "$scripts/scratch-data.ts"
exec pnpm dev
