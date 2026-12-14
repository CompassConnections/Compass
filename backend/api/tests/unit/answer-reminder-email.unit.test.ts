import {ENV_CONFIG} from 'common/envs/constants'
import {type ProfileRow} from 'common/profiles/profile'
import {type User} from 'common/user'
import {AnswerReminderEmail} from 'email/answer-reminder'
import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'

const james = {
  id: 'james',
  name: 'James Carter',
  username: 'james',
  avatarUrl: 'https://compassmeet.com/james.jpg',
} as unknown as User
const toUser = {id: 'ada', name: 'Ada Lovelace', username: 'ada'} as unknown as User
const fromUserProfile = {age: 31, city: 'Lyon'} as unknown as ProfileRow

// Plain react-dom, as in `new-message-email.unit.test.ts`: the assertions are about words.
const renderReminder = (fromUser: User) =>
  renderToStaticMarkup(
    React.createElement(AnswerReminderEmail, {
      fromUser,
      fromUserProfile,
      toUser,
      channelId: 7,
      days: 3,
      unsubscribeUrl: 'https://compassmeet.com/unsubscribe',
      email: 'ada@example.com',
    }),
  )

// docs/waiting-answers.md, "The reminder".
describe('AnswerReminderEmail', () => {
  it("offers to reply or to decline kindly under a member's first message", () => {
    const html = renderReminder(james)
    expect(html).toContain('James Carter is still waiting for an answer.')
    expect(html).toContain('Read &amp; reply')
    expect(html).toContain('Decline kindly')
    expect(html).toContain('/messages/7?decline=1')
    expect(html).toContain('A short &quot;no&quot; is fine')
  })

  // The kind decline is not offered under an admin's first message (`isDeclineOfferedFor`).
  it('says nothing about a no when an admin wrote the first message', () => {
    const html = renderReminder({...james, id: ENV_CONFIG.adminIds[0]})
    expect(html).toContain('James Carter is still waiting for an answer.')
    expect(html).toContain('James wrote to you 3 days ago.')
    expect(html).toContain('Read &amp; reply')
    expect(html).not.toContain('Decline kindly')
    expect(html).not.toContain('decline=1')
    expect(html).not.toContain('&quot;no&quot;')
  })
})
