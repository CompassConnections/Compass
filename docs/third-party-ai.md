# Third-party AI: the member's switch

One switch, "AI features", says whether Compass may use AI models run by a third party for a member.
It is on unless the member turns it off. Built on 2026-12-29 after proposal 81 ("Remove AI or Add
Opt-Out Option For First Messages"), which came from the Covid-conscious space: several members
there refuse any use of AI on what they write, and one of them would not sign up while the check of
first messages was compulsory. Martin's decisions: opt out, not removal; one switch for all AI; the
check of a first message follows the receiver's choice.

**Since 2026-12-31 no first message is read by a model at all** (`OPENER_REVIEW_MODE` is `off`,
[`first-messages.md`](first-messages.md), "Model review"). The switch therefore covers auto-fill,
the duplicate check of a new option and the help assistant, and everything this page says about
first messages (the first row of the table, "What a sender sees", "A new account's first message")
describes what the switch does when that review is turned back on. The text beside the switch and
the public pages say what is true today: off, nothing the member writes or gives their profile is
sent to an AI.

Stored as `profiles.third_party_ai` (`boolean not null default true`, migration
`20261229190836_third_party_ai.sql`). Only the owner reads it (`OWNER_ONLY_COLUMNS`,
`common/src/profiles/visibility.ts`).

## What the switch turns off

| Feature                                          | With the switch off                                                                | Where                                                                             |
| ------------------------------------------------ | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Model review of a first message written to them  | Not run: the fixed rules alone check the message, and nothing is sent to the model | `assertAcceptableOpener` in `backend/api/src/helpers/first-message.ts`            |
| Auto-fill (text, link, voice)                    | The signup step is skipped and the section is not drawn in the profile form        | `FormSlice off` in `optional-profile-form.tsx`, `formSteps` in `pages/signup.tsx` |
| Duplicate check of a new interest, cause or work | The names that look alike are offered, without the model                           | `check-option-name.ts` (`noAi` from the form, or the stored choice)               |
| The help assistant's question box                | Not drawn on /help, /faq and /contact                                              | `ask-box.tsx`                                                                     |

Not covered, on purpose:

- **A first message the member writes to someone who has the switch on.** The check exists for the
  person receiving, so it follows their choice, not the sender's. The sender is told before sending
  (see below) and can decide not to write. Proposal 81 asked for the consent of both; Martin chose
  the receiver's alone.
- **A draft profile prepared from a public page** before its author has an account
  ([`prebuilt-profiles.md`](prebuilt-profiles.md)): there is no member yet to have a switch.
- **The server-side endpoints of auto-fill and of the assistant.** They are hidden in the app, not
  refused by the API: the switch keeps a member from sending something by accident, and a member
  who calls the API by hand is sending their own text on purpose.

## Where it is asked

- **Signup**, in the step that asks who can see the profile (`ThirdPartyAiField`, in
  `web/components/third-party-ai-setting.tsx`). That step now comes before auto-fill
  (`PROFILE_FORM_STEPS`), so a member who says no is never shown it.
- **Settings, under Privacy** (`ConnectionPreferencesSettings`), saved at once through
  `update-profile`.
- Not in the profile form on `/profile`: it is a setting, not something a visitor reads.

The words are in one place (`useThirdPartyAiText`). They present AI as what it does for the member
(fewer abusive and scam messages, a profile filled from a text, a link or their voice) and as what it
is today, models of third parties (Google's Gemini, and OpenAI for dictation). They do not mention a
model we would host ourselves: the switch describes what it does now. They must agree with the FAQ
("Where does Compass use AI?"), the privacy policy ("Turning the AI features off") and the terms, in
English and French.

## What a sender sees

The composer asks `get-profile-gate` with the `recipientId` when it opens, and the answer carries
`aiCheck`: the review is configured and the receiver has the switch on (`openerGoesToModel`, which
must agree with `assertAcceptableOpener`). Staff get `false`: they skip the first-message rules.

- `aiCheck` true: the "AI" mark (`AiMark`) stands beside the title of the first-message window. Its
  tooltip says the person has AI features on, what is sent (the text alone), what the model looks
  for, and that it is the first message only. The same mark stands beside "Sending" while the
  message is checked (`PendingOpener.aiCheck`).
- `aiCheck` false: no mark, in either place.

The window is the same from a profile's Message button and from the inbox's "New message": once one
member never written to is picked there, the picker hands over to that window (`windowOnly` of
`SendMessageButton`) instead of opening an empty conversation. A group, or a member already written
to, opens the conversation as before, and neither is a first message under these rules.

A sender therefore learns the receiver's choice for the message they are about to write, and only
there. That is accepted: it is what makes the mark true.

A first message typed on the conversation page (a conversation created from the inbox's "New
message") shows no mark before sending. It is checked the same way on the server.

## A new account's first message

During an account's first `OPENER_REVIEW_REQUIRED_DAYS` a first message waits for the model, and is
refused with a 503 when the model does not answer ([`automatic-moderation.md`](automatic-moderation.md)).
Not when the receiver has the switch off: there is no check for the message to wait for, and it is
delivered on the fixed rules.

## Telling the members who asked

`backend/scripts/2026-12-29-notify-space-ai-check-opt-out.ts` writes one in-app notification to the
members of a space (the Covid-conscious space unless `SPACE` says otherwise), which opens
`/settings#settings-privacy`. A dry run unless `APPLY=1`, `ONLY=username` to try it on oneself, and
safe to run twice (fixed ids). Its text says both changes: no message is read by an AI any more,
and the switch turns off the AI features that are left. Run it once the migration is applied and the API and the web are
deployed: before that there is no switch to send anyone to.

## Tests

- `backend/api/tests/unit/first-message-helper.unit.test.ts`: the model is not asked when the
  receiver has the switch off.
- `backend/api/tests/unit/get-profile-gate.unit.test.ts`: `aiCheck` with and without a recipient.
