import {type JSONContent} from '@tiptap/core'
import {getProfileViewer} from 'api/helpers/profile-visibility'
import {APIError, APIErrors} from 'common/api/utils'
import {sendDiscordMessage} from 'common/discord/core'
import {duplicateOpenerDiscordMessage, openerReviewDiscordMessage} from 'common/discord/messages'
import {AUTO_BAN_REVIEW_HOURS, AUTO_BAN_UNDER_REVIEW_CODE, HoldCause} from 'common/moderation/ban'
import {
  contactDetails,
  DUPLICATE_OPENER_LOOKBACK_DAYS,
  DUPLICATE_OPENER_SAMPLE,
  DUPLICATE_OPENER_SIMILARITY,
  findDuplicateOpener,
  FIRST_MESSAGE_REJECTED_CODE,
  FIRST_MESSAGE_RULE_NOTE,
  firstMessageIssue,
  firstMessageIssueText,
  moneyTerms,
  OPENER_REVIEW_AI_NOTE,
  OPENER_REVIEW_REJECTED_CODE,
  OPENER_REVIEW_UNAVAILABLE_CODE,
  profileVocabulary,
  referencesProfile,
} from 'common/moderation/first-message'
import {canViewerSeeField, ProfileViewer, redactProfileFor} from 'common/profiles/visibility'
import {User} from 'common/user'
import {richTextToString} from 'common/util/parse'
import {omit} from 'lodash'
import {placeAutomaticHold} from 'shared/moderation/hold'
import {
  decideOpener,
  OPENER_REVIEW_REQUIRED_DAYS,
  openerReviewConfigured,
  openerReviewMode,
  openerReviewScope,
  ProfileSummary,
  PromptAnswer,
  reviewOpener,
} from 'shared/moderation/opener-review'
import {log} from 'shared/monitoring/log'
import {SupabaseDirectClient} from 'shared/supabase/init'
import {getDecryptedMessage} from 'shared/supabase/messages'

/**
 * Whether this would be the first message in the channel. Who wrote it does not matter: in a 1:1
 * channel whoever writes first is opening the conversation, and the rules are about openers.
 */
export async function isOpener(pg: SupabaseDirectClient, channelId: number): Promise<boolean> {
  const {count} = await pg.one<{count: string}>(
    `select count(*) as count from private_user_messages where channel_id = $1`,
    [channelId],
  )
  return Number(count) === 0
}

/**
 * The plain text of the first message in each conversation this member opened recently, newest
 * first. Only messages the member wrote themselves count — a conversation someone else opened with
 * them says nothing about how they open.
 */
export async function previousOpeners(pg: SupabaseDirectClient, userId: string): Promise<string[]> {
  const rows = await pg.manyOrNone<{
    user_id: string
    ciphertext: string
    iv: string
    tag: string
    created_time: Date
  }>(
    `select distinct on (m.channel_id) m.user_id, m.ciphertext, m.iv, m.tag, m.created_time
     from private_user_messages m
     where m.channel_id in (select channel_id
                            from private_user_message_channel_members
                            where user_id = $1
                              and role = 'creator')
       and m.created_time > now() - $2 * interval '1 day'
     order by m.channel_id, m.created_time asc`,
    [userId, DUPLICATE_OPENER_LOOKBACK_DAYS],
  )
  return rows
    .filter((r) => r.user_id === userId)
    .sort((a, b) => new Date(b.created_time).getTime() - new Date(a.created_time).getTime())
    .slice(0, DUPLICATE_OPENER_SAMPLE)
    .map((r) => {
      try {
        return richTextToString(getDecryptedMessage(r))
      } catch (e) {
        log.error('Could not decrypt an earlier opener', {userId, error: String(e)})
        return ''
      }
    })
    .filter(Boolean)
}

