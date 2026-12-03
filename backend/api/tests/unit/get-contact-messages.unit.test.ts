jest.mock('shared/supabase/init')
jest.mock('shared/helpers/auth')

import {getContactMessages} from 'api/get-contact-messages'
import {ContactMessage, parseContactContent} from 'common/contact'
import * as authHelpers from 'shared/helpers/auth'
import * as supabaseInit from 'shared/supabase/init'

// The messages sent through /contact, listed at /admin/contact. Admins only.
describe('getContactMessages', () => {
  let pg: any
  const auth = {uid: 'admin'} as any
  const req = {} as any

  const doc = {type: 'doc', content: [{type: 'paragraph', content: [{type: 'text', text: 'Hi'}]}]}

  const base = {
    id: '1',
    created_time: new Date('2026-11-30T10:00:00Z'),
    subject: 'A bug',
    content: JSON.stringify(doc),
    name: null,
    email: null,
    user_id: null,
    user_name: null,
    username: null,
    avatar_url: null,
    account_email: null,
    channel_id: null,
  }

  beforeEach(() => {
    jest.resetAllMocks()
    pg = {manyOrNone: jest.fn().mockResolvedValue([]), one: jest.fn()}
    pg.one.mockResolvedValue({matching: 0, total: 0, last_30_days: 0})
    ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue(pg)
    ;(authHelpers.throwErrorIfNotAdmin as jest.Mock).mockResolvedValue(undefined)
  })

  it('refuses anyone who is not an admin, before reading anything', async () => {
    ;(authHelpers.throwErrorIfNotAdmin as jest.Mock).mockRejectedValue(new Error('forbidden'))
    await expect(getContactMessages({}, auth, req)).rejects.toThrow('forbidden')
    expect(pg.manyOrNone).not.toHaveBeenCalled()
  })

  it('returns a visitor as typed, with the stored JSON string parsed back to a document', async () => {
    pg.manyOrNone.mockResolvedValue([{...base, name: 'Ana', email: 'ana@example.com'}])
    pg.one.mockResolvedValue({matching: 1, total: 4, last_30_days: 2})

    const result = await getContactMessages({}, auth, req)

    expect(result).toEqual({
      messages: [
        {
          id: '1',
          createdTime: base.created_time.valueOf(),
          subject: 'A bug',
          content: doc,
          name: 'Ana',
          email: 'ana@example.com',
          member: null,
        },
      ],
      matching: 1,
      total: 4,
      last30Days: 2,
    })
  })

  it('attaches a member with their account address and conversation', async () => {
    pg.manyOrNone.mockResolvedValue([
      {
        ...base,
        user_id: 'u1',
        user_name: 'Bo',
        username: 'bo',
        avatar_url: 'https://x/a.png',
        account_email: 'bo@example.com',
        channel_id: '42',
      },
    ])

    const {messages} = (await getContactMessages({}, auth, req)) as {messages: ContactMessage[]}

    expect(messages[0].member).toEqual({
      id: 'u1',
      name: 'Bo',
      username: 'bo',
      avatarUrl: 'https://x/a.png',
      accountEmail: 'bo@example.com',
      channelId: 42,
    })
  })

  it('shows a sender whose account is gone as no member', async () => {
    pg.manyOrNone.mockResolvedValue([{...base, user_id: 'deleted'}])
    const {messages} = (await getContactMessages({}, auth, req)) as {messages: ContactMessage[]}
    expect(messages[0].member).toBeNull()
  })

  it('passes the filters as parameters, with wildcards in the search escaped', async () => {
    await getContactMessages({sender: 'visitors', search: '50%_off', limit: 100}, auth, req)

    expect(pg.manyOrNone).toHaveBeenCalledWith(expect.any(String), {
      adminId: 'admin',
      sender: 'visitors',
      search: '%50\\%\\_off%',
      limit: 100,
    })
  })

  it('treats "all" as no sender filter', async () => {
    await getContactMessages({sender: 'all'}, auth, req)
    expect(pg.manyOrNone.mock.calls[0][1]).toMatchObject({sender: null, search: null, limit: 50})
  })
})

describe('parseContactContent', () => {
  it('reads every shape the column has held', () => {
    expect(parseContactContent(JSON.stringify({type: 'doc'}))).toEqual({type: 'doc'})
    expect(parseContactContent({type: 'doc'})).toEqual({type: 'doc'})
    expect(parseContactContent('plain text, not JSON')).toBe('plain text, not JSON')
    expect(parseContactContent(null)).toBe('')
  })
})
