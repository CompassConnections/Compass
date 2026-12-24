/** @jest-environment jsdom */
import {act, renderHook} from '@testing-library/react'
import {type PublicSpotlight} from 'common/profiles/spotlights'
import {homeWaitsForHero, MAX_HERO_WAIT_MS, useHeroWait} from 'web/hooks/use-hero-wait'
import {EMPTY_HOME} from 'web/lib/home/home-data'

const member = (photoUrl: string) => ({id: 1, name: 'Ana', photoUrl}) as PublicSpotlight

type Props = Parameters<typeof useHeroWait>[0]
const render = (initialProps: Props) =>
  renderHook((props: Props) => useHeroWait(props), {initialProps})

const nothingYet: Props = {waits: true, hero: null, answered: false}

describe('homeWaitsForHero', () => {
  it('waits only in the app, for a page built with no member', () => {
    expect(homeWaitsForHero(EMPTY_HOME, true)).toBe(true)
    expect(homeWaitsForHero({...EMPTY_HOME, hero: member('built.jpg')}, true)).toBe(false)
    expect(homeWaitsForHero(EMPTY_HOME, false)).toBe(false)
  })
})

describe('useHeroWait', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  it('waits for the members, then for the photo', () => {
    const {result, rerender} = render(nothingYet)
    expect(result.current.waiting).toBe(true)
    const hero = member('a.jpg')
    rerender({waits: true, hero, answered: true})
    expect(result.current.waiting).toBe(true)
    act(() => result.current.onPhotoSettled())
    expect(result.current).toMatchObject({waiting: false, hero})
  })

  it('does not wait again for a photo already shown', () => {
    const props = {waits: true, hero: member('b.jpg'), answered: true}
    const first = render(props)
    act(() => first.result.current.onPhotoSettled())
    first.unmount()
    expect(render(props).result.current.waiting).toBe(false)
  })

  it('shows the page when there is no member to show', () => {
    const {result} = render({...nothingYet, answered: true})
    expect(result.current).toMatchObject({waiting: false, hero: null})
  })

  it('gives up on a slow answer, and puts no photo in after that', () => {
    const {result, rerender} = render(nothingYet)
    act(() => void jest.advanceTimersByTime(MAX_HERO_WAIT_MS))
    expect(result.current.waiting).toBe(false)
    rerender({waits: true, hero: member('late.jpg'), answered: true})
    expect(result.current.hero).toBeNull()
  })

  it('gives up on a slow photo, and keeps its place', () => {
    const hero = member('slow.jpg')
    const {result, rerender} = render(nothingYet)
    rerender({waits: true, hero, answered: true})
    act(() => void jest.advanceTimersByTime(MAX_HERO_WAIT_MS))
    expect(result.current).toMatchObject({waiting: false, hero})
  })

  it('holds nothing back on the website', () => {
    const {result, rerender} = render({...nothingYet, waits: false})
    expect(result.current.waiting).toBe(false)
    const hero = member('c.jpg')
    rerender({waits: false, hero, answered: true})
    expect(result.current.hero).toBe(hero)
  })
})