type MemberRow = {
  name: string
  username: string
  created_time: Date
  headline: string | null
  keywords: string[] | null
  bio_text: string | null
  bio: JSONContent | null
  interests: string[] | null
  causes: string[] | null
  work: string[] | null
  prompt_answers: PromptAnswer[] | null
  /** The rest of the profile row, minus the columns in `NOT_PROFILE_CONTENT`. */
  details: Record<string, unknown> | null
  /** Who reads the profile, and the fields that differ (docs/profile-visibility.md). */
  visibility: string | null
  field_visibility: unknown
  /** The receiver's switch: false when they turned the AI check of their first messages off. */
  third_party_ai: boolean | null
}

/**
 * Profile columns that are not something the member wrote about themselves: ids, coordinates,
 * search indexes, settings and consents, timestamps, photos. Everything else on the row goes to the
 * review, which sends it to the model only in the `full` scope with `OPENER_REVIEW_SENDS_PROFILES`
 * on. A deny-list on purpose, so a new profile field reaches the review without anyone having to
 * remember this file. `birth_date` is left out because `age` says the same with less.
 */
const NOT_PROFILE_CONTENT = [
  'id',
  'user_id',
  'bio',
  'bio_text',
  'bio_length',
  'bio_tsv',
  'search_text',
  'search_tsv',
  'headline',
  'keywords',
  'birth_date',
  'created_time',
  'last_modification_time',
  'city_latitude',
  'city_longitude',
  'geodb_city_id',
  'raised_in_lat',
  'raised_in_lon',
  'raised_in_geodb_city_id',
  'photo_urls',
  'pinned_url',
  'referred_by_user_id',
  'referred_by_username',
  'visibility',
  'feed_visibility',
  'disabled',
  'looking_for_matches',
  'allow_direct_messaging',
  'allow_interest_indicating',
  'comments_enabled',
  'social_media_consent',
  'spotlight_consent',
  'donor_badge_hidden',
  'third_party_ai',
]

/** Most prompt answers handed to the review per member, the explained and most important first. */
const MAX_PROMPT_ANSWERS = 30

/**
 * A member with everything on their profile a first message can be judged against: the profile
 * row, their interests, causes and work by name, and their compatibility answers as text.
 * One round trip — it runs on every first message, inside the request.
 */
async function memberRow(pg: SupabaseDirectClient, userId: string): Promise<MemberRow | null> {
  return pg.oneOrNone<MemberRow>(
    `select u.name,
            u.username,
            u.created_time,
            p.headline,
            p.keywords,
            p.bio_text,
            p.bio,
            p.visibility,
            p.field_visibility,
            p.third_party_ai,
            to_jsonb(p) - $2::text[] as details,
            (select array_agg(o.name order by o.name)
             from profile_interests po
                      join interests o on o.id = po.option_id
             where po.profile_id = p.id) as interests,
            (select array_agg(o.name order by o.name)
             from profile_causes po
                      join causes o on o.id = po.option_id
             where po.profile_id = p.id) as causes,
            (select array_agg(o.name order by o.name)
             from profile_work po
                      join work o on o.id = po.option_id
             where po.profile_id = p.id) as work,
            (select jsonb_agg(a.answer)
             from (select jsonb_build_object(
                                  'question', cp.question,
                                  -- options are stored label -> index; the answer is the index
                                  'answer', (select key
                                             from jsonb_each(cp.multiple_choice_options)
                                             where value::int = ca.multiple_choice
                                             limit 1),
                                  'explanation', ca.explanation
                          ) as answer
                   from compatibility_answers ca
                            join compatibility_prompts cp on cp.id = ca.question_id
                   where ca.creator_id = u.id
                   order by (ca.explanation is null or ca.explanation = ''), ca.importance desc
                   limit $3) a) as prompt_answers
     from users u
              left join profiles p on p.user_id = u.id
     where u.id = $1`,
    [userId, NOT_PROFILE_CONTENT, MAX_PROMPT_ANSWERS],
  )
}

// `bio_text` is the trigger-maintained plain text of the bio; the rich-text document is the
// fallback for a profile the trigger has not rebuilt yet.
const bioTextOf = (row: MemberRow) => row.bio_text ?? (row.bio ? richTextToString(row.bio) : null)

