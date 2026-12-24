# The forum (`/forum`)

> Built 2026-12-05. Written as a draft before the build and corrected since to describe what exists;
> the decisions taken during the build are under "Decided during the build" at the end.

A place for members to talk to each other in the open, among members only. It holds what no other page
holds:

| Page        | Who writes                     | How it ends                             |
| ----------- | ------------------------------ | --------------------------------------- |
| `/blog`     | Compass, as a finished text    | It is read; there is no reply           |
| `/vote`     | A member asking for a decision | A ballot and a status that binds Martin |
| `/messages` | Two members                    | Between them                            |
| `/forum`    | Members, to each other         | It does not; it is open conversation    |

The test for a post: if it ends in yes or no it belongs on `/vote`; if it is a finished text from Compass,
on `/blog`; if it is between two people, in messages. The forum holds what is left.

## 1. Who can read and write

**Signed-in members only, reading included.** This is the rule the rest follows from: the first category
is about where to post about Compass, and a list of groups we mean to post in, indexed by a search engine,
reads as a spam plan to the moderators of those groups.

- A signed-out visitor to `/forum` or to a thread gets the sign-in prompt and nothing else: no title, no
  excerpt, no count, not even whether the thread exists (the page makes no request for them). The pages
  are `noindex` (`NoSEO`), absent from the sitemap (an allow-list, `web/scripts/build-sitemap.mjs`), have
  no `getStaticProps`, and their link preview is the generic one.
- The tables (`forum_threads`, `forum_replies`, `forum_subscriptions`) have row level security with no
  policy and no grants for `anon` or `authenticated`, table and sequence, like `place_suggestions`. Every
  read and write goes through an authed API endpoint (`*-forum-*` in `common/src/api/schema.ts`). The
  walls are in `backend/api/src/helpers/forum.ts`.
- **The websocket carries no forum content.** Live updates are one empty "something changed" signal on
  one topic, `forum`, which only a signed-in connection may subscribe to
  ([`websocket-auth.md`](websocket-auth.md)). It carries no thread id, category, author, title, text or
  count, and there is no topic per thread or per category: those would tell a member outside a space
  that a thread they cannot see exists and is active. On the signal, the open page refetches what it
  shows through the authed endpoints. A signed-out listener is refused the topic; with topic auth
  switched off in an emergency (`WS_ENFORCE_TOPIC_AUTH=false`) a stranger would learn only that
  something in the forum changed, and when. Notifications of the forum are written without their usual
  websocket broadcast, and appear on the member's next fetch of the list.
- Nothing enters the public feed (`/feed.xml`), and nothing is posted to Discord except the #reports line
  of a report, which carries no word of the post (§6).
- A banned account can neither read nor post. That includes a provisional hold (`under_review`,
  `auto_rate_limit`), which elsewhere leaves browsing alone. Posting passes the same account checks as
  sending a message: the account exists, is not banned, is not flagged (`isSuspiciousId`).
- The honest limit: joining Compass is free, so "members only" keeps the forum off the open web and out of
  search engines. It does not make it secret.

## 2. Categories

Fixed in code (`common/src/forum.ts`), one per thread. The database checks the same list, so a new
category is a migration too.

| Key               | Name                  | Holds                                                                  |
| ----------------- | --------------------- | ---------------------------------------------------------------------- |
| `spreading`       | Spreading Compass     | Places to post, wording that worked, what happened after a post        |
| `using`           | Using Compass well    | Bio feedback on request, first messages, search tips                   |
| `ideas`           | Ideas                 | What is not yet ready to be a proposal; compatibility questions to add |
| `local`           | Meetups and places    | "Anyone in Berlin?"                                                    |
| `vegan`           | Vegan space           | Listed, read and written by members of the Vegan space only            |
| `impact`          | Impact space          | Listed, read and written by members of the Impact space only           |
| `covid-conscious` | Covid-conscious space | Listed, read and written by members of the Covid-conscious space only  |
| `contributing`    | Contributing          | Translations, code, design                                             |

A space category does not exist for a member outside the space: it is not listed, its threads are in no
list, and a thread's address answers exactly as a thread that does not exist (404, "Thread not found").
The same holds for replying, editing, deleting, muting and reporting, and for notifications (§4). A
member who leaves the space loses it at once. Admins see every category, to act on a report.

