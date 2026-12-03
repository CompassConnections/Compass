import {ENV_CONFIG} from 'common/envs/constants'
import {type ProfileRow} from 'common/profiles/profile'
import {type User} from 'common/user'
import {NewMessageEmail} from 'email/new-message'
import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'

const fromUser = {
  id: 'james',
  name: 'James Carter',
  username: 'james',
  avatarUrl: 'https://compassmeet.com/james.jpg',
} as unknown as User
const toUser = {id: 'ada', name: 'Ada Lovelace', username: 'ada'} as unknown as User
const fromUserProfile = {age: 31, city: 'Lyon'} as unknown as ProfileRow

// `@react-email/render` loads react-dom/server through a dynamic import that Jest's CommonJS
// runtime refuses, and the assertions are about words, not email-client markup, so plain
// react-dom is enough here.
const renderStage = (stage: 'opener' | 'ongoing' | 'decline', sender: User = fromUser) =>
  renderToStaticMarkup(
    React.createElement(NewMessageEmail, {
      fromUser: sender,
      fromUserProfile,
      toUser,
      channelId: 7,
      stage,
      unsubscribeUrl: 'https://compassmeet.com/unsubscribe',
      email: 'ada@example.com',
    }),
  )

describe('NewMessageEmail', () => {
  it('introduces the sender when the reader has never written back', () => {
    const html = renderStage('opener')
    expect(html).toContain('James Carter just messaged you!')
    // Age and city as a phrase; no handle and no middle dots (docs/ui-guidelines.md, section 7).
    expect(html).toContain('31, Lyon')
    expect(html).not.toContain('·')
    expect(html).toContain('View profile')
    expect(html).toContain('A first message deserves an answer')
    expect(html).toContain('Read &amp; reply')
    expect(html).not.toContain('sent you a new message')
  })

  it('only says the conversation moved once the reader has written in it', () => {
    const html = renderStage('ongoing')
    // Not "replied": this may be the sender reviving a quiet thread or writing twice in a row.
    expect(html).toContain('James Carter sent you a new message.')
    expect(html).not.toContain('replied')
    expect(html).toContain('Continue the conversation')
    // The reader already knows who this is: no first-contact introduction or coaching.
    expect(html).not.toContain('just messaged you')
    expect(html).not.toContain('@james')
    expect(html).not.toContain('Lyon')
    expect(html).not.toContain('View profile')
    expect(html).not.toContain('deserves an answer')
    // The daily-cap note still applies to every stage.
    expect(html).toContain('at most one email a day per conversation')
  })

  it('names an admin as the admin, by user id and not by display name', () => {
    const admin = {...fromUser, id: ENV_CONFIG.adminIds[0], name: 'Martin'} as User
    expect(renderStage('opener', admin)).toContain(
      'Martin, the admin of Compass, just messaged you!',
    )
    expect(renderStage('ongoing', admin)).toContain(
      'Martin, the admin of Compass, sent you a new message.',
    )
    const impostor = {...fromUser, name: 'Martin'} as User
    expect(renderStage('opener', impostor)).not.toContain('admin of Compass')
  })

  // docs/closed-conversations.md: the answer to the reader's own first message closed the
  // conversation, so there is nothing to reply to.
  it('tells the reader of a decline what it means, with no Reply button', () => {
    const html = renderStage('decline')
    expect(html).toContain('James Carter answered your message.')
    expect(html).toContain('James closed the conversation, so you can&#x27;t reply.')
    expect(html).toContain(
      'A no this early is about fit (shared goals and values) between you two, not about your worth. It took care to write to them, and that was worth doing.',
    )
    expect(html).toContain('Read their answer')
    expect(html).toContain('/messages/7')
    expect(html).not.toContain('Read &amp; reply')
    expect(html).not.toContain('Continue the conversation')
    expect(html).not.toContain('deserves an answer')
  })
})
