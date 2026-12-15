/** @jest-environment jsdom */
import {fireEvent, render, screen} from '@testing-library/react'
import {DisplayUser} from 'common/api/user-types'
import {createElement} from 'react'
import {TypingIndicator} from 'web/components/chat/typing-indicator'

// The "… is typing" dots of a conversation. With one other person it is one bubble and nothing
// beside it; in a group each person typing has their own, with the avatar their messages carry.
jest.mock('web/lib/locale', () => ({
  useT: () => (_key: string, fallback: string, vars?: Record<string, string>) =>
    fallback.replace(/\{(\w+)\}/g, (_match, name) => vars?.[name] ?? ''),
}))
// The avatar beside a message, which pulls in the whole message item: stood in for by a button that
// says whose it is and what a click on it does.
jest.mock('web/components/chat/chat-message', () => ({
  MessageAvatar: (props: {username?: string; onSelect?: () => void; selectLabel?: string}) =>
    createElement(
      'button',
      {
        'data-testid': 'avatar',
        'data-select': props.onSelect ? 'panel' : 'page',
        onClick: props.onSelect,
      },
      props.username,
    ),
}))

const user = (id: string, name: string): DisplayUser => ({
  id,
  name,
  username: id,
  avatarUrl: `https://example.com/${id}.jpg`,
})
const ANA = user('ana', 'Ana Lopez')
const BEN = user('ben', 'Ben Okafor')

const avatars = () => screen.queryAllByTestId('avatar').map((el) => el.textContent)
const rows = () => screen.queryAllByTestId('typing-indicator-row')

describe('TypingIndicator', () => {
  it('draws nothing while nobody is typing', () => {
    const {container} = render(createElement(TypingIndicator, {typers: [], showAvatars: true}))
    expect(container.innerHTML).toBe('')
  })

  it('is one bubble without an avatar in a conversation between two people', () => {
    render(createElement(TypingIndicator, {typers: [ANA]}))
    expect(avatars()).toEqual([])
    expect(screen.getByRole('status').textContent).toBe('Ana is typing…')
  })

  it('gives each person typing in a group their own dots, with their avatar', () => {
    render(createElement(TypingIndicator, {typers: [ANA, BEN], showAvatars: true}))
    expect(avatars()).toEqual(['ana', 'ben'])
    expect(rows().map((row) => row.textContent)).toEqual(['anaAna is typing…', 'benBen is typing…'])
    // One announcement region for the lot, not one per row.
    expect(screen.getAllByRole('status')).toHaveLength(1)
  })

  it('draws the dots of whoever wrote the last message as the next bubble of that run', () => {
    render(
      createElement(TypingIndicator, {typers: [ANA, BEN], showAvatars: true, lastSenderId: 'ana'}),
    )
    const [ana, ben] = rows()
    expect(ana.className).toContain('mt-1')
    expect(ana.querySelector('[title]')?.className).toContain('rounded-l-none')
    // Ben starts a run of his own: the gap between two people, and a first bubble's round top corner.
    expect(ben.className).toContain('mt-2')
    expect(ben.querySelector('[title]')?.className).toContain('rounded-bl-none')
  })

  it('does not continue the run when its writer is not the first one typing', () => {
    render(
      createElement(TypingIndicator, {typers: [BEN, ANA], showAvatars: true, lastSenderId: 'ana'}),
    )
    expect(rows().map((row) => row.className.includes('mt-2'))).toEqual([true, true])
  })

  it('opens their profile page from the avatar, or shows them in the members panel beside it', () => {
    const {unmount} = render(createElement(TypingIndicator, {typers: [ANA], showAvatars: true}))
    expect(screen.getByTestId('avatar').dataset.select).toBe('page')
    unmount()

    const onSelectMember = jest.fn()
    render(createElement(TypingIndicator, {typers: [ANA], showAvatars: true, onSelectMember}))
    fireEvent.click(screen.getByTestId('avatar'))
    expect(onSelectMember).toHaveBeenCalledWith('ana')
  })
})
