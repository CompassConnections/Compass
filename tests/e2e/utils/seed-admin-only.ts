import {seedShowcaseAdmin, seedShowcaseViewer} from './seed-showcase'

/**
 * Seeds only the two accounts a check signs in as: the viewer, an ordinary member, and the test
 * administrator (docs/testing.md, "Test accounts"). Without the rest of the full seed
 * (`seed-test-data.ts`), which also rebuilds every compatibility score and notifies every user.
 *
 *   ./scripts/dev_db_seed.sh seed-admin-only.ts   # the shared dev database (needs DEV_ADMIN_PASSWORD in .env)
 *   ./scripts/seed.sh seed-admin-only.ts          # the local stack
 *
 * Idempotent: an account that exists is left as it is, and its login is put back to the known
 * password. Exits when done, so the open database pool does not keep the process alive.
 */
;(async () => {
  try {
    await seedShowcaseViewer()
    await seedShowcaseAdmin()
    process.exit(0)
  } catch (err) {
    console.error('[showcase] failed:', err)
    process.exit(1)
  }
})()
