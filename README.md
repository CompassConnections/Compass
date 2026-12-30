<div align="center">

# Compass

### Find a partner and close friends where nobody profits while you look.

A free directory where each member writes a page about who they are and what has to match. You search
the profiles yourself, and a first message has to be a paragraph about what the other person wrote. No
ads, no investors.

**[Open Compass](https://compassmeet.com)** · [About](https://www.compassmeet.com/about) ·
[How it works](https://www.compassmeet.com/how-it-works) ·
[Android](https://play.google.com/store/apps/details?id=com.compassconnections.app)
([APK](https://github.com/CompassConnections/Compass/releases/latest/download/compass.apk)) ·
[iOS](https://apps.apple.com/app/compass-social-connections/id6804429364) ·
[Discord](https://discord.gg/8Vd7jzqjun)

[![Members](https://img.shields.io/endpoint?url=https%3A%2F%2Fapi.compassmeet.com%2Fstats-badge%3Fbadge%3Dmembers)](https://www.compassmeet.com/stats)
[![Monthly arrivals](https://img.shields.io/endpoint?url=https%3A%2F%2Fapi.compassmeet.com%2Fstats-badge%3Fbadge%3Djoining)](https://www.compassmeet.com/stats)

<!-- The first two are one picture cut in two: keep them next to each other, in this order. -->
<p align="center">
<img src="https://raw.githubusercontent.com/CompassConnections/assets/refs/heads/main/assets/store/play/01-profile.png" width="22%" alt="Find a partner and close friends who say what they want. The top of a member's profile: his portrait, his name and his own headline.">
<img src="https://raw.githubusercontent.com/CompassConnections/assets/refs/heads/main/assets/store/play/02-bio.png" width="22%" alt="Profiles are long, and people read them. A member's bio on a phone, with one sentence of it quoted beside it.">
<img src="https://raw.githubusercontent.com/CompassConnections/assets/refs/heads/main/assets/store/play/03-matters.png" width="22%" alt="Say how much each thing matters. A member's answers to compatibility questions, each with the answers he would accept and how important it is to him.">
<img src="https://raw.githubusercontent.com/CompassConnections/assets/refs/heads/main/assets/store/play/06-conversation.png" width="22%" alt="Whether it would work comes first. A conversation in which two members say what each is here for.">
</p>

</div>

## What the code enforces

Any app can call itself honest. These are the rules a member of Compass meets, each with the place in this
repository that enforces it, so you can check them.

| Rule                                                                                                                       | Where                                                                                                                                                               |
| -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A first message is at least 200 characters, and one pasted to several people puts the account on hold                      | `MIN_FIRST_MESSAGE_CHARS` in [`common/src/moderation/first-message.ts`](common/src/moderation/first-message.ts), [`docs/first-messages.md`](docs/first-messages.md) |
| You write a bio of 500 characters before you can write to anyone                                                           | `MIN_BIO_CHARS_TO_MESSAGE`, same file                                                                                                                               |
| A member starts at most 3 conversations in 20 minutes, and 10 in 24 hours                                                  | [`common/src/moderation/ban.ts`](common/src/moderation/ban.ts)                                                                                                      |
| The compatibility score asks three things per question: your answer, the answers you would accept, and how much it matters | [`common/src/profiles/compatibility-score.ts`](common/src/profiles/compatibility-score.ts), [`docs/compatibility-score.md`](docs/compatibility-score.md)            |
| Only members can read your profile, unless you make it public or give a field its own audience                             | [`docs/profile-visibility.md`](docs/profile-visibility.md)                                                                                                          |
| The accounts are public, line by line                                                                                      | [`backend/api/src/get-financials.ts`](backend/api/src/get-financials.ts), [compassmeet.com/financials](https://www.compassmeet.com/financials)                      |

There is no feed and nothing to swipe. You search with filters or a keyword, and a saved search emails you
the day someone who fits joins. [How it works](https://www.compassmeet.com/how-it-works) is the full manual,
with the reason for each rule.

Three spaces hold members who share one way of living, each with its own directory:
[Vegan](https://www.compassmeet.com/vegan), [Impact](https://www.compassmeet.com/impact) (people who give
their work, their money or their time to others) and
[Covid-conscious](https://www.compassmeet.com/covid-conscious) (people who still take precautions against COVID).

## Where it stands

Compass started in 2025 and is small. Its founder, Martin Braquet, wrote most of the code and pays for the
hosting (less than $100 a month), whatever the donations bring in. Members are spread across many countries,
so there may be few people near you yet. There is no moderation team yet.

Members make and vote on [proposals](https://www.compassmeet.com/vote), which are consulted before a
decision. Under the [constitution](https://www.compassmeet.com/constitution), the team (today, its founder)
makes the decisions and members can veto them.

The [About page](https://www.compassmeet.com/about) says the rest: who is here, what it costs, who decides,
and what Compass is not good at yet.

## Run it locally

You need Node 20 or later, Yarn 1 and Git. Fork the repository, then:

```bash
git clone https://github.com/<your-username>/Compass.git
cd Compass
yarn install --frozen-lockfile
yarn dev
```

Visit http://localhost:3000. `yarn dev` uses a development database shared by all contributors, so it needs
no keys and no extra setup, and you can sign up and browse a few synthetic profiles. Don't reset or wipe that
database.

[`CONTRIBUTING.md`](CONTRIBUTING.md) has everything after that: a fully local database and auth
(`yarn dev:isolated`), tests, environment variables, coding standards and how to open a pull request. If you
get stuck, open an issue or ask on [Discord](https://discord.gg/8Vd7jzqjun). We answer.

## How it is built

![Vercel](https://deploy-badge.vercel.app/vercel/compass)
[![CD](https://github.com/CompassConnections/Compass/actions/workflows/cd.yml/badge.svg)](https://github.com/CompassConnections/Compass/actions/workflows/cd.yml)
[![CD Backend](https://github.com/CompassConnections/Compass/actions/workflows/cd-backend.yml/badge.svg)](https://github.com/CompassConnections/Compass/actions/workflows/cd-backend.yml)
[![CD Android](https://github.com/CompassConnections/Compass/actions/workflows/cd-android.yml/badge.svg)](https://github.com/CompassConnections/Compass/actions/workflows/cd-android.yml)
[![CD iOS](https://github.com/CompassConnections/Compass/actions/workflows/cd-ios.yml/badge.svg)](https://github.com/CompassConnections/Compass/actions/workflows/cd-ios.yml)
[![CI](https://github.com/CompassConnections/Compass/actions/workflows/ci.yml/badge.svg)](https://github.com/CompassConnections/Compass/actions/workflows/ci.yml)
[![CI E2E](https://github.com/CompassConnections/Compass/actions/workflows/ci-e2e.yml/badge.svg)](https://github.com/CompassConnections/Compass/actions/workflows/ci-e2e.yml)
[![codecov](https://codecov.io/gh/CompassConnections/Compass/branch/main/graph/badge.svg)](https://codecov.io/gh/CompassConnections/Compass)

A TypeScript monorepo (Yarn workspaces):

| Path                                 | What it is                                                         |
| ------------------------------------ | ------------------------------------------------------------------ |
| [`web/`](web)                        | The website: Next.js, React and Tailwind, hosted on Vercel         |
| [`backend/api/`](backend/api)        | The REST and WebSocket server: Express, hosted on Google Cloud     |
| [`common/`](common)                  | Types and pure functions shared by the two, and the translations   |
| [`supabase/`](supabase)              | The PostgreSQL schema, as migrations (the database is on Supabase) |
| [`android/`](android), [`ios/`](ios) | The mobile apps: Capacitor shells around the web build             |

Firebase handles sign-in and stores the photos. The site is in English and French.

The [`docs/`](docs) folder holds the rest. Good places to start:
[`architecture.md`](docs/architecture.md), [`knowledge.md`](docs/knowledge.md),
[`testing.md`](docs/testing.md), [`troubleshooting.md`](docs/troubleshooting.md), and
[`development.md`](docs/development.md) for the full list.

## Ways to help

Most of the work so far is one person's, so help changes a lot here, and much of it needs no code:

- **Tell someone.** The search gets better with every profile written.
- **Write and translate.** Improve the wording of a page, or bring the site to a new language
  ([`docs/internationalization.md`](docs/internationalization.md)).
- **Design, moderate or host an event.**
- **Donate.** The [accounts are public](https://www.compassmeet.com/financials), and a small amount covers
  a real share of them.
- **Code.** No change is too small: a colour, a button, a sentence. See
  [`CONTRIBUTING.md`](CONTRIBUTING.md).

[All the ways to help](https://www.compassmeet.com/contribute) are on the site.

## Roadmap

The full task list is [on ClickUp](https://sharing.clickup.com/90181043445/l/h/6-901810339879-1/bbfd32f4f4bf64b);
[`CONTRIBUTING.md`](CONTRIBUTING.md#finding-something-to-work-on) says how to get edit access or add a task
by email. What shipped is in [`CHANGELOG.md`](CHANGELOG.md). If you don't know where to start, ask on
[Discord](https://discord.gg/8Vd7jzqjun).

Open, and useful:

- [ ] Modules to learn more about each other (personality test, conflict style, love languages, etc.)
- [ ] Modules to improve interpersonal skills (active listening, nonviolent communication, etc.)
- [ ] Calendar integration and scheduling
- [ ] Other sign-in methods (GitHub, Facebook, phone, etc.)
- [ ] Keep raising test coverage through the [ratchet](docs/testing.md#coverage-ratchet), and hold new code to 80%

Good first contributions:

- [ ] Profile fields: conflict style, timezone ([`docs/profile-fields.md`](docs/profile-fields.md))
- [ ] Translations: Italian, Dutch, Hindi, Chinese, etc.
- [ ] Content-Security-Policy and other security headers
- [ ] Automated dependency and secret scanning in CI
- [x] Improve the [financials](web/public/md/financials.md) page (donors, acknowledgements, etc.)

## Security and conduct

Report a vulnerability as [`SECURITY.md`](SECURITY.md) describes, not in a public issue. Everyone taking
part follows the [code of conduct](CODE_OF_CONDUCT.md).

## License and acknowledgements

Compass is licensed under the [GNU Affero General Public License v3.0](LICENSE). Anyone may run, study and
change it, and whoever runs a changed version as a service has to publish their changes.

It is built on top of [manifold.love](https://github.com/sipec/polylove), an open-source dating platform
whose original code remains under the [MIT License](LICENSE-MIT) (see [`NOTICE`](NOTICE)). We greatly
appreciate their work and contributions to open source, which have significantly aided in the development of
some core features such as direct messaging, prompts, and email notifications. We invite the community to
explore and contribute to other open-source projects like manifold.love as well, especially if you want
something Compass is not.
