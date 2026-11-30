# Contributing to Compass

Thank you for your interest in contributing to Compass! This document provides comprehensive guidelines for contributing
to this open-source project.

## Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Finding Something to Work On](#finding-something-to-work-on)
- [Getting Started](#getting-started)
- [Development Environment](#development-environment)
- [Project Structure](#project-structure)
- [Coding Standards](#coding-standards)
- [Making Changes](#making-changes)
- [Testing](#testing)
- [Pull Request Guidelines](#pull-request-guidelines)
- [Commit Message Guidelines](#commit-message-guidelines)
- [Documentation](#documentation)
- [Questions and Support](#questions-and-support)

## Code of Conduct

Please read and follow our [Code of Conduct](./CODE_OF_CONDUCT.md). We are committed to providing a welcoming and
inclusive environment for all contributors.

## Finding Something to Work On

The complete, official list of tasks is
available [here on ClickUp](https://sharing.clickup.com/90181043445/l/h/6-901810339879-1/bbfd32f4f4bf64b), and the
[README](./README.md#roadmap) lists a selection, with the ones that suit a first contribution. If you are
working on one task, just assign it to yourself and move its status to "in progress". If there is also a GitHub issue
for that task, assign it to yourself as well.

To have edit access to the ClickUp workspace, you need an admin to manually give you permission (one time thing). To do
so, use your preferred option:

- Ask or DM an admin on [Discord](https://discord.gg/8Vd7jzqjun)
- Email hello@compassmeet.com
- Raise an issue on GitHub

If you want to add tasks without creating an account, you can simply email

```
a.t.901810339879.u-276866260.b847aba1-2709-4f17-b4dc-565a6967c234@tasks.clickup.com
```

Put the task title in the email subject and the task description in the email content.

If you are new to TypeScript or to open source, start small: a component tweak, or the wording of a page. The text of
most pages is in the component itself, as the English fallback of a `t('key', 'English text')` call, with the French
and German in `common/messages/`. A few long pages (the FAQ, the constitution, the legal texts) are Markdown files in
`web/public/md/`.

## Getting Started

### Prerequisites

Before contributing, ensure you have the following installed:

- **Node.js** 20.x or later
- **Yarn** 1.x (classic)
- **Git**
- **Docker** (optional, for isolated development)

### Fork and Clone

1. Fork the [repository](https://github.com/CompassConnections/Compass) on GitHub
2. Clone your fork:
   ```bash
   git clone https://github.com/<your-username>/Compass.git
   cd Compass
   ```
3. Add the upstream remote:
   ```bash
   git remote add upstream https://github.com/CompassConnections/Compass.git
   ```

### Install Dependencies

```bash
yarn install --frozen-lockfile
```

## Development Environment

### Two ways to run Compass

|                 | Quick start (`yarn dev`)              | Full isolation (`yarn dev:isolated`)                 |
| --------------- | ------------------------------------- | ---------------------------------------------------- |
| Database & auth | Shared remote dev environment         | Local Supabase + Firebase emulators                  |
| Extra setup     | None                                  | Docker, Java 21+, Firebase CLI                       |
| Best for        | UI changes, wording fixes, first look | Database, auth, or anything that writes lots of data |

If you're unsure, start with the quick start. You can switch to full isolation later.

After pulling new changes, run `yarn install --frozen-lockfile` before launching either one.

### Option A: Quick start (shared dev database)

```bash
yarn dev
```

> ⚠️ The remote dev database is shared by all contributors. Don't reset or wipe it. If you need a clean or disposable
> database, use full isolation.

### Option B: Full isolation (local database)

`yarn dev:isolated` runs a local Supabase database and Firebase emulators instead of using the shared remote
environment:

- **Freedom** — Reset, wipe, and reseed your local database as many times as you want without affecting other
  contributors.
- **No conflicts** — Multiple contributors can work simultaneously without stepping on each other's data or schema.
- **Works offline** — No internet required once services are started locally.
- **Faster** — No network latency on every database query.

The trade-off is heavier setup:

- **Docker** (~500MB) — runs the Supabase Postgres container
- **Supabase CLI** — manages the local Supabase stack (10+ Docker containers, ~1-2GB RAM when running)
- **Java 21+** (~300MB) — required by Firebase emulators
- **Firebase CLI** — manages the local Firebase emulators

First startup is slow (30-60s) and the stack uses significant memory. If your machine has less than 8GB RAM, you may
notice slowdowns.

#### Prerequisites

As always, don't hesitate to raise an issue if you run into any problems!

Docker

```bash
# Ubuntu/Debian (native - recommended over snap)
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
# Log out and back in for group changes to take effect

# macOS
brew install --cask docker
# Or download from https://www.docker.com/products/docker-desktop

# Verify
docker --version
```

Supabase CLI

```bash
# Verify it got installed from `yarn install`
npx supabase --version
```

Java 21+

```bash
# Ubuntu/Debian
sudo apt install openjdk-21-jdk

# macOS
brew install openjdk@21

# Verify (must be 21+)
java -version
```

Firebase CLI

```bash
npm install -g firebase-tools

# Verify
firebase --version
```

#### Run

Start each session with a fresh local database that has all the latest migrations:

```bash
yarn test:db:reset
yarn dev:isolated
```

`yarn test:db:reset` only affects your local database and never touches the shared dev one. The Firebase emulator
doesn't keep users between runs, so resetting the database each time keeps the two in sync.

### What to expect

Visit http://localhost:3000. You can sign up and browse a few synthetic profiles.

Local page loads can be much slower than the deployed site, up to 10 seconds. That's expected (though improvements are
welcome!).

### Environment Variables

Almost all the features will work out of the box, so you can skip this step and come back later if you need to test the
following services: email, geolocation.

We can't make the following information public, for security and privacy reasons:

- Database, otherwise anyone could access all the user data (including private messages)
- Firebase, otherwise anyone could remove users or modify the media files
- Email, analytics, and location services, otherwise anyone could use the service plans Compass paid for and run up the
  bill.

That's why we separate all those services between production and development environments, so that you can code freely
without impacting the functioning of the deployed platform.
Contributors should use the default keys for local development. Production uses a separate environment with stricter
rules and private keys that are not shared.

If you do need one of the few remaining services, you need to set them up and store your own secrets as environment
variables. To do so, simply open `.env` and fill in the variables according to the instructions in the file.

### Debugging

We recommend a code editor with TypeScript support (VSCode, WebStorm, Cursor, etc.) and an AI assistant. To debug, use
the browser developer tools (F12), specifically:

- Components tab to see the React component tree and props (you need to install
  the [React Developer Tools](https://react.dev/learn/react-developer-tools) extension)
- Console tab for errors and logs
- Network tab to see the requests and responses
- Storage tab to see cookies and local storage

A `console.log()` is fine while you look for a bug. Take it out before you commit: code that stays logs through
`debug()` from `common/logger` (or `log` from `shared/monitoring/log` on the backend).

There are useful scripts in the [scripts](scripts) folder, and [docs/troubleshooting.md](docs/troubleshooting.md)
covers the common problems.

### Running Tests

Run the tests of the workspace you changed, naming the file where you can. The whole suite (`yarn test` from the root)
is slow and mostly unrelated to any one change; CI runs it on your pull request.

```bash
# One workspace
yarn --cwd=common test

# One file
yarn --cwd=backend/api test path/to/file.unit.test.ts

# By test name
yarn --cwd=web test -t "renders profile card"

# API tests against a real Postgres (needs the local Supabase stack)
yarn test:integration

# End-to-end tests (Playwright; spins up the services)
yarn test:e2e
```

If a test fails and you can't work out why, raise an issue. Sometimes it's something on our end that we overlooked.
[docs/testing.md](docs/testing.md) has the details.

### Linting and Type Checking

```bash
# Lint all packages
yarn lint

# Fix linting issues
yarn lint-fix

# Type check all packages
yarn typecheck
```

## Project Structure

This is a Yarn workspaces monorepo with the following packages:

```
Compass/
├── web/                    # Next.js web application
│   ├── components/         # React components
│   ├── hooks/              # Custom React hooks
│   ├── lib/                # Utilities and services
│   ├── pages/              # Next.js pages
│   └── public/md/          # Long pages written in Markdown
├── backend/
│   ├── api/                # Express API server
│   ├── shared/             # Shared backend utilities
│   ├── email/              # React email templates
│   └── scripts/            # One-off scripts (maintenance, data fixes)
├── common/                 # Shared TypeScript types and utilities
│   └── messages/           # Translations (French, German)
├── supabase/               # Database migrations and config
├── android/                # Capacitor Android app
├── ios/                    # Capacitor iOS app
├── tests/                  # End-to-end and load tests
└── docs/                   # Project documentation
```

### Key Technologies

| Layer    | Technology                       |
| -------- | -------------------------------- |
| Frontend | Next.js 16, React 19, TypeScript |
| Styling  | Tailwind CSS                     |
| Backend  | Express.js, Node.js              |
| Database | PostgreSQL (Supabase)            |
| Auth     | Firebase Auth                    |
| Storage  | Firebase Storage                 |
| Mobile   | Capacitor (Android, iOS)         |
| Testing  | Jest, Playwright                 |

## Coding Standards

### TypeScript

- Use strict TypeScript typing
- Avoid `any` type; use `unknown` when necessary
- Prefer interfaces over types for object shapes
- Use `const` assertions where appropriate

### React Components

- Use functional components with hooks
- Name components after their file name
- Export primary component at the top of the file
- Use composition over inheritance
- Keep components small and focused

Example component structure:

```tsx
import clsx from 'clsx'
import {useState} from 'react'

interface ProfileCardProps {
  name: string
  age: number
  onSelect?: (id: string) => void
  className?: string
}

export function ProfileCard({name, age, onSelect, className}: ProfileCardProps) {
  const [selected, setSelected] = useState(false)

  const handleClick = () => {
    setSelected(!selected)
    onSelect?.(name)
  }

  return (
    <div className={clsx('card', selected && 'selected', className)}>
      <h3>
        {name}, {age}
      </h3>
      <button onClick={handleClick}>Select</button>
    </div>
  )
}
```

### Naming Conventions

- **Files**: kebab-case (`profile-card.tsx`)
- **Components**: PascalCase (`ProfileCard`)
- **Hooks**: camelCase with `use` prefix (`useUserProfile`)
- **Constants**: SCREAMING_SNAKE_CASE
- **Types/Interfaces**: PascalCase

### Import Order

Run `yarn lint-fix` to automatically sort imports:

1. External libraries (React, Next.js, etc.)
2. Internal packages (`common/`, `shared/`)
3. Relative imports (`../`, `./`)
4. Type imports

### Error Handling

- Use try-catch for async operations
- Create custom error types for API errors
- Implement error boundaries for React components
- Log errors with appropriate context

Example:

```typescript
import {APIError} from './errors'

try {
  const result = await api('endpoint', params)
  return result
} catch (err) {
  if (err instanceof APIError) {
    logger.error('API error', {status: err.status, message: err.message})
  } else {
    logger.error('Unexpected error', err)
  }
  throw err
}
```

### Accessibility

- Use semantic HTML elements
- Include ARIA labels where appropriate
- Ensure keyboard navigation works
- Use the `SkipLink` component for main content
- Announce dynamic content changes with `useLiveRegion`

```tsx
import {useLiveRegion} from 'web/components/live-region'

function MyComponent() {
  const {announce} = useLiveRegion()

  const handleAction = () => {
    // Action completed
    announce('Action successful', 'polite')
  }
}
```

## Making Changes

### Creating a Branch

Never work directly on `main`. Create a new branch:

```bash
git checkout -b type/short-description
```

Branch types:

- `feat/` - New features
- `fix/` - Bug fixes
- `docs/` - Documentation
- `refactor/` - Code refactoring
- `test/` - Adding/updating tests
- `chore/` - Maintenance tasks

### Making Commits

Keep commits atomic and descriptive:

```bash
git add .
git commit -m "feat(profiles): add compatibility score display

- Added compatibility score calculation
- Display score on profile cards
- Added tests for scoring algorithm"
```

See [Commit Message Guidelines](#commit-message-guidelines) for details.

### Keeping Your Fork Updated

```bash
# Fetch latest from upstream
git fetch upstream

# Update main branch
git checkout main
git merge upstream/main

# Rebase your feature branch
git checkout feat/your-feature
git rebase main
```

## Testing

### Writing Tests

#### Unit Tests

Place tests in `tests/unit/` within each package:

```typescript
// web/tests/unit/my-function.test.ts
import {myFunction} from '../my-function'

describe('myFunction', () => {
  it('should return correct output', () => {
    expect(myFunction('input')).toBe('expected')
  })
})
```

#### Integration Tests

Place in `tests/integration/`:

```typescript
// web/tests/integration/api.test.ts
import {render, screen} from '@testing-library/react'
import {MyComponent} from '../MyComponent'

describe('MyComponent', () => {
    it('renders correctly', () => {
        render(<MyComponent / >)
        expect(screen.getByText('Hello')).toBeInTheDocument()
    })
})
```

#### E2E Tests

Place in `tests/e2e/` at the root:

```typescript
// tests/e2e/web/specs/onboarding.spec.ts
import {test, expect} from '@playwright/test'

test('onboarding flow', async ({page}) => {
  await page.goto('/signup')
  await page.fill('[name="email"]', 'test@example.com')
  await page.click('button[type="submit"]')
  await expect(page).toHaveURL('/onboarding')
})
```

### Running Specific Tests

See [Running Tests](#running-tests) above.

### Test Coverage

Aim for meaningful test coverage. Focus on:

- Business logic
- User interactions
- Error handling
- Edge cases

## Pull Request Guidelines

### Before Submitting

1. **Run the tests of the workspaces you changed** (see [Running Tests](#running-tests)); CI runs the rest
2. **Run linter**: `yarn lint`
3. **Run type check**: `yarn typecheck`
4. **Update documentation** if needed
5. **Rebase on main** if necessary

### Pull Request Format

**Title**: Clear, descriptive title

**Description**:

```markdown
## Summary

Brief description of changes

## Changes

- Added compatibility score to profile cards
- Updated search algorithm for better results

## Testing

- Added unit tests for scoring algorithm
- Tested manually with synthetic data

## Screenshots (if UI changes)
```

### PR Checklist

- [ ] Code follows style guidelines
- [ ] Tests added/updated and passing
- [ ] Documentation updated
- [ ] No console.log statements (except debugging)
- [ ] No debug code left behind

### Review Process

1. Maintainers review within 48 hours
2. Address feedback promptly
3. Do not open new PRs for changes - update existing one
4. Squash commits before merging

## Commit Message Guidelines

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <description>

[optional body]

[optional footer]
```

### Types

- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation
- `style`: Formatting
- `refactor`: Code restructuring
- `test`: Tests
- `chore`: Maintenance

### Examples

```text
feat(profiles): add compatibility scoring algorithm
fix(api): handle rate limiting gracefully
docs(readme): update installation instructions
refactor(auth): simplify token refresh logic
test(profiles): add unit tests for scoring
```

## Documentation

### Updating Documentation

- Update relevant README files
- Add JSDoc comments to complex functions
- Update the `/docs` folder for architectural changes

### API Documentation

API docs are auto-generated and available at:

- Production: https://api.compassmeet.com
- Local: http://localhost:8088 (when running locally)

## Questions and Support

- **Discord**: https://discord.gg/8Vd7jzqjun
- **Email**: hello@compassmeet.com
- **GitHub Issues**: For bug reports and feature requests

---

Thank you for contributing to Compass!
