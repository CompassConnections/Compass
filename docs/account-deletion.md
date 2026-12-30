# Account deletion

An account is deleted in one of two ways, and both remove the same things through the same routine
(`removeAccount` in `backend/shared/src/delete-account.ts`):

- **By its owner**, from the settings (`me/delete`, `backend/api/src/delete-me.ts`), with the leaving
  survey. `/delete-account` is the public page that says how, and what is removed.
- **By an administrator**, from the menu of the member's profile (`delete-account-admin`), for an
  account whose owner cannot do it: a test account of ours whose login is lost, or a member who wrote to
  ask and cannot sign in.

A login whose owner never filled the profile form is not an account and has no profile to open
(`common/src/unfinished-signups.ts`): the sweep deletes those, or the link of their notice.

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

## Reading the reasons

`/admin/deleted-accounts` lists the rows of `deleted_users`, newest first, a hundred at a time: the
username, the date, the reason picked in the leaving survey
(`web/components/profile/delete-account-survey-modal.tsx`) and what was written under it. The reasons
are shown in English from `DELETION_REASON_LABELS` (`common/src/deletion.ts`); a key that is not there,
from an older survey or from the load test (`jmeter-load-test`), is shown as stored. Administrators
only, through `get-deleted-accounts`: the notes are free text written by someone who has left.

The address kept for the follow-up email (`follow_up_email`) never leaves the API. The page only says
that a follow-up was asked for, and when it was sent.

## Deleted by an administrator

"Delete account" sits in the admin section of the menu on a member's profile (the "…" button,
`web/components/buttons/more-options-user-button.tsx`), next to "Ban User", and asks for a confirmation
that names the member. Administrators only: the button is not shown to moderators, and the endpoint
checks with `throwErrorIfNotAdmin`. A banned account keeps its profile page for an administrator, so it
is deleted the same way.

There is no survey and no testimonial. The row in `deleted_users` holds `admin` as its `reason_category`
(`ADMIN_DELETION_REASON`), written in the transaction that deletes the account, which keeps these apart
from the reasons members give for leaving. Which administrator did it is in the API log ("An
administrator deleted an account"), not in the table. Afterwards the administrator is sent to the home
page, since the profile is gone.

**Refused** by the API, with what to undo first:

- an administrator's account, the caller's own included: take it out of `adminIds` first (the button is
  not shown there);
- the store reviewers' account ([`demo-account.md`](demo-account.md)): clear `is_demo` first.

## What the admin deletion cannot do

- **Sign in with Apple.** A member who deletes their own account has their Apple token revoked first
  (`revokeAppleToken`), which needs them signed in. An administrator cannot do that for them: the member
  removes Compass under "Sign in with Apple" in their Apple account settings.
- **The member's devices.** A browser or app still signed in keeps its page until its next request,
  which the API refuses.
- **Tell the member.** Nothing is sent. When someone asked for the deletion, answer them by hand.

## Checking it

`tests/integration/admin-account-deletion.integration.test.ts` covers what the deletion removes and
records, an account whose login is already gone, a banned one, and the refusals, against real Postgres
with a fake Firebase. In a browser, sign in as the Test Admin ([`testing.md`](testing.md#test-accounts))
on dev or the local stack, and delete an account made for the check: never Alex Morel or the Test Admin,
which other checks need.
