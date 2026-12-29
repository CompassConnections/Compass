import {JSONContent} from '@tiptap/core'
import {cropForDiscord, DISCORD_MAX_LENGTH} from 'common/discord/core'
import {DEPLOYED_WEB_URL} from 'common/envs/constants'
import {richTextToString} from 'common/util/parse'

type DiscordMember = {name: string; username: string}

const profileLink = (member: DiscordMember) =>
  `[**${member.name}**](${DEPLOYED_WEB_URL}/${member.username})`

/**
 * The #members announcement for a new profile.
 *
 * When someone was brought by a current member, that member is named. It is the only place an
 * introduction is visible to anyone beyond the two people involved — credit in front of the room is
 * the whole reward for bringing someone, and it costs nothing to give.
 *
 * `referrer` is null both when nobody referred them and when the recorded referrer resolves to no
 * member: `?referrer=` is whatever was in the URL, and a dead link in a public channel is worse than
 * no mention at all.
 */
export const newMemberDiscordMessage = (
  member: DiscordMember,
  referrer: DiscordMember | null,
): string =>
  `${profileLink(member)} just created a profile` +
  (referrer ? `, brought by ${referrer.username}` : '')

/**
 * The #general post when a signup brings the number of members to a round number.
 *
 * The count is the home page's and /stats' (members: not paused, not banned), so a reader who opens
 * the site finds the same number. "Of us": most readers of the channel are members. The second
 * sentence is the ask: a milestone is the one moment a request to share reads as an invitation.
 */
export const memberMilestoneDiscordMessage = (members: number): string =>
  `There are now **${members.toLocaleString('en-US')}** of us on Compass 🎉 ` +
  `If you know someone who would fit, this is a good day to send them the link.`

type DiscordProposal = {id: number; title: string; description?: JSONContent}

// A proposal's description is a whole document; the channel post is a pointer to it, not a copy. Long
// enough to tell whether the proposal is worth opening, short enough that ten of them in a row still read
// as a list.
const EXCERPT_MAX_CHARS = 300

const excerpt = (description?: JSONContent) => {
  const text = richTextToString(description).replace(/\s+/g, ' ').trim()
  if (!text) return ''
  return text.length <= EXCERPT_MAX_CHARS ? text : `${text.slice(0, EXCERPT_MAX_CHARS).trimEnd()}…`
}

/**
 * The #suggestions announcement for a new proposal.
 *
 * `creator` is null when the proposal was posted anonymously. Anonymity is a promise made at the moment
 * the box was ticked — it hides the author on the card and throughout the discussion — and naming them in
 * a public channel would break it in the one place they cannot see, so the caller passes null rather than
 * this function deciding.
 */
export const newProposalDiscordMessage = (
  proposal: DiscordProposal,
  creator: DiscordMember | null,
): string => {
  const opener = creator
    ? `${profileLink(creator)} opened a new proposal`
    : 'A new anonymous proposal'
  const body = excerpt(proposal.description)
  return (
    `${opener}: [**${proposal.title}**](${DEPLOYED_WEB_URL}/vote/${proposal.id})` +
    (body ? `\n${body}` : '')
  )
}

/**
 * The #reports post for a signup that was automatically put on hold for coming through a VPN.
 *
 * Written for the person who has to act on it: the network and the raw IP are there so a moderator
 * can sanity-check the call, and the profile link is there because the decision is nearly always
 * made by looking at the profile. It says the hold is provisional and names the ASN, because most of
 * these will be genuine members who value their privacy and the reviewer should start from that
 * assumption rather than from "caught one".
 */
export const vpnSignupDiscordMessage = (
  member: DiscordMember,
  network: {asn: number; name: string},
  ip: string,
): string =>
  `🔒 **Signup behind a VPN: quiet hold pending review**\n` +
  `**Member:** ${profileLink(member)} (@${member.username})\n` +
  `**Network:** ${network.name} (AS${network.asn})\n` +
  `**IP:** \`${ip}\`\n` +
  `They can browse and edit their profile but not message, post or comment until someone lifts ` +
  `the hold, and they are not told before they try. ` +
  `Most VPN users are genuine. Check the profile before deciding.`

/**
 * The #reports posts of a required photo verification (docs/photo-verification.md): a moderator
 * asked for it, took it back, or the member's check came to a result. So that the moderators see
 * that a hold one of them placed was lifted without them, or that the member tried and failed.
 */
export const photoVerificationDiscordMessage = (
  member: DiscordMember,
  event: 'required' | 'taken_back' | 'passed' | 'failed' | 'held_again',
  detail?: string,
): string =>
  ({
    required: `📷 **Photo verification required**
`,
    taken_back: `📷 **Photo verification no longer required: hold lifted**
`,
    passed: `📷 **Photo verification passed: hold lifted**
`,
    failed: `📷 **Photo verification failed: still on hold**
`,
    held_again: `📷 **Main photo no longer verified: on hold again**
`,
  })[event] +
  `**Member:** ${profileLink(member)} (@${member.username})` +
  (detail
    ? `
${detail}`
    : '')

/**
 * The #reports post for a signup whose IP or device is on the banned-networks list — the network or
 * device a confirmed abuser used.
 *
 * Names the earlier account so a moderator can put the two side by side, which is how the call is
 * actually made. An IP match is worded as a hint, not a verdict: addresses are shared and reassigned.
 */
