# Reply rates

How often first messages on Compass get an answer, whether members think they should, and what to
build if they do.

Status as of 2026-12-08: the publishing floor of §5, §4 B1, B2, B3 and B5 (the kind decline and
closed conversations, [`closed-conversations.md`](closed-conversations.md)), and §4 A3 and A4 (the
day-3 reminder and "Waiting for your answer" in the inbox, [`waiting-answers.md`](waiting-answers.md))
are built. A1, A2 and B4 are not. The figures in §1 are measured; the survey in §3 and the rest of §4 are proposals to edit before any of it
is run or coded.

How the rate is defined and where it is shown (the line beside the Message button, `/stats`, the home
page) is in [`first-messages.md`](first-messages.md), "Reply statistics". This doc does not repeat it.
One point matters throughout: **any message from the person written to counts as a reply, a polite
"no" included.** A kind rejection and a reply are the same thing to the metric.

---

## 1. Where we are

From `backend/scripts/first-message-replies-report.ts`, run on 2026-11-30, over first messages sent
between 2026-09-01 and 2026-11-23 (the 7 to 90 day window `/stats` uses).

**64 of 178 first messages were answered: 36%.** 124 members received them, 56 members sent them.

### Who does not answer

| Receivers                      | Members | First messages | Unanswered |
| ------------------------------ | ------- | -------------- | ---------- |
| Answered none of what they got | 76      | 95             | 95         |
| Answered some                  | 15      | 36             | 19         |
| Answered everything they got   | 33      | 47             | 0          |

- The rate is not "a typical member answers one message in three". It is two groups: members who
  answer, and members who do not answer at all. **83% of the unanswered messages (95 of 114) went to
  someone who answered nobody.**
- Hardly anyone is flooded. 88 of the 124 received a single first message in twelve weeks, and only 4
  received four or more. "Too many messages to answer" is not what is happening.
- The per-profile line ("Replies to 67% of first messages") needs five first messages in the window.
  Two members had that many. So the signal a sender is supposed to read before writing is absent on
  nearly every profile.

### Who sends

| Senders, by first messages sent | Members | Sent | Answered | Rate |
| ------------------------------- | ------- | ---- | -------- | ---- |
| 1 to 3                          | 44      | 73   | 30       | 41%  |
| 4 to 5                          | 7       | 32   | 3        | 9%   |
| 6 or more                       | 5       | 73   | 31       | 42%  |

- The founder's own outreach is 39 of the 178 (17 answered, 44%). Without it the rate between
  members is 47 of 139, **34%**.
- The seven members who sent four or five got three answers between them. That is too few people to
  conclude from, but it is where to look first for openers that could not have been answered.

### How fast

Of the 64 replies: half came within 6 hours, 72% within a day, 84% within three days, 92% within a
week. Five came later, up to ten weeks later. **A first message with no answer after a week almost
never gets one.**

### What we do not know yet

The 114 unanswered messages are three different problems, and the report does not tell them apart:

1. **The member never came back.** `user_activity.last_online_time` is before the message.
2. **They came back and never opened it.** Online since, no row in
   `private_user_seen_message_channels` for the channel.
3. **They read it and did not answer.** A row there, and no reply.

Only the third is about a norm. The first two are about absent members and about notifications, and
no rule about politeness touches them. **Pull this split before choosing anything in §4**: add the two
columns to the report script. The shape of §1 (most silence comes from members who answer nobody,
and one message each) suggests the first bucket is the largest, but that is a guess until measured.

---

## 2. The question

36% is what members do. It does not say what they think is right, and both answers are defensible.

- **A reply is owed.** A first message here is not a tap. It must refer to the profile, it is checked
  before delivery, and it cannot be pasted. Silence throws away real work, and a platform that asks
  that much of the sender can ask one line of the receiver.
- **Nothing is owed to a stranger.** An obligation turns an inbox into a chore. A "no" can invite
  "why not?", which is a safety concern more than a comfort one. And a reply written because a rule
  said so is not the considered answer the sender hoped for.

