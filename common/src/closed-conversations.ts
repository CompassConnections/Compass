/**
 * Closed conversations (docs/closed-conversations.md).
 *
 * In a 1:1 channel (exactly two member rows), a member whose status is 'left' has closed the
 * conversation. While either member has closed it, nobody writes in it, and the member who was
 * closed on cannot reach the closer by any other write either. Group channels keep the plain "leave".
 */
import {isAdminUserId} from 'common/envs/constants'

/** 403 on a write into a 1:1 conversation the other member closed. */
export const CONVERSATION_CLOSED_CODE = 'CONVERSATION_CLOSED'

/** 403 on a write into a 1:1 conversation the caller closed: they can reopen it. */
export const CONVERSATION_CLOSED_BY_YOU_CODE = 'CONVERSATION_CLOSED_BY_YOU'

/** 403 on a write that would reach a member who closed a 1:1 conversation with the caller. */
export const CLOSED_CONTACT_CODE = 'CLOSED_CONTACT'

/** What a message is, beyond its text. Null on an ordinary message. */
export type MessageKind = 'decline'

export const DECLINE_KIND: MessageKind = 'decline'

/**
 * Whether the kind decline ("Not for me", "Decline kindly") is offered under a first message from
 * this member. Not under one from an admin: the ready-made answer says "I don't feel we're the right
 * match", which answers a member's message and not one written for Compass. The member can still
 * close such a conversation from its menu.
 *
 * Decides what is shown only (the conversation, the inbox, the reminder, the sender's switch):
 * `decline-first-message` does not refuse on it, so that a build from before this still works.
 */
export const isDeclineOfferedFor = (openerId: string) => !isAdminUserId(openerId)

/** The sentence a 403 carries, which old store builds show as it is. */
export const closedByOtherMessage = (name: string | null | undefined) =>
  `${firstNameOf(name) || 'This member'} closed this conversation.`

export const CLOSED_BY_YOU_MESSAGE = 'You closed this conversation. Reopen it to write.'

export const CLOSED_CONTACT_MESSAGE = 'This member closed their conversation with you.'

const firstNameOf = (name: string | null | undefined) => (name ?? '').trim().split(/\s+/)[0]
