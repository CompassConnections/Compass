#!/bin/bash

set -euo pipefail

cd "$(dirname "$0")/.."

export ENVIRONMENT=dev

export DATABASE_URL="postgres://postgres.zbspxezubpzxmuxciurg:ZTNlifGKofSKhu8c@aws-1-us-west-1.pooler.supabase.com:6543/postgres"

# The test administrator's password in the dev Firebase project (docs/testing.md, "Test accounts"),
# read from .env unless already set. Without it the seed writes the account and gives it no login.
if [ -z "${DEV_ADMIN_PASSWORD:-}" ] && [ -f .env ]; then
  DEV_ADMIN_PASSWORD=$(grep -E '^DEV_ADMIN_PASSWORD=' .env | tail -1 | cut -d= -f2- || true)
  export DEV_ADMIN_PASSWORD
fi

cd tests/e2e/utils

# The entry file, from tests/e2e/utils: the full seed by default. `seed-money-only.ts` seeds only the
# made-up gifts of the money pages (docs/money-pages.md).
npx tsx "${1:-seed-test-data.ts}"