The survey is there to find out which of the two our members hold, and how strongly.

---

## 3. Survey plan

### What it decides

Whether Compass states a reply norm and builds towards it (§4, group C), or only fixes the mechanical
causes (§4, groups A and B) and leaves answering to each member.

### Decision rule, fixed before the first answer comes in

| Outcome     | Condition                                                                                                                        | What follows                                         |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| **Norm**    | 60% or more answer "a bit rude" or "not okay" to Q2, and at least half of those who received 3 or more first messages say so too | §4 in full; the wording of the norm goes to a vote   |
| **No norm** | Under 40% on Q2                                                                                                                  | §4 groups A and B only; no rule, no receiver nudges  |
| **Split**   | Between the two, or the two groups disagree                                                                                      | A and B, plus the kind decline as an option; no rule |

The second condition in the first row is the important one. Members who mostly send will want
replies; the members who would have to write them must agree, or the norm is one group voting a duty
onto another.

### Who and how

- **Who:** every member with a profile that is not paused, online in the last 90 days.
- **Where:** a one-page form, anonymous, about two minutes. Linked from one email and from a banner
  at the top of the inbox for two weeks, with one reminder email after a week.
- **Invitation wording:** "Two minutes on how first messages should work here." Not "should people
  reply", and never the words "ghosting" or "rude" outside Q2's scale: the invitation must not pick
  the respondents.
- **Size:** with 50 to 100 answers the margin on a percentage is 10 to 14 points either way. That is
  why the rule above has a 20-point band in the middle instead of a single threshold.

### Questions

Q1 and Q2 are shown in random order, half the respondents each way: people answer the second in line
with the first, and the order effect is itself worth knowing.

1. **As the sender.** "You wrote someone a first message about what is in their profile. They are not
   interested. What would you rather get?" A short "no, thank you" / Nothing / No preference.
2. **As the receiver.** "Someone writes you a first message about what is in your profile. You are
   not interested. Leaving it unanswered is…" Completely fine / Understandable, not ideal / A bit
   rude / Not okay.
3. **The rule.** "Should Compass ask members to answer every first message that follows the rules,
   at least with a short no?" Yes, as part of the community standards / Yes, as encouragement only /
   No.
4. **What gets in the way** (several answers). "When you have left a first message unanswered, why?"
   I did not know how to say no kindly / I worried they would argue or take it badly / It did not
   feel written for me / I saw it too late and answering felt awkward / I was not using Compass / I
   meant to and forgot / I do not think I owed one / It has not happened / Other.
5. **What would help** (several answers). A ready-made kind "no" I can edit and send in one tap / A
   reminder after a few days / Knowing the conversation is closed once I decline / "Not now, I will
   answer later" / None of these.
6. **About you.** First messages received in the last three months (0, 1 to 2, 3 to 5, 6 or more);
   first messages sent (same scale); gender (optional); looking for a relationship, friendship or
   both.

Then one optional free-text box.

### Reading the results

- **The silent do not answer surveys.** Members who ignore messages will ignore this too, so the
  sample leans towards repliers and senders. Compare Q6 with the real distribution (§1: 71% of
  receivers got one message) and report every figure by the "received" groups, not only overall.
- **The gap between Q1 and Q2** is the finding to watch. If most want a "no" as senders and most
  find silence fine as receivers, the norm has no support where it counts, and the outcome is
  "split" whatever the totals say.
- **Q4 picks the measures.** "Did not know how" and "worried they would argue" point to the kind
  decline (§4, B1). "Was not using Compass" and "saw it too late" point to group A.
- **Publish it.** The questions, the counts and the decision, on `/news`. A norm that follows from
  a survey members can read is easier to accept than one that appears in the terms.

---

## 4. If the reply rate should be high

