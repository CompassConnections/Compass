export type PrivateMessageChannel = {
  channel_id: number
  notify_after_time: string
  created_time: string
  last_updated_time: string
  /**
   * The caller's own membership status: 'left' in a 1:1 channel means they closed it
   * (docs/closed-conversations.md). Absent from an API older than closed conversations.
   */
  status?: string
  // The rest is sent only when one channel is asked for (`channelId`): what the conversation page
  // needs to draw the kind decline and the closed notices, from metadata alone.
  /** The model review approved the first message, in 'enforce' mode. */
  opener_review_passed?: boolean | null
  /** The sender of the first message ticked "Tell {name} a short "no" is a fine answer"; null when not said. */
  short_no_welcome?: boolean | null
  /** Who wrote the first message that is not a system line; null in an empty channel. */
  first_message_user_id?: string | null
  /** The caller has written at least one message that is not a system line. */
  has_written?: boolean
  /**
   * Another member who closed the conversation wrote at least one message that is neither a system
   * line nor a decline before or since: they stopped after an exchange, not right away.
   */
  closed_after_exchange?: boolean
}
