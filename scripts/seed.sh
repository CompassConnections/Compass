#!/bin/bash

set -euo pipefail

# Change to project root
cd "$(dirname "$0")"/..

export $(cat .env.test | grep -v '^#' | xargs)

# Get connection details
STATUS_JSON=$(npx supabase status --output json)
export NEXT_PUBLIC_SUPABASE_URL=$(echo "$STATUS_JSON" | jq -r '.API_URL')
export NEXT_PUBLIC_SUPABASE_ANON_KEY=$(echo "$STATUS_JSON" | jq -r '.ANON_KEY')
export DATABASE_URL=$(echo "$STATUS_JSON" | jq -r '.DB_URL')

cd tests/e2e/utils

# The entry file, from tests/e2e/utils: the full seed by default. `seed-money-only.ts` seeds only the
# made-up gifts of the money pages (docs/money-pages.md).
npx tsx "${1:-seed-test-data.ts}"