Ranked by what §1 says about where the silence comes from. Groups A and B are worth building
whatever the survey says: they stop messages that could never be answered and make a kindness
cheaper, and they bind nobody. Group C needs the "norm" outcome.

### A. Stop writing into empty rooms

Aimed at buckets 1 and 2 of §1, which a norm cannot reach.

1. **Say how recently the member was here, in the composer.** "Last online" is already on the profile
   (`profile-info.tsx`) and search has a "Last active" filter, but neither is in front of the sender
   at the moment of writing. One line under the recipient's name, where the reply line sits: "Last
   here 6 weeks ago". It does the job the reply line was meant to do and works from the first message
   on, where the reply line needs five.
2. **Pause profiles that have gone quiet.** After 60 days without a visit, set `profiles.disabled`
   and email the member once: the profile is paused, one click or the next sign-in brings it back.
   Pausing already exists and already hides a profile from search. This is the largest single lever
   if bucket 1 is as large as it looks, and the honest one: the rate rises because the unanswerable
   messages are never written.
3. **One reminder, on day 3.** Built (2026-12-08), by email and push:
   [`waiting-answers.md`](waiting-answers.md). 84% of replies come within three days and almost none after seven, so
   an email on day 3 reaches the receiver while an answer is still likely: "Anna is still waiting
   for an answer", with two buttons, Reply and Decline kindly. Once per conversation, never again,
   and not at all when the channel is muted, the sender is blocked or reported, or the member has
   unsubscribed. The Decline button opens the conversation with the text ready; it must not send on
   click, since mail clients follow links on their own.
4. **"Waiting for your answer" at the top of the inbox.** Built (2026-12-08), with a mark on the
   messages icon, for first messages up to a year old:
   [`waiting-answers.md`](waiting-answers.md). First messages the member has not
   answered, grouped above the rest, each with the same two actions.

### B. Make a kind "no" cost one tap

Aimed at bucket 3. This is what makes kind rejections common, and it raises the rate by the same
amount, since a decline is a reply.

**Built (2026-12-03): B1, B2, B3 and B5**, as described in
[`closed-conversations.md`](closed-conversations.md). Where it differs from the draft below:

- **Closing is the 1:1 "left" state.** No status of its own: a member whose status is 'left' in a
  two-member channel has closed it, whether through "Not for me" or the menu's "Close conversation"
  (the old "Leave chat"). Either member can close and each reopens only their own side. While a
  conversation is closed nobody writes in it, and the member it was closed on cannot reach the closer
  elsewhere (a new conversation, a like, an endorsement...) until it is reopened.
- **The fit line (B3) sits in the closed notice**, in place of the composer on the sender's side, not
  above the decline bubble. It has a second wording for a close after an exchange.
- **The general line.** Where the sender turned B5's switch off (or their app could not send it), the receiver
  reads "On Compass, a short "no" is a fine answer." It is to become the survey's figure once §3 has
  run. Above both, a line says the message passed the first-message checks, only when the model
  review approved it.
- One ready-made answer, not two or three to choose from, and no empty line above it: the wordings
  said the same thing at different lengths. The answer thanks the sender "for reading my profile so
  closely" only when the first message passed the review.

1. **A decline that is words, not a button state.** Under an unanswered first message the receiver
   sees Reply and "Not for me". The second opens a short message, already written, in their
   language, that they can edit before sending. Two or three wordings to choose from, for example:

   ```text
   Thank you for writing, and for reading my profile so closely. I don't think we are a fit, and I
   wish you well here.
   ```

   It is sent as an ordinary message. A tap that produced only a status ("declined") would be the
   reaction problem again ([`message-reactions.md`](message-reactions.md)): the easiest response
   replacing words.

   Two risks, and what answers them. A ready-made message can read as cold, so the text opens in the
   editor with the cursor on an empty line for a sentence of the member's own, and the draft is sent
   only once they press send. And a stated reason invites an argument, so none of the wordings gives
   one: no "our values don't line up", no list of reasons to pick from. "Not a fit" is the whole
   reason, and a member who wants to say more writes it themselves.

