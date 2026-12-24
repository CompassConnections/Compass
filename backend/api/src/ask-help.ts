import {
  ASSISTANT_DAILY_CEILING,
  ASSISTANT_HOURLY_LIMIT_SIGNED_IN,
  ASSISTANT_HOURLY_LIMIT_SIGNED_OUT,
  ASSISTANT_RETENTION_MONTHS,
  type AssistantAnswer,
} from 'common/assistant'
import {SPACE_SLUGS, type SpaceSlug} from 'common/spaces'
import {type Stats} from 'common/stats'
import {type Request} from 'express'
import {getIp} from 'shared/analytics'
import {callGemini} from 'shared/llm/gemini'
import {log} from 'shared/monitoring/log'
import {createSupabaseDirectClient, type SupabaseDirectClient} from 'shared/supabase/init'

import {
  ASSISTANT_TIMEOUT_MS,
  buildAssistantPrompt,
  getAssistantPages,
  liveFigures,
  parseAssistantAnswer,
} from './helpers/assistant'
import {APIErrors, APIHandler} from './helpers/endpoint'
import {stats} from './stats'

/** What the box shows when the model gave nothing: it sends the asker to /contact. */
const NO_ANSWER: AssistantAnswer = {answered: false, answer: null, sources: []}

/**
 * The help assistant (docs/ai-assistant.md): a question about Compass, answered by a language model
 * from the public pages and the live figures. It reads no account, profile or conversation.
 *
 * Every question is stored with its answer, the account when there is one and the IP address, for
 * /admin/assistant. The row is written before the response is sent, a failed answer included: the
 * limits below are counted on these rows, and a question the model could not answer is the one
 * worth reading.
 */
export const askHelp: APIHandler<'ask-help'> = async ({question, page, locale}, auth, req) => {
  const pg = createSupabaseDirectClient()
  const userId = await memberId(pg, auth?.uid)
  const ip = getIp(req) || null

  await assertUnderLimits(pg, userId, ip)

  const answer = (await answerQuestion(question, req)) ?? NO_ANSWER

  // Not the `insert` helper: it rewrites `::word'` at the end of a value into a cast, and an IPv6
  // address ends that way (`::1`), as a question can.
  await pg.none(
    `insert into assistant_questions (user_id, ip, question, answer, answered, sources, locale, page)
     values ($(userId), $(ip), $(question), $(answer), $(answered), $(sources)::text[], $(locale),
             $(page))`,
    {
      userId,
      ip,
      question,
      answer: answer.answer,
      answered: answer.answered,
      sources: answer.sources,
      locale: locale || null,
      page,
    },
  )

  return answer
}

/**
 * The account to store and count the question under, or null to store and count it by IP address.
 *
 * Signing in takes a Firebase account, which costs an email address and nothing else, and it is not
 * yet a member: there is no `users` row until the sign-up form is sent. `assistant_questions.user_id`
 * references `users`, so a question stored under such an account failed on that key, after the model
 * had been paid for and with no row left to count. An account like that could ask without limit. It
 * is now a visitor: five an hour from its address, like anyone signed out.
 */
async function memberId(pg: SupabaseDirectClient, uid: string | undefined) {
  if (!uid) return null
  const row = await pg.oneOrNone<{id: string}>('select id from users where id = $(uid)', {uid})
  return row ? row.id : null
}

/**
 * The limits, counted on the stored questions and not in memory: the API runs several instances,
 * and a counter kept in one of them is a fraction of the limit in each. A member is counted by
 * account, a visitor by IP address; the ceiling counts everyone.
 */
async function assertUnderLimits(
  pg: SupabaseDirectClient,
  userId: string | null,
  ip: string | null,
) {
  const {today, mine} = await pg.one<{today: number; mine: number}>(
    `select (select count(*)::int
             from assistant_questions
             where created_time > now() - interval '24 hours') as today,
            (select count(*)::int
             from assistant_questions
             where created_time > now() - interval '1 hour'
               and ${userId ? 'user_id = $(userId)' : 'user_id is null and ip is not distinct from $(ip)'}) as mine`,
    {userId, ip},
  )
  if (today >= ASSISTANT_DAILY_CEILING) {
    log.warn('Assistant: daily ceiling reached', {today})
    throw APIErrors.rateLimitExceeded('The assistant has reached its limit for today.')
  }
  const limit = userId ? ASSISTANT_HOURLY_LIMIT_SIGNED_IN : ASSISTANT_HOURLY_LIMIT_SIGNED_OUT
  if (mine >= limit) {
    throw APIErrors.rateLimitExceeded('Too many questions in the last hour.')
  }
}

/**
 * The model's answer, or null when there is none to show: the site could not be read, the key is not
 * configured, the model is down or slow, or what it returned is not the JSON asked for. Never throws:
 * the question is stored either way.
 */
async function answerQuestion(question: string, req: Request): Promise<AssistantAnswer | null> {
  try {
    const pages = await getAssistantPages()
    if (Object.keys(pages).length === 0) {
      log.error('Assistant: no page could be read, so nothing to answer from')
      return null
    }
    const prompt = buildAssistantPrompt({question, pages, figures: await figures(req)})
    const timeout = new Promise<null>((resolve) =>
      setTimeout(() => resolve(null), ASSISTANT_TIMEOUT_MS).unref?.(),
    )
    // The prompt's own length as the limit: `callGemini` cuts a longer prompt at the end, where the
    // question is.
    const text = await Promise.race([
      callGemini(prompt, {maxContextLength: prompt.length}),
      timeout,
    ])
    if (text == null) {
      log.warn('Assistant: no answer from the model in time')
      return null
    }
    const answer = parseAssistantAnswer(text)
    if (!answer) log.error('Assistant: answer did not parse', {text: text.slice(0, 500)})
    return answer
  } catch (error) {
    log.error('Assistant: failed to answer', {error: String(error)})
    return null
  }
}

/**
 * The numbers of /stats, for all of Compass and for each space, through the handler and its
 * hour-long cache (one entry per scope). Left out when the first fails; a space whose numbers fail
 * is left out alone.
 *
 * One scope after the other, not together: with a cold cache each is some twenty queries run at
 * once, and four scopes at once would take most of the connection pool for a question box.
 */
async function figures(req: Request): Promise<string | undefined> {
  try {
    const all = (await stats({}, undefined, req)) as Stats
    const spaces: Partial<Record<SpaceSlug, Stats>> = {}
    for (const space of SPACE_SLUGS) {
      try {
        spaces[space] = (await stats({space}, undefined, req)) as Stats
      } catch (error) {
        log.warn('Assistant: figures of a space not read', {space, error: String(error)})
      }
    }
    return liveFigures(all, new Date(), spaces)
  } catch (error) {
    log.warn('Assistant: live figures not read', {error: String(error)})
    return undefined
  }
}

/**
 * The daily deletion: questions older than `ASSISTANT_RETENTION_MONTHS`, the period /privacy states.
 * Run by the daily search-alert job.
 */
export async function purgeAssistantQuestions(pg: SupabaseDirectClient) {
  const {count} = await pg.one<{count: number}>(
    `with deleted as (
       delete from assistant_questions
       where created_time < now() - make_interval(months => $(months))
       returning 1)
     select count(*)::int as count from deleted`,
    {months: ASSISTANT_RETENTION_MONTHS},
  )
  if (count) log.info('Assistant: old questions deleted', {count})
  return count
}