A member who chose "only my spaces" ([`spaces.md`](spaces.md) §3) reads every category they may see, but
**posts only in the categories of their own spaces**, where every reader shares a space with them: a post
is a list their name appears in, and that setting keeps them out of every list outside their spaces. On a
thread elsewhere the reply box is replaced by a line saying so.

## 3. Threads and replies

- A thread has a title (120 characters at most), a body in the editor proposals use (10,000 characters of
  text at most), and one category. A reply has at most 5,000 characters.
- Replies are flat, oldest first.
- The author is always shown, with a link to their profile. There are no anonymous posts: the rules below
  need a name. What the profile page shows is still decided by the profile's own visibility. The name is
  not copied onto the post: it is read from the account each time, so a deleted account leaves nothing
  of it behind (§7).
- An author can edit their thread or reply (it is then marked as edited, with no history kept) and delete
  their reply. They can delete their thread while nobody else has replied to it; their own replies go
  with it. A post a moderator removed can be neither edited nor deleted by its author.
- The list is ordered by last activity (the thread, then each reply), filtered by category, and shows the
  number of replies that are not removed. It carries titles, never bodies.
- The page says posts are in English, as `/vote` does (`EnglishOnlyWarning`).

## 4. Notifications

The author of a thread and everyone who replied to it are subscribed to it. A new reply gives each of them
an in-app notification, at most one a day per thread, and each can mute a thread: the mechanism of
`vote_subscriptions` (`forum_subscriptions`). No email and no push in this version. It is not sent to a
member who may no longer read the thread (left the space, banned), nor between two members when either
has blocked the other, nor to one who opted out of browser notifications altogether.

**A new thread from an admin or a moderator** (`isAdminId`, `isModId`; the moderator list is the admin
list today) gives every member who may read it one in-app notification: every account that is not banned,
or, in a space category, the active members of that space. Not its author. It subscribes nobody: later
replies notify the author and those who replied, as for any thread. A reply from an admin is an ordinary
reply. It is written in the transaction that creates the thread, before the response. There is no setting
to turn it off in this version.

Both are reasons in `NOTIFICATION_REASONS` (`forum_reply`, `forum_new_thread`) with a fallback
([`app-updates.md`](app-updates.md)) and a renderer (`ForumNotification`). Neither carries the text of a
post. A thread of a space category is notified **without its title** (the row names the space instead),
so a member who leaves the space is not left holding the title in their list. A store build from before
the forum has no `/forum` page; a tap on the notification there shows "Update Compass to see this".

## 5. The rules

Shown above the form for a new thread, and on `/forum` (folded under "Rules of the forum" while the form
is closed), in two parts (`ForumRules`).

**What to post, and where:** one line per category the member can see, its name and what it holds (the
table of §2; a space category is listed to its members only). The space categories read: Vegan, "Living
vegan, among vegans: food, travel, family, meeting other vegans"; Impact, "Doing good, among people who
take it seriously: work, giving, what you are working on".

**What not to post:**

- **No personal ads.** The profile does that job; "looking for" threads would favour the loudest.
- **No talk about specific members**, their profiles or conversations, and no screenshots of them. A
  complaint goes to a report; a moderation appeal stays private.
- **No decisions.** What the forum agrees on binds nobody; a decision goes to `/vote`.
- **No bug reports or support requests**, which have their own channels (`/help`, `/contact`).
- **No debating the identities themselves** (veganism, religion, monogamy). The spaces exist for people
  who share them to meet.
- **No promotion** of a member's own coaching, app or service.

The draft also had rules for posting about Compass elsewhere (be a member there, say your tie to
Compass, never ask for upvotes, no scraped contacts or private targets) and the yes-or-no test of the
introduction. Martin took both out of the page on 2026-12-05; they are not shown anywhere yet.

## 6. Moderation

- Every thread and reply has "Report" (`report-forum-post`), which goes to the existing reports
  (`/admin/reports`) with the thread or reply as its target: `content_type` `forum_thread` or
  `forum_reply`, `parent_type` `forum_thread`, `parent_id` the thread. The reported member is read from
  the post, never taken from the client. `/admin/reports` says which post it is and links to it. The
  #reports line on Discord names the two people and links to the thread, with no word of the post.
