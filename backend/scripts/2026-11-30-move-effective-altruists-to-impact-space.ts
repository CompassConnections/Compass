// Move the members whose profile mentions effective altruism into the Impact space (docs/spaces.md
// §10).
//
// Run with:
//   cd backend/scripts && ENVIRONMENT=PROD npx tsx 2026-11-30-move-effective-altruists-to-impact-space.ts          # dry run
//   cd backend/scripts && ENVIRONMENT=PROD APPLY=1 npx tsx 2026-11-30-move-effective-altruists-to-impact-space.ts  # for real
//   ... EXCLUDE=some_username,another APPLY=1 ...                                                                  # leave these out
//   ... LIMIT=20 APPLY=1 ...                                                                                       # a first batch
//   ... EMAIL=1 APPLY=1 ...                                                                                        # with the email too
//
// Who: every member whose searchable profile text names effective altruism (in English, French,
// German, Spanish, Italian or Portuguese) or carries the abbreviation "EA" in capitals as a word of
// its own, whose profile is not paused or banned, and who has no row
// in `space_members` for the space yet. A member a moderator removed keeps their row, so they are not
// put back. It is safe to run again: a member who was moved and then left has no row either, so a
// second test leaves out anyone who already received the notice (its id is fixed per member).
//
// The text searched is `profiles.search_text`: the bio, headline, keywords, interests, causes, work,
// occupation, company, university and the free-text lines, each only when the member shows that
// field to other members. A mention kept for a circle, or for themselves, is not read.
//
// A mention is not a path. "Effective altruists qualify through one of the four paths, like everyone
// else" (docs/spaces.md §5.1), and a script cannot tell which, nor tell "I work in effective
// altruism" from "I have doubts about effective altruism". So:
//   - Read the dry run before applying. It prints every member with the words around the mention,
//     and EXCLUDE takes the usernames of those who should not be moved.
//   - They are added with no paths. Their card in the space shows none until they pick their own
//     from settings, and the notice is the one written for that case.
//   - The bare abbreviation "EA" moves a member too, on Martin's decision (2026-11-30). It is the
//     more ambiguous of the two: it also stands for a game publisher, an early application, a
//     job title. Those members are listed in the dry run apart, after the others and marked
//     "EA only", so that they can be read one by one and the wrong ones passed to EXCLUDE.
//
// What each one gets: the membership with source `moved`, one notice in the app and one push to their
// browsers and phones (none for a member who turned pushes off, or has no device registered). No
// email, unless EMAIL=1 adds the one from Martin that /admin/spaces sends; PUSH=0 leaves the push out.
// "Who can find me" is not touched: they gain the space directory and keep the general one.
//
// Defaults to a dry run, and deliberately so: a push or an email cannot be unsent.
//
// This writes to `space_members` and `user_notifications` only. It does not update `profiles`, so no
// member's `last_modification_time` moves.

import {addMemberAsModerator} from 'api/helpers/spaces'
import {debug} from 'common/logger'
import {partition} from 'lodash'

import {runScript} from './run-script'

const APPLY = process.env.APPLY === '1'
const LIMIT = process.env.LIMIT ? Number(process.env.LIMIT) : undefined
const EMAIL = process.env.EMAIL === '1'
const PUSH = process.env.PUSH !== '0'
const EXCLUDE = (process.env.EXCLUDE ?? '')
  .split(',')
  .map((username) => username.trim().replace(/^@/, '').toLowerCase())
  .filter(Boolean)

// One pattern for Postgres (`~*`) and for the excerpt below, so it sticks to what both read alike:
// "effective altruism / altruist(s)", hyphenated or not, "altruisme efficace", "effektiver
// Altruismus", "altruismo eficaz / efectivo / efficace".
const MENTION =
  'effective[\\s-]+altruis|altruisme\\s+efficace|effektive\\w*\\s+altruis|altruismo\\s+(eficaz|efectivo|efficace)'
// The abbreviation alone, in capitals, as a word of its own. Case-sensitive, unlike the above.
const ABBREVIATION = '(^|[^[:alnum:]])EA([^[:alnum:]]|$)'

type Row = {user_id: string; name: string; username: string; search_text: string}

