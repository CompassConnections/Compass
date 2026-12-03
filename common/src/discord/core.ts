import {IS_DEV} from 'common/envs/constants'

// Discord rejects a webhook message longer than this with a 400 ("Must be 2000 or fewer in length."),
// and the whole message is lost, not just its tail.
export const DISCORD_MAX_LENGTH = 2000

const ELLIPSIS = '…'

/**
 * Crops `content` to what Discord accepts, marking the cut with an ellipsis. Never splits a surrogate
 * pair, so an emoji at the boundary is dropped whole rather than left as a broken half.
 */
export const cropForDiscord = (content: string, max = DISCORD_MAX_LENGTH): string => {
  if (content.length <= max) return content
  let end = max - ELLIPSIS.length
  const last = content.charCodeAt(end - 1)
  if (last >= 0xd800 && last <= 0xdbff) end -= 1
  return content.slice(0, end) + ELLIPSIS
}

export type DiscordErrorReporter = (
  message: string,
  error: Error,
  context: {channel: string; status?: number; body?: string},
) => void

// `common` cannot import the backend logger or Sentry, so the API registers its own reporter at
// startup (`backend/api/src/serve.ts`). This default is what scripts and tests get.
let reportError: DiscordErrorReporter = (message, error, context) =>
  console.error(message, error, context)

export const setDiscordErrorReporter = (reporter: DiscordErrorReporter) => {
  reportError = reporter
}

/**
 * Posts `content` to a staff Discord channel. Never throws: a failed post is reported (to the API logs
 * and Sentry, once the API has registered its reporter) and the caller carries on, since nothing the
 * caller does should hinge on a Discord notification.
 */
export const sendDiscordMessage = async (content: string, channel: string) => {
  let webhookUrl = {
    members: process.env.DISCORD_WEBHOOK_MEMBERS,
    general: process.env.DISCORD_WEBHOOK_GENERAL,
    health: process.env.DISCORD_WEBHOOK_HEALTH,
    reports: process.env.DISCORD_WEBHOOK_REPORTS,
    contact: process.env.DISCORD_WEBHOOK_CONTACT,
    suggestions: process.env.DISCORD_WEBHOOK_SUGGESTIONS,
  }[channel]

  if (IS_DEV) webhookUrl = process.env.DISCORD_WEBHOOK_DEV

  // console.log(`Discord webhook URL: ${webhookUrl}`, channel, content)

  if (!webhookUrl) return

  try {
    const response = await fetch(webhookUrl!, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      // Messages quote text from visitors (the contact form, reports), which must not be able to ping
      // @everyone or a role in the staff channels.
      body: JSON.stringify({content: cropForDiscord(content), allowed_mentions: {parse: []}}),
    })

    if (!response.ok) {
      const body = await response.text()
      const message = `Discord webhook for #${channel} failed with ${response.status}: ${body}`
      reportError(message, new Error(message), {channel, status: response.status, body})
    }
  } catch (e) {
    const error = e instanceof Error ? e : new Error(String(e))
    reportError(`Discord webhook for #${channel} could not be reached`, error, {channel})
  }
}
