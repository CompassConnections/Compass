import {RefObject} from 'react'
import {useElementSize} from 'web/hooks/use-element-size'

// Widths for the wide-screen profile panel, in rem so they follow zoom and font settings. The chat
// column is an 80-character bubble (~40rem of 16px text plus padding), the "…"/timestamp column
// beside it, and a ~3rem gutter so their messages stop short of the edge. That is the minimum: the
// column also grows until sidebar plus chat cover half the window (see chatColumnPx).
const CHAT_COLUMN_REM = 47
// Between the chat and the hairline that divides it from the panel: the chat column's right padding
// (`pr-4`), added to its grid track so the chat content keeps the width above. The panel's own
// content is inset from the line by its own padding.
const PANEL_GAP_REM = 1
const PROFILE_PANEL_MIN_REM = 20

/**
 * The split of a conversation's page area on a wide screen: the chat in a column of its own width,
 * the profile panel in the rest. Shared by the conversation (`PrivateChat`) and by its outline
 * (`ConversationSkeleton`), so the outline is cut where the page will be.
 *
 * The chat column is at least wide enough for an 80-character message plus a small gutter, and also
 * wide enough that sidebar plus chat fill half the window: this is the chat page, so the chat never
 * becomes the minor column. The panel takes the rest, and there is room for it only once that rest
 * reaches its minimum width. Measured on the page area (`ref`, the full-width element that holds
 * both columns) rather than the window so a collapsed sidebar counts, and decided in JS rather than
 * CSS so the panel's requests never fire on screens that wouldn't show it.
 */
export function useChatSplit(ref: RefObject<HTMLElement | null>) {
  const size = useElementSize(ref)
  const rootFontPx =
    typeof window === 'undefined'
      ? 16
      : parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
  // Everything left of the chat (sidebar, page gutter), re-read whenever the area resizes, which is
  // also what a sidebar collapse or a window resize does.
  const left = size && ref.current ? ref.current.getBoundingClientRect().left : 0
  const chatColumnPx =
    typeof window === 'undefined'
      ? CHAT_COLUMN_REM * rootFontPx
      : Math.max(CHAT_COLUMN_REM * rootFontPx, window.innerWidth / 2 - left)
  return {
    /** The page area is wide enough for the panel beside the chat. False until it is measured. */
    fits:
      !!size && size.width >= chatColumnPx + (PANEL_GAP_REM + PROFILE_PANEL_MIN_REM) * rootFontPx,
    /** The two tracks: the chat with its gap, then the panel. */
    gridTemplateColumns: `${Math.round(chatColumnPx + PANEL_GAP_REM * rootFontPx)}px minmax(0, 1fr)`,
  }
}
