import {createSomeNotifications} from 'shared/create-notification'

import {seedCommunity} from './seed-community'
import {seedShowcaseContent} from './seed-content'
import {seedMoney} from './seed-money'
import {seedShowcaseUsers} from './seed-showcase'
import {
  seedUser,
  TEST_USER_DISPLAY_NAME,
  TEST_USER_EMAIL,
  TEST_USER_PASSWORD,
  TEST_USER_USERNAME,
} from './seedDatabase'

/**
 * Seeds a database with people and with what they have done.
 *
 * The people are the hand-authored showcase personas (`showcase-profiles.ts`): real prose, real
 * portraits, spread across the filter surface. There used to be 24 faker-generated accounts here as
 * well, with lorem-ipsum bios and the default avatar; they made every screen look like a test
 * fixture, and the tests that need a throwaway member create their own through `seedUser()`.
 *
 * Around them is a background membership (`seed-community.ts`): members with the facts a profile
 * form asks for and nothing written, as thin profiles are in production. They are there for the
 * numbers and the spaces, and stay out of the profile grid, which leaves out a profile with no bio
 * and no headline.
 *
 * The activity is in `seed-content.ts`: real compatibility prompts and everyone's answers,
 * conversations, proposals with votes and arguments, endorsements, events, testimonials and blog
 * posts.
 *
 * Used for both the local test stack (`yarn test:db:seed`) and the remote dev database
 * (`./scripts/dev_db_seed.sh`). The difference between them is Firebase: locally there is an Auth
 * emulator, remotely there is not.
 */

/** The Firebase Auth emulator, if one is running. Pinned to this port by tests/e2e/web/SPEC_CONFIG.ts. */
async function emulatorIsUp() {
  try {
    await fetch('http://localhost:9099/', {signal: AbortSignal.timeout(2000)})
    return true
  } catch {
    return false
  }
}

async function seedNotifications() {
  await createSomeNotifications()
  console.log('Notifications created', {})
}

;(async () => {
  // Personas first: everything else refers to them. Includes the viewer account, Alex Morel, which
  // is the one persona with a login (see `seedShowcaseViewer`).
  await seedShowcaseUsers()

  // Prompts, answers, conversations, proposals and the rest. Before the test user below, so that
  // user is created into a database that already has prompts, as a real sign-up would be.
  await seedShowcaseContent()

  // What the home page, the space pages and the about page read: enough members for their numbers
  // to clear the floors below which they are hidden, the two spaces with members in each, and the
  // members who consent to a spotlight. After the content, which it leaves alone.
  await seedCommunity()

  // Made-up gifts from guests and personas, for the money pages and /admin/donations. The expenses
  // come with the migration that creates their table.
  await seedMoney()

  // Used in some tests that require interaction with a permanent user. It signs in through the Auth
  // emulator, so without one there is nothing to create: against the remote dev database this would
  // only leave a faker-generated profile that nobody can log in to.
  if (await emulatorIsUp()) {
    await seedUser(
      TEST_USER_EMAIL,
      TEST_USER_PASSWORD,
      'full',
      TEST_USER_DISPLAY_NAME,
      TEST_USER_USERNAME,
    )
  } else {
    console.log(
      `No Firebase emulator on localhost:9099: skipping the e2e test user ${TEST_USER_EMAIL}`,
    )
  }

  await seedNotifications()

  process.exit(0)
})()
