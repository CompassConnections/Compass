import {seedMoney} from './seed-money'

/**
 * Seeds only the made-up gifts of the money pages (`seed-money.ts`), without the rest of the full
 * seed (`seed-test-data.ts`), which also rebuilds every compatibility score and notifies every user.
 *
 *   ./scripts/dev_db_seed.sh seed-money-only.ts   # the shared dev database
 *   ./scripts/seed.sh seed-money-only.ts          # the local stack
 *
 * Idempotent, like `seedMoney()` itself. Exits when done, as the full seed does, so the open
 * database pool does not keep the process alive.
 */
;(async () => {
  try {
    await seedMoney()
    process.exit(0)
  } catch (err) {
    console.error('[money] failed:', err)
    process.exit(1)
  }
})()
