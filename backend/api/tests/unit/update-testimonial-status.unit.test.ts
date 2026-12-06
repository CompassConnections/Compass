import {AuthedUser} from 'api/helpers/endpoint'
import {updateTestimonialStatus} from 'api/update-testimonial-status'
import * as authHelpers from 'shared/helpers/auth'
import * as supabaseInit from 'shared/supabase/init'

jest.mock('shared/supabase/init')
jest.mock('shared/helpers/auth')

// The home page excerpt is the one moderator write that could put words on the home page under a
// member's name. The handler has to refuse anything that is not in the testimonial, whatever the
// form let through.
describe('updateTestimonialStatus, home page excerpt', () => {
  const auth = {uid: 'mod-1'} as AuthedUser
  const req = {} as any
  const body =
    'Reading the typical profile on other apps feels like placeholder text. The experience here is very different. We are not all compatible, but there is a lot more effort going in.'

  let mockPg = {} as any
  beforeEach(() => {
    jest.resetAllMocks()
    mockPg = {oneOrNone: jest.fn()}
    ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue(mockPg)
    ;(authHelpers.throwErrorIfNotMod as jest.Mock).mockResolvedValue(undefined)
  })

  const updateParams = () => {
    const call = (mockPg.oneOrNone as jest.Mock).mock.calls.find(([sql]) =>
      String(sql).includes('update testimonials'),
    )
    return call?.[1]
  }

  it('saves an excerpt made of the testimonial’s own words', async () => {
    ;(mockPg.oneOrNone as jest.Mock).mockResolvedValueOnce({body}).mockResolvedValueOnce({id: '7'})
    const homeExcerpt =
      'The experience here is very different. […] there is a lot more effort going in.'

    await updateTestimonialStatus({id: 7, homeExcerpt}, auth, req)

    expect(updateParams()).toMatchObject({homeExcerpt, excerptProvided: true})
  })

  it('refuses an excerpt the member did not write, and writes nothing', async () => {
    ;(mockPg.oneOrNone as jest.Mock).mockResolvedValueOnce({body})

    await expect(
      updateTestimonialStatus(
        {id: 7, homeExcerpt: 'The experience here is wonderful and everyone should join it.'},
        auth,
        req,
      ),
    ).rejects.toThrow(/own words/)

    expect(updateParams()).toBeUndefined()
  })

  it('takes the testimonial off the home page when the excerpt is cleared', async () => {
    ;(mockPg.oneOrNone as jest.Mock).mockResolvedValueOnce({id: '7'})

    await updateTestimonialStatus({id: 7, homeExcerpt: null}, auth, req)

    expect(mockPg.oneOrNone).toHaveBeenCalledTimes(1)
    expect(updateParams()).toMatchObject({homeExcerpt: null, excerptProvided: true})
  })

  it('leaves the excerpt alone when another field is changed', async () => {
    ;(mockPg.oneOrNone as jest.Mock).mockResolvedValueOnce({id: '7'})

    await updateTestimonialStatus({id: 7, status: 'hidden'}, auth, req)

    expect(updateParams()).toMatchObject({excerptProvided: false, status: 'hidden'})
  })

  it('sets the space whose home page shows the excerpt, and takes it off again', async () => {
    ;(mockPg.oneOrNone as jest.Mock).mockResolvedValue({id: '7'})

    await updateTestimonialStatus({id: 7, homeSpace: 'vegan'}, auth, req)
    expect(updateParams()).toMatchObject({homeSpace: 'vegan', spaceProvided: true})
    ;(mockPg.oneOrNone as jest.Mock).mockClear()
    await updateTestimonialStatus({id: 7, homeSpace: null}, auth, req)
    expect(updateParams()).toMatchObject({homeSpace: null, spaceProvided: true})
  })

  it('leaves the space alone when another field is changed', async () => {
    ;(mockPg.oneOrNone as jest.Mock).mockResolvedValueOnce({id: '7'})

    await updateTestimonialStatus({id: 7, featuredRank: 100}, auth, req)

    expect(updateParams()).toMatchObject({spaceProvided: false})
  })

  it('is closed to anyone who is not a moderator', async () => {
    ;(authHelpers.throwErrorIfNotMod as jest.Mock).mockRejectedValue(new Error('Forbidden'))

    await expect(
      updateTestimonialStatus(
        {id: 7, homeExcerpt: 'The experience here is very different.'},
        auth,
        req,
      ),
    ).rejects.toThrow('Forbidden')

    expect(mockPg.oneOrNone).not.toHaveBeenCalled()
  })
})
