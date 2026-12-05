import {type JSONContent} from '@tiptap/core'
import {type MessageKind} from 'common/closed-conversations'

/**
 * Reports, and the 1:1 conversation a member can attach to one (docs/reported-conversations.md).
 */

/** How many reports `/admin/reports` asks for at a time. */
export const REPORTS_PAGE_SIZE = 50

/** Which reports `/admin/reports` lists. */
export const REPORT_STATUS_FILTERS = ['open', 'resolved', 'all'] as const
export type ReportStatusFilter = (typeof REPORT_STATUS_FILTERS)[number]

/**
 * Days the copy of a reported conversation is kept after its report is resolved, so a contested
 * decision can be reopened and read again. The daily job deletes the copied messages after that.
 */
export const REPORTED_CONVERSATION_RETENTION_DAYS = 30

/** The longest note an admin can leave when resolving a report. */
export const REPORT_RESOLUTION_NOTE_MAX = 500

/** A member as the admin report pages show them. Null where the account has since been deleted. */
export type ReportPerson = {
  id: string
  name: string
  username: string
  avatarUrl?: string
}

/** One report, as `/admin/reports` lists it. Times are milliseconds since the epoch. */
export type AdminReport = {
  /** `reports.content_id`, the table's primary key. */
  id: string
  createdTime: number | null
  contentType: string
  description: string | null
  reporter: ReportPerson | null
  reported: ReportPerson | null
  /** Null when the reporter did not attach a conversation, or a participant has deleted their account. */
  conversation: {
    messageCount: number
    /** Whether the reporter started from one message, which the reader is then scrolled to. */
    anchored: boolean
    /** When the copied messages were deleted, 30 days after resolution; null while they are kept. */
    purgedTime: number | null
  } | null
  resolution: {
    time: number
    by: ReportPerson | null
    note: string | null
  } | null
  /**
   * The forum post the report is about (docs/forum.md), for a link to it; null for any other
   * report. `replyId` is null when the thread itself was reported.
   */
  forumPost: {threadId: number; replyId: number | null} | null
  /** Every opening of the attached conversation, newest first. */
  reads: {admin: ReportPerson | null; time: number}[]
}

/** One message of a reported conversation, as it stood when the report was made. */
export type ReportedMessage = {
  id: number
  /** Null only for a message whose author's account was gone before the report. */
  userId: string | null
  createdTime: number
  /** Null when the stored row could not be decrypted. */
  content: JSONContent | null
  isEdited: boolean
  editedTime: number | null
  kind: MessageKind | null
}

/** The copy an admin reads at `/admin/reports`. */
export type ReportedConversation = {
  reportId: string
  /** When the copy was made, which is when the report was sent. */
  frozenTime: number
  channelId: number
  anchorMessageId: number | null
  reporter: ReportPerson
  reported: ReportPerson
  /** Oldest first. */
  messages: ReportedMessage[]
}
