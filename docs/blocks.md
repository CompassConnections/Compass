# Blocks

A member can block another member. From then on neither sees nor reaches the other: a block is stored
one way (who blocked whom) and enforced both ways. This page says where a block is stored, how the server
reads it, what the two endpoints do, and what is left of the older storage and when to remove it.

What a block hides on a profile is in [`profile-visibility.md`](profile-visibility.md); what it stops in
messages is in [`first-messages.md`](first-messages.md) and
[`closed-conversations.md`](closed-conversations.md).

## Where a block is stored

One row of `user_blocks` per block (`supabase/migrations/20261223133413_user_blocks.sql`):

| Column         | What it holds                                 |
| -------------- | --------------------------------------------- |
| `blocker_id`   | The member who blocked (`users`, cascade)     |
| `blocked_id`   | The member who was blocked (`users`, cascade) |
| `created_time` | When the block was made                       |

- The primary key is the pair, so a block exists once or not at all. Two members who block each other
  have two rows, and each takes back only their own.
- `user_blocks_not_self` refuses a block of oneself.
- Both columns reference `users` with `on delete cascade`: deleting an account (`delete-me`) removes the
  blocks the member made and the ones made against them. Nothing else needs to clean up.
- `user_blocks_blocked_id_idx` answers "who blocked this member"; the primary key answers "who did this
  member block".
- Row level security is on with no policy, and `anon` and `authenticated` have no grant. The browser's
  Supabase client is the anon role, so the table is read and written by the API only.
- The rows copied from the older storage carry the time of the migration: that storage recorded none.

## Reading a block on the server