- An admin can hide a thread or a reply (members then see "Removed by a moderator" in its place, and the
  API no longer returns its text: neither the title nor the body of a thread, nor the body of a reply), lock
  a thread (no new replies), and move a thread to another category. A removed thread leaves the list for
  members and takes no reply. Admins see removed posts, marked as such.
- **A post two established members report is hidden without waiting for a moderator**
  (`hideForumPostIfReportedEnough`, [`automatic-moderation.md`](automatic-moderation.md)): two different
  members who joined at least 14 days ago and are not banned (`FORUM_REPORTERS_TO_HIDE`). It is hidden
  like a removed post, and members read "Hidden after reports, until a moderator has read it" in its
  place, since no moderator has. An admin then restores it or confirms the removal, from the post's
  menu or the bar under a thread; `forum_threads.hide_decided_by` and `forum_replies.hide_decided_by`
  record who decided last, and a post a moderator has decided on is never hidden by reports again.
  A report of a post also counts towards a hold of its author's account while that account is in its
  first 7 days, and not after.
- The write endpoints are rate limited (the API's per-minute limit), and a member may start at most 10
  threads and post at most 100 replies in 24 hours. A member who joined less than 7 days ago may start
  one thread and post 10 replies in 24 hours (`maxForumThreadsPerDay` and `maxForumRepliesPerDay` in
  `common/src/forum.ts`). Replies were not held back until 2026-12-11; ten a day is what an account made
  to flood the forum can now post before a moderator is awake.

## 7. Accounts

- Deleting an account keeps its threads and its replies, without an author, because other members'
  replies hang from them and a conversation with holes in it reads badly: the rule of proposals, extended
  to replies (Martin, 2026-12-05). Nothing that names the member stays: the author column is set to null
  and no name, username or avatar is stored on a post. The page shows "Deleted account", with no face and
  no link. The member's mutes and the notifications addressed to them go with the account.
- A member's own threads and replies, and their mutes, are in their data export (`me/data`, key `forum`).

## 8. Where it is linked

In the sidebar, in the group with Vote and Blog, for signed-in members only (the native app's drawer
in the same place), and in the footer's Community column for signed-in members (since 2026-12-07), which
`/organization` is built from. Its role is in
[`page-roles.md`](page-roles.md).

The form for a new proposal on `/vote` sends a member who is not sure yet what to propose to a new thread
under Ideas (`ProposalGuidance`), in a new tab on the web so the proposal being typed is kept. For that
link, `/forum` reads two things from its address when it opens: `category` (the filter, and so the
form's category) and `new=1` (the form for a new thread is open), as in `/forum?category=ideas&new=1`.
A category the member cannot read falls back to all of them.

## 9. What to watch

The two reasons not to build it still stand, and are what to look at after two months:

- **Size.** 56 proposals drew 504 ballots, about 9 each. An empty forum reads as a dead site, so each
  category opens with a first thread from Martin. If it stays empty, take it out of the navigation.
- **Moderation.** It is volunteer work. The count of reports about forum posts is the signal.

## 10. Not in this version

Email and push notifications, a setting to turn off the announcements of §4, search, reactions, threaded
replies, anonymous posts, an edit history, any public reading, and the "Places" list on `/referrals` with
the people who joined through each post.

## Decided during the build

Each is the safe side of a question the draft left open; any can be reversed.

- **A hold counts as a ban** for the forum (§1): a provisional hold elsewhere leaves browsing alone.
- **"Only my spaces" members post only in their spaces' categories** (§2). Their posts from before they
  chose it stay, under their name, as existing conversations do.
- **Blocks do not hide posts.** A member sees the posts of someone they blocked, as on `/vote`; only the
  reply notification between the two is dropped.
- **Pictures** in a post are uploaded as everywhere in the editor (`user-images/<uid>/`, a random file
  name): the forum's walls cover the post, not the file, which anyone holding its link can open.
  Only pictures and videos we host are kept, in a post as in any rich text (a bio, a message, a
  comment): one hosted elsewhere would tell its host the IP address of every member who opens the
  thread, and when. It is taken out when the post is saved (`contentSchema`,
  `common/src/util/rich-text-media.ts`), left out of a paste, and not drawn where an older text still
  holds one.
- **Hidden threads keep their replies visible**, under "Removed by a moderator" in place of the thread.