export const bannedNetworkSignupDiscordMessage = (
  member: DiscordMember,
  match: {
    kind: 'ip' | 'device'
    network: string | null
    sourceUsername: string | null
    note: string | null
  },
  ip: string,
): string =>
  (match.kind === 'device'
    ? `⛔ **Signup from a banned device: locked out**\n`
    : `🔒 **Signup from a banned network: on hold pending review**\n`) +
  `**Member:** ${profileLink(member)} (@${member.username})\n` +
  `**IP:** \`${ip}\`` +
  (match.kind === 'ip' && match.network ? ` (in banned \`${match.network}\`)` : '') +
  `\n` +
  `**Banned because of:** ` +
  (match.sourceUsername
    ? `[@${match.sourceUsername}](${DEPLOYED_WEB_URL}/${match.sourceUsername})`
    : (match.note ?? 'a hand-added entry')) +
  `\n` +
  (match.kind === 'device'
    ? `Same browser as a confirmed abuser. Lift the ban if it turns out to be a shared computer.`
    : `They can browse but not message anyone until someone lifts the hold. ` +
      `Addresses are shared and reassigned. Compare the two profiles before deciding.`)

/**
 * Signup with the email address of an account that was deleted while banned or on hold
 * (backend/shared/src/moderation/banned-emails.ts). The address is never posted, and the old
 * account cannot be named: it is deleted, and only a fingerprint of its address was kept.
 */
export const bannedEmailSignupDiscordMessage = (
  member: DiscordMember,
  match: {banReason: string | null; lockedOut: boolean},
): string =>
  (match.lockedOut
    ? `⛔ **Signup with the address of a deleted banned account: locked out**\n`
    : `🔒 **Signup with the address of an account deleted while on hold: on hold pending review**\n`) +
  `**Member:** ${profileLink(member)} (@${member.username})\n` +
  `**The deleted account was:** ${
    match.banReason === 'confirmed_abuse'
      ? 'banned for confirmed abuse'
      : match.banReason
        ? `on a provisional hold (\`${match.banReason}\`)`
        : 'locked out (a banned device)'
  }\n` +
  (match.lockedOut
    ? `The ban was carried over. Lift it on their profile if it should not apply, which also clears the address.`
    : `Nobody had reviewed that hold. They can browse but not message anyone until someone lifts it, which also clears the address.`)

const FENCE = '```'

/**
 * `head` followed by the first message the checks refused: one that put its sender on hold, for the
 * moderator who decides whether to lift the hold, or one the model or the rule on links sent back to
 * its sender, for whoever checks that they refuse the right messages. A refused message is not
 * stored, so
 * this post is the only place it can be read, and "87% identical" or the model's one sentence is
 * not enough to judge a member, or the model, on.
 *
 * In a code block: the text shows as it was typed, so a link in it cannot hide behind other words
 * (`[my photos](https://...)`) and is not unfurled into a preview in the staff channel. Cropped
 * here and not by `sendDiscordMessage`, which would cut the closing fence off a long message.
 *
 * Only for a message that was not delivered. One that reached its recipient is a private
 * conversation, and is not quoted in a channel (docs/reported-conversations.md, "Discord").
 */
const withRefusedMessage = (head: string, text: string): string => {
  const label = `\n**Their message** (not delivered):\n${FENCE}\n`
  const close = `\n${FENCE}`
  const room = Math.max(DISCORD_MAX_LENGTH - head.length - label.length - close.length, 100)
  // A fence inside the text would close the block early.
  const safe = text.replaceAll(FENCE, "'''")
  return head + label + cropForDiscord(safe, room) + close
}

/**
 * The #reports post when a first message is put on hold for being a copy of one the sender already
 * sent to someone else. The similarity is shown so a reviewer can tell a verbatim paste (the usual
 * case) from a borderline one worth reading before deciding, and the message itself follows
 * (`withRefusedMessage`).
 */
export const duplicateOpenerDiscordMessage = (
  member: DiscordMember,
  recipient: DiscordMember,
  match: {similarity: number; earlierOpeners: number; text: string},
): string =>
  withRefusedMessage(
    `🔨 **Auto-hold: copy-pasted opener** 🔨\n` +
      `**User:** ${profileLink(member)} (@${member.username})\n` +
      `**Reason:** Their first message to ${profileLink(recipient)} is ` +
      `${Math.round(match.similarity * 100)}% identical to one of the ${match.earlierOpeners} ` +
      `conversations they opened recently. The account is on hold until someone looks.`,
    match.text,
  )

/**
 * The #reports post for what the model review, or a fixed rule, made of a first message. A hold
 * names the sender
 * so the review queue can act; a flag is a note next to a message that was delivered anyway; in
 * shadow mode nothing was applied and the post says so, which is how the mode earns trust.
 *
 * `text` is the message, given only when the review really stopped it: the account was put on hold
 * for it, or it was sent back to its sender. Either way it was not delivered, and the post is where
 * it is read (`withRefusedMessage`). A flagged or shadow one was delivered, so it is not quoted.
 */
export const openerReviewDiscordMessage = (
  member: DiscordMember,
  recipient: DiscordMember,
  review: {action: 'hold' | 'flag' | 'reject'; reason: string; shadow: boolean; text?: string},
): string => {
  const heading =
    review.action === 'hold'
      ? '🔨 **Auto-hold: first message flagged by review**'
      : review.action === 'reject'
        ? '↩️ **First message sent back to the sender**'
        : '👀 **First message delivered, worth a look**'
  const head =
    `${review.shadow ? '(shadow, nothing applied) ' : ''}${heading}\n` +
    `**User:** ${profileLink(member)} (@${member.username})\n` +
    `**To:** ${profileLink(recipient)}\n` +
    `**Review:** ${review.reason || '(no reason given)'}`
  return review.text ? withRefusedMessage(head, review.text) : head
}
