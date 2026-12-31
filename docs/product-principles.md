# Product principles

How Compass decides what to build and what to refuse. Read this before proposing a feature, a growth idea
or a change to a rule a member meets. It is for whoever builds, a person or a model; the page written for
members is [`/values`](../web/public/md/values.md), and this file is that page turned into decisions.

**The rule.** A feature is checked against the six principles below before it is designed. One that fails
a principle is not built on the strength of a metric it would raise. If a principle itself should change,
change `/values` first, with Martin, then this file: `/values` is what members were told.

## The six principles

Each is a heading of `/values`. "Build" is what follows from it, "Refuse" is what it rules out, and "Where
it shows" is the code or the doc that already applies it, so the principle can be checked.

| Principle                            | Build                                                                                                                                                     | Refuse                                                                                                                                                      | Where it shows                                                                                                                             |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| **Depth over volume**                | Friction where one member reaches another: a long profile, a first message of a paragraph, a limit on new conversations                                   | Swiping, one-tap openers, anything that shortens the writing to raise a count, measuring success by messages sent                                           | `common/src/moderation/first-message.ts`, `common/src/moderation/ban.ts`, [`first-messages.md`](first-messages.md)                         |
| **Who you are, not how you look**    | Search by what people wrote and answered; a keyword finds the niche interest. Photos come second                                                          | A photo-first card or grid, opening on looks, any ranking of members by desirability, popularity or reply rate                                              | [`filters.md`](filters.md), `web/components/house-rules.tsx`, [`compatibility-score.md`](compatibility-score.md)                           |
| **You decide, not an algorithm**     | An open directory, filters, saved searches, an order the member chose. The compatibility score is arithmetic on a public page                             | A feed, a hidden ranking, a recommendation whose rule is not published, an order the member can neither see nor change                                      | `/compatibility-score`, [`profile-visibility.md`](profile-visibility.md)                                                                   |
| **Honest about what we know and do** | Say exactly what a feature does, with its limits. A figure is read from a constant or from `/stats`. Every use of an AI model is named, with what is sent | A claim the evidence does not carry, invented social proof, false urgency, pretending an action worked, a page that says more than the app does             | [`page-roles.md`](page-roles.md) ("Facts that several pages state"), the `pages-check` skill, the README ("What the code enforces")        |
| **A public good**                    | Every feature for every member. Code, accounts and votes in the open                                                                                      | A paid tier, a boost, a deposit, a paywall as a filter, advertising, selling data or attention, any advantage for a donor                                   | [`money-pages.md`](money-pages.md), `/financials`, the [constitution](../web/public/md/constitution.md)                                    |
| **Treat people as people**           | Members-only by default, and each field with its own audience. An automatic step only pauses, a person decides, and the member is told it is a hold       | A suspicion shown to other members, a signal drawn from a name, a nationality or a language, a growth mechanic that coerces, showing anyone outside unasked | [`bad-actors.md`](bad-actors.md) §2, [`automatic-moderation.md`](automatic-moderation.md), [`user-acquisition.md`](user-acquisition.md) §2 |

Three questions catch most failures early:

1. **Does it earn more, or count as a success, when a member keeps looking?** Compass earns nothing from a
   member's time, so no feature is judged by time spent, sessions or messages sent. We should make profit only when the user gains values (such as finding a partner).
2. **Could its rule be written on a public page as it is?** If the honest description would embarrass the
   feature, the feature is wrong.
3. **Is it the same for a donor and for someone who never gave?** A donation buys no visibility, no feature
   and no moderation outcome.

## Rules that follow

Narrower rules that several docs already apply. Each has an owner; this list only says they exist.

