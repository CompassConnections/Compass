// Two accounts in one browser at the same time: an ordinary member and an administrator, each in a
// context of its own (separate cookies and storage, like a normal and a private window). For checking
// an admin feature from both sides: what the administrator sees and does, and what it changes for
// the member. See docs/testing.md, "Checking an admin feature".
//
// As a command, a smoke check of the two accounts and of the admin gate:
//
//   node scripts/two-accounts.mjs                 # against http://localhost:3000
//   node scripts/two-accounts.mjs --shots         # the same, with screenshots in .playwright-mcp/admin-check/
//   BASE_URL=http://localhost:3001 node scripts/two-accounts.mjs
//
// As a module, from a script of your own (an .mjs file anywhere in the repository):
//
//   import {openTwoAccounts} from './scripts/two-accounts.mjs'
//   const {member, admin, close} = await openTwoAccounts()
//   await admin.goto(admin.base + '/alexmorel')   // ... ban, then look at `member`
//   await close()
//
// The accounts are the two that the seed creates (tests/e2e/utils/showcase-profiles.ts): Alex Morel,
// a member, and Test Admin, whose id is in DEV_CONFIG.adminIds. Nothing here makes an account an
// administrator: an account that is not on that list gets the "not authorized" panel, locally too.

import {existsSync, mkdirSync, readFileSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {fileURLToPath} from 'node:url'

import {chromium} from 'playwright'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

export const MEMBER = {
  name: 'Alex Morel',
  username: 'alexmorel',
  email: 'viewer@compass.showcase',
  password: 'showcase-viewer-pass',
}

/** One variable of `.env`, without loading the file into the environment. */
function fromDotEnv(name) {
  const file = join(ROOT, '.env')
  if (!existsSync(file)) return undefined
  const line = readFileSync(file, 'utf8')
    .split('\n')
    .filter((l) => l.startsWith(`${name}=`))
    .pop()
  return line?.slice(name.length + 1).trim() || undefined
}

/**
 * The administrator's password depends on where its login lives. In the dev Firebase project it is
 * DEV_ADMIN_PASSWORD (the environment, else `.env`). On the Auth emulator of the local stack it is
 * the fixed one of the seed. Both are tried, the dev one first.
 */
export const ADMIN = {
  name: 'Test Admin',
  username: 'testadmin',
  email: 'admin@compass.showcase',
  passwords: [
    process.env.DEV_ADMIN_PASSWORD ?? fromDotEnv('DEV_ADMIN_PASSWORD'),
    'showcase-admin-pass',
  ].filter(Boolean),
}

async function signIn(page, base, email, password) {
  await page.goto(`${base}/signin`, {waitUntil: 'domcontentloaded'})
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', {name: 'Sign in with Email'}).click()
  // Signed in when the page has left /signin. A wrong password stays on it.
  return page
    .waitForURL((url) => !url.pathname.startsWith('/signin'), {timeout: 20_000})
    .then(() => true)
    .catch(() => false)
}

/**
 * Opens a browser with the member and the administrator signed in, each in its own context.
 * Returns the two pages (each with `base`, the site's address, on it) and `close`.
 */
export async function openTwoAccounts(options = {}) {
  const base = options.baseUrl ?? process.env.BASE_URL ?? 'http://localhost:3000'
  const viewport = options.viewport ?? {width: 1280, height: 800}
  // Playwright's own Chromium is not always installed on this machine; the system Chrome is.
  const browser = await chromium
    .launch({headless: options.headless ?? true})
    .catch(() => chromium.launch({headless: options.headless ?? true, channel: 'chrome'}))

  const open = async () => {
    const context = await browser.newContext({viewport})
    // The cookie banner would cover what a screenshot is taken of.
    await context.addInitScript(() => {
      const style = document.createElement('style')
      style.textContent = 'nextjs-portal { display: none !important }'
      document.addEventListener('DOMContentLoaded', () => document.head.append(style))
    })
    const page = await context.newPage()
    page.base = base
    return page
  }

  try {
    const member = await open()
    if (!(await signIn(member, base, MEMBER.email, MEMBER.password)))
      throw new Error(
        `Could not sign in as ${MEMBER.email}. Is it seeded? ` +
          `(./scripts/dev_db_seed.sh seed-admin-only.ts on dev, ./scripts/seed.sh seed-admin-only.ts locally)`,
      )

    const admin = await open()
    let signedIn = false
    for (const password of ADMIN.passwords) {
      signedIn = await signIn(admin, base, ADMIN.email, password)
      if (signedIn) break
    }
    if (!signedIn)
      throw new Error(
        `Could not sign in as ${ADMIN.email}. On dev it needs DEV_ADMIN_PASSWORD in .env and a seed ` +
          `run with it (./scripts/dev_db_seed.sh seed-admin-only.ts); locally, ./scripts/seed.sh seed-admin-only.ts.`,
      )

    return {browser, member, admin, close: () => browser.close()}
  } catch (error) {
    await browser.close()
    throw error
  }
}

/**
 * What the `/admin` index shows this account: the tool, or the "Not authorized" panel.
 *
 * The panel is also what an administrator gets for the moment before Firebase has restored the
 * session (the page does not know who is asking yet), so the first thing on screen is not the answer.
 * The page is given a few seconds to replace it.
 */
export async function adminGate(page) {
  await page.goto(`${page.base}/admin`, {waitUntil: 'domcontentloaded'})
  const title = page.getByRole('heading', {level: 1}).first()
  await title.waitFor({timeout: 30_000})
  const allowed = await page
    .waitForFunction(
      () => {
        const h1 = document.querySelector('h1')
        return !!h1 && !/not authorized/i.test(h1.textContent ?? '')
      },
      undefined,
      {timeout: 8_000},
    )
    .then(() => true)
    .catch(() => false)
  return allowed ? 'allowed' : 'refused'
}

// Run as a command: the smoke check.
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const shots = process.argv.includes('--shots')
  const dir = join(ROOT, '.playwright-mcp', 'admin-check')
  if (shots) mkdirSync(dir, {recursive: true})

  const {member, admin, close} = await openTwoAccounts().catch((error) => {
    // One line, not a stack: the usual cause is an account that is not seeded on this database.
    console.error(`FAIL ${error.message}`)
    process.exit(1)
  })
  let failed = false
  try {
    for (const [who, page, expected] of [
      ['member', member, 'refused'],
      ['admin', admin, 'allowed'],
    ]) {
      const gate = await adminGate(page)
      const ok = gate === expected
      failed ||= !ok
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${who}: /admin is ${gate} (expected ${expected})`)
      if (shots) await page.screenshot({path: join(dir, `admin-index-${who}.png`)})
    }
  } finally {
    await close()
  }
  process.exit(failed ? 1 : 0)
}