const summaryOf = (row: MemberRow): ProfileSummary => ({
  name: row.name,
  headline: row.headline,
  keywords: row.keywords,
  bioText: bioTextOf(row),
  interests: row.interests,
  causes: row.causes,
  work: row.work,
  promptAnswers: row.prompt_answers,
  details: row.details,
})

/**
 * The recipient as the sender reads them on the profile page: every field the recipient keeps for
 * their circle or for themselves is blanked, by the redaction the profile endpoints use
 * (docs/profile-visibility.md). The model is sent this at most, and none of it since
 * 2026-12-28. A sender can only write
 * about what they are shown, so the rest adds nothing to the judgement, and the sentence sent back
 * is the model's own words: read from the whole row, it could tell a stranger what is hidden.
 */
function asShownTo(recipient: MemberRow, viewer: ProfileViewer): MemberRow {
  const {headline, keywords, bio, bio_text, interests, causes, work, ...details} = redactProfileFor(
    {
      ...recipient.details,
      visibility: recipient.visibility,
      field_visibility: recipient.field_visibility,
      headline: recipient.headline,
      keywords: recipient.keywords,
      bio: recipient.bio,
      bio_text: recipient.bio_text,
      interests: recipient.interests,
      causes: recipient.causes,
      work: recipient.work,
    },
    viewer,
  )
  return {
    ...recipient,
    headline,
    keywords,
    bio,
    bio_text,
    interests,
    causes,
    work,
    prompt_answers: canViewerSeeField(recipient, 'answers', viewer)
      ? recipient.prompt_answers
      : null,
    // The two the redaction keeps or adds say how the profile is shared, not what is on it.
    details: omit(details, ['visibility', 'shares_more']),
  }
}

const DAY_MS = 24 * 60 * 60 * 1000

/** Where every linked word of a rich-text message points: the plain text shows the word alone. */
function linkTargets(node: JSONContent | undefined, found: string[] = []): string[] {
  if (!node) return found
  for (const mark of node.marks ?? []) {
    if (mark.type === 'link' && typeof mark.attrs?.href === 'string') found.push(mark.attrs.href)
  }
  for (const child of node.content ?? []) linkTargets(child, found)
  return found
}

/**
 * Refuses a first message that breaks a fixed rule (too short, filled with repetition, holding a
 * link: `firstMessageIssue`), or that is a copy of one the sender already opened
 * another conversation with. Each of these refusals gives its exact reason and says it was
 * checked by the code, not by an AI (`FIRST_MESSAGE_RULE_NOTE`). Words about money and contact
 * details (an email address, a phone number, an @name) refuse nothing and are told to the moderators.
 *
 * The model review comes after them. Since 2026-12-29 it judges obvious abuse alone
 * (`OPENER_REVIEW_SCOPE`): a message it reads as sexually explicit, hateful, harassing or
 * threatening goes back to its sender with a fixed sentence and the line saying an AI judged it
 * (`OPENER_REVIEW_AI_NOTE`), and an obvious scam holds the account. Effort is not judged: a generic
 * message and one about looks are delivered. The rest of this comment describes the wider review
 * (`full`), kept for later: a model reading the message finds it generic,
 * mostly about looks or a scam (the message alone since 2026-12-28, next to both profiles before:
 * `OPENER_REVIEW_SENDS_PROFILES`). Whether it picks up a word from the recipient's profile is checked too,
 * but only logged: the composer shows the same result as a warning.
 *
 * The length and the model's "generic" case are the sender's to fix, so they come back as 400s
 * with the explanation the composer shows. A copy-pasted opener and a scam are the bulk-messaging
 * pattern itself: they put the account on the same provisional hold the new-conversation limit uses
 * and post to #reports, since there is nothing left for the sender to fix. So does an opener that
 * has the recipient's looks as its main subject (a passing compliment in a generic message is the
 * "generic" case). Each hold records its cause (`placeAutomaticHold`), which is what the sender is then told.
 *
 * Everything here runs before the message is stored, so the recipient is never told about a message
 * that does not get through. The composer shows the sender their message immediately meanwhile —
 * see `web/lib/pending-openers.ts`.
 */