- **A field a viewer cannot see is unset for that viewer,** in filters and in search. Nobody is screened on
  something they cannot see being applied, and a filter never reveals a hidden value. The compatibility
  score is the one stated exception ([`profile-visibility.md`](profile-visibility.md), "Search, filters and
  the compatibility score").
- **The cost goes on the contact, not on joining,** and a genuine member pays a check once
  ([`bad-actors.md`](bad-actors.md) §2).
- **Rules are about behaviour, not character.** "Not into looks" cannot be checked; what a first message
  says can ([`bad-actors.md`](bad-actors.md) §2).
- **The score claims little.** It screens out dealbreakers and gives two people something to talk about. It
  is not a prediction of who will get along, and work that treats it as one has a known, small ceiling
  ([`relationship-science-platform-ideas.md`](relationship-science-platform-ideas.md)).
- **Data stays small.** What is kept to recognise someone is a fingerprint where one is enough, and what
  leaves Compass for a provider is listed on `/privacy` before the feature ships.
- **Growth says only what is true here, asks consent before showing anyone, and never spams**
  ([`user-acquisition.md`](user-acquisition.md) §2).
- **A public page has one job** ([`page-roles.md`](page-roles.md)), and the interface follows
  [`ui-guidelines.md`](ui-guidelines.md).

## Refused, and why

Ideas that were considered and turned down, so they are not proposed again on intuition. The reason is in
the linked doc.

| Idea                                                                         | Why not                                                              | Where                                                                                                                       |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| A better matching algorithm, as a prediction engine                          | The measured ceiling for trait-based matching is 0 to 4%             | [`relationship-science-platform-ideas.md`](relationship-science-platform-ideas.md), "What the book argues against building" |
| Matching on personality types (MBTI, Big Five fit, love languages)           | Measured at about zero. They stay as search fields people enjoy      | Same                                                                                                                        |
| Ranking by similarity, popularity or reply rate, shown or implicit           | It ranks members by desirability                                     | Same                                                                                                                        |
| Different defaults, prompts or funnels for men and women                     | The one real difference is a safety matter, and is handled as safety | Same                                                                                                                        |
| A field hidden from the profile but open to filters (salary was the example) | The asymmetry Compass exists to remove                               | [`feature-ideas.md`](feature-ideas.md) §1.3, "Discarded"                                                                    |
| Locking the app until the member invites friends                             | Coercive                                                             | [`feature-ideas.md`](feature-ideas.md) §4.1                                                                                 |
| A name, a nationality or a language as a scam signal                         | Profiling, and it would hit real members                             | [`feature-ideas.md`](feature-ideas.md) §3.3, [`bad-actors.md`](bad-actors.md) "Not to do"                                   |
| A paywall or a deposit to keep bad actors out                                | Against the constitution                                             | [`bad-actors.md`](bad-actors.md) "Not to do"                                                                                |
| A suspicion score shown to members                                           | Signals are for moderators                                           | Same                                                                                                                        |
| Pretending an action worked (a shadow ban)                                   | A held account is told it is under review, always                    | Same, and [`automatic-moderation.md`](automatic-moderation.md)                                                              |
| Refusing a profile for being written with a model                            | Compass offers that help itself                                      | [`bad-actors.md`](bad-actors.md) "Not to do"                                                                                |
| Blocking every VPN or datacenter network                                     | Too many genuine members behind them                                 | Same                                                                                                                        |

## What needs a vote

Some changes are not Martin's or a contributor's to make alone. `/values` and `/terms` promise that
**introducing ads or data monetisation would take a community vote**. The constitution names
this vote as the exception (Article IV, which since 2026-12-31 words it as monetisation that gives an
incentive to keep members on the platform: advertising, subscriptions, selling data): the Team makes every
other decision, funding included, and members may veto it (Article V). A change to the Terms themselves
needs no vote since the same date: members may veto it like any other decision.

When an idea falls here, say "this needs a vote" and stop at the proposal. Do not build it behind a flag.
The ones already identified, all in [`user-acquisition.md`](user-acquisition.md):

- a priority place in the search results, for anyone and for any reason (§6);
- a reward or a payout for bringing members or for an introduction (§7, [`bounties.md`](bounties.md));
- voting or proposal rights tied to inviting ([`reputation.md`](reputation.md));
- any new source of revenue beyond donations (§8).

## When two principles pull apart

- **Open directory against privacy.** Privacy sets the default (members-only, each field with an audience)
  and the member opens what they choose. The directory is open to members, not to the web.
- **Depth against growth.** The friction stays. `/values` says it in one line: "If you want volume, there
  are faster apps."
- **Safety against fairness to the person flagged.** The automatic step is allowed to be quick because it
  only pauses; the decision is a person's.
- **Honesty against persuasion.** State the number with its denominator and its date, or leave it out
  ([`page-roles.md`](page-roles.md), "Choosing which numbers a page shows").
