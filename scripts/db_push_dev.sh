#!/bin/bash

# Push local migrations (supabase/migrations) to the shared dev database, to try them against dev before
# merging. Dev only, by construction: the project ref is fixed here and the password comes from
# DEV_DB_PASSWORD. Prod is only ever migrated by CI (.github/workflows/cd-backend.yml).
#
#   yarn db:push:dev              # apply pending migrations to dev, then regenerate the types
#   yarn db:push:dev --dry-run    # list them without applying
#   yarn db:push:dev --no-types   # apply them and leave the types alone
#
# --include-all applies a pending migration even if dev already has a newer one, which happens when a
# migration pushed from a branch is followed by an older-timestamped one merged from another branch.
#
# After a successful push the script rebuilds common/src/supabase/schema.ts from dev, with
# `yarn --cwd=backend/api regen-types-dev`. That command stays available on its own. --dry-run and
# --no-types skip it. --no-types is this script's own flag and is not passed to the CLI; every other
# argument is.
#
# The two steps authenticate differently: the push with DEV_DB_PASSWORD, the regeneration through the
# CLI's own login (`npx supabase login` or SUPABASE_ACCESS_TOKEN). So the second can fail after the first
# worked. The script then says that dev has the migrations, puts schema.ts back as it was (the make target
# empties it before the CLI answers) and exits non-zero.

set -euo pipefail

cd "$(dirname "$0")"/..

# shellcheck disable=SC1091
source .env

if [ -z "${DEV_DB_PASSWORD:-}" ]; then
  echo "Set DEV_DB_PASSWORD in .env" >&2
  exit 1
fi

# Take --no-types out of the arguments, and note the ones with which the CLI applies nothing.
regen_types=true
push_args=()
for arg in "$@"; do
  case "$arg" in
    --no-types) regen_types=false ;;
    --dry-run | --dry-run=true | --help | -h)
      regen_types=false
      push_args+=("$arg")
      ;;
    *) push_args+=("$arg") ;;
  esac
done

DEV_INSTANCE_ID=zbspxezubpzxmuxciurg
# Session pooler, as in CI: the direct host is IPv6-only.
DB_URL="postgresql://postgres.${DEV_INSTANCE_ID}:${DEV_DB_PASSWORD}@aws-1-us-west-1.pooler.supabase.com:5432/postgres"

# --skip-vault: CLI v3 otherwise pushes vault secrets from config.toml first; config.toml is local-only.
# A failed push stops the script here (set -e), before the types are touched.
# ${push_args[@]+...}: an empty array is an unbound variable under set -u in bash before 4.4 (macOS).
npx supabase db push --include-all --skip-vault --yes --remote="$DB_URL" ${push_args[@]+"${push_args[@]}"}

if [ "$regen_types" = false ]; then
  exit 0
fi

SCHEMA=common/src/supabase/schema.ts
regen_command=(yarn --cwd=backend/api regen-types-dev)

schema_backup=$(mktemp)
trap 'rm -f "$schema_backup"' EXIT
cp "$SCHEMA" "$schema_backup"

echo "Regenerating $SCHEMA from dev (${regen_command[*]})"
if ! "${regen_command[@]}"; then
  cp "$schema_backup" "$SCHEMA"
  {
    echo
    echo "The push succeeded: dev has the migrations."
    echo "Only the type regeneration failed, so $SCHEMA is stale (put back as it was before this run)."
    echo "The Supabase CLI may need a login: npx supabase login, or SUPABASE_ACCESS_TOKEN."
    echo "Then regenerate the types alone:"
    echo "  ${regen_command[*]}"
  } >&2
  exit 1
fi
