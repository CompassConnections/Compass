import {
  awaitsMyVote,
  inHeldOrder,
  matchesBallotFilter,
  resolveBallotFilter,
} from 'web/lib/vote-list'

const votes = [
  {id: 1, status: 'voting_open'},
  {id: 2, status: 'voting_open'},
  {id: 3, status: 'implemented'},
]

const resolve = (over: Partial<Parameters<typeof resolveBallotFilter>[0]>) =>
  resolveBallotFilter({
    chosen: undefined,
    ballotsKnown: true,
    statusFilter: 'voting_open',
    votes,
    choices: {},
    keptIds: [],
    ...over,
  })

describe('resolveBallotFilter', () => {
  it('opens on the proposals the member has not voted on', () => {
    expect(resolve({choices: {1: 1}})).toBe('unvoted')
  })

  it('shows all of them once no open proposal is left to vote on', () => {
    expect(resolve({choices: {1: 1, 2: -1}})).toBe('all')
  })

  it('counts an abstention as a vote', () => {
    expect(resolve({choices: {1: 0, 2: 0}})).toBe('all')
  })

  it('does not narrow a status nobody can vote on any more', () => {
    expect(resolve({statusFilter: 'implemented'})).toBe('all')
    expect(resolve({statusFilter: 'all'})).toBe('all')
  })

  it('keeps what the member picked, under any status', () => {
    expect(resolve({chosen: 'voted', statusFilter: 'implemented'})).toBe('voted')
    expect(resolve({chosen: 'unvoted', choices: {1: 1, 2: 1}})).toBe('unvoted')
    expect(resolve({chosen: 'all'})).toBe('all')
  })

  it('does not filter a visitor, whatever was picked before signing out', () => {
    expect(resolve({ballotsKnown: false, choices: undefined})).toBe('all')
    expect(resolve({ballotsKnown: false, chosen: 'unvoted'})).toBe('all')
  })

  it('stays on "not yet" after the last waiting proposal is voted on from the list', () => {
    // Without the kept id the default would flip to "all" and the whole list would unfold under
    // the card the member is still on.
    expect(resolve({choices: {1: 1, 2: 1}, keptIds: [2]})).toBe('unvoted')
  })
})

describe('matchesBallotFilter', () => {
  const choices = {1: 1, 2: 0}

  it('splits the proposals by the member’s own ballot', () => {
    const ids = [1, 2, 3]
    expect(ids.filter((id) => matchesBallotFilter('unvoted', choices, [], id))).toEqual([3])
    expect(ids.filter((id) => matchesBallotFilter('voted', choices, [], id))).toEqual([1, 2])
    expect(ids.filter((id) => matchesBallotFilter('all', choices, [], id))).toEqual(ids)
  })

  it('keeps a proposal voted on from the list under "not yet", and lists it under "voted" too', () => {
    expect(awaitsMyVote(choices, [1], 1)).toBe(true)
    expect(matchesBallotFilter('unvoted', choices, [1], 1)).toBe(true)
    expect(matchesBallotFilter('voted', choices, [1], 1)).toBe(true)
  })
})

describe('inHeldOrder', () => {
  const byId = (ids: number[]) => ids.map((id) => ({id}))

  it('leaves the order alone when none is held', () => {
    expect(inHeldOrder(byId([3, 1, 2]), undefined)).toEqual(byId([3, 1, 2]))
  })

  it('puts reloaded proposals back in the order held', () => {
    expect(inHeldOrder(byId([2, 3, 1]), [1, 2, 3])).toEqual(byId([1, 2, 3]))
  })

  it('puts a proposal posted since then first', () => {
    expect(inHeldOrder(byId([2, 4, 1]), [1, 2])).toEqual(byId([4, 1, 2]))
  })
})
