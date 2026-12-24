jest.mock('web/lib/api', () => ({api: jest.fn()}))
jest.mock('web/lib/util/page-data', () => ({getPageData: jest.fn()}))

import {api} from 'web/lib/api'
import {loadProfilePage} from 'web/lib/load-profile-page'
import {getPageData} from 'web/lib/util/page-data'

const website = getPageData as jest.Mock
const backend = api as jest.Mock
const found = {user: {id: 'u1', username: 'nora'}, profile: {id: 1}}
const inApp = {fromWebsite: true}

describe('loadProfilePage', () => {
  beforeEach(() => {
    website.mockReset()
    backend.mockReset()
    jest.spyOn(console, 'error').mockImplementation(() => undefined)
  })
  afterEach(() => jest.restoreAllMocks())

  it('shows what the website has, without asking the API', async () => {
    website.mockResolvedValue(found)
    await expect(loadProfilePage('nora', inApp)).resolves.toEqual({status: 'found', ...found})
    expect(backend).not.toHaveBeenCalled()
  })

  it('asks the API when the website does not answer', async () => {
    website.mockRejectedValue(new TypeError('Failed to fetch'))
    backend.mockResolvedValue(found)
    await expect(loadProfilePage('nora', inApp)).resolves.toEqual({status: 'found', ...found})
  })

  it('asks the API when the website has no such profile', async () => {
    website.mockResolvedValue({username: 'nora', notFoundCustomText: null})
    backend.mockResolvedValue(found)
    await expect(loadProfilePage('nora', inApp)).resolves.toMatchObject({status: 'found'})
  })

  it('says a profile is missing only when the API says so', async () => {
    website.mockRejectedValue(new TypeError('Failed to fetch'))
    backend.mockResolvedValue({})
    await expect(loadProfilePage('nobody', inApp)).resolves.toEqual({status: 'missing'})
    backend.mockResolvedValue({...found, user: {...found.user, userDeleted: true}})
    await expect(loadProfilePage('gone', inApp)).resolves.toEqual({status: 'missing'})
  })

  it('does not call a profile missing when nobody answered', async () => {
    website.mockRejectedValue(new TypeError('Failed to fetch'))
    backend.mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(loadProfilePage('nora', inApp)).resolves.toEqual({status: 'failed'})
  })

  it('leaves the website out on the website itself', async () => {
    backend.mockResolvedValue(found)
    await loadProfilePage('nora', {fromWebsite: false})
    expect(website).not.toHaveBeenCalled()
  })
})
