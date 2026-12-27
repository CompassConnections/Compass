// Run with:
//   cd backend/scripts && ENVIRONMENT=... FROM=sender_username TO=recipient_username TEXT_FILE=/path/to/message.txt npx tsx 2026-12-27-deliver-refused-first-message.ts            # dry run
//   ... APPLY=1 ...

import {readFileSync} from 'fs'

import {type JSONContent} from '@tiptap/core'
import {assertNotBlocked} from 'api/helpers/blocks'
import {isOpener} from 'api/helpers/first-message'
import {createPrivateUserMessageMain} from 'api/helpers/private-messages'
import {debug} from 'common/logger'
import {MIN_FIRST_MESSAGE_CHARS} from 'common/moderation/first-message'
import {getUserByUsername} from 'shared/utils'

import {assertFirebaseAdmin, runScript} from './run-script'

const APPLY = process.env.APPLY === '1'
const username = (value: string | undefined) => (value ?? '').trim().replace(/^@/, '')
const FROM = username(process.env.FROM)
const TO = username(process.env.TO)
const TEXT_FILE = process.env.TEXT_FILE

/** One paragraph per line of the file, as the composer stores what a member types. */
const toContent = (text: string): JSONContent => ({
  type: 'doc',
  content: text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => ({type: 'paragraph', content: [{type: 'text', text: line}]})),
})

runScript(async ({pg}) => {
  if (!FROM || !TO || !TEXT_FILE) throw new Error('FROM, TO and TEXT_FILE are all required')
  const text = readFileSync(TEXT_FILE, 'utf8').trim()
  if (text.length < MIN_FIRST_MESSAGE_CHARS) {
    throw new Error(
      `The message is ${text.length} characters, under the ${MIN_FIRST_MESSAGE_CHARS} a first message needs. Is the file complete?`,
    )
  }

  const sender = await getUserByUsername(FROM)
  const recipient = await getUserByUsername(TO)
  if (!sender) throw new Error(`No member @${FROM}`)
  if (!recipient) throw new Error(`No member @${TO}`)
  if (sender.isBannedFromPosting) throw new Error(`@${FROM} is on hold: lift the hold first`)
  await assertNotBlocked(sender.id, [recipient.id])

  const channels = await pg.manyOrNone<{channel_id: number}>(
    `select a.channel_id
     from private_user_message_channel_members a
              join private_user_message_channel_members b on b.channel_id = a.channel_id
     where a.user_id = $1
       and b.user_id = $2
       and (select count(*) from private_user_message_channel_members m where m.channel_id = a.channel_id) = 2`,
    [sender.id, recipient.id],
  )
  if (channels.length !== 1) {
    throw new Error(
      `Expected one 1:1 conversation between @${FROM} and @${TO}, found ${channels.length}`,
    )
  }
  const channelId = channels[0].channel_id
  if (!(await isOpener(pg, channelId))) {
    throw new Error(`Conversation ${channelId} already has a message: nothing to deliver`)
  }

  debug(
    `${APPLY ? 'Delivering' : 'Would deliver'} a first message of ${text.length} characters from @${sender.username} to @${recipient.username} in conversation ${channelId}`,
  )
  if (!APPLY) {
    debug('Dry run: nothing was sent. Add APPLY=1 to send it.')
    return
  }

  // The receiver's phone is told as for any first message; without Firebase it would not be.
  assertFirebaseAdmin()
  await createPrivateUserMessageMain(sender, channelId, toContent(text), pg, 'private', {
    opener: {reviewPassed: true, shortNoWelcome: null},
  })
  // The notifications go out after the message is stored, without being awaited by the function.
  await new Promise((resolve) => setTimeout(resolve, 5000))
  debug(`Delivered to conversation ${channelId}.`)
})
