import {touchDrag} from 'web/components/widgets/slider'

// A finger that lands on a slider is usually scrolling the page. These are the three things it can
// turn out to be doing, and what each does to the value.
describe('touchDrag', () => {
  const at = (clientX: number, clientY: number) => ({clientX, clientY})

  it('holds the value back while a finger moves down the page, and puts nothing back', () => {
    const drag = touchDrag()
    drag.down(at(100, 100), [30], true)
    // Radix reports the value under the finger as soon as it lands on the track.
    expect(drag.holds([55])).toBe(true)
    drag.move(at(102, 130))
    expect(drag.holds([56])).toBe(true)
    // The browser takes the gesture to scroll: nothing was applied, so nothing to undo.
    expect(drag.cancel()).toBeUndefined()
  })

  it('lets the value through once the finger has moved sideways', () => {
    const drag = touchDrag()
    drag.down(at(100, 100), [30], false)
    drag.move(at(102, 101))
    expect(drag.holds([31])).toBe(true)
    drag.move(at(110, 102))
    expect(drag.holds([35])).toBe(false)
    // Still a drag when the finger drifts down afterwards.
    drag.move(at(112, 160))
    expect(drag.holds([36])).toBe(false)
    expect(drag.up()).toBeUndefined()
  })

  it('does not take a diagonal that is more down than across for a drag', () => {
    const drag = touchDrag()
    drag.down(at(100, 100), [30], false)
    drag.move(at(110, 125))
    expect(drag.holds([35])).toBe(true)
  })

  it('applies the value of a tap on the track when the finger lifts', () => {
    const drag = touchDrag()
    drag.down(at(100, 100), [30], true)
    expect(drag.holds([55])).toBe(true)
    expect(drag.up()).toEqual([55])
  })

  it('leaves the value alone when a thumb is tapped with a slight wobble', () => {
    const drag = touchDrag()
    drag.down(at(100, 100), [30], false)
    drag.move(at(102, 100))
    expect(drag.holds([31])).toBe(true)
    expect(drag.up()).toBeUndefined()
  })

  it('puts the value back when the browser takes a gesture that had begun as a drag', () => {
    const drag = touchDrag()
    drag.down(at(100, 100), [18, 40], false)
    drag.move(at(106, 104))
    expect(drag.holds([20, 40])).toBe(false)
    expect(drag.cancel()).toEqual([18, 40])
  })

  it('holds nothing back for a mouse or the keyboard', () => {
    const drag = touchDrag()
    expect(drag.holds([31])).toBe(false)
    drag.down(at(100, 100), [30], true)
    drag.clear()
    expect(drag.holds([55])).toBe(false)
  })

  it('forgets a gesture once it has ended', () => {
    const drag = touchDrag()
    drag.down(at(100, 100), [30], true)
    drag.holds([55])
    drag.up()
    expect(drag.holds([60])).toBe(false)
    expect(drag.up()).toBeUndefined()
  })
})