2. **Declining closes the conversation.** After a decline the sender can no longer write in that
   channel. The fear of "why not?" is the likeliest reason people stay silent (Q4 will say), and
   rule 6 of "Writing to someone" already says to stop when someone has disengaged; this enforces
   it. The receiver can reopen; the sender cannot.
3. **Tell the sender what a decline is.** Above a received decline, one quiet line: an answer like
   this is about fit, not about them. It is the point of the rejection chapter in
   [`relationship-science-learning-module.md`](relationship-science-learning-module.md), at the
   moment it applies.
4. **Close the loop when nobody answers.** After 14 days of silence, tell the sender in the
   conversation: "No answer after two weeks. That is usually a no", and, when true, that the member
   has not been online since. No words are put in the receiver's mouth, and the sender stops waiting.
5. **Let the sender say a short "no" is welcome.** A switch in the first-message composer, on by
   default: "Tell {name} a short "no" is a fine answer". The receiver sees it as one line under the message, in
   the sender's name, beside the "Not for me" action. Permission from the person who would be
   declined lifts more guilt than the same sentence from the platform (C2), and it needs no norm.

### C. State the norm (only on the "norm" outcome)

1. **A seventh rule in "Writing to someone"** (`web/public/md/terms.md`), on the receiving side:
   answer a first message that follows these rules, even with a short no; nothing is owed to one that
   breaks them, which is reported instead. Shown with the others in `house-rules.tsx`. It changes
   what is asked of every member, so the wording goes to a vote.
