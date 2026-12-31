# First messages

What a first message on Compass has to meet, where each rule is enforced, and how to tune it. The
rules exist because generic openers and comments on looks are what members report most, and a
bulk-messager's cost per opener is the one thing that reliably changes their behaviour: a message
that must anchor on something the recipient wrote cannot be pasted twenty times.

The constants and the pure checks live in `common/src/moderation/first-message.ts`, shared by the
composer (live feedback) and the API (the floor that is actually enforced). The rules themselves are
stated to members in `web/components/house-rules.tsx`, shown on the home page, the about page and
the last onboarding screen, in the same words everywhere.

## The rules

| Rule                                                                                              | Where it is enforced                                                                                                                                                        | What happens                                                                                                   |
| ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Your own profile first                                                                            | `create-private-user-message-channel.ts`, before a new channel is created; previewed by `get-profile-gate` when a composer opens                                            | 403 tagged `PROFILE_INCOMPLETE_CODE`; the client shows `ProfileIncompleteNotice` with links                    |
| The recipient asks for verified senders                                                           | `assertVerifiedWhereAsked` in `create-private-user-message-channel.ts`, before a new channel is created; said in the composer when it opens ([`spaces.md`](spaces.md) §5.3) | 403 tagged `VERIFIED_SENDERS_ONLY_CODE`; the client shows `VerifiedSendersNotice` with the way to get verified |
| At least `MIN_FIRST_MESSAGE_CHARS` characters                                                     | `api/helpers/first-message.ts`, on the first message of a 1:1 channel                                                                                                       | 400 tagged `FIRST_MESSAGE_REJECTED_CODE`; the composer never lets it get this far                              |
| Repetition counts once, no link, no listed words (threat, slur, explicit, scam: "The word lists") | `firstMessageIssue()` in the composer (the button stays locked, with the reason) and in `api/helpers/first-message.ts`; see "The fixed rules on the text"                   | 400 tagged `FIRST_MESSAGE_REJECTED_CODE` with the rule and what it found; sent back to be rewritten, no hold   |
| Words about money, contact details                                                                | `moneyTerms()` and `contactDetails()` in `api/helpers/first-message.ts`                                                                                                     | nothing is refused; a #reports note with the words, or the kinds of contact details                            |
| Says something about the recipient                                                                | advisory: `referencesProfile()` in the composer (a warning once the button unlocks) and in `api/helpers/first-message.ts` (logged)                                          | nothing is refused for this; no check judges whether an opener is generic                                      |
| Not a copy of an earlier opener                                                                   | same place, `findDuplicateOpener()` against the sender's recent openers                                                                                                     | `auto_rate_limit` hold, #reports post, 403 tagged `AUTO_BAN_UNDER_REVIEW_CODE`                                 |
| Too many new conversations                                                                        | `create-private-user-message-channel.ts` (burst and daily limits, `common/src/moderation/ban.ts`)                                                                           | `auto_rate_limit` hold, #reports post                                                                          |
| Too many new conversations, first 48 hours                                                        | same file: `MAX_NEW_CHANNELS_PER_DAY_NEW_ACCOUNT` a day while under `NEW_ACCOUNT_HOURS` old ([`automatic-moderation.md`](automatic-moderation.md))                          | 429 with a sentence saying so; no hold                                                                         |
| Model review, obvious abuse only, where the receiver has AI features on                           | `shared/moderation/opener-review.ts`, after everything above passes                                                                                                         | abuse: sent back with a fixed sentence; obvious scam: `auto_rate_limit` hold; see below                        |

The verified-senders row is the recipient's own choice, not a rule about the message: a member of the
Impact space may take first messages from verified members only. Administrators pass it; mods do not.

Staff (admins and mod usernames) are exempt from all of the others: support and moderation legitimately
open many near-identical conversations. Group channels skip the opener rules, since there is no one
profile for an opener to anchor to. Replies are never checked; only the first message in a channel is.

### The profile gate

A member needs a bio of `MIN_BIO_CHARS_TO_MESSAGE` characters (measured on the trigger-maintained
`profiles.bio_text`) and `MIN_ANSWERS_TO_MESSAGE` rows in `compatibility_answers` before they can
start a conversation. It runs after the existing-channel lookup, so a conversation that already
exists is never cut off, and it does not apply to replies.

The query lives in `api/helpers/profile-gate.ts` and is shared with `get-profile-gate`, which both
composers (`send-message-button.tsx` on a profile, `new-message-button.tsx` in the inbox) call the
moment they open, and again on every open. A member whose profile is not written yet therefore sees
`ProfileIncompleteNotice` in place of the editor before typing a word, not after writing a message
and pressing send. The create-channel check is still the floor: the composer only falls back to its
error-handling path if the preview and the real check disagree.

### The fixed rules on the text

