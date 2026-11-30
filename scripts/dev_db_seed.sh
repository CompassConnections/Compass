#!/bin/bash

set -euo pipefail

cd "$(dirname "$0")/.."

export ENVIRONMENT=dev

export DATABASE_URL="postgres://postgres.zbspxezubpzxmuxciurg:ZTNlifGKofSKhu8c@aws-1-us-west-1.pooler.supabase.com:6543/postgres"

cd tests/e2e/utils

# The entry file, from tests/e2e/utils: the full seed by default. `seed-money-only.ts` seeds only the
# made-up gifts of the money pages (docs/money-pages.md).
npx tsx "${1:-seed-test-data.ts}"
