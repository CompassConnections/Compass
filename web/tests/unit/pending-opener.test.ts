/** @jest-environment jsdom */
import {render, screen} from '@testing-library/react'
import {createElement} from 'react'
import {PendingOpenerBubble} from 'web/components/chat/pending-opener'
import {PendingOpener} from 'web/lib/pending-openers'

jest.mock('web/lib/locale', () => ({
  useT: () => (_key: string, fallback: string) => fallback,
}))
// The bubble's own text and the chat row's spacing are not what is tested here, and both pull in the editor.
jest.mock('web/components/widgets/editor', () => ({Content: () => null}))
jest.mock('web/components/chat/chat-message', () => ({THREAD_STEP_BACK: ''}))

const content = {type: 'doc', content: []}
const renderBubble = (pending: Partial<PendingOpener>) =>
  render(
    createElement(PendingOpenerBubble, {
      pending: {content, status: 'rejected', ...pending},
      onEdit: () => {},
    }),
  )

describe('PendingOpenerBubble', () => {
  // A message sent back to be rewritten is not an error: the sender has a sentence to act on and a
  // button to do it, on the plain card of the other first-message notices.
  it('calls a message sent back "Not sent yet", outside the danger role', () => {
    renderBubble({reason: 'Pick one thing Rachel wrote and ask about it.', reviewed: true})
    const card = screen.getByTestId('pending-opener-sent-back')
    expect(card.textContent).toContain('Not sent yet')
    expect(card.textContent).toContain('Pick one thing Rachel wrote and ask about it.')
    expect(card.className).not.toMatch(/danger/)
    expect(screen.getByTestId('pending-opener').className).not.toMatch(/danger/)
    expect(screen.getByRole('button', {name: 'Edit and try again'})).toBeTruthy()
    expect(screen.getByRole('link', {name: 'Our values'})).toBeTruthy()
  })

  it('does the same for a refusal that is not the model review', () => {
    renderBubble({reason: 'Too short.'})
    expect(screen.getByTestId('pending-opener-sent-back').textContent).toContain('Not sent yet')
    expect(screen.queryByRole('link', {name: 'Our values'})).toBeNull()
  })

  // A fixed rule's refusal is worded from the rule, and says who checked: the code, not an AI.
  it('explains a refusal by a fixed rule and says no AI checked it', () => {
    renderBubble({reason: 'English from the API', issue: {rule: 'link', found: 'example.org'}})
    const card = screen.getByTestId('pending-opener-sent-back')
    expect(card.textContent).toContain('Your message contains a link')
    expect(card.textContent).not.toContain('English from the API')
    expect(screen.getByTestId('rule-check-note').textContent).toBe(
      'This was checked by a fixed rule in our code, not by an AI.',
    )
    expect(screen.getByRole('button', {name: 'Edit and try again'})).toBeTruthy()
    // Not the model's note: there is no model to contest.
    expect(screen.queryByRole('link', {name: 'Our values'})).toBeNull()
    expect(screen.queryByTestId('ai-check-note')).toBeNull()
  })

  // The model review's refusal is worded from its kind, with the links to contest it. The line
  // saying an AI judged it (`AiCheckNote`) is not shown since 2026-12-29.
  it('words a refusal for abuse from its kind, with the links to contest it', () => {
    renderBubble({reason: 'English from the API', reviewed: true, abuse: 'harassment'})
    const card = screen.getByTestId('pending-opener-sent-back')
    expect(card.textContent).toContain('it reads as insulting or degrading')
    expect(card.textContent).not.toContain('English from the API')
    expect(screen.queryByTestId('ai-check-note')).toBeNull()
    expect(screen.queryByTestId('rule-check-note')).toBeNull()
    expect(screen.getByRole('link', {name: 'Contact us'})).toBeTruthy()
  })

  // A hold leaves nothing to edit, and must not read as something a second try fixes.
  it('keeps "Not sent" in the danger role when the account was put on hold', () => {
    renderBubble({reason: 'Your account is on hold.', hold: true})
    const card = screen.getByTestId('pending-opener-held')
    expect(card.textContent).toContain('Not sent')
    expect(card.textContent).not.toContain('Not sent yet')
    expect(card.className).toMatch(/danger/)
    expect(screen.getByTestId('pending-opener').className).toMatch(/danger/)
    expect(screen.queryByRole('button', {name: 'Edit and try again'})).toBeNull()
  })

  it('shows no card while the message is being checked', () => {
    renderBubble({status: 'checking'})
    expect(screen.queryByTestId('pending-opener-sent-back')).toBeNull()
    expect(screen.queryByTestId('pending-opener-held')).toBeNull()
  })
})
