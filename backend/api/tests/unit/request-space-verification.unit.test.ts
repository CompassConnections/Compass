jest.mock('common/discord/core')
jest.mock('shared/supabase/init')
jest.mock('shared/utils')
jest.mock('shared/firebase-utils')

import {AuthedUser} from 'api/helpers/endpoint'
import {requestSpaceVerification} from 'api/request-space-verification'
import {sendDiscordMessage} from 'common/discord/core'
import * as supabaseInit from 'shared/supabase/init'
import * as sharedUtils from 'shared/utils'

const auth = {uid: 'member1'} as AuthedUser
const link = 'https://example.org/my-private-proof'
const props = {
  space: 'impact' as const,
  path: 'work' as const,
  evidenceUrl: link,
  statedIncome: '41000',
  note: 'a private note',
}

/** A database where the member is in the space, with or without a request already waiting. */
const mockDatabase = (waiting: {evidence_files: string[]} | null) => {
  const tx = {
    oneOrNone: jest
      .fn()
      .mockResolvedValueOnce({}) // the membership
      .mockResolvedValueOnce(waiting), // the request already waiting
    none: jest.fn().mockResolvedValue(undefined),
  }
  ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue({
    tx: (run: (t: typeof tx) => unknown) => run(tx),
  })
  return tx
}

describe('requestSpaceVerification', () => {
  beforeEach(() => {
    jest.resetAllMocks()
    ;(sharedUtils.getUser as jest.Mock).mockResolvedValue({name: 'Nora', username: 'nora'})
  })

  it('tells the moderator about a new request, without the evidence', async () => {
    mockDatabase(null)

    await expect(requestSpaceVerification(props, auth, {} as any)).resolves.toEqual({
      status: 'success',
    })

    expect(sendDiscordMessage).toHaveBeenCalledTimes(1)
    const [message, channel] = (sendDiscordMessage as jest.Mock).mock.calls[0]
    expect(channel).toBe('reports')
    expect(message).toContain('Nora')
    expect(message).toContain('Through my work')
    expect(message).toContain('/admin/spaces')
    // The link, the income and the note are private: the post names none of them.
    expect(message).not.toContain(link)
    expect(message).not.toContain('41000')
    expect(message).not.toContain('a private note')
  })

  it('posts nothing when the request replaces one already waiting', async () => {
    const tx = mockDatabase({evidence_files: []})

    await requestSpaceVerification(props, auth, {} as any)

    expect(tx.none).toHaveBeenCalledTimes(1)
    expect(sendDiscordMessage).not.toHaveBeenCalled()
  })

  // LinkedIn is the main way a request is checked: it has its own field, and is stored apart.
  it('stores the LinkedIn profile apart from the other link, as a link', async () => {
    const tx = mockDatabase(null)

    await requestSpaceVerification({...props, linkedinUrl: 'linkedin.com/in/nora'}, auth, {} as any)

    expect(tx.none.mock.calls[0][1]).toMatchObject({
      linkedinUrl: 'https://linkedin.com/in/nora',
      evidenceUrl: link,
    })
    // Private like the rest: the post to the moderators does not carry it.
    expect((sendDiscordMessage as jest.Mock).mock.calls[0][0]).not.toContain('linkedin')
  })

  it('takes a LinkedIn profile as the only evidence', async () => {
    const tx = mockDatabase(null)

    await expect(
      requestSpaceVerification(
        {space: 'impact', path: 'work', linkedinUrl: 'https://www.linkedin.com/in/nora'},
        auth,
        {} as any,
      ),
    ).resolves.toEqual({status: 'success'})
    expect(tx.none.mock.calls[0][1]).toMatchObject({
      linkedinUrl: 'https://www.linkedin.com/in/nora',
      evidenceUrl: null,
      evidenceFiles: [],
    })
  })

  it('refuses a LinkedIn profile that is not on linkedin.com, and a request with no evidence', async () => {
    const tx = mockDatabase(null)

    await expect(
      requestSpaceVerification(
        {...props, linkedinUrl: 'https://example.org/in/nora'},
        auth,
        {} as any,
      ),
    ).rejects.toMatchObject({code: 400})
    await expect(
      requestSpaceVerification({space: 'impact', path: 'work'}, auth, {} as any),
    ).rejects.toMatchObject({code: 400})
    expect(tx.none).not.toHaveBeenCalled()
  })

  it('stores the request even when the post fails', async () => {
    mockDatabase(null)
    ;(sendDiscordMessage as jest.Mock).mockRejectedValue(new Error('Discord is down'))

    await expect(requestSpaceVerification(props, auth, {} as any)).resolves.toEqual({
      status: 'success',
    })
  })
})