Everything goes through `backend/shared/src/supabase/blocks.ts`. Nothing else names the table, and nothing
on the server reads the two lists described under [What is left](#what-is-left).

| Helper                            | Answers                                                          |
| --------------------------------- | ---------------------------------------------------------------- |
| `blockedBetweenSql(a, b)`         | SQL test, either direction, for use inside a larger query        |
| `getBlockedAmong(pg, id, others)` | Which of `others` have a block with the member, either direction |
| `getBlockedEitherWay(pg, id)`     | Everyone with a block with the member, either direction          |
| `hasBlockWithin(pg, ids)`         | Whether anyone of a group blocked anyone else of it              |
| `getBlockLists(pg, id)`           | The two directions apart, for what is sent to the member         |
| `insertBlock`, `deleteBlock`      | The two writes; each says whether it changed anything            |

Who uses what:

- **Guards of a write** call `isBlockedBetween` or `assertNotBlocked` (`backend/api/src/helpers/blocks.ts`,
  over `getBlockedAmong`): sending a message, replying from a notification, declining a first message,
  an endorsement, a vote comment, the profile read and the profile-visibility rules, the day-3 reminder.
- **Lists filter in SQL** with `blockedBetweenSql`: the search (`get-profiles.ts`), the compatibility
  scores (`compatible-profiles.ts`), the reply statistics (`helpers/first-message-replies.ts`), "members
  near you" (`shared/outreach/local-density.ts`), and who a forum reply notifies (`create-forum-reply.ts`).
- **Lists filter after loading** with `getBlockedEitherWay`: events (`get-events.ts`) and endorsements
  (`get-profile-comments.ts`).
- **A new conversation** asks `hasBlockWithin` about the whole group
  (`create-private-user-message-channel.ts`).

An administrator is not filtered in the search or the compatibility scores, as before.

## What the member is sent

The web client and the installed apps know blocks as two lists on their own private record,
`blockedUserIds` (who I blocked) and `blockedByUserIds` (who blocked me), and read them from `me/private`
(`web/hooks/use-user.ts`). That contract is unchanged: `me/private`, the data export
(`get-user-data-export.ts`) and the moderation panel's read (`get-private-user-admin.ts`) fill both lists
from the table with `getBlockLists`, over whatever the stored record holds. So no client changed, and an
app build from before the table works as it did ([`app-updates.md`](app-updates.md)).

## The two endpoints

`POST user/by-id/:id/block` and `POST user/by-id/:id/unblock` (`backend/api/src/block-user.ts`).

- Both are rate limited: the class `reach`, 10 calls at once then 20 a minute per account, and at most 50
  blocks a day ([`rate-limiting.md`](rate-limiting.md)).
- Each runs in one transaction that first locks both members' private records, in the order of their ids,
  and reads whether the block exists. Two calls from the same member therefore wait for each other, and
  two members blocking each other at the same moment cannot deadlock.
- Blocking answers 400 for oneself, 401 when the caller has no account, 404 when the other member does
  not exist. Blocking someone already blocked, or unblocking someone who is not, succeeds and does
  nothing: no write, and no message to either browser.
- A real change writes the row, and a block also deletes the profile approvals between the two
  (`profile_access`, both directions).
- After the transaction commits, each member's browser is told once (`private-user/<id>`), and refetches
  `me/private`.
- A banned or held account can still block and unblock.

Before this, a block was appended to a list on every call, with no limit on calls: a loop of block calls
grew the other member's record and made their browser refetch it each time. The primary key and the
early return are what close that.

## What is left

Until the migration above, a block was two entries in the JSON of `private_users`: the blocked member's
id in the blocker's `data.blockedUserIds`, and the blocker's id in the blocked member's
`data.blockedByUserIds`. Both are still there, for one reason: merging to `main` applies migrations
before the API is deployed, a deploy runs the old and the new release side by side for a while, and a
release can be rolled back. In each case a release that knows only the lists runs against the new schema.
Two things keep it and the table in step:

1. **A trigger copies list changes into the table.** `private_users_mirror_blocks` fires after an update
   of `private_users.data` that changes `blockedUserIds`, and `mirror_blocks_from_private_user()` copies
   the difference: an id that entered the list becomes a row, an id that left it loses its row. It
   copies the change and not the list, so a row the list never held is left alone. An id that is not a
   member, or the member's own, is skipped. `blockedByUserIds` is not read: it mirrors someone else's
   `blockedUserIds`, whose row fires the trigger itself.
2. **The current release still writes the lists**, as sets (`FieldVal.arrayUnion`, `arrayRemove`), next
   to the row. So a block made today is seen by an older release. Signup still seeds both lists empty,
   because the older release reads them without checking that they exist.

The migration copied the existing blocks from each member's own `blockedUserIds`, the side the API always
went by, while holding a lock on `private_users` so that no block or unblock could fall between the copy
and the trigger. A list that held an id several times gave one row; an id of a deleted account gave none.
An entry that stood only in someone's `blockedByUserIds`, with nothing on the other side, was not a
block for the API and did not become one.

Removing the rest takes two more steps, in this order, each in its own merge:

1. **Stop writing the lists.** In `block-user.ts`, remove the four `updateData` calls on
   `blockedUserIds` and `blockedByUserIds` (the transaction keeps its lock, the row and the
   `profile_access` delete). Keep seeding the two empty lists at signup. No migration. From this release
   on, rolling back to a release from before the table would lose sight of the blocks made since, so do
   it once this page's release has been live long enough that such a rollback is out of the question.
2. **Drop the bridge**, once step 1 is deployed and will not be rolled back past. A migration with:

   ```sql
   drop trigger if exists private_users_mirror_blocks on private_users;
   drop function if exists mirror_blocks_from_private_user();
   update private_users set data = data - 'blockedUserIds' - 'blockedByUserIds'
   where data ?| array['blockedUserIds', 'blockedByUserIds'];
   ```

   and, in the same merge, the end of the seeding in `create-user-and-profile.ts` and in the test seeds,
   and of `FieldVal.arrayUnion` if nothing else uses it. `PrivateUser` keeps the two fields: they are
   what `me/private` sends. The migration must not be merged before step 1 is live, since merging
   applies it at once.

## Tests

- `backend/api/tests/integration/blocks.integration.test.ts`: the endpoints against a real database
  (five calls, one row), both directions for the guard, the search and the helpers, the table's
  constraints and cascade, `me/private`, and the trigger under the writes of an older release.
- `backend/api/tests/unit/block-user.unit.test.ts`: the statements each call sends, and that a call
  which changes nothing writes nothing and tells nobody.
- `backend/shared/tests/unit/blocks.unit.test.ts`: the SQL of each helper.
- Integration tests seed a block with `seedBlock` (`tests/integration/helpers/db.ts`).