export async function assertAcceptableOpener(
  pg: SupabaseDirectClient,
  sender: User,
  recipientId: string,
  content: JSONContent,
) {
  const text = richTextToString(content).replace(/\s+/g, ' ').trim()
  const issue = firstMessageIssue(text, linkTargets(content))
  const refuse = (found: NonNullable<typeof issue>) =>
    // The issue rides in the detail so the composer can word it in the member's language; the
    // message is the same explanation in English, for a client that does not know the rule.
    APIErrors.badRequest(`${firstMessageIssueText(found)} ${FIRST_MESSAGE_RULE_NOTE}`, {
      context: FIRST_MESSAGE_REJECTED_CODE,
      ...found,
    })
  // Length first, before anything is looked up: the composer never lets it get this far.
  if (issue && (issue.rule === 'too_short' || issue.rule === 'repetition')) throw refuse(issue)

  const recipient = await memberRow(pg, recipientId)
  if (!recipient) throw APIErrors.notFound('The person you are writing to was not found')

  if (issue) {
    log.info('Opener refused by a fixed rule', {senderId: sender.id, rule: issue.rule})
    // Quoted to the moderators like a message the model sent back: it is stored nowhere, and
    // reading the refusals is how a rule that is unfair to sincere members gets noticed.
    try {
      await sendDiscordMessage(
        openerReviewDiscordMessage(sender, recipient, {
          action: 'reject',
          reason: `Fixed rule, no AI: ${issue.rule} (${issue.found})`,
          shadow: false,
          text,
        }),
        'reports',
      )
    } catch (e) {
      console.error('Failed to send first-message rule discord report', e)
    }
    throw refuse(issue)
  }

  const vocabulary = profileVocabulary({
    name: recipient.name,
    username: recipient.username,
    headline: recipient.headline,
    keywords: recipient.keywords,
    bioText: bioTextOf(recipient),
  })
  // Advisory only. Word matching is too blunt to refuse on — a paraphrase of the bio shares none
  // of its words — so the composer warns and nothing is refused for it. Logged so the share of
  // openers that pick up nothing stays measurable (docs/first-messages.md).
  const anchored = referencesProfile(text, vocabulary)
  if (!anchored) {
    log.info('Opener references nothing from the profile', {
      senderId: sender.id,
      recipientId,
      vocabulary: vocabulary.length,
    })
  }

  const previous = await previousOpeners(pg, sender.id)
  const duplicate = findDuplicateOpener(text, previous)
  if (duplicate) {
    await placeAutomaticHold(pg, sender.id, 'duplicate_opener')
    try {
      await sendDiscordMessage(
        duplicateOpenerDiscordMessage(sender, recipient, {
          similarity: duplicate.similarity,
          earlierOpeners: previous.length,
          text,
        }),
        'reports',
      )
    } catch (e) {
      console.error('Failed to send duplicate-opener discord report', e)
    }
    // Same code as the conversation limit, so the client shows the "on hold, being reviewed"
    // explanation rather than a bare refusal; most people who trip either are genuine.
    const pct = (n: number) => Math.round(n * 100)
    throw APIErrors.forbidden(
      `This first message is ${pct(duplicate.similarity)}% the same as one you already sent to someone else, measured on the words the two share (the limit is ${pct(DUPLICATE_OPENER_SIMILARITY)}%), so your account is temporarily on hold. ${FIRST_MESSAGE_RULE_NOTE} We do this automatically to protect our members from bulk messaging. Our team reviews every case within ${AUTO_BAN_REVIEW_HOURS} hours and restores accounts that look genuine. Nothing you've written is lost.`,
      {
        context: AUTO_BAN_UNDER_REVIEW_CODE,
        holdCause: 'duplicate_opener' satisfies HoldCause,
        resolution: 'Contact us at /contact if you want to tell us about your account.',
      },
    )
  }

  // Delivered, and the moderators are told which money words and which kinds of contact details:
  // the message itself stays private, and so do the address and the number.
  const money = moneyTerms(text)
  const contact = contactDetails(text)
  if (money.length || contact.length) {
    log.info('Opener noted for the moderators', {senderId: sender.id, terms: money, contact})
    const noted = [
      money.length ? `words about money (${money.join(', ')})` : '',
      contact.length ? `contact details (${contact.join(', ')})` : '',
    ].filter(Boolean)
    try {
      await sendDiscordMessage(
        openerReviewDiscordMessage(sender, recipient, {
          action: 'flag',
          reason: `Fixed rule, no AI: ${noted.join(' and ')}`,
          shadow: false,
        }),
        'reports',
      )
    } catch (e) {
      console.error('Failed to send first-message note discord report', e)
    }
  }

  // The receiver's switch (docs/first-messages.md): a member who turned the AI check off receives
  // first messages the fixed rules above have checked, and nothing of them goes to the model. That
  // holds for a new account's message too: there is no check for it to wait for.
  if (recipient.third_party_ai === false) {
    log.info('Opener not sent to the model: the receiver turned the AI check off', {
      senderId: sender.id,
      recipientId,
    })
    return {reviewPassed: false}
  }

  const shown = asShownTo(recipient, await getProfileViewer(sender.id, recipientId))
  return {reviewPassed: await reviewWithModel(pg, sender, shown, text)}
}