/** The words around the first mention, on one line, for the dry run. */
const excerpt = (text: string, pattern: RegExp) => {
  const match = pattern.exec(text)
  if (!match) return ''
  const start = Math.max(0, match.index - 60)
  const end = Math.min(text.length, match.index + match[0].length + 60)
  return `${start > 0 ? '…' : ''}${text.slice(start, end).replace(/\s+/g, ' ')}${end < text.length ? '…' : ''}`
}

runScript(async ({pg}) => {
  // Both move a member. They are asked for apart because the dry run prints them apart: the
  // abbreviation alone is the one to read closely.
  const candidates = (pattern: string, caseSensitive: boolean, without?: string) =>
    pg.manyOrNone<Row>(
      `select p.user_id, u.name, u.username, p.search_text
       from profiles p
       join users u on u.id = p.user_id
       where p.search_text ${caseSensitive ? '~' : '~*'} $(pattern)
         and ($(without) is null or p.search_text !~* $(without))
         and p.disabled is not true
         and not u.is_banned_from_posting
         -- No row at all: neither a member, nor one a moderator removed.
         and not exists (select 1 from space_members sm
                         where sm.user_id = p.user_id and sm.space = 'impact')
         -- Told once already, then left: not added a second time.
         and not exists (select 1 from user_notifications n
                         where n.user_id = p.user_id
                           and n.notification_id = 'space-added-impact-' || p.user_id)
       order by p.created_time`,
      {pattern, without: without ?? null},
    )

  const [mentioning, abbreviating] = await Promise.all([
    candidates(MENTION, false),
    candidates(ABBREVIATION, true, MENTION),
  ])

  // The second query leaves out anyone the first one found, so nobody is on the list twice. The
  // members who spell it out come first, so a LIMIT batch starts with the surer ones.
  const found = [
    ...mentioning.map((m) => ({...m, abbreviationOnly: false})),
    ...abbreviating.map((m) => ({...m, abbreviationOnly: true})),
  ]

  // LIMIT applies after EXCLUDE, so a batch is always that many people who can be moved.
  const [excluded, movable] = partition(found, (m) => EXCLUDE.includes(m.username.toLowerCase()))
  const members = LIMIT === undefined ? movable : movable.slice(0, LIMIT)

  const unknown = EXCLUDE.filter(
    (username) => !found.some((m) => m.username.toLowerCase() === username),
  )
  if (unknown.length) {
    debug(`In EXCLUDE but not on the list (check the spelling): ${unknown.join(', ')}`)
  }
  if (excluded.length) {
    debug(
      `${excluded.length} left out by EXCLUDE: ${excluded.map((m) => `@${m.username}`).join(', ')}`,
    )
  }

  const abbreviation = /(^|[^\p{L}\p{N}])EA([^\p{L}\p{N}]|$)/u
  const mention = new RegExp(MENTION, 'i')
  const [byAbbreviation, byMention] = partition(members, (m) => m.abbreviationOnly)

  debug(`${members.length} members to move into the Impact space`)
  debug(`${byMention.length} name effective altruism:`)
  for (const m of byMention) {
    debug(`  ${m.name} (@${m.username}): ${excerpt(m.search_text, mention)}`)
  }
  debug(
    `${byAbbreviation.length} only write "EA" (read these closely, and pass the wrong ones to EXCLUDE):`,
  )
  for (const m of byAbbreviation) {
    debug(`  [EA only] ${m.name} (@${m.username}): ${excerpt(m.search_text, abbreviation)}`)
  }
  debug(
    `Each gets: a notice in the app, ${PUSH ? 'a push' : 'no push'}, ${EMAIL ? 'an email' : 'no email'}`,
  )

  if (!APPLY) {
    debug('[dry run] nothing changed. Re-run with APPLY=1 to move them and send the notices.')
    return
  }

  // Before the first member is moved: a push that fails is not sent again by a second run.
  // if (PUSH) assertFirebaseAdmin()

  let moved = 0
  for (const member of members) {
    try {
      await addMemberAsModerator(pg, {
        userId: member.user_id,
        space: 'impact',
        // Not guessed from a mention: the member picks their own (see the top of this file).
        paths: [],
        notify: true,
        channels: {email: EMAIL, push: PUSH},
      })
      moved++
    } catch (error) {
      debug(`Failed for @${member.username}`, error)
    }
  }
  debug(`Moved ${moved} of ${members.length}`)
})