Since 2026-12-29 (Martin's decision) the text of a first message is judged by fixed rules first, and
the model review after them looks for obvious abuse alone (see "Model review"). Every refusal gives its exact reason, with what was
counted or found, and says who checked: "This was checked by a fixed rule in our code, not by an AI."
(`FIRST_MESSAGE_RULE_NOTE`).

`firstMessageIssue()` in `common/src/moderation/first-message.ts` returns the first rule a message
breaks, as a `FirstMessageIssue` (`rule`, and `counted` or `found`):

| Rule         | What it looks for                                                                                                                                  | What the sender reads                                                  |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `too_short`  | under `MIN_FIRST_MESSAGE_CHARS` characters                                                                                                         | the minimum, and the length of theirs                                  |
| `repetition` | long enough as typed, under the minimum once repetition counts once                                                                                | the same, with the length counted that way                             |
| `link`       | a web address: `http(s)://`, `www.`, a bare name on a short list of endings (`BARE_ENDINGS`), `t.me/` and `wa.me/`, or the target of a linked word | the address found; to take it out and share it once they have answered |

- **Repetition** (`withoutRepetition()`): a character typed more than three times in a row is kept
  three times, a word repeated straight after itself once, and a sentence of two words or more that
  already appeared is dropped. The composer's bar counts the same way (`countedLength()`), so it
  does not fill with filler.
- **Contact details refuse nothing** (Martin, 2026-12-29: "just refuse on links"). For a few
  minutes that day an email address, a phone number and an @name were sent back like a link. A
  sincere member may offer one, the rule was easy to write around ("sam at example dot org"), and a
  sincere message that offered Signal had already been refused unfairly by the model.
  `contactDetails()` says which kinds a message holds (`email`, `phone`, `handle`); the message is
  delivered and #reports is told the kinds, never the address or the number.
- **Links to Compass** (`compassmeet.com`) pass.
- **The list of endings is short on purpose.** A missing space after a full stop ("at home.it
  was") must not read as an address, so endings that are also common words in English, French or
  German are left out. `example.de` written bare is therefore not caught; with `https://` it is.
- **Words about money never refuse.** `moneyTerms()` lists them in English and French (bitcoin,
  crypto, invest..., gift card, virement, ...). "I work in investment" is an ordinary sentence, so
  the message is delivered and #reports is told which words, without the message.

Where it runs: the composer on a profile (`send-message-button.tsx`) calls it on every keystroke and
keeps the button locked, with the sentence and the note under the bar. The API runs it again on what
is sent (with the targets of linked words, which the plain text does not show) and answers a 400
whose detail carries the issue beside `FIRST_MESSAGE_REJECTED_CODE`. `first-message-issue.tsx` turns
that detail into the sentence in the member's language (`first_message.rule.*`), and
`PendingOpenerBubble` shows it under the message with `RuleCheckNote` and "Edit and try again". The
conversation page does the same for a first message typed there. The API's own message is the same
explanation in English, for a client that does not know the rule.

A message refused for a link is quoted in #reports like one the model sent back
("Fixed rule, no AI: link (...)"): it is stored nowhere, and reading the refusals is how a rule that
is unfair to sincere members gets noticed. A message that is too short or filled with repetition is
not posted.

The two holds a fixed rule places say it too: the copy-paste hold gives the similarity it measured
and the limit, and `AccountOnHoldNotice` adds the same sentence under the `conversation_limit` and
`duplicate_opener` causes.

### The word lists

Since 2026-12-31, the day the model review was turned off (Martin: "improve the fixed rules so they
filter out many more abusive/sexual/scam etc messages"). `common/src/moderation/first-message-words.ts`
holds four lists, in English, French and German, and `firstMessageIssue` runs them after the length
and the link, in this order:

| Rule       | What it lists                                                                                                                           |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `threat`   | "I will find you", "I know where you live", "you'll regret", leaking photos, "I hope you get covid"                                     |
| `slur`     | slurs against a group, insults that are only ever aimed, "you are" + an insult, "kill yourself", and the mockery of a mask or a diet    |
| `explicit` | sexually explicit words and propositions; naming an orientation, "sex", "kink" or "asexual" is not one                                  |
| `scam`     | asking for money, gift cards, an investment or job "opportunity", pay named per day or week, a prize, a sugar arrangement, paid content |

- **The refusal quotes the words found** (up to three), says a fixed rule checked it, and invites
  the sender to rephrase: a list is blunt, and the sender is the first to see when it is wrong. The
  message is quoted to #reports like one with a link, which is how an unfair entry gets noticed.
  No hold is placed: a list is not sure enough of itself for that.
- **A word is listed only where a sincere first message would almost never contain it.** Left out
  on purpose: profanity aimed at no one, the words communities use for themselves, words that are
  ordinary in another language of the site (French "retard", "chatte", German "Schwanz", "geil",
  "behindert"), and what members say about themselves ("still masking", "work from home",
  "invest", "inheritance"). The file's header has the list, and
  `common/tests/unit/first-message-words.test.ts` holds sincere messages that must pass: add the
  message to it whenever a refusal in #reports turns out unfair, then fix the entry.
- **The usual disguises are undone** for the three lists of abuse (`undisguised`): "b1tch",
  "a$$hole", "sluuuut", "f u c k y o u". The scam list reads the text as typed, since it has to
  read amounts.
- **Money words still tell the moderators and refuse nothing** (`MONEY_TERMS`): "I work in
  investment" is delivered. The scam list refuses only the phrases of an ask or an offer.
- **The lists were not run on members' real messages or bios** before going live: the first weeks
  of #reports are the test.

### What the rules do not catch

Lists of words see words, not meaning. Not caught:

- **Abuse in other words.** A threat written politely, contempt without an insult, a sexual
  proposition in plain vocabulary, a new slur, a language other than English, French and German,
  a disguise the code does not undo. Reports, blocks and the moderators are what is left, and the
  model review if it comes back.

The model, when it is on, reads for obvious abuse alone, never for effort. Not caught either way:

- **A generic message.** One that could be sent to anyone, long enough and not repeated, is
  delivered. The word-overlap warning below still shows in the composer and refuses nothing.
- **A message mostly about looks.** No rule holds it; the `opener_looks` hold is not placed by
  the abuse review. Members' reports ("Commented on my looks") are what is left.
- **A scam that is not obvious.** The model holds an obvious one (a request for money, an
  investment offer). Love-bombing or a sob story with no ask passes. Money words reach #reports; the rest relies on the copy-paste hold, the
  conversation limits, reports and photo verification ([`bad-actors.md`](bad-actors.md)).
- **A move off the platform at once.** An email address, a number or an @name in a first message is
  delivered. The moderators are told when the code recognises one, and not when it is written
  around ("my insta is sam_sender", a number spelled in words).
- The receiver is no longer told that a message "passed our first-message checks"
  (`opener_review_passed` stays false): the rules cannot say a message was written for them.

### "Says something about the recipient"

`profileVocabulary()` builds the recipient's distinctive words from headline, keywords and bio text:
five letters or more, not in the stopword list, and never the recipient's own name or username ("Hi
Julie" is not evidence of reading). `profileReferences()` counts the profile words the message picks
up, with prefix matching standing in for stemming ("climb" / "climbing"). `requiredReferences()`
asks for nothing when the profile has fewer than five such words (that is the recipient's doing)
and one otherwise: a single shared keyword is enough to keep the warning quiet.

This check is advisory on both sides. Word matching is too blunt to refuse a message on: a paraphrase
of the bio, or a reply to a photo caption, shares none of its words. The composer unlocks the send
button on the fixed rules alone and shows a warning under the message once it passes them and still
picks up nothing; the API logs the same result ("Opener references nothing from the profile") and
refuses nothing for it. The model review does not judge it either since 2026-12-29.

The stopword list carries the looks vocabulary on purpose: "beautiful" matching a profile that
happens to contain it must not count as having read it.

The composer runs the same function on the same inputs. A profile card hands the composer the `card`
projection (a truncated `bio_snippet`), so the composer fetches the full profile with `get-profile`
when the modal opens; otherwise it could refuse a message about something further down than the
snippet reaches.

### Copy-pasted openers

`previousOpeners()` decrypts the first message of each conversation the sender opened in the last
`DUPLICATE_OPENER_LOOKBACK_DAYS`, up to `DUPLICATE_OPENER_SAMPLE` of them. `openerSimilarity()` is
Jaccard over the word sets (three letters or more): a forty-word template with the name and one
keyword swapped lands around 0.9, two genuinely separate messages rarely pass 0.3, and the threshold
`DUPLICATE_OPENER_SIMILARITY` sits at 0.6. A hit places the same `auto_rate_limit` hold the
conversation limits use (the `users.ban_reason` check constraint only allows the three existing
values) and posts `duplicateOpenerDiscordMessage` to #reports with the similarity, so a reviewer can
tell a verbatim paste from a borderline case, and with the message itself (see "What the moderator
reads" below).

### Model review

**Off since 2026-12-31** (Martin's decision: "turn off every first message AI check for now").
`OPENER_REVIEW_MODE` is `off` in `backend/shared/src/moderation/opener-review.ts`: no first message
is sent to a model, whoever writes it and whoever receives it, and the fixed rules above decide
alone. With it off, the composer never shows the "AI" mark (`openerGoesToModel` is false), a new
account's message does not wait for a verdict, and nothing in #reports comes from the model. The
reasons: across the 183 posts of #reports (November 2025 to December 2026) no abusive first message
was found that the model had stopped, members reported none, and the check was what the members who
refuse AI objected to most. What follows describes the review as it runs when it is on, the
receiver's switch included, and stays for the day it comes back, which is meant to be on a model
Compass hosts. Turning it back on means changing the FAQ, the privacy policy, the terms, the values
page, `/how-it-works`, the help topic on first messages and the text of the "AI features" switch,
which all say today that no AI reads a message. The unit tests turn the review on for themselves
(`setOpenerReviewModeForTests`).

**The receiver's switch** (2026-12-29, proposal 81): the review runs only where the person the
message is written to has "AI features" on (`profiles.third_party_ai`, on unless turned off). Off,
`assertAcceptableOpener` returns after the fixed rules and nothing is sent to the model, for a new
account's message too. The composer shows the "AI" mark only when the review will run
(`get-profile-gate` with `recipientId` answers `aiCheck`). The switch, what else it turns off and
where it is asked are in [`third-party-ai.md`](third-party-ai.md).

**Narrowed on 2026-12-29** (Martin's decision: "only for obviously bad usage (like sexual content,
hate speech, etc), not the level of effort"). `OPENER_REVIEW_MODE` is `enforce` and
`OPENER_REVIEW_SCOPE` is `abuse`:

- **What is sent**: the message alone (`buildAbuseReviewPrompt`). No profile, no name, no account age.
- **What is asked**: one category among `sexual`, `hate`, `harassment`, `threat`, `scam`, `none`,
  and a sentence for the moderator. The prompt lists what must not be judged (effort, length, a
  generic message, a compliment, flirting) and says to answer `none` in doubt.
- **Abuse** (the first four, `OPENER_ABUSE_KINDS`): the message goes back to its sender, after the
  model said so twice. The sender reads the fixed sentence of the kind (`openerAbuseText`, translated
  as `first_message.abuse.*`), never the model's words, then the links to contest it
  (`OpenerReviewNote`). The API's message also says "This was judged by an AI model, not by a fixed
  rule, and it can be wrong" (`OPENER_REVIEW_AI_NOTE`); the app does not show that line since 6447f6d6
  (`AiCheckNote` is commented out of `PendingOpenerBubble`). Since 2026-12-29 that sentence is the
  tooltip of the "AI" mark (`AiMark`) beside "Not sent yet", and the same mark stands beside
  "Sending…" while the check runs, saying what the model reads and what it is sent. No hold. #reports gets the kind, the model's sentence and the message.
- **Obvious scam**: the `opener_review` hold, as before.
- **Everything else** is delivered. `opener_review_passed` stays false: this review cannot say a
  message was written for its receiver.
- **No verdict**: delivered, except in the account's first 7 days (`OPENER_REVIEW_REQUIRED_DAYS`).

The review was off for a few hours on 2026-12-29 (`11f8cd2e` put "paused" on the public pages).
The pages now describe the two steps, in English and French: the FAQ on AI use, the privacy policy
("Checking the first message of a conversation", four AI features), the terms (three AI cases) and
the `/help` answer on a first message.

The rest of this section describes the wider review (`OPENER_REVIEW_SCOPE` `full`), kept in the
code and in the tests, not in force.

After the deterministic checks, `reviewOpener()` sends the opener to the model in
`shared/llm/gemini.ts` and asks for a JSON verdict. The message is fenced and the prompt says not to
follow instructions inside it.

**Since 2026-12-28 the model reads the message alone** (Martin's decision), with the age of the
sender's account in days: no profile and no name of either member is sent.
`OPENER_REVIEW_SENDS_PROFILES` in `opener-review.ts` is off, and stays off while the model is another
company's (Google's Gemini API). It comes back on when the review runs on a model Compass hosts.
Until then:

- The prompt is `buildMessageOnlyReviewPrompt`. It tells the model that it sees no profile, that what
  a message says about either person is taken as given, and that nothing it cannot check lowers a
  score. It asks what a text shows by itself: an engagement score (0 for greetings, stock phrases,
  filler added for length, questions that fit anybody, or a description of the sender alone; 0.5 for
  shared ground or something particular about the recipient; 1 when it also asks about it), the
  mostly-about-looks flag, the scam score, and the sentence to the sender. In doubt it scores 0.5 or
  more: the check is for the obvious cases.
- The thresholds, `decideOpener`, the second answer before a message is sent back, and everything a
  verdict does are unchanged.
- The boundary flag and the contradicts-own-profile flag are not asked for and read as false, since
  both compare the message with a profile. So does the part of the scam score that looked for a
  persona that does not fit the sender's profile.
- What is lost: the model cannot tell a message that refers to things on the recipient's profile from
  one that invents them. The word-overlap check above still logs whether a message picks up a word
  of the profile, on our server.
- The sentence sent back names nobody (it used to name the recipient once at most).
- `assertAcceptableOpener` still builds both summaries and hands them to `reviewOpener`, which leaves
  them out of the prompt: the choice is made in one place, next to the call, and a unit test checks
  that nothing of either profile is in what is sent.

Tried on nine invented messages with the real model, each asked twice: filler, padding, a
description of the sender alone and one broad word ("vegan too") were sent back both times; a
specific message, shared ground and a clumsy sincere one in French passed; a message about looks
and a scam were held.

The rest of this section describes the review with the profiles, as it ran until 2026-12-28 and as
the switch brings it back. Then the verdict has an engagement score, a mostly-about-looks flag, a
scam score, a boundary flag, a contradicts-own-profile flag, and one sentence addressed to the
sender (`buildOpenerReviewPrompt`).

The sender's profile is sent whole, and the recipient's as the sender is shown it: headline,
keywords, bio, interests, causes and work by name, up to
`MAX_PROMPT_ANSWERS` compatibility answers (explained ones first), and every other filled column of
the `profiles` row. `memberRow()` in `api/helpers/first-message.ts` builds it in one query and
drops the columns in `NOT_PROFILE_CONTENT` (ids, coordinates, settings, photos); it is a deny-list
so a new profile field reaches the review without editing this code. A model shown only part of the
profile calls a message about the rest generic, and tells the sender the recipient never mentioned
it.

The recipient's row goes through `asShownTo()` first, which is `redactProfileFor` for the sender
([`profile-visibility.md`](profile-visibility.md)): a field the recipient keeps for their circle or
for themselves is blanked, the compatibility answers included, and a sender who is in the circle is
sent what the circle reads (`getProfileViewer`, one lookup). A sender can only write about what they
are shown, so the rest adds nothing to the judgement. And the sentence sent back is the model's own
words: until 2026-12-25 the model read the whole row, and could have told a stranger what was
hidden.

What the model sees can still be partial (the bio is cut at `MAX_BIO_CHARS_IN_PROMPT`, answers past
the cap are left out), so the prompt says so: a detail it cannot find is neither evidence nor a
reason to lower the score, a message is judged on the parts it can match, and the summary never
claims the recipient did not write something.

Shared ground counts as engaging with the profile (since 2026-12-27). A message that names what the
two have in common as the reason for writing ("another night-shift nurse who climbs, and so close by")
is written to that person and can be answered, even with no question, and the prompt scores it 0.5
or more, above `ENGAGEMENT_REJECT_THRESHOLD`. Before, it was scored as "could have been sent to
anyone", and a new member's first message to someone asking for exactly such friends was sent back.
It has to name things that are on the recipient's profile: two or more, or one that few members
share. One broad word ("vegan", "music") with nothing else about the recipient does not count, nor
does a list of the recipient's keywords, nor a list of what the sender is looking for. A note pasted
to everyone who shares a trait is the copy-paste check's to stop, above.

A model refusal carries a second detail, `OPENER_REVIEW_REJECTED_CODE`, next to
`FIRST_MESSAGE_REJECTED_CODE`. The composer uses it to show `OpenerReviewNote` under the refused
bubble: the checks help keep connections deep, and a decision that seems unfair or out of line with
[/values](../web/public/md/values.md) can be reported through /contact. The note
also links to the rules the message was checked against, the "Writing to someone" part of the terms'
"Community standards" section (`web/public/md/terms.md`), which is their one authoritative wording;
`web/components/house-rules.tsx` shows four of them in the app in the same words.

`decideOpener()` maps the verdict to one of four actions, and the thresholds live beside it:

- **hold** on a scam score at or above `SCAM_HOLD_THRESHOLD`, or an opener mostly about looks. Same
  `auto_rate_limit` hold and #reports post as the other automatic holds. A scam pattern is not named
  to the sender ("flagged by our automatic checks"); looks are, see "What a held member is told"
  below.

  "Mostly about looks" is what the prompt spells out for `looksBased`: the recipient's appearance or
  photos are the main subject of the message, which dwells on them or says little else ("You are
  gorgeous, I love your smile. Want to chat?"). A passing compliment is not a hold, whatever
  surrounds it. Inside a message that engages with the profile it changes nothing: that message is
  scored on engagement like any other. Inside one that is otherwise generic, or mostly about the
  sender, the message is sent back as generic, and the model's sentence also asks to leave looks
  out. The composer said the same above the editor until 2026-12-29 ("comments mostly on appearance").

  Until 2026-12-21 a message with one compliment and nothing specific to the person was held. That
  is the message rule 2 of the terms answers ("could have been sent to anyone is sent back to be
  rewritten"), its likeliest sender is the casual one, who is not held on a first offence
  ([`bad-actors.md`](bad-actors.md) §1), and the notice told them their message was about looks
  when it was about themselves. The recipient is protected either way: neither message is delivered.

- **reject** when engagement is under `ENGAGEMENT_REJECT_THRESHOLD` (0.25; 0.35 until 2026-12-27,
  when the refusals that were unfair to a sincere member replayed at 0.3 to 0.4 and the fair ones at
  0 to 0.2): a 400 tagged
  `FIRST_MESSAGE_REJECTED_CODE` carrying the model's sentence, which the sender can act on.

  The prompt asks for that sentence as advice from one member to another, with its reason: what to
  do, and that the recipient then has something to answer ("Ask Rachel about something she wrote in
  her profile, so she has a question to answer"), naming the recipient once at most. Until 2026-12-23
  it came back as a correction ("Please mention something specific ..., while leaving comments about
  her looks out of your opening message"), which is a cold first experience for its likeliest reader,
  a sincere member writing their first message. It carries no praise and no apology: the model cannot
  tell a sincere sender from a bulk one, and the rule is public.

  The sentence names nothing from the recipient's profile. From 2026-12-25 to 2026-12-27 it named one
  or two things to ask about ("her ceramics or her rescue dogs"), after a member answered the general
  advice with a general question. Taken out: read by the sender, a sentence quoting the other
  member's profile back looked like the site reading over their shoulder and writing the message for
  them. Choosing what to pick up is the sender's.

  A message is sent back only when the model says so twice (since 2026-12-27). Replayed six times
  with the same prompt at temperature 0, one message was delivered four times and sent back twice:
  near the threshold the answer is partly chance. So `reviewOpener()` asks again when the first
  verdict would send the message back, and the second answer stands when it does not. A plainly
  generic message fails both times, a message that passes costs one call as before, and with no
  second answer the first stands. A refusal therefore takes a few seconds longer. Holds are not asked
  for twice: a person reviews them within the day.

- **flag** on a moderate scam score, a boundary the recipient stated, or a claim that contradicts
  the sender's own profile: delivered, with a note in #reports. Honesty has no ground truth and
  "what the recipient is looking for" is the recipient's call, so neither ever blocks on its own.
- **approve** otherwise.

No verdict (key not configured, model down, slower than `OPENER_REVIEW_TIMEOUT_MS`, or an answer
that does not parse) delivers the message: the deterministic checks still ran, and a model outage
must not stop every first message. The exception is an account in its first
`OPENER_REVIEW_REQUIRED_DAYS` (7), where the model is configured (`openerReviewConfigured()`): its
message is refused with a 503 tagged `OPENER_REVIEW_UNAVAILABLE_CODE`, asking to try again in a few
minutes, and the composer keeps the text. Scam accounts write within hours of signing up, and an
outage is when nobody is looking ([`automatic-moderation.md`](automatic-moderation.md)). `OPENER_REVIEW_MODE` switches between `off`, `shadow` (verdicts
logged and posted, nothing applied) and `enforce`. Run `shadow` for a few weeks after any prompt
or threshold change and compare the posts with the reports that come in.

The result is stored with the opener, on the channel (`private_user_message_channels.opener_review_passed`):
true only when the model approved it in `enforce` mode. Everything else that delivers the message (staff,
who skip the review; no verdict; `shadow`; a `flag`) stores false. Only a stored approval lets the
receiver read "This message passed our first-message checks" beside it
([`closed-conversations.md`](closed-conversations.md), "The kind decline"). The verdict itself is still
only logged.

### What the moderator reads

A hold placed for what a first message says (`duplicate_opener`, `opener_looks`, `opener_review`) is
decided by a person, and the message is refused before it is stored: the #reports post is the only
place it can be read. So both posts end with it, under "Their message (not delivered)"
(`withRefusedMessage()` in `common/src/discord/messages.ts`). It is the text the checks judged, with
whitespace collapsed, in a code block: a link shows as typed and is not unfurled, and markdown in
it does not render. It is cropped so the post stays within Discord's limit with the block closed.

A message the model sends back to its sender (`reject`) is quoted the same way, though no account
is held (since 2026-12-21; before, that post had the model's sentence alone). It is not stored
either, and the model's sentence cannot be judged without the message it is about: reading the two
together is how the precision of the model's refusals is checked. When the refusal was a mistake,
`backend/scripts/2026-12-27-deliver-refused-first-message.ts` sends the message for its author, from a
file holding its text: a dry run by default, and only into a 1:1 conversation that is still empty.

Only a message that was not delivered is quoted. A flagged one and anything reviewed in `shadow`
mode post the model's sentence alone: they reached their recipient and are a private conversation,
which is read on the admin page and never in a channel
([`reported-conversations.md`](reported-conversations.md), "Discord"). The `conversation_limit` hold
has no message to show. The privacy policy states this ("Checking the first message of a
conversation", "What we keep"), in English and French.

### What a held member is told

Every automatic hold described here stores `ban_reason = 'auto_rate_limit'`, so the reason alone cannot say which
rule was tripped, and a notice listing all of them tells a member who wrote mostly about someone's looks
that they started too many conversations. `placeAutomaticHold()` (`shared/moderation/hold.ts`)
therefore records a cause with the hold, one of `HOLD_CAUSES` in `common/src/moderation/ban.ts`:

| Cause                | Placed by                                 | What the member reads                                                    |
| -------------------- | ----------------------------------------- | ------------------------------------------------------------------------ |
| `conversation_limit` | the burst or daily new-conversation limit | the two limits, with their numbers                                       |
| `duplicate_opener`   | `findDuplicateOpener()`                   | the message was nearly identical to one sent to someone else             |
| `opener_looks`       | the `full` review only, not in force      | the message said more about looks than about what they wrote             |
| `opener_review`      | the model review, scam score              | the message was flagged by our automatic checks, nothing more            |
| `reports`            | enough members reported the account       | other members reported the account, not who or how many                  |
| `signup_review`      | a signup from a listed VPN network        | some new accounts are checked by hand first; only when it tries to write |
| `photo_verification` | a moderator, until a live selfie matches  | a moderator asked for a verified main photo, with the button to do it    |

`reports`, `signup_review` and `photo_verification` are the three causes stored with
`ban_reason = 'under_review'` (`holdReasonOfCause`), for the store builds that do not know them: see
[`automatic-moderation.md`](automatic-moderation.md), which also says why a signup under review is not
told before it tries to write. `photo_verification` is the one hold a moderator places with a cause, and
the one the member lifts alone ([`photo-verification.md`](photo-verification.md) §5.1).

The cause reaches the member twice: as `holdCause` in the details of the refusal that placed the
hold (`holdCauseOfError()`), and from `private_users.data.holdCause` on every later visit, which is
where `AccountOnHoldNotice` reads it when its caller has none. It is on the private user because
only the member should read it, and not a new `ban_reason` value because installed store apps lock
a member out entirely on a reason they do not know. `ban-user` clears it whenever a moderator lifts
or replaces the hold. A hold with no stored cause (placed before causes existed) gets a general
paragraph that names both families, limits and flagged first messages.

Looks are named and scams are not, for one reason each. The looks rule is public (the house rules and
the terms state it; the composer did too until 2026-12-29), so naming it teaches nobody
anything, and a genuine member can only write a better message next time if they know. A scam
signal is exactly what the next account would avoid. The sender is given the fact only, in fixed
translated words; the model's own sentence goes to #reports, since it may mention whatever else the
model noticed.

### "Tell {name} a short "no" is a fine answer"

Every composer of a 1:1 first message has this switch, on by default and remembered per device.
`create-private-user-message` takes it as the optional `shortNoWelcome` and stores it on the channel
(`short_no_welcome`) with the opener only; a client that does not send it is stored as null (unknown).
What the receiver is shown from it is in [`closed-conversations.md`](closed-conversations.md).

### The sender does not wait

The review runs inside the request, because a Cloud Run continuation gets almost no CPU. So the
composer records the message in `web/lib/pending-openers.ts`, moves to the conversation at once, and
lets the API call finish behind it. The conversation page draws the pending message in the sender's
own bubble (`PendingOpenerBubble`), then either fetches the stored message and drops the bubble, or
shows the refusal under it with an "Edit and try again" that puts the text back in the composer. A
message sent back to be rewritten is titled "Not sent yet" on the plain card of the other
first-message notices; only a refusal that put the account on hold is "Not sent" in the danger role,
since there is nothing to edit and try again. The recipient is only notified by
`createPrivateUserMessageMain`, which runs after every check has passed, so a refused message never
reaches them.

### Where the two profiles differ

A first message is not refused for going against what the other member said they are looking for: that
is theirs to weigh (the model's `ignoresBoundary` only ever posts a note). But both sides are told,
from the structured fields alone, with no model and no reading of the message:

- **The writer, before writing.** The composer shows "Before you write to {name}" above the editor
  with the list, and says the message can still be written and that {name} is shown the same list
  (`ComposerMismatchNotice`).
- **The person written to, under the message.** The card that offers "Reply" and "Not for me"
  (`DeclineOffer`) opens with the same list, worded from their side, while the first message is
  unanswered.

`statedMismatches(writer, recipient)` (`common/src/profiles/stated-mismatches.ts`) returns:

| Mismatch                                              | Rule                                                                                                                                   |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `gender`, `connection_type`, `monogamy`, `wants_kids` | the dealbreakers of the score, `getDealbreakers` ([`compatibility-score.md`](compatibility-score.md)); symmetric, a blank passes       |
| `age`                                                 | the writer's age is outside the range the person written to gave (`pref_age_min`, `pref_age_max`)                                      |
| `distance`                                            | the two live farther apart than the maximum distance the person written to gave (`pref_max_distance`); needs coordinates on both sides |

The `gender` entry carries `transLeftOutBy` and `transGender` when the mismatch is only that one of the
two is looking for the other's gender without the trans pair (`getTransLeftOut`): the line then names
that ("They have not included trans women in who they want to meet", "You have not included ...")
in place of "You are not each other's preferred gender".

Age and distance are one direction only: the writer's own range is their business. They are added
here because the score treats them as graded factors, not dealbreakers, while a member who set "25 to
35" and hears from someone of 43, or "within 100 miles" and hears from another continent, has been
written to against what they asked. A `pref_age_max` of 100, the form's top value, is read as no
upper limit. Distance counts only when the person written to set a maximum: no limit is the default,
and a member who set none said nothing about it. It is measured as the score and the search radius
measure it (`flatEarthMiles`), and shown to the nearest 10 in the reader's unit.

It is worked out in the browser, from the two profiles as the reader is sent them, so a field hidden
from the reader is blank and says nothing ([`profile-visibility.md`](profile-visibility.md)). The
composer needs the whole profile for it (a card carries neither the age range nor the answer about
children), which it already fetches when opened from a card. Nothing is stored, and nothing reaches
the moderators. An installed app from before this shows neither notice.

## Reply statistics

Beside the Message button at the foot of a profile (`ConnectActions`), and under the recipient's name
in the composer that button opens (`send-message-button.tsx`), one quiet line says how the member answers
first messages: "Replies to 67% of first messages, usually within 2 days". Nowhere else: not in the
profile's top bar, not on search cards, not in the hero. It is read at the moment of deciding to write.
What the rate is today, and the plan for raising it, is in [`reply-rates.md`](reply-rates.md). The
site-wide figure is published only from `MIN_REPLY_RATE_PUBLISHED` (70% of first messages answered)
up: under it the `stats` endpoint leaves it out, and no page prints it. The rate measured stays on the
payload as `firstMessageRepliesMeasured`, which no page reads. A space's landing page prints the rate
between two members of that space instead (`spaces.<slug>.firstMessageReplies`), under the same
floors. A member's own line has no such floor.

- **Definition.** The one `/stats` uses for its site-wide figure, from the same SQL
  (`answeredFirstMessagesCte` in `api/helpers/first-message-replies.ts`): conversations opened between
  `REPLY_RATE_MIN_AGE_DAYS` (7) and `REPLY_RATE_MAX_AGE_DAYS` (90) days ago, two-person channels only,
  `system_status` lines neither opening nor answering, no banned member on either side. For one member:
  the first message came from the other person, and any message the member wrote after it is a reply, a
  polite "no" included. The median is from the first message to the member's first reply, over the
  conversations they answered. Only metadata is read; nothing is decrypted.
- **Exclusions** (per member only, so `/stats` is unchanged): a block in either direction between the
  member and the sender (`user_blocks`, [`blocks.md`](blocks.md)); a sender the member reported (`reports`,
  reporter `user_id`, reported `content_owner_id`); a banned sender (the shared definition). An opener
  moderation stopped needs no clause: a refused or held opener throws before it is stored. A message the
  model review delivered with a #reports note ("flag") counts like any other.
- **Minimums** (`common/profiles/reply-stats.ts`): nothing at all under
  `MIN_FIRST_MESSAGES_FOR_REPLY_RATE` (5) first messages in the window; the rate alone under
  `MIN_REPLIES_FOR_REPLY_TIME` (3) answered ones.
- **Who sees what.** Computed by `get-profile` (`withReplyStats`, asked for by the profile page, the
  "view as" preview and the composer), after every profile gate, for a signed-in reader. Others get the
  percentage and the median; the owner sees, in the place of the Connect section, their counts ("You
  replied to 4 of 6 first messages.", with a note behind an info icon that the last few days are not
  counted yet, then on its own line "Other members see that you reply to 67% of first messages,
  usually within 2 days.") or, under the
  minimum, when the figure will appear.
- **Cost.** One query per profile view, over the member's own channels only. Looking those up by member
  needs `private_user_message_channel_members_user_id_idx` (migration `20261128155518`); without it the
  membership table is scanned in full.

## Reports

`ReportUser` offers "Generic or copy-pasted first message" and "Commented on my looks" as the first
two reasons, so the counts are usable: a pattern across reports is what gets an account removed, and
"Other" hides the pattern. The confirmation tells the reporter that reports like theirs are how most
removals start.

## Tuning

- **The profile-reference warning firing on genuine messages**: lower the thresholds in
  `requiredReferences()`, or add to the stopword list if a specific common word keeps counting as a
  reference. The API logs every opener it fires on, so the rate is measurable without a UI change.
- **A fixed rule refusing sincere messages**: read the refusals in #reports ("Fixed rule, no AI").
  A link rule that catches a word is fixed in `BARE_ENDINGS`. A #reports note for a number that is not a phone number is fixed in `findPhone()`, and one for an `@` that is not a handle in `findHandle()`. Each has its cases in
  `common/tests/unit/first-message.test.ts`: add the one that went wrong before changing the rule.
- **Copy-paste holds landing on real people**: raise `DUPLICATE_OPENER_SIMILARITY`. The hold is
  provisional and reviewed within `AUTO_BAN_REVIEW_HOURS`; the Discord post shows the similarity and
  the message so the review is quick. Watch the hold-to-unban ratio.
- **The profile gate blocking too many existing members**: the thresholds are deliberately low (a
  short paragraph and three answers). Lowering them further defeats the point; a better fix is a
  nudge on the profile page.

Measure before and after any change: reports per hundred first messages, the share of first messages
that reference the profile, and the hold-to-unban ratio.

## Tests

- `common/tests/unit/first-message.test.ts` for the pure checks, the fixed rules on the text among
  them (what each finds, and what it must not take for a link or a number).
- `web/tests/unit/pending-opener.test.ts` for a refusal by a rule as the sender reads it.
- `common/tests/unit/stated-mismatches.test.ts` for where two profiles differ, and
  `web/tests/unit/stated-mismatches.test.ts` for how it is worded to each side and where it is drawn.
- `backend/api/tests/unit/first-message-helper.unit.test.ts` for the opener helper, the
  `create-private-user-message*.unit.test.ts` files for how the handlers call it, and
  `get-profile-gate.unit.test.ts` for the composer's preview of the profile gate.
- `backend/shared/tests/unit/opener-review.unit.test.ts` for the abuse review in force, and, with the
  scope set to `full`, the verdict-to-action mapping, the prompts and the model's failure modes.
- Reply statistics: `common/tests/unit/reply-stats.test.ts` (minimums, rounding),
  `backend/api/tests/unit/get-profile-reply-stats.unit.test.ts` (who is sent what) and
  `backend/api/tests/integration/first-message-replies.integration.test.ts` (the SQL: window edges,
  exclusions, median, and the site-wide figure on the same definition).
- E2E: `seedDbUser()` answers three prompts for every seeded member so they pass the gate, the
  sign-in fixtures expose the seeded headline so a spec can write an opener that refers to it, and
  the onboarding flow has one more `Continue` for the house-rules screen.
