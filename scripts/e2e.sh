#!/bin/bash

set -euo pipefail

# Change to project root
cd "$(dirname "$0")"/..

export NEXT_PUBLIC_ISOLATED_ENV=true
export CI=true
#export NEXT_PUBLIC_LOG_LEVEL=debug

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() { echo -e "${GREEN}[E2E]${NC} $1"; }
print_error()  { echo -e "${RED}[ERROR]${NC} $1"; }
print_warning(){ echo -e "${YELLOW}[WARN]${NC} $1"; }

# Array to track background process PIDs
PIDS=()

# Stops a process and everything below it, children first.
kill_tree() {
  local child
  for child in $(pgrep -P "$1" 2>/dev/null || true); do
    kill_tree "$child"
  done
  kill "$1" 2>/dev/null || true
}

# Function to clean up background processes
cleanup() {
  print_status "Cleaning up..."

  # Stop Firebase emulators
  ./scripts/firebase_stop.sh

  # Kill all background processes, each with what it started: the pid kept is `yarn`, and the server
  # is its grandchild (`tsx watch`, `next dev`). Killing `yarn` alone sometimes left the API and the
  # web server running on ports 8088 and 3000 after the run.
  for pid in "${PIDS[@]:-}"; do
    if kill -0 "$pid" 2>/dev/null; then
      kill_tree "$pid"
      wait "$pid" 2>/dev/null || true
    fi
  done

  # Stop Docker containers
  if [ "${SKIP_DB_CLEANUP:-}" != "true" ]; then
    print_status "Stopping test database..."
    docker compose -f scripts/docker-compose.test.yml down -v
  fi

  sleep 2

  print_status "Cleanup complete"
}

# Trap EXIT, INT, TERM to run cleanup automatically
trap cleanup EXIT INT TERM

# Load test environment variables
if [ -f .env.test ]; then
  export $(cat .env.test | grep -v '^#' | xargs)
fi

# ✅ Kill stale processes from previous runs
print_status "Killing any stale processes..."
./scripts/firebase_stop.sh
npx supabase stop --no-backup 2>/dev/null || true
sleep 2  # Give ports time to free up

# Install Playwright browsers
print_status "Installing Playwright browsers..."
# Not fatal: the install refuses a system Playwright does not know yet ("does not support chromium on
# ubuntu26.04"), also where the browser is already there from an earlier install. If it is really
# missing, the tests say so themselves.
npx playwright install chromium || print_warning "Could not install Chromium; using the installed one, if any" # --with-deps

# Start Firebase emulators
print_status "Starting Firebase emulators..."
yarn emulate & PIDS+=($!)

# Wait for emulators to be ready
print_status "Waiting for Firebase emulators..."
npx wait-on \
  http-get://127.0.0.1:9099 \
  --timeout 30000

# Start Supabase (includes Postgres, Auth, Storage, etc.) and Apply migrations and seed (needs firebase emulator running)
yarn test:db:reset

# Get connection details
STATUS_JSON=$(npx supabase status --output json)
export NEXT_PUBLIC_SUPABASE_URL=$(echo "$STATUS_JSON" | jq -r '.API_URL')
export NEXT_PUBLIC_SUPABASE_ANON_KEY=$(echo "$STATUS_JSON" | jq -r '.ANON_KEY')
export DATABASE_URL=$(echo "$STATUS_JSON" | jq -r '.DB_URL')

print_status "Supabase started at: $DATABASE_URL"

echo "Supabase env vars:"
echo $NEXT_PUBLIC_SUPABASE_URL
echo $NEXT_PUBLIC_SUPABASE_ANON_KEY
echo $DATABASE_URL

for var in NEXT_PUBLIC_SUPABASE_URL NEXT_PUBLIC_SUPABASE_ANON_KEY DATABASE_URL; do
  if [ -z "${!var}" ] || [ "${!var}" = "null" ]; then
    echo "Error: $var is not set or null" >&2
    exit 1
  fi
done

# Start backend API
print_status "Starting backend API..."
yarn --cwd=backend/api dev & PIDS+=($!)

# Wait for API to be ready
print_status "Waiting for API..."
npx wait-on http://localhost:8088/health --timeout 30000 || {
  print_error "API failed to start"
  exit 1
}

# Start Next.js app: a production build (`next build`, then `next start`), as members get it. The
# development server compiled each page at its first visit, during the tests, and behaves differently
# in places (pages built ahead and cached, no double rendering, no error overlay). The build needs the
# API up, for the pages it renders ahead. `E2E_WEB_DEV=true` goes back to the development server.
#   - NODE_ENV: `.env.test` sets it to `test` for the API, and Next wants `production` here.
#   - NEXT_PUBLIC_FIREBASE_ENV=DEV: what `yarn --cwd=web dev` sets, and so what the tests ran with.
#   - `next build` and not `yarn build`: the media and the sitemap the latter fetches and writes first
#     are not needed here, and fetching them needs the network.
if [ "${E2E_WEB_DEV:-}" = "true" ]; then
  print_status "Starting Next.js app (development server)..."
  yarn --cwd=web dev & PIDS+=($!)
else
  print_status "Building Next.js app..."
  (cd web && NODE_ENV=production NEXT_PUBLIC_FIREBASE_ENV=DEV npx next build) || {
    print_error "Next.js build failed"
    exit 1
  }
  print_status "Starting Next.js app..."
  (cd web && NODE_ENV=production NEXT_PUBLIC_FIREBASE_ENV=DEV exec npx next start -H 0.0.0.0 -p 3000) & PIDS+=($!)
fi

# Wait for Next.js to be ready
print_status "Waiting for Next.js..."
npx wait-on http://localhost:3000 --timeout 60000 || {
  print_error "Next.js failed to start"
  exit 1
}

# Run Playwright tests
echo ""
print_status "✅ Running Playwright tests..."
print_status "  Useful links:"
print_status "  - Front end: http://127.0.0.1:3000"
print_status "  - Supabase UI: http://127.0.0.1:54323"
print_status "  - Firebase UI: http://127.0.0.1:4000"

# The arguments go to Playwright as they are, so a spec file or `-g` runs that alone
# (`yarn test:e2e tests/e2e/web/specs/people.spec.ts`). With none, or with flags only (`--shard=1/2`),
# Playwright runs its `testDir`, which is tests/e2e.
TEST_FAILED=0
npx playwright test "$@" || TEST_FAILED=$?

if [ $TEST_FAILED -eq 0 ]; then
  print_status "${GREEN}All tests passed!${NC}"
else
  print_error "Some tests failed (exit code: $TEST_FAILED)"
fi

exit $TEST_FAILED