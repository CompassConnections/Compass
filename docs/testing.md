# Testing

### Why we test

Testing exists to give us fast, reliable feedback about real behavior so we can ship with confidence.

- Prevent regressions: Lock in correct behavior so future changes don’t silently break working features.
- Enable safe refactoring: A trustworthy suite lets us improve design without fear.
- Document intent: Tests act as living examples of how modules and components are expected to work.
- Catch edge cases early: Exercise unhappy paths, timeouts, and integration boundaries before production.
- Increase release confidence: Unit/integration tests plus a few critical E2E flows gate deployments.

What testing is not

- Not a replacement for monitoring, logging, or manual exploratory testing.
- Not a quest for 100% coverage—optimize for meaningful scenarios over raw numbers.

How we apply it here

- Unit and integration tests live in each package and run with Jest (see `jest.config.ts`).
- Critical user journeys are covered by Playwright E2E tests under `tests/e2e` (see `playwright.config.ts`).

### Test types at a glance

This project uses four complementary test types. Use the right level for the job:

- Unit tests
  - Purpose: Verify a single function/module in isolation; fast, deterministic.
  - Where: Each package under `tests/unit` (e.g., `backend/api/tests/unit`, `web/tests/unit`, `common/tests/unit`,
    etc.).
  - Runner: Jest (configured via root `jest.config.ts`).
  - Naming: `*.unit.test.ts` (or `.tsx` for React in `web`).
  - When to use: Pure logic, utilities, hooks, reducers, small components with mocked dependencies.

- Integration tests
  - Purpose: Verify multiple units working together (e.g., function + DB/client, component + context/provider) without
    spinning up the full app.
  - Where: Each package under `tests/integration` (e.g., `backend/shared/tests/integration`, `web/tests/integration`).
  - Runner: Jest (configured via root `jest.config.ts`).
  - Naming: `*.integration.test.ts` (or `.tsx` for React in `web`).
  - When to use: Boundaries between modules, real serialization/parsing, API handlers with mocked network/DB,
    component trees with providers.

- End-to-End (E2E) tests
  - Purpose: Validate real user flows across the full stack.
  - Where: Top-level `tests/e2e` with separate areas for `web` and `backend`.
  - Runner: Playwright (see root `playwright.config.ts`, `testDir: ./tests/e2e`).
  - Naming: `*.e2e.spec.ts`.
  - When to use: Critical journeys (signup, login, checkout), cross-service interactions, smoke tests for deployments.

- Load tests
  - Purpose: Check how the API behaves when many users hit it at once (response times, throughput, error rate).
  - Where: `tests/load/` (`compass-testPlan.jmx`).
  - Runner: Apache JMeter 5.6+.
  - When to use: Before releases or after changes to frequently used endpoints. Not for checking correctness;
    unit, integration and E2E tests cover that.
  - Guide: [Load testing guide](load-testing.md).

Quick commands

```bash
# Jest for one workspace, or one file within it — the default while working
yarn --cwd=backend/api test path/to/file.unit.test.ts

# Playwright (E2E)
yarn test:e2e
```

> **Don't run `yarn test` across the whole monorepo.** It is slow and almost all of it is unrelated to
> any given change. Run only the workspaces a change actually touches, and prefer naming the specific
> files. The full suite is CI's job.

