#!/bin/bash

set -e

cd "$(dirname "$0")"/..

ENVIRONMENT=${1:-dev}
echo "Running in $ENVIRONMENT environment"
case $ENVIRONMENT in
  dev)
    NEXT_ENV=DEV
    ;;
  prod)
    NEXT_ENV=PROD
    ;;
  *)
    echo "Unknown environment: $ENVIRONMENT"
    exit 1
    ;;
esac

WEB_DIR=web

# dotenv-cli loads the files in order and never overwrites an already-set variable, so the first
# file listed wins. A missing file is silently skipped.
#
# `.env.dev` or `.env.prod` first: the values that differ with the environment this run talks to,
# under the same names (the sandbox key of a provider for dev, its live key for prod). The code reads
# one name and never has to know which machine it is on, and a key meant for one environment cannot
# reach the other. Then `.env.local`, the per-developer override of the shared `.env`, matching
# Next.js' own precedence. All of them are git-ignored (`.env`, `.env.*`).
DOTENV_FILES=(-e ".env.$ENVIRONMENT" -e .env.local -e .env)

# Showcase portraits are gitignored; pull any missing ones from the assets repo. Non-fatal offline.
npx tsx tests/e2e/utils/fetch-showcase-portraits.ts

if [ "$ENVIRONMENT" = "prod" ]; then
  npx dotenv "${DOTENV_FILES[@]}" -- npx concurrently \
    -n API,NEXT,TS \
    -c white,magenta,cyan \
    "cross-env ENVIRONMENT=$NEXT_ENV yarn --cwd=backend/api prod" \
    "cross-env NEXT_PUBLIC_FIREBASE_ENV=$NEXT_ENV yarn --cwd=$WEB_DIR serve" \
    "cross-env yarn --cwd=$WEB_DIR ts-watch"
else
  npx dotenv "${DOTENV_FILES[@]}" -- npx concurrently \
    -n API,NEXT \
    -c white,magenta \
    "cross-env ENVIRONMENT=$NEXT_ENV yarn --cwd=backend/api dev" \
    "cross-env NEXT_PUBLIC_FIREBASE_ENV=$NEXT_ENV yarn --cwd=$WEB_DIR serve"
fi


