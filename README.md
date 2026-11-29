<div align="center">

# Compass

### Find your people — based on who they are, not how they look.

A free, open, and fully searchable directory for people who want deep, genuine connections —
platonic, romantic, or collaborative.

**[Open the app](https://compassmeet.com)** · [About](https://www.compassmeet.com/about) ·
[FAQ](https://www.compassmeet.com/faq) · [Chat with us on Discord](https://discord.gg/8Vd7jzqjun)

[![Users](https://img.shields.io/badge/Users-1100%2B-blue?logo=myspace)](https://www.compassmeet.com/stats)

<p align="center">
<img src="https://raw.githubusercontent.com/CompassConnections/assets/refs/heads/main/assets/store/play/01-search.png" width="22%">
<img src="https://raw.githubusercontent.com/CompassConnections/assets/refs/heads/main/assets/store/play/02-filters.png" width="22%">
<img src="https://raw.githubusercontent.com/CompassConnections/assets/refs/heads/main/assets/store/play/03-profile.png" width="22%">
<img src="https://raw.githubusercontent.com/CompassConnections/assets/refs/heads/main/assets/store/play/04-bio.png" width="22%">
</p>
<p align="center">
<img src="https://raw.githubusercontent.com/CompassConnections/assets/refs/heads/main/assets/store/play/05-message.png" width="22%">
<img src="https://raw.githubusercontent.com/CompassConnections/assets/refs/heads/main/assets/store/play/06-alert.png" width="22%">
<img src="https://raw.githubusercontent.com/CompassConnections/assets/refs/heads/main/assets/store/play/07-stats.png" width="22%">
<img src="https://raw.githubusercontent.com/CompassConnections/assets/refs/heads/main/assets/store/play/08-free.png" width="22%">
</p>

</div>

## Why Compass exists

Most dating and networking apps ask one thing of you: pick a few photos and start swiping. An algorithm you never see
decides who you are allowed to meet, and the app earns more when you keep scrolling than when you actually meet someone.

Compass works the other way around. You write a genuinely detailed profile — what you believe, what you are curious
about, how you spend your time, what you are looking for. Then you _search_, the way you would search a library
catalog. Every profile is visible to everyone, so finding the handful of people you would truly click with is a matter
of
asking the right question, not waiting to be served.

## How it works

1. **Create your profile** — your values, interests, personality, and the kind of connection you want (friendship,
   romance, collaboration, or all three). Photos are optional and never the point.
2. **Search the directory** — filter by location, age, values, causes, politics, religion and more, or type a niche
   keyword like _"Minimalism"_ or _"Indie film"_ and see who else cares about it.
3. **Get notified** — save a search, and Compass tells you when someone new matches it. No endless scrolling.
4. **Meet** — message people directly, or join [events](https://www.compassmeet.com/events) such as book clubs, walking
   groups, and group calls, online and in person.

## What makes it different

| Most apps                                   | Compass                                                 |
| ------------------------------------------- | ------------------------------------------------------- |
| Photos first, endless swiping               | Values, ideas, and personality first                    |
| A hidden algorithm decides who you see      | You search and filter the whole directory yourself      |
| Ads, paywalls, and paid boosts              | Free, ad-free, and not-for-profit — funded by donations |
| A company owns the platform                 | Volunteers build, host, and moderate it                 |
| Closed source — you cannot see what it does | Every line of code is public and open to improvement    |

Compass is also [democratically governed](https://www.compassmeet.com/constitution): the people who use and build it
vote on how it evolves, and every penny it costs to run is published on the
[financials page](https://www.compassmeet.com/financials).

## How you can help

**We can’t do this alone.** Compass is built entirely by volunteers, and plenty of the most useful contributions
require no technical skills at all:

- **Spread the word** — the platform only works if the people you would want to meet are on it.
- **Write and translate** — improve the wording on the site, or help bring it to a new language.
- **Design, moderate, or organize events** — make the experience friendlier and the community healthier.
- **Donate** — hosting and services cost real money; small amounts genuinely help.
- **Code** — see [Development](#development) below to get a local copy running in a few minutes.

[**Contribute in any way you can**](https://www.compassmeet.com/contribute) and help our community thrive!

## Roadmap

No contribution is too small—whether it’s changing a color, resizing a button, tweaking a font, or improving wording.
Bigger contributions like adding new profile fields, building modules, or improving onboarding are equally welcome. The
goal is to make the platform better step by step, and every improvement counts. If you see something that could be
clearer, smoother, or more engaging, **please jump in**!

The complete, official list of tasks is
available [here on ClickUp](https://sharing.clickup.com/90181043445/l/h/6-901810339879-1/bbfd32f4f4bf64b). If you are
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

Here is a tailored selection of things that would be very useful. If you want to help but don’t know where to start,
just ask us on [Discord](https://discord.gg/8Vd7jzqjun).

- [x] Authentication (user/password and Google Sign In)
- [x] Set up PostgreSQL in Production with supabase
- [x] Set up web hosting (vercel)
- [x] Set up backend hosting (google cloud)
- [x] Ask for detailed info upon registration (location, desired type of connection, prompt answers, gender, etc.)
- [x] Set up page listing all the profiles
- [x] Search through most profile variables
- [x] Set up chat / direct messaging
- [x] Set up domain name (compassmeet.com)
- [ ] Keep raising test coverage through the [ratchet](docs/testing.md#coverage-ratchet), and hold new code to 80%
- [x] Add Android mobile app
- [x] Add iOS mobile app
- [x] Add better onboarding (tooltips, modals, etc.)
- [ ] Add modules to learn more about each other (personality test, conflict style, love languages, etc.)
- [ ] Add modules to improve interpersonal skills (active listening, nonviolent communication, etc.)
- [x] Add events (group calls, in-person meetups, etc.)

#### Secondary To Do

Everything is open to anyone for collaboration, but the following ones are particularly easy to do for first-time
contributors.

- [x] Clean up learn more page
- [x] Add dark theme
- [x] Add profile fields (intellectual interests, cause areas, personality type, etc.)
- [ ] Add profile fields: conflict style
- [ ] Add profile fields: timezone
- [ ] Add translations: Italian, Dutch, Hindi, Chinese, etc.
- [x] Add filters to search through remaining profile fields (politics, religion, education level, etc.)
- [x] Make the app more user-friendly and appealing (UI/UX)
- [x] Clean up terms and conditions (convert to Markdown)
- [x] Clean up privacy notice (convert to Markdown)
- [ ] Add other authentication methods (GitHub, Facebook, phone, etc.)
- [x] Add email verification
- [x] Add password reset
- [x] Add automated welcome email
- [x] Security audit and penetration testing
- [ ] Add Content-Security-Policy and other security headers
- [ ] Add automated dependency and secret scanning to CI
- [x] Make `deploy-api.sh` run automatically on push to `main` branch
- [x] Create settings page (change email, password, delete account, etc.)
- [ ] Add calendar integration and scheduling
- [ ] Improve [financials](web/public/md/financials.md) page (donor / acknowledgments, etc.)
- [x] Improve loading sign (e.g., animation of a compass moving around)
- [x] Show compatibility score in profile page

## Implementation

![Vercel](https://deploy-badge.vercel.app/vercel/compass)
[![CD](https://github.com/CompassConnections/Compass/actions/workflows/cd.yml/badge.svg)](https://github.com/CompassConnections/Compass/actions/workflows/cd.yml)
[![CD Backend](https://github.com/CompassConnections/Compass/actions/workflows/cd-backend.yml/badge.svg)](https://github.com/CompassConnections/Compass/actions/workflows/cd-backend.yml)
[![CD Android](https://github.com/CompassConnections/Compass/actions/workflows/cd-android.yml/badge.svg)](https://github.com/CompassConnections/Compass/actions/workflows/cd-android.yml)
[![CD iOS](https://github.com/CompassConnections/Compass/actions/workflows/cd-ios.yml/badge.svg)](https://github.com/CompassConnections/Compass/actions/workflows/cd-ios.yml)
[![CI](https://github.com/CompassConnections/Compass/actions/workflows/ci.yml/badge.svg)](https://github.com/CompassConnections/Compass/actions/workflows/ci.yml)
[![CI E2E](https://github.com/CompassConnections/Compass/actions/workflows/ci-e2e.yml/badge.svg)](https://github.com/CompassConnections/Compass/actions/workflows/ci-e2e.yml)
[![codecov](https://codecov.io/gh/CompassConnections/Compass/branch/main/graph/badge.svg)](https://codecov.io/gh/CompassConnections/Compass)

The web app is coded in Typescript using React as front-end. It includes:

- [Supabase](https://supabase.com/) for the PostgreSQL database
- [Google Cloud](https://console.cloud.google.com) for hosting the backend API
- [Firebase](https://firebase.google.com/) for authentication and media storage
- [Vercel](https://vercel.com/) for hosting the front-end

## Development

Below are the steps to contribute. If you have any trouble or questions, please don't hesitate to open an issue or
contact us on [Discord](https://discord.gg/8Vd7jzqjun)! We're responsive and happy to help.

### Installation

Fork the [repo](https://github.com/CompassConnections/Compass) on GitHub (button in top right). Then, clone your repo
and navigating into it:

```bash
git clone https://github.com/<your-username>/Compass.git
cd Compass
```

Install `yarn` (if not already installed):

```bash
npm install --global yarn
```

Then, install the dependencies for this project:

```bash
yarn install --frozen-lockfile
```

### Running the app

There are two ways to run Compass locally:

|                 | Quick start (`yarn dev`)              | Full isolation (`yarn dev:isolated`)                 |
| --------------- | ------------------------------------- | ---------------------------------------------------- |
| Database & auth | Shared remote dev environment         | Local Supabase + Firebase emulators                  |
| Extra setup     | None                                  | Docker, Java 21+, Firebase CLI                       |
| Best for        | UI changes, wording fixes, first look | Database, auth, or anything that writes lots of data |

If you're unsure, start with the quick start. You can switch to full isolation later.

After pulling new changes, run `yarn install --frozen-lockfile` before launching either one.

#### Option A: Quick start (shared dev database)

```bash
yarn dev
```

> ⚠️ The remote dev database is shared by all contributors. Don't reset or wipe it. If you need a clean or disposable
> database, use full isolation.

#### Option B: Full isolation (local database)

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

##### Prerequisites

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

##### Run

Start each session with a fresh local database that has all the latest migrations:

```bash
yarn test:db:reset
yarn dev:isolated
```

`yarn test:db:reset` only affects your local database and never touches the shared dev one. The Firebase emulator
doesn't keep users between runs, so resetting the database each time keeps the two in sync.

#### What to expect

Visit http://localhost:3000. You can sign up and browse a few synthetic profiles.

Local page loads can be much slower than the deployed site, up to 10 seconds. That's expected (though improvements are
welcome!).

### Tests

Before opening a pull request, make sure the Jest tests pass:

```bash
yarn test
```

If they fail and you can't work out why, raise an issue. Sometimes it's something on our end that we overlooked.

### Contributing

Now you can start contributing by making changes and submitting pull requests!

We recommend using a good code editor (VSCode, WebStorm, Cursor, etc.) with Typescript support and a good AI assistant (
GitHub Copilot, etc.) to make your life easier. To debug, you can use the browser developer tools (F12), specifically:

- Components tab to see the React component tree and props (you need to install
  the [React Developer Tools](https://react.dev/learn/react-developer-tools) extension)
- Console tab for errors and logs
- Network tab to see the requests and responses
- Storage tab to see cookies and local storage

You can also add `console.log()` statements in the code.

If you are new to Typescript or the open-source space, you could start with small changes, such as tweaking some web
components or improving wording in some pages. You can find those files in `web/public/md/`.

##### Resources

There is a lot of documentation in the [docs](docs) folder and across the repo, namely:

- [next-js.md](docs/next-js.md) for core fundamentals about our web / page-rendering framework.
- [knowledge.md](docs/knowledge.md) for general information about the project structure.
- [development.md](docs/development.md) for additional instructions, such as adding new profile fields or languages.
- [testing.md](docs/testing.md) for how to write tests.
- [performance-optimization.md](docs/performance-optimization.md) for frontend, backend, and database performance best
  practices.
- [database-connection-pooling.md](docs/database-connection-pooling.md) for database connection management and
  troubleshooting.
- [troubleshooting.md](docs/troubleshooting.md) for resolving common development issues.
- [web](web) for the web.
- [backend/api](backend/api) for the backend API.
- [android](android) for the Android app.
- [ios](ios) for the iOS app.

There are a lot of useful scripts you can use in the [scripts](scripts) folder.

### Submission

Add the original repo as upstream for syncing:

```bash
git remote add upstream https://github.com/CompassConnections/Compass.git
```

Create a new branch for your changes:

```bash
git checkout -b <branch-name>
```

Make changes, then stage and commit:

```bash
git add .
git commit -m "Describe your changes"
```

Push branch to your fork:

```bash
git push origin <branch-name>
```

Finally, open a Pull Request on GitHub from your `fork/<branch-name>` → `CompassConnections/Compass` main branch.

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

## Acknowledgements

This project is built on top of [manifold.love](https://github.com/sipec/polylove), an open-source dating platform
licensed under the MIT License. We greatly appreciate their work and contributions to open-source, which have
significantly aided in the development of some core features such as direct messaging, prompts, and email notifications.
We invite the community to explore and contribute to other open-source projects like manifold.love as well, especially
if you're interested in functionalities that deviate from Compass' ideals of deep, intentional connections.
