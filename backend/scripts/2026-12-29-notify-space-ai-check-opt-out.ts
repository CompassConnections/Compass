// Tell the members of a space, in the app, that they can turn third-party AI off: the "AI features"
// switch of Settings, under Privacy (docs/third-party-ai.md). Off, no first message written to them
// is read by a model, and auto-fill and the help assistant are hidden. Written for the
// Covid-conscious space, where the request came from (proposal 81).
//
// Since 2026-12-31 no first message is read by a model at all (`OPENER_REVIEW_MODE` is `off`), so
// the notification says both: no message goes to an AI any more, and the switch turns off the
// rest (auto-fill, the help assistant).
//
// Run with:
//   cd backend/scripts && ENVIRONMENT=PROD npx tsx 2026-12-29-notify-space-ai-check-opt-out.ts            # dry run
//   ... ONLY=your_username APPLY=1 ...                                                                   # yourself first
//   cd backend/scripts && ENVIRONMENT=PROD APPLY=1 npx tsx 2026-12-29-notify-space-ai-check-opt-out.ts    # for real
//   ... SPACE=vegan ...                                                                                  # another space (default: covid-conscious)
//
// Prerequisites, in order:
//   1. The migration 20261229190836_third_party_ai.sql is applied (merging to main does it).
//   2. The API and the web are deployed.
//
// Step 2 is not optional. The notification sends members to Settings, Privacy, to a switch: before
// the deploy there is no such switch on the page, and the API still sends every first message to
// the model (the deploy is also what turns that check off, and the notification says it is off). The script stops when the column is missing, which is step 1 only.
//
// Who: every member still in the space (a row a moderator removed stays, with a date, and is left
// out), except the members who have turned the switch off already: they found the switch.
//
// What each one gets: one notification in the app, in English or in French by their language,
// which opens the settings on the Privacy section. No push and no email.
//
// Defaults to a dry run, and deliberately so: a notification cannot be unsent. The dry run prints
// the count, the first names and the exact copy.
//
// Safe to run twice: the template and each member's notification have fixed ids, so a second run
// adds nothing for a member who holds it and reaches only who joined the space since. After a run
// with ONLY, the full run leaves you out for the same reason.

import {debug} from 'common/logger'
import {isSpaceSlug, SPACES} from 'common/spaces'
import {createNotificationTemplateWithTranslations} from 'shared/supabase/notifications'

import {runScript} from './run-script'

const APPLY = process.env.APPLY === '1'
const SPACE = process.env.SPACE ?? 'covid-conscious'
const ONLY = (process.env.ONLY ?? '')
  .split(',')
  .map((username) => username.trim().replace(/^@/, '').toLowerCase())
  .filter(Boolean)

const COMPASS_LOGO_URL =
  'https://firebasestorage.googleapis.com/v0/b/compass-130ba.firebasestorage.app/o/misc%2Fcompass-192.png?alt=media&token=9fd251c5-fc43-4375-b629-1a8f4bbe8185'

// Fixed, so a second run finds the first one's rows.
const TEMPLATE_ID = 'first-message-ai-check-opt-out-2026-12'

const TITLE = 'You can now opt out of all AI usage'
const TEXT =
  'Several of you asked for a way to refuse AI on your messages (proposal 81). Two changes: no message is read by an AI any more, and first messages are checked by fixed rules in our code alone. And one switch now turns off the AI features that are left (auto-fill of your profile and the help assistant): Settings, under Privacy.'

// The French follows the English above, sentence for sentence: change them together.
const TITLE_FR = 'Tu peux maintenant refuser tout usage de l’IA'
const TEXT_FR =
  'Plusieurs d’entre vous ont demandé à pouvoir refuser l’IA sur vos messages (proposition 81). Deux changements : plus aucun message n’est lu par une IA, et les premiers messages sont vérifiés par les seules règles fixes de notre code. Et un réglage désactive maintenant les fonctions d’IA qui restent (le remplissage automatique du profil et l’assistant d’aide) : Paramètres, sous Confidentialité.'