> **On a machine shared with other agents or terminals, run one heavy job at a time** (typecheck, tests,
> build, dev server, emulator), through the shared lock. The rule is in
> [`CLAUDE.md`](../CLAUDE.md#one-heavy-job-at-a-time).

### Where to put test files

```filetree
# Config
jest.config.ts (for unit and integration tests)
playwright.config.ts (for e2e tests)

# Top-level End-to-End (Playwright)
tests/
├── e2e/
│   ├── web/
│   │   ├── pages/
│   │   └── specs/
│   │       └── example.e2e.spec.ts
│   └── backend/
│       └── specs/
│           └── api.e2e.spec.ts
└── reports/
    └── playwright-report/

# Package-level Unit & Integration (Jest)
backend/
├── api/
│   ├── src/
│   └── tests/
│       ├── unit/
│       │   └── example.unit.test.ts
│       └── integration/
│           └── example.integration.test.ts
├── email/
│   └── tests/
│       ├── unit/
│       └── integration/
└── shared/
    └── tests/
        ├── unit/
        └── integration/

common/
└── tests/
    ├── unit/
    │   └── example.unit.test.ts
    └── integration/
        └── example.integration.test.ts

web/
└── tests/
    ├── unit/
    │   └── example.unit.test.tsx
    └── integration/
        └── example.integration.test.tsx
```

- End-to-End tests live under `tests/e2e` and are executed by Playwright. The root `playwright.config.ts` sets `testDir`
  to `./tests/e2e`.
- Unit and integration tests live in each package’s `tests` folder and are executed by Jest via the root
  `jest.config.ts` projects array.
- Naming:
  - Unit: `*.unit.test.ts` (or `.tsx` for React in `web`)
  - Integration: `*.integration.test.ts`
  - E2E (Playwright): `*.e2e.spec.ts`

### Integration tests (real Postgres)

`backend/api/tests/integration/*.integration.test.ts` call real handlers against real Postgres, and mock only
external services such as Firebase. Use them when correctness depends on the database: queries, constraints,
foreign key behaviour, redaction.

```bash
./scripts/supabase_start.sh                  # once, if the local stack is not running
yarn test:integration                        # rebuilds the database, then runs every test
yarn test:integration delete-me              # one file
```

They run in a throwaway `compass_integration` database inside the local Supabase cluster, rebuilt from
`supabase/migrations/` on every run, so local dev data is untouched. `resetDb()` empties every
table (it deletes from the ones that hold a row, and restarts the sequences), so seed what the test
needs in `beforeEach`. `asAnon()` runs SQL as the browser's anon role, so RLS and
grants apply. `yarn --cwd=backend/api test` does not run them. The wider
plan is in [test-coverage-plan.md](test-coverage-plan.md).

### Rendering in web tests

Web tests run in `node`. One that needs a DOM opts in with a first line of `/** @jest-environment jsdom */`, then
uses `@testing-library/react`. See `web/tests/unit/use-profile.test.ts`.

### Types in tests

Jest does not type-check. Each workspace's `tsconfig.test.json` sets `isolatedModules`, so ts-jest transpiles a
test file on its own: with the type check, every file of `backend/api` took about 10 seconds and the suite
9 minutes, against 40 seconds now. The types of the tests are checked by `yarn typecheck`, which runs
`tsc -p tsconfig.test.json` in `web`, `common` and `backend/api`, and `tsc -p tests/e2e/tsconfig.json` for
the Playwright tests, specs included. So a test with a type error still runs:
run the workspace's `typecheck` before calling a change to tests done.

### Coverage ratchet

Coverage can only go up. Each workspace's Jest config sets a `coverageThreshold`, and `yarn test:coverage` fails
below it. When coverage rises, raise the thresholds to match: take the new figure, round it down, and subtract 1.
That margin stops a trivial change from failing the build. Never lower a threshold to get a change through.

Separately, `codecov.yml` asks for 80% coverage on the lines a change adds, counting unit and integration tests
together. It reports as a status on the commit or pull request, and does not stop a direct push to `main`.

A high number is not the goal: a mocked test raises it without proving much. See
[test-coverage-plan.md](test-coverage-plan.md).

### Best Practices

- Test Behavior, Not Implementation. Don’t test internal state or function calls unless you’re testing utilities or very
  critical behavior.
- Use msw to Mock APIs. Don't manually mock fetch—use msw to simulate realistic behavior, including network delays and
  errors.
- Don’t Overuse Snapshots. Snapshots are fragile and often meaningless unless used sparingly (e.g., for JSON response
  schemas).
- Prefer userEvent Over fireEvent. It simulates real user interactions more accurately.
- Avoid Testing Next.js Internals . You don’t need to test getStaticProps, getServerSideProps themselves-test what they
  render.
- Don't test just for coverage. Test to prevent regressions, document intent, and handle edge cases.
- Don't write end-to-end tests for features that change frequently unless absolutely necessary.

### Jest Unit Testing Guide

These are the guidelines and best practices we follow when writing unit tests using Jest in this project. Following these
standards ensures consistency, maintainability, and comprehensive test coverage.

#### Best Practices

1. Isolate a function route - Each test should focus on one thing that can affect the function outcome
2. Keep tests independent - Tests should not rely on the execution order
3. Use meaningful assertions - Assert that functions are called, what they are called with and the results
4. Avoid testing implementation details - Focus on behavior and outputs
   - `await` every assertion on a promise: `await expect(fn()).rejects.toThrow('...')`. Without the `await`
     the test ends before the assertion runs, and passes whatever the promise does.
   - Do not mock a built-in for the whole process (`jest.spyOn(Array.prototype, 'includes')`): Jest and every
     library in the test get the mock too. Pass an input that takes the branch instead.
   - No fixed delay before an assertion that something happened: wait for it (`waitFor`, or the promise
     itself). A short delay is only for checking that nothing happened.
5. Mock external dependencies - Isolate the unit being tested

#### Running Tests

```bash
# Run one workspace's tests
yarn --cwd=web test

# Run a specific test file (the workspace script already passes --config, so Jest args just append)
yarn --cwd=backend/api test path/to/test.unit.test.ts

# Run by test name
yarn --cwd=web test -t "renders profile card"
```

Scope runs to the workspaces your change touches — see the note under
[Test types at a glance](#test-types-at-a-glance).

#### Test Standards

- Test file names should convey what to expect
  - Follow the pattern: `<exact-filename>.[unit,integration].test.ts`. Examples:
    - filename.unit.test.ts
    - filename.integration.test.ts
- Group related tests using describe blocks
- Use descriptive test names that explain the expected behavior.
  - Follow the pattern: "should `expected behavior` [relevant modifier]". Examples:
    - should `ban user` [with matching user id]
    - should `ban user` [with matching user name]

#### Mocking

Mocking means replacing a real dependency (like a module, function, API client, timer, or browser API) with a
controllable test double so your test can run quickly and deterministically, without calling the real thing. In unit
tests we use mocks to isolate the unit under test; in integration tests we selectively mock only the expensive or
unstable edges (e.g., network, filesystem) while exercising real collaborations.

What to mock vs not to mock

- Mock: network/HTTP calls, databases/ORM clients, email/SMS providers, time and randomness (`Date`, timers,
  `Math.random`), browser APIs that are hard to reproduce in Node (e.g., `localStorage`, `IntersectionObserver`).
- Prefer real: pure functions, small utilities, reducers/selectors, simple components; let their real logic run so tests
  actually verify behavior.
- Don’t over-mock: If you mock everything, you only test your mocks. Keep integration tests that hit real boundaries
  inside the process.

Common test doubles

- Stub: a function that returns a fixed value (no assertions on how it was used).
- Spy: records how a function was called (calls count/args); may optionally change behavior.
- Mock: a spy with expectations about how it must be called; in Jest, `jest.fn()` and `jest.spyOn()` produce mock
  functions you can assert on.
- Fake: a lightweight in-memory implementation (e.g., an in-memory repo) used instead of the real service.

Jest quick reference

- Module mock: `jest.mock('path/to/module')` to replace all exports with mock functions. Control behavior with
  `(exportedFn as jest.Mock).mockReturnValue(...)` or `.mockResolvedValue(...)` for async.
- Function mock: `const fn = jest.fn()`; set behavior with `.mockReturnValue`, `.mockImplementation`.
- Spy on existing method: `const spy = jest.spyOn(obj, 'method')` and optionally `spy.mockImplementation(...)`.
- Timers/time: `jest.useFakeTimers(); jest.setSystemTime(new Date('2024-01-01'));` and advance with
  `jest.advanceTimersByTime(ms)`; finally `jest.useRealTimers()`.
- Clearing: `jest.clearAllMocks()` (between tests) vs `jest.resetAllMocks()` (reset implementations) vs
  `jest.restoreAllMocks()` (restore spied originals).

When writing mocks, assert both outcome and interaction:

- Outcome: what your function returned or what side-effect occurred.
- Interaction: that dependencies were called the expected number of times and with the right arguments.

Why mocking is important?

- _Isolation_ - Test your code independently of databases, APIs, and external systems. Tests only fail when your code
  breaks, not when a server is down.
- _Speed_ - Mocked tests run in milliseconds vs. seconds for real network/database calls. Run your suite constantly
  without waiting.
- _Control_ - Easily simulate edge cases like API errors, timeouts, or rare conditions that are difficult to reproduce
  with real systems.
- _Reliability_ - Eliminate unpredictable failures from network issues, rate limits, or changing external data. Same
  inputs = same results, every time.
- _Focus_ - Verify your function's logic and how it uses its dependencies, without requiring those dependencies to
  actually work yet.

###### Use `jest.mock()`

Jest automatically hoists all `jest.mock()` calls to the top of the file before imports are evaluated. To maintain
clarity and align with best practices, explicitly place `jest.mock()` calls at the very top of the file.

Modules mocked this way automatically return `undefined`, which is useful for simplifying tests. If a module or
function’s return value isn’t used, there’s no need to mock it further.

```tsx
//Function and module mocks
jest.mock('path/to/module')

//Function and module imports
import {functionUnderTest} from 'path/to/function'
import {module} from 'path/to/module'

describe('functionUnderTest', () => {
  //Setup
  beforeEach(() => {
    //Run before each test
    jest.resetAllMocks() // Resets any mocks from previous tests
  })
  afterEach(() => {
    //Run after each test
    jest.restoreAllMocks() // Cleans up between tests
  })

  describe('when given valid input', () => {
    it('should describe what is being tested', async () => {
      //Arrange: Setup test data
      const mockData = 'test'

      //Act: Execute the function under test
      const result = myFunction(mockData)

      //Assert: Verify the result
      expect(result).toBe('expected')
    })
  })

  describe('when an error occurs', () => {
    //Test cases for errors
  })
})
```

###### Modules

When mocking modules it's important to verify what was returned if applicable, the amount of times said module was
called and what it was called with.

```tsx
//functionFile.ts
import {module as mockedDep} from 'path/to/module'

export const functionUnderTest = async (param) => {
  return await mockedDep(param)
}
```

```tsx
//testFile.unit.test.ts
import {functionUnderTest} from 'path/to/function'
import {module as mockedDep} from 'path/to/module'

jest.mock('path/to/module')

/**
 * Inside the test case
 * We create a mock for any information passed into the function that is being tested
 * and if the function returns a result we create a mock to test the result
 */
const mockParam = 'mockParam'
const mockReturnValue = 'mockModuleValue'

/**
 * use .mockResolvedValue when handling async/await modules that return values
 * use .mockReturnValue when handling non async/await modules that return values
 */
describe('functionUnderTest', () => {
  it('returns mocked module value and calls dependency correctly', async () => {
    ;(mockedDep as jest.Mock).mockResolvedValue(mockReturnValue)

    const result = await functionUnderTest(mockParam)

    expect(result).toBe(mockReturnValue)
    expect(mockedDep).toHaveBeenCalledTimes(1)
    expect(mockedDep).toHaveBeenCalledWith(mockParam)
  })
})
```

Use namespace imports when you want to import everything a module exports under a single name.

```tsx
//moduleFile.ts
export const module = async (param) => {
  const value = 'module'
  return value
}

export const moduleTwo = async (param) => {
  const value = 'moduleTwo'
  return value
}
```

```tsx
//functionFile.ts
import {module, moduleTwo} from 'path/to/module'

export const functionUnderTest = async (param) => {
  const mockValue = await moduleTwo(param)
  const returnValue = await module(mockValue)
  return returnValue
}
```

```tsx
//testFile.unit.test.ts
jest.mock('path/to/module')

/**
 * This creates an object containing all named exports from ./path/to/module
 */
import * as mockModule from 'path/to/module'
;(mockModule.module as jest.Mock).mockResolvedValue(mockReturnValue)
```

When mocking modules, you can use `jest.spyOn()` instead of `jest.mock()`.

- `jest.mock()` mocks the entire module, which is ideal for external dependencies like Axios or database clients.
- `jest.spyOn()` mocks specific methods while keeping the real implementation for others. It can also be used to observe
  how a real method is called without changing its behavior.
  - also replaces the need to have `jest.mock()` at the top of the file.

```tsx
//testFile.unit.test.ts
import * as mockModule from 'path/to/module'

//Mocking the return value of the module
jest.spyOn(mockModule, 'module').mockResolvedValue(mockReturnValue)

//Spying on the module to check functionality
jest.spyOn(mockModule, 'module')

//You can assert the module functionality with both of the above exactly like you would if you used jest.mock()
expect(mockModule.module).toBeCalledTimes(1)
expect(mockModule.module).toBeCalledWith(mockParam)
```

###### Dependencies

Mocking dependencies allows you to test `your code’s` logic in isolation, without relying on third-party services or
external functionality.

```tsx
//functionFile.ts
import {dependency} from 'path/to/dependency'

export const functionUnderTest = async (param) => {
  const depen = await dependency()
  const value = depen.module()

  return value
}
```

```tsx
//testFile.unit.test.ts
jest.mock('path/to/dependency')

import {dependency} from 'path/to/dependency'

describe('functionUnderTest', () => {
  /**
   * Because the dependency has modules that are used we need to
   * create a variable outside of scope that can be asserted on
   */
  let mockDependency = {} as any
  beforeEach(() => {
    mockDependency = {
      module: jest.fn(),
    }
    jest.resetAllMocks() // Resets any mocks from previous tests
  })
  afterEach(() => {
    //Run after each test
    jest.restoreAllMocks() // Cleans up between tests
  })

  //Inside the test case
  ;(mockDependency.module as jest.Mock).mockResolvedValue(mockReturnValue)

  expect(mockDependency.module).toBeCalledTimes(1)
  expect(mockDependency.module).toBeCalledWith(mockParam)
})
```

###### Error checking

```tsx
//function.ts
const result = await functionName(param)

if (!result) {
  throw new Error(403, 'Error text', error)
}
```

```tsx
//testFile.unit.test.ts
const mockParam = {} as any

//This will check only the error message
expect(functionName(mockParam)).rejects.toThrowError('Error text')

//This will check the complete error
try {
  await functionName(mockParam)
  fail('Should have thrown')
} catch (error) {
  const functionError = error as Error
  expect(functionError.code).toBe(403)
  expect(functionError.message).toBe('Error text')
  expect(functionError.details).toBe(mockParam)
  expect(functionError.name).toBe('Error')
}
```

```tsx
//For console.error types
console.error('Error message', error)

//Use spyOn to mock
const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})

expect(errorSpy).toHaveBeenCalledWith(
  'Error message',
  expect.objectContaining({name: 'Error'}), //The error 'name' refers to the error type
)
```

###### Mocking array return value

```tsx
//arrayFile.ts
const exampleArray = [1, 2, 3, 4, 5]

const arrayResult = exampleArray.includes(2)
```

```tsx
//testFile.unit.test.ts

//This will mock 'includes' for all arrays and force the return value to be true
jest.spyOn(Array.prototype, 'includes').mockReturnValue(true)

// ---
//This will specify which 'includes' array to mock based on the args passed into the .includes()
jest.spyOn(Array.prototype, 'includes').mockImplementation(function (value) {
  if (value === 2) {
    return true
  }
  return false
})
```

# Playwright (E2E) Testing Guide

These are the guidelines and best practices we follow when writing E2E tests using [Playwright](https://playwright.dev/) in this project. Following these
standards ensures consistency, maintainability, and comprehensive test coverage.

E2E tests live in `tests/e2e/` and follow the `*.spec.ts` naming convention, when executed they are run against a fully isolated local stack:

- **Supabase** (Postgres)
- **Firebase** (Auth and Storage)
- **Backend API** (`backend/api`)
- **Next.js frontend** (`web`)

### Best Practices

1. Test one scenario per test - Each test should verify a single behavior.
2. Keep tests independent - Each test should be fully independent.
3. Use locators that reflect how users will interact with the application - Outlined in the [Component Selection Hierarchy](###component-selection-hierarchy) below.
4. Use the Page Object Model (POM) - Keeps the test files lightweight and easily readable at a glance.
5. Store authentication state - Persist login state via `storageState` and reuse it across tests where needed.
6. Use fixtures for setup and teardown - Keeps test files lightweight.
7. Use web-first assertions - Use Playwright's built-in `expect` assertions (e.g., `toBeVisible`, `toHaveText`) which auto-retry until the condition is met.
   - No fixed wait (`sleep`, `waitForTimeout`): a search or a filter applies some time after the action, and a
     second is too long on a fast machine and too short on a busy one. Wait for what the test expects instead:
     a card by its name (`app.people.profileCard(name)`), the empty state, a count that moved
     (`verifyProfileCount`), or the response of the request (`saveFirstProfile`).
   - No snapshot read after an action (`count()`, `all()`, `isVisible()`, `textContent()` on a list that is
     still loading). Build a locator that names the row and assert on it.
   - Assert that something is there, not that something is absent, right after an action: "No profiles found"
     is also absent before the search has applied.
8. Use environment variables for config - Store credentials, base URLs, and environment-specific settings in env vars rather than hardcoding them in test files.
9. Organise tests with a clear folder structure - Separate test files, page objects, fixtures, and helpers into distinct directories for scalability and maintainability.
10. Integrate with CI/CD - Run Playwright tests in headless mode in your pipeline, alerting you of possible issues early.

---

## Prerequisites

Make sure you have these installed:

```bash
# Supabase CLI
npm install -g supabase

# Firebase CLI
npm install -g firebase-tools

# Java 21+ (required for Firebase emulators)
java -version  # Must be 21+

# Docker (for Supabase)
docker --version
```

---

## Quick Start

### Option A: Full Clean Run (CI-style)

Starts everything from scratch, seeds the database, and runs all tests.
Use this the first time, after schema changes, or to reproduce CI failures.

It wipes the local Supabase stack (`supabase stop --no-backup`, then a reset and a seed). That is fine,
and needs no question first: the local database can always be wiped, and so can the shared dev database
(`./scripts/dev_db_reset.sh`, which re-seeds it). Only prod is never touched. The run needs ports 3000 and
8088 free: with a `yarn dev` left running, the tests would reach that server and the dev database instead
of the isolated stack.

```bash
yarn test:e2e
yarn test:e2e tests/e2e/web/specs/people.spec.ts   # the same clean stack, one spec
yarn test:e2e -g "hide profile"                    # or the tests whose title matches
```

This will:

1. Kill any stale Firebase/Supabase processes
2. Start Supabase and apply migrations
3. Start Firebase emulators
4. Seed test data
5. Start the backend API, then build the web app and serve the build (`next build`, `next start`): the
   pages are what members get, compiled before the tests and not at each page's first visit.
   `E2E_WEB_DEV=true yarn test:e2e` serves it with `next dev` instead, as it was until 2026-12-30
6. Run all Playwright tests
7. Clean up everything on exit

### Option B: Dev Mode (Fast Iteration)

Use this while writing or debugging tests to open Playwright UI (recommended for development).

```bash
yarn test:e2e:ui
```

If you don't like the UI, you can run specific tests in your terminal. Assumes services are already running.

```bash
# Run all e2e tests
yarn test:e2e:dev

# Run a specific test file
yarn test:e2e:dev tests/e2e/web/specs/signUp.spec.ts

# Run tests matching a pattern
yarn test:e2e:dev --grep "login"

# Debug a specific test step by step
yarn test:e2e:dev --debug tests/e2e/web/specs/signUp.spec.ts
```

> **Note:** `yarn test:e2e:dev` will fail with a helpful message if any required service is not running.

---

## Recommended Dev Workflow

### 1. Start services once

Reset the local supabase database:

```bash
yarn test:db:reset  # Restart and apply migrations + seed
```

Then start the Firebase emulators, the backend API, and Next.js:

```bash
yarn dev:isolated
```

### 2. Open Playwright UI

```bash
yarn test:e2e:ui
```

This opens a visual browser interface where you can:

- ▶️ Run individual tests with one click
- 🔍 See step-by-step execution
- 📸 View screenshots and videos on failure
- 🔄 Re-run tests without restarting anything
- 🕵️ Time-travel debug through test steps

Alternatively if you only want to open the Playwright UI you can use:

```bash
npx playwright test --ui
```

### 3. Edit tests and re-run

Edit your `*.spec.ts` file, save, then click **Run** in the Playwright UI.
No restart needed for test file changes.

### 4. Reset data when needed

If your tests leave dirty state or you need a fresh DB:

```bash
yarn test:db:reset  # Drops and re-applies all migrations + seed
```

---

## What Needs a Restart vs Not

| Change                        | Action needed                            |
| ----------------------------- | ---------------------------------------- |
| Edit test file                | Just re-run in Playwright UI             |
| Edit app code (Next.js)       | Next.js hot reloads automatically        |
| Edit API code                 | API dev server hot reloads automatically |
| Database schema change        | `yarn test:db:reset`                     |
| Seed data change              | `yarn test:db:reset`                     |
| Change `playwright.config.ts` | Restart Playwright UI                    |
| Change env variables          | Restart affected service                 |

---

## Environment

E2E tests run against local emulators with these defaults (set in `.env.test`):

| Service          | Local URL                                                 |
| ---------------- | --------------------------------------------------------- |
| Supabase API     | `http://127.0.0.1:54321`                                  |
| Supabase DB      | `postgresql://postgres:postgres@127.0.0.1:54322/postgres` |
| Supabase Studio  | `http://127.0.0.1:54323` (browse data visually)           |
| Firebase Studio  | `http://127.0.0.1:4000` (browse data visually)            |
| Firebase Auth    | `http://127.0.0.1:9099`                                   |
| Firebase Storage | `http://127.0.0.1:9199`                                   |
| Backend API      | `http://localhost:8088`                                   |
| Next.js          | `http://localhost:3000`                                   |

### Viewing test data

Open Supabase Studio while tests are running to inspect the database:

```
http://127.0.0.1:54323
```

Or connect via psql:

```bash
psql postgresql://postgres:postgres@127.0.0.1:54322/postgres
```

---

## Writing Tests

Tests live in `tests/e2e/` and follow this structure:

```
tests/
└── e2e/
    ├── web/
    │   └── specs/
    │       └── auth.spec.ts
    └── backend/
        └── specs/
            └── api.spec.ts
```

### Component Selection Hierarchy

Use this priority order for selecting elements in Playwright tests:

1. Prefer `getByRole()` — use semantic roles that reflect how users interact

   ```typescript
   await page.getByRole('button', {name: 'Submit'}).click()
   ```

   If a meaningful ARIA role is not available, fall back to accessible text selectors (next point).

2. Use accessible text selectors — when roles don't apply, target user-facing text

   ```typescript
   await page.getByLabel('Email').fill('user@example.com')
   await page.getByPlaceholder('Enter your name').fill('John')
   await page.getByText('Welcome back').isVisible()
   ```

3. Only use `data-testid` — when elements have no stable user-facing text
   ```typescript
   // For icons, toggles, or dynamic content without text
   await page.getByTestId('menu-toggle').click()
   await page.getByTestId('loading-spinner').isVisible()
   ```

This hierarchy mirrors how users actually interact with your application, making tests more reliable and meaningful.

### Page Object Model (POM)

Tests often receive multiple page objects as fixtures (e.g. `homePage`, `authPage`, `profilePage`). This is the **Page
Object Model** pattern — a way to organize selectors and actions by the area of the app they belong to.

**Page objects** are all wrappers around the same underlying `page` instance. Each
class simply encapsulates the selectors and actions relevant to an entire page of the application.

The `app.ts` file improves scalability by acting as a central hub for page objects and shared modules. Instead of importing 40 different pages into a test, modules can be accessed through `app.ts`, making tests cleaner and easier to maintain. It also supports functionality that spans multiple pages.

```typescript
//profilePage.ts
import {expect, Locator, Page} from '@playwright/test'

export class ProfilePage {
  private readonly displayName: Locator

  constructor(public readonly page: Page) {
    this.displayName = page.getByTestId('display-name')
  }

  async verifyDisplayName(name: string) {
    await expect(this.displayName).toBeVisible()
    await expect(this.displayName).toHaveText(name)
  }
}

//settingsPage.ts
import {expect, Locator, Page} from '@playwright/test'

export class SettingsPage {
  private readonly deleteAccountButton: Locator

  constructor(public readonly page: Page) {
    this.deleteAccountButton = page.getByRole('button', {name: 'Delete account'})
  }

  async deleteAccount() {
    await expect(this.deleteAccountButton).toBeVisible()
    await this.deleteAccountButton.click()
  }
}

//app.ts
import {ProfilePage} from './profilePage'
import {SettingsPage} from './settingsPage'

export class App {
  readonly profile: ProfilePage
  readonly settings: SettingsPage

  constructor(public readonly page: Page) {
    this.profile = new ProfilePage(page)
    this.settings = new SettingsPage(page)
  }

  //Methods that span multiple pages can be outlined here
  async verifyAccountThenDelete(name: string) {
    this.profile.verifyDisplayName(name)
    //navigation to the settings page
    this.settings.deleteAccount()
  }
}
```

**Why use POM instead of raw `page`?**

Without it, tests are full of inline selectors that are brittle and hard to read. POM moves implementation details into
dedicated classes so that the test itself reads like a plain-English description of user behavior. When a selector
changes, you fix it in one place.

```typescript
// ❌ Without POM — noisy and brittle
await page.locator('#email-input').fill(account.email)
await page.locator('#submit-btn').click()
await page.locator('[data-testid="skip-onboarding"]').click()
// ...50 more lines of noise

// ✅ With POM — readable and maintainable
await app.registerWithEmail(fakerAccount)
await app.skipOnboardingHeadToProfile(fakerAccount)
await app.profile.verifyDisplayName(fakerAccount)
```

**What happens if you call a method on the "wrong" page object?**

Nothing special — it still runs. Since all page objects share the same `page`, the method simply acts on whatever is
currently rendered in the browser. Page objects do not track which screen you're on; that's your responsibility as the
test author. If you call `profilePage.verifyDisplayName()` while the browser is showing the settings screen, the locator
won't find its element and the test will **time out**.

```typescript
// ⚠️ This fails at runtime if navigation hasn't happened yet
await app.settings.deleteAccount() // navigates away from profile
await app.profile.verifyDisplayName(name) // locator not found → timeout
```

Always ensure navigation has completed before calling methods that depend on a specific screen being visible.

### Fixtures

To further improve readability, and simplify the creation/implimentation of tests, fixtures are used for test case setup and teardown where appropriate.

```typescript
//baseFixture.ts
import {test as base} from '@playwright/test'
import {App} from './app.ts'
import {testAccounts, UserAccountInformation} from './accountInformation'
import {deleteUser} from './deleteUser'
import {seedUser} from './seedDatabase'

export const test = base.extend<{
  app: App
  signedInAccount: UserAccountInformation
}>({
  //This gives access to the entire POM structure for the application
  app: async ({page}, use) => {
    const appPage = new App(page)
    await use(appPage)
  },
  /**
   * This generates a test account
   * Seeds the database with the user
   * Signs the user into the app
   * Executes the test
   * Deletes the user after execution is complete
   */
  signedInAccount: async ({app}: {app: App}, use) => {
    const account = testAccounts.faker_account()
    await seedUser(account.email, account.password)
    await app.signinWithEmail(account)
    await use(account)
    await deleteUser(account)
  },
})

export {expect} from '@playwright/test'
```

```typescript
//test.spec.ts
//This is an example of how the above fixture would be used in a test
import {expect, test} from './fixtures/baseFixture'

test.describe('when given valid input', () => {
  test('should already be signed into the correct account', async ({
    signedInAccount, //This is the fixture that contains the account information and is already signed in
    app, //This is the fixture that gives access to the entire POM structure
  }) => {
    await app.home.goToProfilePage()
    await app.profile.verifyDisplayName(signedInAccount.display_name)
  })
})

//This is how the test would look without the fixture
import {test, expect} from '@playwright/test'
import {App} from './app.ts'
import {testAccounts, UserAccountInformation} from './accountInformation'
import {deleteUser} from './deleteUser'

test.describe('when given valid input', () => {
  test('should already be signed into the correct account', async ({page}) => {
    const app = new App(page)
    const account = testAccounts.faker_account()

    await app.auth.signUpWithEmail(account)
    await app.home.goToProfilePage()
    await app.profile.verifyDisplayName(signedInAccount.display_name)
    await deleteUser(account)
  })
})
```

### Setting up test data

Since the tests run in parallel (i.e., at the same time) and share the same database and Firebase emulator, it can
create issues where one tests edits or deletes data that another test is using, hence breaking that test.

The standard solution for shared data is **test isolation via unique data per test**. Each test generates its own unique
identifiers so they never touch each other's data.

**1. Use unique emails/username/IDs per test**

Emails and usernames must be unique, so you must create different ones for each test. All the other info can be copied
into users across different tests. By copy, we mean that a template can be used (for the bio for example) to seed
accounts in different tests, but they must be cloned (not pointing to the same variables).

```js
const testId = crypto.randomUUID()
const email = `test+${testId}@test.compass`
const username = `user_${testId}`
```

This way no two tests share the same user, so deletes/reads never conflict.

**2. Cleanup only your own data**

Each test must fully attend to their own (and only their own) data, by tracking what it created and cleaning up only
that, correct use of fixtures helps data cleanup.

**3. If you must share fixtures, use read-only shared data**

Note that the above applies to written data. For shared data that is read and not modified (like compatibility
questions), you should set them up once for all tests before any test starts in `seed-test-data.ts` or `beforeAll`.

Seed shared/static data once before all tests, never mutate it in individual tests. Only mutable data
should be per-test.

**4. Use separate namespaces if the emulators support it (to do)**

Firebase emulator supports multiple projects. You can spin up isolated project IDs per test suite (not per test, that's
too slow):

```js
// jest.config.ts - per worker
projectId: `test-${process.env.JEST_WORKER_ID}`
```

This gives each parallel worker its own emulator namespace, so even aggressive cleanups don't cross workers.

This is not implemented yet, but it will be very userful as the playwright test suite grows.

### Example test

```typescript
import {test, expect} from '@playwright/test'

test.describe('When given valid input', () => {
  test('this should login successfully', async ({page}) => {
    await page.goto('/')
    await page.getByRole('button', {name: 'Sign In'}).click()
    await page.getByLabel('Email').fill('test@example.com')
    await page.getByLabel('Password').fill('password123')
    await page.getByRole('button', {name: 'Login'}).click()

    await expect(page.getByText('Welcome')).toBeVisible()
  })
})
```

### Test accounts

These are seeded automatically by `yarn test:db:seed`:

| Email               | Password      |
| ------------------- | ------------- |
| `test1@example.com` | `password123` |
| `test2@example.com` | `password123` |

Two more accounts are for checks in a browser, by a person or by Claude Code. Both exist on the local
stack and on the shared dev database, so `yarn dev` and `yarn dev:isolated` can sign in to either:

| Account                   | Email                     | Password                                                                             | Role            |
| ------------------------- | ------------------------- | ------------------------------------------------------------------------------------ | --------------- |
| Alex Morel (`/alexmorel`) | `viewer@compass.showcase` | `showcase-viewer-pass`                                                               | Ordinary member |
| Test Admin (`/testadmin`) | `admin@compass.showcase`  | Local stack: `showcase-admin-pass`. Dev: the value of `DEV_ADMIN_PASSWORD` in `.env` | Administrator   |

The administrator's password on dev is not in the repository: the dev API is on the internet and the
repository is public, so a password written here would make anyone an administrator of dev. Put a
password of your choosing in `.env` as `DEV_ADMIN_PASSWORD`, then seed.

The full seed creates both (`yarn test:db:seed` locally, `yarn dev:db:seed` on dev). To create or repair
only these two:

```bash
./scripts/seed.sh seed-admin-only.ts          # the local stack
./scripts/dev_db_seed.sh seed-admin-only.ts   # the shared dev database, reads DEV_ADMIN_PASSWORD from .env
```

Claude Code may run either: dev data is its to change, a re-seed included (root `CLAUDE.md`). Prod never.

### Checking an admin feature

**Who is an administrator.** An account whose id is in `adminIds` of the environment's config
(`common/src/envs/dev.ts` for dev, the local stack and the tests; `prod.ts` for production), and nobody
else. There is no local bypass: until 2026-12-23 the `/admin` pages opened for any account on
`localhost` (`isAdmin || IS_LOCAL`), which showed a page the API then refused to fill, and hid what a
member really gets. Now a member gets the "Not authorized" panel locally too, and the API has always
checked the list itself. To see an admin page, sign in as an administrator.

**Two accounts at once.** What an admin action does is half on the admin's screen and half on the
member's: a ban is a button for one and a wall for the other. Check both sides, signed in as both at
the same time:

- By hand: sign in as one in a normal window and as the other in a private window. The two have
  separate sessions.
- From a script, and for Claude Code: `scripts/two-accounts.mjs` opens one headless browser with the
  member and the administrator each in a context of their own.

  ```bash
  node scripts/two-accounts.mjs           # smoke check: /admin refuses the member and opens for the admin
  node scripts/two-accounts.mjs --shots   # the same, with screenshots in .playwright-mcp/admin-check/
  ```

  ```js
  // a script of your own, next to it or anywhere in the repository
  import {openTwoAccounts} from './scripts/two-accounts.mjs'

  const {member, admin, close} = await openTwoAccounts()
  await admin.goto(admin.base + '/alexmorel') // the admin opens the member's profile and bans
  await member.reload() // what the member sees now
  await close()
  ```

**Put back what the check changed.** The two accounts are shared by everyone who uses dev, and Alex
Morel is the account every other check and capture signs in as. A check that bans, holds, hides or
deletes ends by undoing it (lift the ban, release the hold), and says so in its report. Do not delete
either account.

**A change to an admin screen is checked in the browser like any other** (`ui-check` skill): the real
page, signed in as the administrator, at both widths. And when the change is something a member is on
the receiving end of, the member's screen too.

---

## Troubleshooting

For comprehensive troubleshooting guidance beyond testing-specific issues, see
the [Troubleshooting Guide](troubleshooting.md) which covers development environment setup, database and emulator
issues, API problems, and more.

### Supabase emulator not working

There might be compatability issues with the Supabase emulator and your setup this can cause a `Runtime error` on the app pointing to an issue in the `supabase/utils.ts (69: 17)` file, and the Supabase emulator showing a generic `site can't be reached` browser error.

The workaround for this is to use a remote db and the local firebase emulator

Install DBeaver (contact the main maintainer for the postgres db connection info) to view and edit the database

```bash
# Comment out "Object.assign(process.env, supabaseEnv)" in playwright.config.ts

# This launches the Firebase Emulator
yarn emulate

# This launches the app
yarn dev

# Launch Playwright
npx playwright test --ui
```

### Port already in use

These commands stop every emulator on the machine, including another session's: on a shared machine, see
[One heavy job at a time](../CLAUDE.md#one-heavy-job-at-a-time) first.

```bash
# Supabase port conflict
supabase stop --no-backup
supabase start

# Firebase port conflict
pkill -f "firebase emulators"; pkill -f "java.*emulator"
yarn emulate
```

### Supabase won't stop (permission denied)

This happens with snap-installed Docker. Use native Docker instead:

```bash
sudo snap remove docker
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
# Log out and back in
```

### Tests fail with "service not running"

```bash
# Check what's running
supabase status
curl http://127.0.0.1:9099  # Firebase Auth
curl http://localhost:8088/health  # Backend API
curl http://localhost:3000  # Next.js
```

### Database is in a bad state

```bash
yarn test:db:reset  # Full reset - drops everything and reseeds
```

### Firebase auth warning in CI

```
⚠ You are not currently authenticated
```

This is safe to ignore for emulators. They don't connect to real Firebase.

### Multiple emulator instances warning

```
⚠ It seems that you are running multiple instances of the emulator suite
```

Kill stale processes (on a shared machine, see
[One heavy job at a time](../CLAUDE.md#one-heavy-job-at-a-time) first: this stops other sessions' emulators too):

```bash
pkill -f "firebase emulators"; pkill -f "java.*emulator"
sleep 2
yarn emulate
```

---

## Visual check for styling changes

Not a test suite, and not run in CI: a script for checking by eye that a styling change (a Tailwind upgrade, a token
change, a refactor of shared components) moved nothing. It takes full-page screenshots of the signed-out pages in
light and dark, at a desktop and a phone width, and compares two sets pixel by pixel.

```bash
yarn dev                                        # in another terminal
yarn --cwd=web ui-screenshots capture before
# make the change
yarn --cwd=web ui-screenshots capture after
yarn --cwd=web ui-screenshots compare before after
```

Sets are written to `web/.ui-screenshots/` (git-ignored). `--only about,faq` limits a capture to some pages, and
`--base` points it at another server. Pages with live data differ slightly between runs, so capture `before` twice
and compare those first to learn which pages are noisy. Screens behind sign-in are not covered. The page list and the
notes on reading the output are at the top of [`web/scripts/ui-screenshots.mjs`](../web/scripts/ui-screenshots.mjs).

## CI

E2E tests run automatically on every PR and push to `main` via `.github/workflows/e2e-tests.yml`.

The CI workflow:

- Uses `supabase/setup-cli@v1` for the Supabase CLI
- Uses Java 21 for Firebase emulators
- Runs `yarn test:e2e` (same script as local)
- Uploads Playwright reports as artifacts on failure

To download the Playwright report from a failed CI run:

1. Go to the GitHub Actions run
2. Click **Artifacts** at the bottom
3. Download `playwright-report`
4. Open `index.html` in your browser

For performance testing guidance and benchmarking strategies, see
the [Performance Optimization Guide](performance-optimization.md).
