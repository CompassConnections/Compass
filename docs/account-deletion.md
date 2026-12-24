# Account deletion

An account is deleted in one of two ways, and both remove the same things through the same routine
(`removeAccount` in `backend/shared/src/delete-account.ts`):

- **By its owner**, from the settings (`me/delete`, `backend/api/src/delete-me.ts`), with the leaving
  survey. `/delete-account` is the public page that says how, and what is removed.
- **By an administrator**, at `/admin/delete-account` (`delete-account-admin`), for an account whose
  owner cannot do it: a test account of ours whose login is lost, or a member who wrote to ask and
  cannot sign in.

A third thing is deleted that is not an account: a login whose owner never filled the profile form
(`common/src/unfinished-signups.ts`). The sweep and the link of its notice do that; the admin page can
too.

## What goes, what stays

`removeAccount` runs in this order:

1. If the account is banned or on hold, a fingerprint of its email address is kept with the ban, so that
   signing up again with the same address does not clear it
   ([`automatic-moderation.md`](automatic-moderation.md), `shared/moderation/banned-emails.ts`). Never the
   address.
2. In one transaction: the account's id is taken out of the search alerts that named it
   (`search_alert_sends`, an array no foreign key can clear), then the `users` row is deleted. Every
   foreign key to `users` has a delete rule (`delete-me.integration.test.ts` checks it), so the rest
   follows: the profile, the answers, the likes, the settings, the memberships.
3. The files: photos in the public bucket, evidence in the private one (`deleteUserFiles`).
4. The Firebase login.

What stays is what the foreign keys set to null instead of deleting:

| Kept                                        | How                                                                                         |
| ------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Messages the account sent                   | In the other person's conversation, with no sender                                          |
| Forum posts and replies                     | With no author ([`forum.md`](forum.md))                                                     |
| Reports it made or was the subject of       | Without the account ([`reported-conversations.md`](reported-conversations.md))              |
| Gifts recorded for it                       | In the public accounts, without the member or the note ([`money-pages.md`](money-pages.md)) |
| Proposals, testimonials, options it created | With no author                                                                              |
| One row in `deleted_users`                  | The username, the reason and its details                                                    |

## The admin page

`/admin/delete-account`, administrators only (`throwErrorIfNotAdmin` in both endpoints, no moderators).

**Finding the account** (`find-account-admin`). By email address, by username (with or without its `@`)
or by user id, matched exactly. The member search of the other admin pages (`search-users`) matches the
start of a name and leaves out banned and paused accounts; here a near match is worse than none, and the
account someone asks to have removed may be banned or paused. An address is looked up in `private_users`
and in Firebase, because the two can differ and because a login without an account is only in Firebase.

Each match is shown with what tells it from another account and what goes with it: email, user id, when
it joined and was last seen, how it signs in (or that its login is already gone), whether it has a
profile, its conversations, the messages it sent and the gifts recorded for it.

**Deleting it** (`delete-account-admin`). The administrator picks a reason and may add a note, then
confirms in a dialog that names the account. There is no survey and no testimonial. The row in
`deleted_users` holds `admin_test_account`, `admin_member_request` or `admin_other` as its
`reason_category` and the note as `reason_details`, written in the transaction that deletes the account.
The prefix keeps these apart from the reasons members give for leaving. Which administrator did it is in
the API log ("An administrator deleted an account"), not in the table.

A login without an account is deleted as the sweep deletes one (`deleteUnfinishedLogin`): the Firebase
login, any photo uploaded on the way, and its row in `unfinished_signups` marked with the reason `admin`.

**Refused**, by the API and said on the page (`adminDeletionBlock`):

- an administrator's account, the caller's own included: take it out of `adminIds` first;
- the store reviewers' account ([`demo-account.md`](demo-account.md)): clear `is_demo` first.

## What the admin deletion cannot do

- **Sign in with Apple.** A member who deletes their own account has their Apple token revoked first
  (`revokeAppleToken`), which needs them signed in. An administrator cannot do that for them: the member
  removes Compass under "Sign in with Apple" in their Apple account settings.
- **The member's devices.** A browser or app still signed in keeps its page until its next request,
  which the API refuses.
- **Tell the member.** Nothing is sent. When someone asked for the deletion, answer them by hand.

## Checking it

`tests/integration/admin-account-deletion.integration.test.ts` covers the lookup's three keys, what the
deletion removes and records, the login without an account, and the two refusals, against real Postgres
with a fake Firebase. In a browser, sign in as the Test Admin ([`testing.md`](testing.md#test-accounts))
on dev or the local stack, and delete an account made for the check: never Alex Morel or the Test Admin,
which other checks need.
