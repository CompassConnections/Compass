import {
  fillDelays,
  FillItem,
  HEAD_BEATS,
  HEAD_STEP_MS,
  sequenceMs,
  staggerDelay,
  TAIL_MS,
} from 'web/components/widgets/heatmap-fill-order'

/**
 * The fill order is the part of the map animation with checkable answers: bigger countries go first,
 * ties sweep outward from the largest, and the whole sequence takes the same time however long the tail.
 */

const item = (name: string, count: number, x = 0, y = 0): FillItem => ({
  name,
  count,
  centroid: [x, y],
})

describe('staggerDelay', () => {
  it('gives the head evenly spaced beats', () => {
    for (let i = 0; i < HEAD_BEATS; i++) expect(staggerDelay(i, 40)).toBe(i * HEAD_STEP_MS)
  })

  it('never goes backwards, and tightens through the tail', () => {
    const total = 40
    const delays = Array.from({length: total}, (_, i) => staggerDelay(i, total))
    for (let i = 1; i < total; i++) expect(delays[i]).toBeGreaterThanOrEqual(delays[i - 1])
    const firstTailGap = delays[HEAD_BEATS + 1] - delays[HEAD_BEATS]
    const lastTailGap = delays[total - 1] - delays[total - 2]
    expect(lastTailGap).toBeLessThan(firstTailGap)
  })

  it('ends at the same time whatever the number of countries', () => {
    const end = HEAD_BEATS * HEAD_STEP_MS + TAIL_MS
    expect(staggerDelay(11, 12)).toBe(end)
    expect(staggerDelay(89, 90)).toBe(end)
    expect(sequenceMs(12)).toBe(sequenceMs(90))
  })

  it('handles a list shorter than the head', () => {
    expect(staggerDelay(2, 3)).toBe(2 * HEAD_STEP_MS)
    expect(sequenceMs(0)).toBe(0)
  })
})

describe('fillDelays', () => {
  it('orders by member count, largest first', () => {
    const delays = fillDelays([item('small', 2), item('big', 50), item('mid', 10)])
    expect(delays.get('big')).toBe(0)
    expect(delays.get('mid')).toBe(HEAD_STEP_MS)
    expect(delays.get('small')).toBe(2 * HEAD_STEP_MS)
  })

  it('breaks ties by distance from the largest country', () => {
    const delays = fillDelays([
      item('far', 1, 400, 0),
      item('largest', 30, 100, 100),
      item('near', 1, 110, 100),
      item('middle', 1, 200, 100),
    ])
    expect(delays.get('near')!).toBeLessThan(delays.get('middle')!)
    expect(delays.get('middle')!).toBeLessThan(delays.get('far')!)
  })

  it('leaves out countries with no members', () => {
    const delays = fillDelays([item('someone', 1), item('nobody', 0)])
    expect(delays.has('someone')).toBe(true)
    expect(delays.has('nobody')).toBe(false)
  })

  it('returns nothing for an empty map', () => {
    expect(fillDelays([item('nobody', 0)]).size).toBe(0)
  })
})
