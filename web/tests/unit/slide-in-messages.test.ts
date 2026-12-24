/** @jest-environment jsdom */
import {cssTimeToMs, slideInMessages} from 'web/lib/slide-in-messages'

describe('cssTimeToMs', () => {
  it('reads a token as written and as minified', () => {
    expect(cssTimeToMs('300ms')).toBe(300)
    expect(cssTimeToMs(' .3s')).toBe(300)
    expect(cssTimeToMs('1s')).toBe(1000)
    expect(cssTimeToMs('')).toBe(0)
  })
})

describe('slideInMessages', () => {
  const element = () => {
    const el = document.createElement('div')
    el.style.setProperty('--duration-base', '.3s')
    el.animate = jest.fn()
    return el
  }
  const reducedMotion = (matches: boolean) => {
    window.matchMedia = jest.fn().mockReturnValue({matches}) as any
  }

  it('moves the list up and holds the new row still, for the same time', () => {
    reducedMotion(false)
    const [list, row] = [element(), element()]
    slideInMessages(list, [row], 50)
    const [listFrames, listTiming] = (list.animate as jest.Mock).mock.calls[0]
    const [rowFrames, rowTiming] = (row.animate as jest.Mock).mock.calls[0]
    expect(listFrames[0]).toEqual({translate: '0 50px'})
    expect(rowFrames[0]).toEqual({translate: '0 -50px'})
    expect(listTiming.duration).toBe(300)
    expect(rowTiming).toEqual(listTiming)
  })

  it('does nothing with reduced motion, or with nothing to make room for', () => {
    const list = element()
    reducedMotion(true)
    slideInMessages(list, [], 50)
    reducedMotion(false)
    slideInMessages(list, [], 0)
    expect(list.animate).not.toHaveBeenCalled()
  })
})
