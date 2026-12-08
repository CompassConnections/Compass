/**
 * First messages waiting for an answer (docs/waiting-answers.md): the numbers the inbox, the mark on
 * the messages icon, the reminder job and its email share, so that they agree.
 *
 * A first message waits for an answer while the member it was written to has written nothing in a 1:1
 * conversation that is still open. Any message of theirs ends the wait, the kind decline included
 * (docs/closed-conversations.md).
 */

/**
 * How long a first message is shown as waiting. Past it the conversation goes back among the others
 * and the mark goes out, without a word: half the answers come within six hours and almost none
 * after a week (docs/reply-rates.md §1), and a prompt that never leaves is a debt, not an invitation.
 */
export const WAITING_ANSWER_MAX_DAYS = 365

/** The one reminder goes out once a first message has waited this long. */
export const ANSWER_REMINDER_AFTER_DAYS = 3

/**
 * And not for a first message older than this. The job runs daily, so the gap between the two is
 * what a missed run can catch up on; it also keeps the first run from writing to every member about
 * a message from last spring.
 */
export const ANSWER_REMINDER_UNTIL_DAYS = 30

/**
 * Opens the conversation with the kind decline ready in the composer (`/messages/7?decline=1`). It
 * sends nothing: mail clients follow links on their own, and the member edits the text first.
 */
export const DECLINE_QUERY_PARAM = 'decline'
