/** @jest-environment jsdom */
import {render, screen, waitFor} from '@testing-library/react'
import {ProfileWithoutUser} from 'common/profiles/profile'
import {createElement} from 'react'
import {AuthContext} from 'web/components/auth-context'
import {DraftProfile} from 'web/components/profile/draft-profile'
import {api} from 'web/lib/api'
import {db} from 'web/lib/supabase/db'
// For its declaration of `window.AndroidBridge`, which the components imported here use.
import type {} from 'web/pages/_document'

jest.mock('web/lib/api', () => ({api: jest.fn(() => new Promise(() => {}))}))
jest.mock('web/lib/supabase/db', () => ({db: {from: jest.fn(), rpc: jest.fn()}}))
jest.mock('web/hooks/use-profile', () => ({useProfile: () => null}))
jest.mock('web/hooks/use-choices', () => ({
  useChoicesContext: () => ({interests: {'14': 'Hiking'}, causes: {}, work: {}}),
}))
// Reached through the bio's editor and the lightbox; nothing here uploads or signs in.
jest.mock('web/hooks/use-api-subscription', () => ({
  client: undefined,
  useApiSubscription: jest.fn(),
}))
jest.mock('react-markdown', () => () => null)
jest.mock('nanoid', () => ({nanoid: () => 'id'}))
jest.mock('web/lib/firebase/storage', () => ({isVideo: () => false}))
jest.mock('web/lib/firebase/users', () => ({auth: {}, firebaseLogin: jest.fn()}))
jest.mock('web/lib/firebase/init', () => ({app: {}, storage: {}}))

const PHOTO =
  'https://firebasestorage.googleapis.com/v0/b/compass-test.firebasestorage.app/o/user-images%2Fprebuilt-1%2Fa.jpg?alt=media'

const profile = {
  age: 34,
  city: 'Portland',
  country: 'USA',
  headline: 'Curious engineer who cooks for friends.',
  diet: ['vegan'],
  vegan_since: 2018,
  diet_details: 'For the animals.',
  covid_conscious: true,
  covid_details: 'My sister has long covid.',
  has_disability: true,
  mbti: 'infj',
  interests: ['14'],
  links: {github: 'chris'},
  pinned_url: PHOTO,
  bio: {
    type: 'doc',
    content: [{type: 'paragraph', content: [{type: 'text', text: 'I grew up in Maine.'}]}],
  },
} as unknown as Partial<ProfileWithoutUser>

// jsdom has none of these, and the layout measures itself with them.
beforeAll(() => {
  const Observer = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  ;(global as any).ResizeObserver = Observer
  ;(global as any).IntersectionObserver = Observer
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    addEventListener() {},
    removeEventListener() {},
  })) as any
})

// There is no account behind a draft. A section that loads something by the member's id would ask about
// nobody: give it nothing to ask when the id is empty, or leave it out when `draft` is set.
// After every test and not in one of its own: an answer is cached, so only the first render asks.
afterEach(() => {
  expect((api as jest.Mock).mock.calls).toEqual([])
  expect((db.rpc as jest.Mock).mock.calls).toEqual([])
  expect((db.from as jest.Mock).mock.calls).toEqual([])
})

describe('DraftProfile', () => {
  const setup = async () => {
    // Read by a member of Compass: signed out, some of the requests would not be made anyway.
    const reader = {user: {id: 'reader', name: 'Ana'}, authLoaded: true} as any
    const view = render(
      createElement(
        AuthContext.Provider,
        {value: reader},
        createElement(DraftProfile, {firstName: 'Chris', profile}),
      ),
    )
    await waitFor(() => expect(screen.getByText('I grew up in Maine.')).toBeTruthy())
    return view
  }

  it('draws the sections of a real profile', async () => {
    const {container} = await setup()
    const text = container.textContent
    for (const shown of [
      'Chris',
      '34',
      'Portland',
      'Curious engineer',
      'For the animals.',
      'My sister has long covid.',
      'Hiking',
      'INFJ',
    ]) {
      expect(text).toContain(shown)
    }
  })

  it('shows its photos, which a members-only profile would not', async () => {
    const {container} = await setup()
    expect(container.innerHTML).toContain('prebuilt-1')
  })

  it('has neither the actions of a profile page nor its sign-up button', async () => {
    await setup()
    expect(screen.queryByText(/Sign up/)).toBeNull()
    expect(screen.queryByText('Message')).toBeNull()
  })
})
