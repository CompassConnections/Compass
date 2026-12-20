import {APIHandler} from 'api/helpers/endpoint'
import {ASSISTANT_QUESTIONS_PAGE_SIZE, type AssistantQuestion} from 'common/assistant'
import {throwErrorIfNotAdmin} from 'shared/helpers/auth'
import {createSupabaseDirectClient} from 'shared/supabase/init'

type QuestionRow = {
  id: string | number
  created_time: Date
  question: string
  answer: string | null
  answered: boolean
  sources: string[] | null
  locale: string | null
  page: string
  ip: string | null
  user_id: string | null
  user_name: string | null
  username: string | null
  avatar_url: string | null
}

// `$(unanswered)` is false and `$(search)` null when not filtered on.
const FILTER = `
  (not $(unanswered) or not q.answered)
  and ($(search) is null
    or q.question ilike $(search)
    or q.answer ilike $(search)
    or q.ip ilike $(search)
    or u.name ilike $(search)
    or u.username ilike $(search))
`

/**
 * The questions asked to the help assistant, for `/admin/assistant` (docs/ai-assistant.md).
 *
 * Admins only, not mods: a row holds what someone typed, who they are when signed in, and the IP
 * address it came from.
 */
export const getAssistantQuestions: APIHandler<'get-assistant-questions'> = async (props, auth) => {
  await throwErrorIfNotAdmin(auth.uid)

  const pg = createSupabaseDirectClient()
  const params = {
    unanswered: props.filter === 'unanswered',
    search: props.search ? `%${escapeLike(props.search)}%` : null,
    limit: props.limit ?? ASSISTANT_QUESTIONS_PAGE_SIZE,
  }

  const [rows, counts] = await Promise.all([
    pg.manyOrNone<QuestionRow>(
      `select q.id,
              q.created_time,
              q.question,
              q.answer,
              q.answered,
              q.sources,
              q.locale,
              q.page,
              q.ip,
              q.user_id,
              u.name as user_name,
              u.username,
              u.avatar_url
       from assistant_questions q
                left join users u on u.id = q.user_id
       where ${FILTER}
       order by q.created_time desc, q.id desc
       limit $(limit)`,
      params,
    ),
    pg.one<{matching: number; total: number; last_30_days: number; unanswered: number}>(
      `select (select count(*)::int
               from assistant_questions q
                        left join users u on u.id = q.user_id
               where ${FILTER})                                             as matching,
              (select count(*)::int from assistant_questions)               as total,
              (select count(*)::int
               from assistant_questions
               where created_time > now() - interval '30 days')            as last_30_days,
              (select count(*)::int
               from assistant_questions
               where not answered)                                          as unanswered`,
      params,
    ),
  ])

  return {
    questions: rows.map(toAssistantQuestion),
    matching: counts.matching,
    total: counts.total,
    last30Days: counts.last_30_days,
    unanswered: counts.unanswered,
  }
}

function toAssistantQuestion(row: QuestionRow): AssistantQuestion {
  return {
    id: Number(row.id),
    createdTime: new Date(row.created_time).valueOf(),
    question: row.question,
    answer: row.answer,
    answered: row.answered,
    sources: row.sources ?? [],
    locale: row.locale,
    page: row.page,
    ip: row.ip,
    member:
      row.user_id && row.username
        ? {
            id: row.user_id,
            name: row.user_name ?? row.username,
            username: row.username,
            avatarUrl: row.avatar_url ?? undefined,
          }
        : null,
  }
}

/** So a `%` or `_` typed into the search box is looked for, not treated as a wildcard. */
function escapeLike(text: string) {
  return text.replace(/[\\%_]/g, (char) => `\\${char}`)
}
