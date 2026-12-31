# Keeping bad actors out

Everything Compass does, and could do, against people who do not follow its values: what is live, the
ideas not built yet in order of importance, when to turn each one on, and how to check one account by
hand.

**Status: the live part is fact, the ranking is a draft to edit.** The order in §4 is one view (Claude's,
2026-12-20, from Martin's list, the ideas already in the repo and a few new ones). Nothing in §4 is
decided. Photo verification was built the same day and moved from §4 to §3.1; it is not switched on yet.

How each live measure works is not repeated here. It is in
[`automatic-moderation.md`](automatic-moderation.md) (holds, reports, signup checks, the new-account
limits), [`first-messages.md`](first-messages.md) (the rules on a first message and the model review) and
[`reported-conversations.md`](reported-conversations.md).

## 1. Who this is about

| Who                     | What they want                                                      | What costs them                                    |
| ----------------------- | ------------------------------------------------------------------- | -------------------------------------------------- |
| Scammers                | Money. Many conversations, moved to another app within a few lines  | Effort per conversation, and anything done live    |
| Fake profiles           | Attention or leverage, with someone else's photos or generated ones | Proving the face is theirs                         |
| Spammers and solicitors | Reach: a link, a product, a recruitment pitch in many inboxes       | Limits per account, and the cost of a new account  |
| Casual and low-effort   | A quick match: looks first, the same line to everyone, no profile   | Writing. They are not hiding, they are in a hurry  |
| Harassers               | One person's attention after a "no"                                 | Blocks, closed conversations, reports              |
| Banned people returning | The same as before, on a clean account                              | Being recognised: device, address, network, photos |
| Minors                  | Not a bad actor, but an account the terms remove                    | Nothing today beyond the age field                 |

The first three act within hours of signing up and on many members at once. The fourth is by far the most
common and is not malicious: the answer to it is friction and saying what Compass is for, never a ban on
the first offence.

## 2. Principles

Each one is already applied somewhere in the code. A new measure should pass all of them.

- **Raise the cost per contact, not the cost of joining.** A bulk-messager's cost per first message is the
  one thing that reliably changes their behaviour ([`first-messages.md`](first-messages.md)). A genuine
  member writes to few people and pays it gladly.
- **Rules about behaviour, not character.** "Altruistic, introspective, not into looks" cannot be checked
  and reads as gatekeeping. What someone does in a first message can be checked and sounds fair
  (`web/components/house-rules.tsx`).
- **Automatic steps only pause.** They hold, hide or refuse. A person decides, and the member is told it
  is a hold and not a verdict.
- **New accounts get less room,** and gain it on their own with time.
- **Signals are for moderators.** Never a suspicion shown to other members, and never the name or
  nationality of a person as a signal ([`feature-ideas.md`](feature-ideas.md) §3.3, "Discarded").
- **Scam signals are not named to the sender.** Public rules (looks, copied messages) are named, so a
  genuine member can do better next time.
- **Free stays free, and data stays small.** No paywall as a filter. What is kept to recognise someone is
  a fingerprint where one is enough (`banned_emails`).
- **A genuine member pays a check once, and it is short.** A measure that every member pays on every
  action needs a much stronger reason than one paid once at the start.

## 3. What is live

| Stage            | Measure                                                                                                | Outcome                                                     | Where                                                |
| ---------------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------- | ---------------------------------------------------- |
| Signup           | Device of a confirmed abuser                                                                           | account locked out                                          | `banned-networks.ts`                                 |
| Signup           | Network address of a confirmed abuser (kept 90 days)                                                   | hold                                                        | `banned-networks.ts`                                 |
| Signup           | Email of an account deleted while banned or on hold                                                    | starts under that ban                                       | `banned-emails.ts`                                   |
| Signup           | A listed VPN network (7 networks, chosen from our own bans)                                            | quiet hold: not told until it tries to write; #reports post | `vpn-check.ts`, `vpn-asns.ts`                        |
| Before writing   | Verified email                                                                                         | refused                                                     | `create-private-user-message-channel.ts`             |
| Before writing   | A bio of 500 characters                                                                                | refused, with the way to fix it                             | `MIN_BIO_CHARS_TO_MESSAGE`                           |
| Before writing   | The receiver takes first messages from verified members only (Impact space, their own switch)          | refused                                                     | [`spaces.md`](spaces.md) §5.3                        |
| Before writing   | The receiver takes first messages from verified photos only (their switch, once verified themselves)   | refused, with the way to verify                             | §3.1                                                 |
| First message    | 200 characters                                                                                         | refused                                                     | `MIN_FIRST_MESSAGE_CHARS`                            |
| First message    | Repetition counted once, no link                                                                       | sent back with the exact reason, checked by code            | `firstMessageIssue`                                  |
| First message    | Words from the lists of threats, insults and slurs, explicit words and scam phrases (EN, FR, DE)       | sent back with the words found, quoted to #reports          | `first-message-words.ts`                             |
| First message    | Words about money; an email address, a phone number or an @name                                        | delivered, #reports told the words or the kinds             | `moneyTerms`, `contactDetails`                       |
| First message    | Model review (off since 2026-12-31): sexual, hateful, harassing, threatening                           | sent back with one sentence                                 | `opener-review.ts`                                   |
| First message    | Model review (off since 2026-12-31): obvious scam                                                      | hold                                                        | `opener-review.ts`                                   |
| First message    | Nearly the same as one sent to someone else                                                            | hold                                                        | `findDuplicateOpener`                                |
| First message    | Where the two profiles differ (gender, kind of connection, monogamy, children, age, distance)          | told to both sides, nothing refused                         | `stated-mismatches.ts`                               |
| Volume           | 3 new conversations in 20 minutes, 10 a day                                                            | hold                                                        | `common/src/moderation/ban.ts`                       |
| Volume           | 3 new conversations a day in the first 48 hours                                                        | refused                                                     | same file                                            |
| Volume           | One like a day; forum limits, tighter in the first 7 days                                              | refused                                                     | `has-free-like.ts`, `common/src/forum.ts`            |
| Reports          | 1 member in the account's first 7 days, 2 after                                                        | hold                                                        | `report-holds.ts`                                    |
| Reports          | "Generic or copy-pasted first message" and "Commented on my looks" as the first two reasons            | countable patterns                                          | `report-user.tsx`                                    |
| Receiver's tools | Block, hide, close a conversation, the kind decline                                                    | the member's own                                            | [`closed-conversations.md`](closed-conversations.md) |
| After a hold     | What the account sent leaves the receiver's inbox                                                      | undone if the hold is lifted                                | [`automatic-moderation.md`](automatic-moderation.md) |
| Teaching         | `/safety`, linked from conversations and the report dialogs; the house rules at onboarding             |                                                             | `web/public/md/safety.md`, `house-rules.tsx`         |
| Moderator        | "Private info" on a profile: signup address, its place and network, risk, distance to the stated place | read by hand                                                | `get-private-user-admin.ts`                          |
| Moderator        | "Require photo verification": the account is held until a live selfie matches its main photo           | hold, which the member lifts by passing                     | §3.1                                                 |
| Trust shown      | Verified badge in the Impact space (a claim about work or giving, not identity); public endorsements   |                                                             | [`spaces.md`](spaces.md) §5.2                        |
| Trust shown      | "Verified photo" on the main photo that matched a live selfie; the "Main photo verified" search filter | the member's choice                                         | §3.1                                                 |

What none of this covers:

- **Photos, until someone asks.** Nothing checks a face at signup or at upload: a profile with someone
  else's photos passes every automatic row above, until a moderator requires the selfie (§3.1) or a
  receiver asks for verified photos.
- **The profile itself.** A bio can carry a Telegram handle or a link, and reach every reader without a
  message being sent.
- **Messages after the first.** The usual scam moves the conversation elsewhere in its second or third
  message.
- **The opener gate is getting cheaper.** A model writes 200 characters that engage with a profile in a
  second. The gate still stops the lazy majority and the casual sender, and no longer the scammer who uses
  one.
- **A returning person on a new device, network and address.**
- **Hours with nobody awake.** One moderator.

### 3.1 Photo verification by live selfie

**Built on 2026-12-20, and not switched on yet:** it runs once the provider's two secrets are set
([`photo-verification.md`](photo-verification.md) §7), and it has not yet run against the provider. It was
§4.2 and the first step of §4.5 of the ideas below. It is the only measure that answers stolen and
generated photos: the member takes a live selfie, and it is compared with the main photo.

- **A provider compares** (Didit), and is asked to delete the session once the result is known. Compass
  keeps the result and the date, never the selfie.
- **Any member can verify by choice.** The mark is on the photo that matched and says only that: it is
  not an identity check and says nothing about the rest of the profile. The selfie is taken once; photos
  moved or added later are compared with a verified photo, with no new selfie.
- **Only a moderator can require it.** A doubt about the photos is a person's judgement, from the signs of
  §6. The moderator then holds the account until it verifies, and a match lifts the hold on its own.
  Removing the photos does not: with no main photo there is no check to pass. The request outlasts
  the hold: if that member later leaves their main photo unverified, the account is held again and
  #reports is told. A member who verified by choice is never held by this.
- **A mark cannot be kept on a swapped photo.** A file in storage cannot be replaced under the same
  name, even by its owner, and photos kept outside our own production storage are not verified.
- **A receiver can ask for it.** "First messages from verified photos only", for a member whose own main
  photo is verified. It costs nothing to members who do not turn it on, and it is the receiver who decides
  how careful to be. "Main photo verified" is a filter in the advanced filters.
- **Nothing decides on its own that an account must verify,** at signup or later. Screening photos at
  upload (a vision model reading for the signs of a copied image, a web search of each image) was
  considered and left out: each of those misfires on a member's own photos, and at a few signups a day a
  moderator reading the profile does better. The fingerprint of §4.8 is separate and stays an idea.

The case this answers: a new account on a clean residential network, near the place it states, with a
coherent profile, and photos that look taken from someone else. Every other check passes it, and nothing
about the network or the text tells the genuine member from the fake one. The selfie does: a genuine
member passes in a minute, and someone using another person's face cannot. An account that never verifies
stays unable to reach anyone, so nothing has to ban it.

## 4. What is not built, by importance

Ranked by harm prevented for the attacks most likely next, against the cost to a genuine member, the work
and the fit with §2. "Source" says where the idea comes from.

| #   | Measure                                                             | Stops                                 | Cost to a genuine member                    | Work   | Source                                                     |
| --- | ------------------------------------------------------------------- | ------------------------------------- | ------------------------------------------- | ------ | ---------------------------------------------------------- |
| 1   | Check the early messages of a conversation, not only the first      | scams, spam                           | none                                        | medium | Martin; `automatic-moderation.md`; `feature-ideas.md` §3.1 |
| 2   | A queue of new accounts for the moderator, with linked accounts     | everything, at today's size           | none                                        | medium | `feature-ideas.md` §3.3                                    |
| 3   | Check the profile when it is saved                                  | scams and spam that never send a word | none                                        | small  | new                                                        |
| 4   | Verified photo before writing, for everyone                         | fake profiles, scams, part of casual  | high for members without a photo            | small  | Martin; `spaces.md` §5.3                                   |
| 5   | A cap on first messages still waiting for an answer                 | spam, casual                          | low                                         | small  | `feature-ideas.md` §2.2                                    |
| 6   | Declines and reports that add up: coaching, then fewer new openers  | casual                                | none unless it applies                      | medium | new                                                        |
| 7   | Hold the notification of a new account's first messages for a while | scams (the email cannot be recalled)  | a delay in the first week                   | small  | `automatic-moderation.md`, "What is not built"             |
| 8   | Recognise the photos of a banned account                            | returning people                      | none                                        | medium | new                                                        |
| 9   | A second moderator, in another time zone                            | the unwatched hours                   | none                                        | people | `automatic-moderation.md`                                  |
| 10  | Signup friction against automation                                  | a wave of scripted signups            | a few seconds                               | small  | `feature-ideas.md` §3.3; new                               |
| 11  | Trust that is earned: "we've met", vouching, the invite tree        | nothing directly; ranks the rest      | none                                        | large  | `feature-ideas.md` §3.4; [`reputation.md`](reputation.md)  |
| 12  | Phone number verification                                           | bulk accounts                         | a phone number, on a platform about privacy | medium | new                                                        |
| 13  | Short videos answering a random prompt                              | fake photos, if the selfie is cheated | high: many genuine members will not film    | large  | Martin                                                     |
| 14  | Identity document                                                   | fake profiles                         | highest, and the most sensitive data        | medium | Martin (not in favour)                                     |

### 4.1 Check the early messages of a conversation

The known hole, and the cheapest to close. Not every message for ever: that reads every private
conversation, costs a model call per line and stretches what `/privacy` says today ("Checking the first
message of a conversation").

- **Scope.** A sender's first few messages in a conversation (say 5), for accounts in their first 30 days,
  plus any later message that a plain pattern pass marks: a link, a phone number, a handle of another app,
  money, crypto, gift cards, urgency.
- **Outcome, in rising order.** A short note to the _receiver_ that points to `/safety#the-off-platform-push`
  and accuses no one; a #reports note; a hold for a high scam score on a new account. The sender is told
  nothing about a scam signal (§2).
- **Before building:** the wording of `/privacy` and of the terms, and a few weeks in `shadow` mode as for
  the opener review.

### 4.2 A queue of new accounts for the moderator

At a few signups a day, a person reading each new profile once is stronger than any automatic check, if it
takes thirty seconds. Today the signals are one profile at a time, behind a menu.

- One admin page: new accounts, newest first, with the "Private info" rows, the first photo, the bio, and
  flags: far from the stated place, a risky network, the profile filled in under a minute, the same device
  or `/64` network as another account, an address that normalises to another account's.
- **Linked accounts** are the part that does not exist at all: today a device is only compared with the
  devices of confirmed abusers.
- The photo tells stay a human checklist (§6). Automatic detection of generated images misfires on real
  people and is a race that is lost ([`feature-ideas.md`](feature-ideas.md) §3.3).

### 4.3 Check the profile when it is saved

The same pattern pass as §4.1, then the model, on the headline, the bio and the photo captions
(`profiles.image_descriptions`, written by the member): a handle of another app, a link, a price, a
service on offer. A match is a #reports note, and for an account in its first 7 days the profile stays
out of search until a moderator has read it.

### 4.4 Verified photo before writing, for everyone

The receiver's choice is live (§3.1). Making it a rule for all closes the door on members who show no
photo, who are some of the people Compass is for. If it comes to that (§5), a softer form first: required
in an account's first 30 days, or until a first answer is received.

### 4.5 A cap on first messages still waiting for an answer

At most N first messages (say 5) with no answer and no decline yet. It says the same thing as one like a
day: write to few people and mean it. It stops a spammer after N, and makes a casual sender wait for the
people already written to. The self-imposed form in [`feature-ideas.md`](feature-ideas.md) §2.2 can come
first.

### 4.6 Declines and reports that add up

For the casual sender, who passes every check once. Count, per sender over 30 days: "Not for me" declines,
conversations closed after one message, and the two report reasons about first messages. Past a threshold
the composer says so and links to the house rules; past a second one, new conversations drop to one a day
for a week. No hold, no moderator, and the count is never shown to anyone else. Needs the numbers first:
what a well-liked member's decline rate looks like.

### 4.7 Hold the notification of a new account's first messages

A held account's messages leave the inbox, but the email that carried the text has gone. Sending the email
and the push of a first message 30 to 60 minutes late, for accounts in their first 7 days, lets a report or
a hold arrive first. The message is in the inbox at once.

### 4.8 Recognise the photos of a banned account

Scam accounts reuse a set of photos. Keep a perceptual fingerprint of the photos of an account banned for
confirmed abuse (the fingerprint, not the photo) and compare new uploads: a match is a hold. It is the
missing fourth key beside device, network and address.

### 4.9 to 4.14, shortly

- **A second moderator.** Every automatic step ends with "a person will look". One person is the limit of
  all of them. `MOD_USER_IDS` is ready.
- **Signup friction.** A challenge that a browser passes unseen (Cloudflare Turnstile or a proof of work),
  a list of disposable email domains, and a limit on signups per network per hour. Worth little today,
  since the accounts seen so far were made by hand, and worth a lot on the day of a press mention: another
  free app reported about 100 scam signups a day after one ([`feature-ideas.md`](feature-ideas.md) §3).
- **Earned trust.** A double opt-in "we've met", endorsements, and who invited whom. These mark the good
  members and not the bad ones, so they rank low here, and they matter once §4.5 or §4.6 need to tell a
  trusted member from a new one.
- **Phone number.** The usual answer of dating apps to bulk accounts. A number costs a scammer little and
  costs a member a piece of data that Compass has no other use for. After the selfie, not before.
- **Videos answering a random prompt.** Strong against stolen photos and a real cost to the shy, careful
  writers Compass is built for; it also means moderating and storing video. The movement the
  selfie of §3.1 asks for already takes the useful part. Keep it for the day the selfie is cheated at scale.
- **Identity document.** Last. The most sensitive data, a provider, and the opposite of what `/safety`
  promises. Only as another way to the same badge for someone who cannot do the selfie, or where money
  moves ([`bounties.md`](bounties.md)).

### Not to do

- **A paywall or a deposit** as a filter: against the constitution.
- **Name, nationality or language** as a signal.
- **Blocking every VPN or datacenter network:** the large shared networks are commented out in
  `vpn-asns.ts` for their false positives.
- **Pretending an action worked.** A held account that tries to write is refused and told it is under
  review, always. A signup from a listed VPN is only not told _before_ it tries
  ([`automatic-moderation.md`](automatic-moderation.md), "The quiet hold of a VPN signup").
- **A suspicion score shown to members.**
- **Refusing a profile for being written with a model.** Compass offers that help itself.

## 5. When to turn each one on

§4.1, §4.2 and §4.3 are worth building now: they cost a genuine member nothing. The others wait for a
number.

| Watch                                                                            | If it rises                            |
| -------------------------------------------------------------------------------- | -------------------------------------- |
| Confirmed-abuse accounts per 100 signups (1.5% in September 2026)                | §4.4                                   |
| Scams reported _after_ a first message was delivered                             | §4.1 to enforce, §4.7                  |
| Fake-photo reports, or one fake profile that reached several members             | require the selfie sooner (§3.1); §4.4 |
| Reports of generic or looks-first messages per 100 first messages                | §4.5, §4.6                             |
| Hours from a #reports post to a moderator's decision                             | §4.9                                   |
| Signups per hour from one network; accounts confirmed abusive that were scripted | §4.10                                  |
| A banned person recognised by a member, not by the checks                        | §4.8, linked accounts in §4.2          |
| Hold-to-unban ratio of each automatic hold                                       | loosen that rule before adding another |

## 6. Checking one account by hand

In the order that settles most for the least time. No single line is proof in either direction.

1. **The photos.** A reverse image search of each one. Look for what a photo taken from someone else
   carries: a caption burned into the frame, the framing of a short video, a logo or slogan of a creator,
   a watermark, three photos that do not clearly show the same person, a setting that contradicts the text.
2. **"Private info".** Network kind and risk, distance from the stated place, and how they arrived. A
   residential network near the stated place rules out the usual scam farm and says nothing about the
   photos.
3. **Whether the details hold together.** School, work, place, age, what the photos show, what the bio
   says about daily life. A local detail that matches the network (a college in the next town) is hard to
   invent from abroad.
4. **Linked accounts.** The same device, network or address on another account (by SQL today, §4.2).
5. **The journey.** `/admin/journeys`: what they read before signing up, and how long the profile took.
6. **What they do next.** Who they write to and what the opener review says. A new account can open 3
   conversations a day, each first message passes the fixed rules (the model check is off since 2026-12-31), and one report holds it, so waiting a day costs
   little.
7. **Ask.** A friendly message from the moderator. If the photos are in doubt, require photo verification
   (§3.1): the account is held until a live selfie matches its main photo.

If the photos are someone else's and the rest is genuine, it is still a fake profile: ask for their own
photos before anything else, and hold the account if a member has been written to.
