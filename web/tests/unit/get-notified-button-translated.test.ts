/** @jest-environment jsdom */
import {act, fireEvent, render} from '@testing-library/react'
import {createElement} from 'react'
import {GetNotifiedButton} from 'web/components/searches/get-notified-button'
import {submitBookmarkedSearch} from 'web/lib/supabase/searches'

jest.mock('web/hooks/use-user', () => ({useUser: () => ({id: 'user-1'})}))
jest.mock('web/hooks/use-is-cleared-filters', () => ({useIsClearedFilters: () => false}))
jest.mock('web/components/spaces/space-context', () => ({useDirectorySpace: () => undefined}))
jest.mock('web/components/widgets/tooltip', () => ({Tooltip: () => null}))
jest.mock('web/lib/locale', () => ({useT: () => (_key: string, fallback: string) => fallback}))
jest.mock('web/lib/supabase/searches', () => ({
  submitBookmarkedSearch: jest.fn(),
  updateBookmarkedSearch: jest.fn(),
}))

/** Puts `<font>` elements in place of the label's text node, as a browser's page translation does. */
function translateLabel(button: HTMLElement, label: string, translated: string) {
  const walker = document.createTreeWalker(button, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const node = walker.currentNode
    if (node.textContent !== label) continue
    const outer = document.createElement('font')
    const inner = document.createElement('font')
    inner.textContent = translated
    outer.appendChild(inner)
    node.parentNode!.replaceChild(outer, node)
    return
  }
  throw new Error(`No text node "${label}" to translate`)
}

describe('GetNotifiedButton on a page the browser has translated', () => {
  it('saves the search and says so, without failing', async () => {
    let finishSaving!: () => void
    jest
      .mocked(submitBookmarkedSearch)
      .mockReturnValue(new Promise<any>((resolve) => (finishSaving = () => resolve(undefined))))

    const {container} = render(
      createElement(GetNotifiedButton, {
        filters: {genders: ['female']},
        locationFilterProps: {} as any,
        bookmarkedSearches: [],
        refreshBookmarkedSearches: jest.fn(),
      }),
    )
    const button = container.querySelector('button')!
    translateLabel(button, 'Get notified', 'احصل على إشعار')

    // The press that takes the label out. It threw NotFoundError from `removeChild`, which the error
    // boundary turned into "Something went wrong" (COMPASS-79).
    fireEvent.click(button)
    expect(submitBookmarkedSearch).toHaveBeenCalledTimes(1)
    expect(button.querySelector('[role="status"]')).toBeTruthy()
    expect(button.textContent).toBe('')

    await act(async () => finishSaving())
    expect(button.textContent).toBe('Saved!')
  })
})