/**
 * Whether a first message written to this member will be read by the model after the fixed rules:
 * the review is on and has its key, and the receiver has not turned the check off. What the
 * composer shows before a word is written (`get-profile-gate`), so it must agree with
 * `assertAcceptableOpener` above.
 */
export async function openerGoesToModel(
  pg: SupabaseDirectClient,
  recipientId: string,
): Promise<boolean> {
  if (!openerReviewConfigured()) return false
  const row = await pg.oneOrNone<{third_party_ai: boolean | null}>(
    `select p.third_party_ai from profiles p where p.user_id = $1`,
    [recipientId],
  )
  return row?.third_party_ai !== false
}

/**
 * The model's read of the message — `shared/moderation/opener-review.ts`. Both summaries are
 * built and handed over here whatever `OPENER_REVIEW_SENDS_PROFILES` says; `reviewOpener` leaves
 * them out of what it sends while the switch is off, and in the `abuse` scope the account age too.
 * No verdict (model off, unreachable, slow, or unparseable) means the message goes through: the
 * deterministic checks above still ran, and an outage must not stop every first message. Except
 * from an account in its first `OPENER_REVIEW_REQUIRED_DAYS`, where the model is configured: that
 * message is refused with a 503 asking to try again, and nothing is stored
 * (docs/automatic-moderation.md).
 *
 * Answers whether the `full` review approved the message with its verdict applied ('enforce'): only
 * then may the receiver be told it passed our checks (docs/closed-conversations.md). The `abuse`
 * review, no verdict, shadow mode and a 'flag' all deliver the message and answer false.
 */