2. **Say it where it applies.** In the first-message email ("a short 'no, thank you' is a fine
   answer") and on the onboarding screen that shows the house rules.
3. **Held in reserve: answer before you write.** A member with first messages waiting more than a
   week answers or declines them before starting a new conversation. It is the strongest lever there
   is and it is reciprocal, but it is coercion, it produces declines written to clear a queue, and it
   lands on the members who receive the most. Only if A, B and C1 leave the rate low, and only by
   vote.

### D. The sender's half

A reply rate is also a verdict on the openers. Two checks before building anything:

- **Does the model's engagement score predict a reply?** Join the logged verdicts to the report. If
  low-scoring openers that were let through go unanswered, raise `ENGAGEMENT_REJECT_THRESHOLD`.
  Only verdicts logged before 2026-12-29 can tell: since then the model judges obvious abuse alone
  and gives no score, and the threshold is not in force ([`first-messages.md`](first-messages.md)).
- **Were the unanswered openers ever answerable?** If many went to members whose stated preferences
  (age range, distance, kind of connection) exclude the sender, or across one of the dealbreakers the
  score already computes (wants children against child-free, monogamy;
  [`compatibility-score.md`](compatibility-score.md)), warn in the composer before the message is
  written. A warning, not a refusal: a member may have a reason to write anyway.

### E. Capacity: not now

"Too many messages to answer" is the usual first explanation for a low reply rate, and §1 rules it
out here: 71% of receivers got one first message in twelve weeks and four got four or more. So these
wait, with the condition that would bring them back:

- **An "at capacity" status the member sets**, shown on the profile and in the composer. The sketch
  is in [`feature-ideas.md`](feature-ideas.md) §2.1 and §2.2. The off switch already exists
  (`allow_direct_messaging` in the connection preferences), and pausing covers "not now at all".
- **A cap on unanswered first messages waiting for one member**, after which the Message button
  says they have enough to answer for now. It protects exactly the members a reply norm would weigh
  on most, so it becomes worth building with C, and once the "received" column of the report shows
  members with five or more waiting.

### What not to build

- **No ranking, sorting or badge by reply rate.** Not in search, not on cards. It becomes a
  popularity score under another name, which
  [`relationship-science-platform-ideas.md`](relationship-science-platform-ideas.md) rules out. The
  line beside the Message button stays where it is and goes no further.
- **No public count of ignored messages**, and no penalty that hides a profile for not answering.
- **No marker for members who "close threads respectfully".** The reply line is that marker
  already, since a decline counts in it. A badge on top would be earned by tapping "Not for me" on
  everything, and its absence would read as a mark against the members who answer in their own time.
- **A reaction is never a reply** ([`message-reactions.md`](message-reactions.md)).
- **No decline sent on the member's behalf** after a timeout. B4 tells the sender the truth instead.
- **Nothing owed to a message that breaks the rules**, or to a sender the member blocked or
  reported. The metric already leaves those out.

### Order

1. The three-bucket split of §1 (an afternoon, read-only).
2. The survey, in parallel with A1 and A2.
3. B1 to B5.
4. A3 and A4.
5. C, if the survey says so, and E with it.

---

## 5. Measuring it

| Measure                                                             | Today        | Why it is watched                                                                       |
| ------------------------------------------------------------------- | ------------ | --------------------------------------------------------------------------------------- |
| First messages answered, site-wide                                  | 36%          | The published figure, once it reaches 50%                                               |
| The same, among receivers online within 7 days of the message       | not measured | The rate a norm can move; the target belongs here                                       |
| Share of first messages sent to someone not online in the next week | not measured | Group A's own number                                                                    |
| Replies that are declines, and replies that become conversations    | not measured | A higher rate made only of declines is still worth having, but it is a different result |
| Reports and blocks per hundred first messages                       | not measured | Pressure to answer must not raise them                                                  |
| First messages sent per month                                       | about 65     | A norm that scares people off writing has failed                                        |

**The site-wide figure is published only from 70% up** (from 50% since 2026-11-30, raised to 70% on 2026-12-03). A visitor deciding whether to join read "36% of first messages get a reply" on the home page, and a figure that low costs sign-ups before any of §4 has had a chance to move it. Under `MIN_REPLY_RATE_PUBLISHED` (`common/src/stats.ts`) the `stats` endpoint leaves `firstMessageReplies` off its payload, so the home page, the space pages, About and `/stats` all drop it together, a build already installed on a phone included. In its place the home page and the two space pages print the share of members looking for a relationship, each over its own members ("{pct}% looking for a relationship", `replyRateOr` in `home-content.ts`); About and `/stats` print nothing there. **A space's page prints the rate of its own members** (since 2026-12-09), never the one of all of Compass: the conversations between two members of the space, on the same definition, window and two floors (20 conversations, 70% answered). The `stats` payload carries it as `spaces.<slug>.firstMessageReplies`, left off under either floor, and the page then prints the same stand-in. So a space can show its rate while the home page does not, and the reverse. It is the figure `/stats?space=<slug>` shows. The figure comes back by itself the day the rate reaches the floor. The line on a member's own profile is not concerned, and neither is the report script, which reads the database.

**Following the rate while it is not published.** The `stats` endpoint keeps the rate measured on its payload as `firstMessageRepliesMeasured` (`{replied, base}`), with no floor on the ratio; only the floor of 20 conversations in the window applies. No page reads it. It has a name of its own because app builds from before the floor (2.0.0 and earlier) print whatever `firstMessageReplies` holds. The endpoint is public, so the figure can be read by anyone who asks the API for it:

```bash
curl -s https://api.compassmeet.com/stats | jq '.firstMessageRepliesMeasured | . + {pct: (100 * .replied / .base | round)}'
```

For the breakdown behind it (by receiver, by sender, the delays), run the report script.

A decline sent through B1 is marked on the message row (`private_user_messages.kind = 'decline'`), so
the split in the fourth line can be counted without reading any text. The report script prints the
share of answers that were declines.

Targets, to edit: **60% answered site-wide, and 80% among receivers who were online within the
week.** The first is roughly what pausing absent profiles and a one-tap decline should reach together;
the second is what a norm would have to mean to be worth stating.
