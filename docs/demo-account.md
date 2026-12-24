# The demo account

The App Store and Google Play reviewers sign in with one seeded account, whose email and password are
in the review notes of both stores ([`app-store-listing.md`](app-store-listing.md), "App Review
Information"). It is a real account on the production backend, so without a rule of its own it is a
member like any other: in the grid, in the feed, and written to by people who take it for one.

It used to be kept out of the way by pausing its profile. Pausing is the member's own switch, and a
paused profile says so on its own page with a link to resume, so reviewers resumed it and the account
was back in front of members until someone paused it again.

## The rule

`users.is_demo` marks the account. Nothing in the app sets or clears it; it is set by hand on the row.

**Nobody but the account itself and the administrators can find a demo account, open it or start a
conversation with it, whatever its pause switch says.** To everyone else it is a paused profile, and
is answered for as one.

The account itself uses Compass like any member. It sees the real grid, opens profiles, and can write
to members under the same first-message rules as anyone ([`first-messages.md`](first-messages.md)). A
reviewer who cannot send a message sees a broken app, so its outgoing side is left open on purpose.
Its pause switch still works and decides nothing for anyone else.

## Where it is enforced

The flag sits beside every check that leaves out a paused profile (`profiles.disabled`):

| What                                             | Where                                                                                    |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| The grid and its count                           | `get-profiles.ts`                                                                        |
| The public feed                                  | `get-profile-feed.ts`                                                                    |
| Search by name, the recipient picker             | `search-users.ts` (administrators still find it)                                         |
| The profile page                                 | `get-user-and-profile.ts`: redacted, with `disabled` set so every client shows "paused"  |
| Answers, endorsements                            | `canReadProfileContent` in `helpers/profile-visibility.ts`                               |
| Compatibility scores                             | `compatible-profiles.ts`: no entry for it in a member's scores (`MEMBER_SQL`)            |
| Requests to see hidden fields                    | `request-profile-access.ts`                                                              |
| Starting a conversation                          | `create-private-user-message-channel.ts`                                                 |
| The member counts of /stats, the home page       | `MEMBER_SQL` in `helpers/members.ts`                                                     |
| Space member counts                              | `shared/spaces.ts`, `helpers/spaces.ts`                                                  |
| The spotlights of the home and space pages       | `SPOTLIGHT_MEMBER_SQL` in `helpers/spotlights.ts`, and the admin page's candidates       |
| "Members near you" counts and the emails on them | `shared/profiles/supabase.ts`, `send-empty-room-emails.ts`, `send-city-number-emails.ts` |
| Outreach queue, stats, ranking, referral board   | `get-outreach-*.ts`, `get-member-value-ranking.ts`, `shared/outreach/*`                  |
| The anon key (PostgREST)                         | `get_profile_by_user_id` and `profile_field_is_public`, in the `demo_accounts` migration |

**A new query that lists members or counts them leaves out demo accounts**, the same way it leaves out
paused and banned ones: `not u.is_demo`, or `MEMBER_SQL` where it fits.

An existing conversation is not closed by the flag: the one the account is seeded with still opens, and
so does any that a member started while the profile was showing.

## What it does not cover

What the reviewer does to members still reaches them: a first message, an endorsement, a forum post, a
like. The member sees a conversation with a profile they cannot open (it reads as paused). If reviewers
turn out to write to members often, the next step is to accept those messages without delivering them
(inbox query, notifications, websocket broadcast).

## Marking an account

Run by a human, against the database concerned (the column arrives with the migration):

```sql
update users
set
  is_demo = true
where
  username = '<the demo account>';
```

To check it took: signed in as another member, the account is gone from the grid and from the
recipient picker, and its profile page says the profile is paused. Signed in as the demo account,
nothing looks different.