async function reviewWithModel(
  pg: SupabaseDirectClient,
  sender: User,
  recipient: MemberRow,
  text: string,
): Promise<boolean> {
  if (openerReviewMode() === 'off') return false
  const senderRow = await memberRow(pg, sender.id)
  if (!senderRow) return false
  const accountAgeDays = Math.max(
    0,
    Math.floor((Date.now() - new Date(senderRow.created_time).getTime()) / DAY_MS),
  )
  const verdict = await reviewOpener({
    opener: text,
    sender: {...summaryOf(senderRow), accountAgeDays},
    recipient: summaryOf(recipient),
  })
  if (!verdict) {
    // An outage, not a deployment without the model: a new account's message waits for the check.
    if (
      openerReviewMode() === 'enforce' &&
      openerReviewConfigured() &&
      accountAgeDays < OPENER_REVIEW_REQUIRED_DAYS
    ) {
      log.warn('Opener refused: no review available for a new account', {
        senderId: sender.id,
        accountAgeDays,
      })
      throw APIErrors.serviceUnavailable(
        `We could not check your first message just now, so it has not been sent. During an account's first ${OPENER_REVIEW_REQUIRED_DAYS} days, a first message is delivered once our automatic check has read it. Try again in a few minutes.`,
        {context: OPENER_REVIEW_UNAVAILABLE_CODE},
      )
    }
    return false
  }

  const decision = decideOpener(verdict)
  log.info('Opener review', {
    senderId: sender.id,
    action: decision.action,
    mode: openerReviewMode(),
    verdict,
  })
  // Only the `full` review can say a message was written for its receiver, which is what the
  // receiver is told on a stored approval. The `abuse` review says nothing of the kind.
  if (decision.action === 'approve') {
    return openerReviewMode() === 'enforce' && openerReviewScope() === 'full'
  }

  const shadow = openerReviewMode() === 'shadow'
  const holdCause: HoldCause = decision.holdCause ?? 'opener_review'
  const held = !shadow && decision.action === 'hold'
  const refused = !shadow && decision.action === 'reject'
  if (held) {
    await placeAutomaticHold(pg, sender.id, holdCause)
  }
  try {
    await sendDiscordMessage(
      openerReviewDiscordMessage(sender, recipient, {
        action: decision.action,
        // For abuse the sender reads a fixed sentence; the moderators read the model's own.
        reason: decision.abuse
          ? `AI review, ${decision.abuse}: ${verdict.summary.trim() || '(no sentence given)'}`
          : decision.reason,
        shadow,
        // Only a message that is not delivered is quoted to the moderators, held or sent back:
        // they cannot lift or confirm a hold without reading it, nor tell whether the model was
        // right to send one back, and it is stored nowhere else. A message flagged or reviewed in
        // shadow mode reached its recipient and stays out of the channel.
        text: held || refused ? text : undefined,
      }),
      'reports',
    )
  } catch (e) {
    console.error('Failed to send opener-review discord report', e)
  }
  if (shadow || decision.action === 'flag') return false

  if (decision.action === 'reject') {
    // The second marker tells the composer this came from the model, not a fixed rule, so it can
    // say the check is new and may be wrong, and point to where to contest it.
    // A refusal for abuse says who judged, after its sentence, and carries the kind so the
    // composer can word both in the member's language.
    throw new APIError(
      400,
      decision.abuse ? `${decision.reason} ${OPENER_REVIEW_AI_NOTE}` : decision.reason,
      [
        {context: FIRST_MESSAGE_REJECTED_CODE},
        {context: OPENER_REVIEW_REJECTED_CODE, ...(decision.abuse ? {abuse: decision.abuse} : {})},
      ],
    )
  }
  // A hold. A message mostly about looks is named: the composer states that rule above the editor, so saying
  // it teaches nobody anything, and a genuine member cannot do better next time without knowing.
  // Only the fact is given, never the model's sentence, which may mention what else it noticed.
  // A scam pattern is deliberately not named: naming the signal teaches the next account to avoid
  // it. Either way the rest is the same provisional copy the other automatic holds use.
  const what =
    holdCause === 'opener_looks'
      ? `Your first message said more about the other person's looks than about what they wrote, so your account is temporarily on hold. A first message on Compass is about something the person wrote, not their appearance.`
      : `Your first message was flagged by our automatic checks, so your account is temporarily on hold. We do this to protect our members from scams and bulk messaging.`
  throw APIErrors.forbidden(
    `${what} Our team reviews every case within ${AUTO_BAN_REVIEW_HOURS} hours and restores accounts that look genuine. Nothing you've written is lost.`,
    {
      context: AUTO_BAN_UNDER_REVIEW_CODE,
      holdCause,
      resolution: 'Contact us at /contact if you want to tell us about your account.',
    },
  )
}
