import {type JSONContent} from '@tiptap/core'

/** How many contact messages `/admin/contact` asks for at a time. */
export const CONTACT_MESSAGES_PAGE_SIZE = 50

/** Which senders `/admin/contact` lists: members are signed in, visitors are not. */
export const CONTACT_SENDER_FILTERS = ['all', 'members', 'visitors'] as const
export type ContactSenderFilter = (typeof CONTACT_SENDER_FILTERS)[number]

/** One message sent through the `/contact` form, as `/admin/contact` shows it. */
export type ContactMessage = {
  id: string
  /** Milliseconds since the epoch: a `Date` in a return type would reach the browser as a string. */
  createdTime: number | null
  subject: string | null
  /** TipTap JSON, or plain text for anything stored before the form sent JSON. */
  content: JSONContent | string
  /** What the sender typed into the form. Never verified, for members and visitors alike. */
  name: string | null
  email: string | null
  /** Null for a visitor. A member is identified by their sign-in, so these are verified. */
  member: {
    id: string
    name: string
    username: string
    avatarUrl?: string
    /** The address on their account, for a reply when they did not type one. */
    accountEmail: string | null
    /** The 1:1 conversation between them and the admin reading the page, if there is one. */
    channelId: number | null
  } | null
}

/**
 * The `content` column as `contact` stores it. The endpoint writes `JSON.stringify(content)` into a
 * json column, so the value comes back as a string holding JSON; older rows may hold the object
 * itself, or text typed before the form was a rich editor.
 */
export function parseContactContent(raw: unknown): JSONContent | string {
  if (raw == null) return ''
  if (typeof raw !== 'string') return raw as JSONContent
  try {
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? (parsed as JSONContent) : String(parsed)
  } catch {
    return raw
  }
}
