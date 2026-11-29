import {
  MIN_FIRST_MESSAGES_FOR_REPLY_RATE,
  MIN_REPLIES_FOR_REPLY_TIME,
  replyTimeBucket,
  toReplyStats,
} from 'common/profiles/reply-stats'

const HOUR = 3600_000
const DAY = 24 * HOUR

describe('toReplyStats', () => {
  it('shows nothing to others under the minimum of first messages', () => {
    expect(
      toReplyStats(
        {received: MIN_FIRST_MESSAGES_FOR_REPLY_RATE - 1, replied: 4, medianReplyMs: HOUR},
        false,
      ),
    ).toBeNull()
  })

  it('shows the rounded percentage at the minimum', () => {
    expect(toReplyStats({received: 5, replied: 4, medianReplyMs: 2 * DAY}, false)).toEqual({
      replyRate: 80,
      medianReplyMs: 2 * DAY,
    })
    expect(toReplyStats({received: 6, replied: 4, medianReplyMs: null}, false)?.replyRate).toBe(67)
  })

  it('leaves the median out under its own minimum of replies', () => {
    expect(
      toReplyStats(
        {received: 10, replied: MIN_REPLIES_FOR_REPLY_TIME - 1, medianReplyMs: HOUR},
        false,
      ),
    ).toEqual({replyRate: 20, medianReplyMs: null})
    expect(
      toReplyStats({received: 10, replied: MIN_REPLIES_FOR_REPLY_TIME, medianReplyMs: HOUR}, false),
    ).toEqual({replyRate: 30, medianReplyMs: HOUR})
  })

  it('reports 0% rather than nothing when nobody was answered', () => {
    expect(toReplyStats({received: 7, replied: 0, medianReplyMs: null}, false)).toEqual({
      replyRate: 0,
      medianReplyMs: null,
    })
  })

  it('never puts the counts in what others get', () => {
    expect(toReplyStats({received: 9, replied: 9, medianReplyMs: HOUR}, false)).not.toHaveProperty(
      'own',
    )
  })

  it('gives the owner their counts, above and under the minimum', () => {
    expect(toReplyStats({received: 2, replied: 1, medianReplyMs: HOUR}, true)).toEqual({
      replyRate: null,
      medianReplyMs: null,
      own: {received: 2, replied: 1},
    })
    expect(toReplyStats({received: 6, replied: 4, medianReplyMs: HOUR}, true)).toEqual({
      replyRate: 67,
      medianReplyMs: HOUR,
      own: {received: 6, replied: 4},
    })
  })
})

describe('replyTimeBucket', () => {
  it('rounds up, so "within" holds for the median itself', () => {
    expect(replyTimeBucket(10 * 60_000)).toEqual({unit: 'hour', count: 1})
    expect(replyTimeBucket(HOUR)).toEqual({unit: 'hour', count: 1})
    expect(replyTimeBucket(HOUR + 1)).toEqual({unit: 'hours', count: 2})
    expect(replyTimeBucket(DAY)).toEqual({unit: 'hours', count: 24})
    expect(replyTimeBucket(DAY + 1)).toEqual({unit: 'days', count: 2})
    expect(replyTimeBucket(12.2 * DAY)).toEqual({unit: 'days', count: 13})
  })
})