type Row = {user_id: string; name: string; username: string; off: boolean; holds: boolean}

runScript(async ({pg}) => {
  if (!isSpaceSlug(SPACE)) throw new Error(`Unknown space "${SPACE}"`)
  const space = SPACE

  // Step 1 of the prerequisites. Without the column the query below fails with a less clear message.
  const column = await pg.oneOrNone(
    `select 1 from information_schema.columns
     where table_schema = 'public' and table_name = 'profiles'
       and column_name = 'third_party_ai'`,
  )
  if (!column) {
    throw new Error(
      'profiles.third_party_ai does not exist here: the migration is not applied, so there is no switch to send members to.',
    )
  }

  const all = await pg.manyOrNone<Row>(
    `select sm.user_id, u.name, u.username,
            coalesce(p.third_party_ai, true) = false as off,
            exists (select 1 from user_notifications n
                    where n.user_id = sm.user_id
                      and n.notification_id = $(templateId) || '-' || sm.user_id) as holds
     from space_members sm
     join users u on u.id = sm.user_id
     left join profiles p on p.user_id = sm.user_id
     where sm.space = $(space)
       -- Still a member: a row a moderator removed stays, with a date.
       and sm.removed_until is null
     order by sm.joined_at, sm.id`,
    {space, templateId: TEMPLATE_ID},
  )

  const off = all.filter((m) => m.off)
  const holding = all.filter((m) => !m.off && m.holds)
  const unknown = ONLY.filter((u) => !all.some((m) => m.username.toLowerCase() === u))
  const members = all
    .filter((m) => !m.off && !m.holds)
    .filter((m) => !ONLY.length || ONLY.includes(m.username.toLowerCase()))

  debug(`${all.length} members in the ${SPACES[space].name}`)
  debug(`  ${off.length} have turned AI features off already: none sent`)
  debug(`  ${holding.length} hold this notification from an earlier run: none sent`)
  if (unknown.length) {
    debug(`In ONLY but not in the space (check the spelling): ${unknown.join(', ')}`)
  }
  debug(`${members.length} members to notify`)
  debug(
    members
      .slice(0, 20)
      .map((m) => `${m.name} (@${m.username})`)
      .join(', '),
  )
  debug(`Title: ${TITLE}`)
  debug(`Text: ${TEXT}`)
  debug(`Titre: ${TITLE_FR}`)
  debug(`Texte: ${TEXT_FR}`)
  debug('Opens: /settings#settings-privacy')

  if (!APPLY) {
    debug('[dry run] nothing sent. Re-run with APPLY=1 to send the notifications.')
    return
  }
  if (!members.length) {
    debug('Nobody to notify.')
    return
  }

  // Once: the translations have no "on conflict", so a second run must not insert them again.
  const template = await pg.oneOrNone(`select 1 from notification_templates where id = $1`, [
    TEMPLATE_ID,
  ])
  if (!template) {
    await createNotificationTemplateWithTranslations(
      {
        id: TEMPLATE_ID,
        createdTime: Date.now(),
        sourceType: 'info',
        title: TITLE,
        sourceText: TEXT,
        sourceSlug: '/settings#settings-privacy',
        sourceUserAvatarUrl: COMPASS_LOGO_URL,
        sourceUpdateType: 'created',
      },
      [{locale: 'fr', title: TITLE_FR, source_text: TEXT_FR}],
    )
  }

  // One statement for everyone, and nothing for a member who holds it (the fixed id).
  const {rowCount} = await pg.result(
    `insert into user_notifications (user_id, notification_id, template_id, data)
     select id, $(templateId) || '-' || id, $(templateId),
            jsonb_build_object('isSeen', false, 'templateData', '{}'::jsonb)
     from unnest($(userIds)::text[]) as id
     on conflict do nothing`,
    {templateId: TEMPLATE_ID, userIds: members.map((m) => m.user_id)},
  )
  debug(`Notified ${rowCount} of ${members.length} members of the ${SPACES[space].name}.`)
})
