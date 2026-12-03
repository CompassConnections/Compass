import {type BallotFilter} from 'common/votes/constants'
import {sortBy} from 'lodash'

/**
 * What the proposals list (`components/votes/vote-info.tsx`) shows a member, as functions of plain
 * values so they can be tested without rendering the page.
 */

/** The member's own ballots, by proposal id. An abstention (0) is a ballot. */
export type MyChoices = Record<number, number>

export const hasVoted = (choices: MyChoices | undefined, voteId: number) =>
  choices?.[voteId] !== undefined

/**
 * Still listed under "not yet": no ballot, or one cast on this page since the member last set the
 * filter (`keptIds`). A card that vanished at the click would take the priority picker with it.
 */
export const awaitsMyVote = (choices: MyChoices | undefined, keptIds: number[], voteId: number) =>
  !hasVoted(choices, voteId) || keptIds.includes(voteId)

/**
 * The "Your vote" filter in force. What the member picked wins. Until they pick, the list opens on
 * the open proposals they have not voted on, the ones they can act on. That default only narrows
 * the opening view: under another status nobody can vote any more, so "not yet" would hide most of
 * the list for no reason, and with no proposal left to vote on it would hide all of it. A visitor,
 * or a member whose ballots could not be read, has no ballots to filter on.
 */
export function resolveBallotFilter(props: {
  chosen: BallotFilter | undefined
  ballotsKnown: boolean
  statusFilter: string
  votes: {id: number; status?: string | null}[] | undefined
  choices: MyChoices | undefined
  keptIds: number[]
}): BallotFilter {
  const {chosen, ballotsKnown, statusFilter, votes, choices, keptIds} = props
  if (!ballotsKnown) return 'all'
  if (chosen) return chosen
  const openAndWaiting =
    statusFilter === 'voting_open' &&
    !!votes?.some((v) => v.status === 'voting_open' && awaitsMyVote(choices, keptIds, v.id))
  return openAndWaiting ? 'unvoted' : 'all'
}

export const matchesBallotFilter = (
  filter: BallotFilter,
  choices: MyChoices | undefined,
  keptIds: number[],
  voteId: number,
) =>
  filter === 'all' ||
  (filter === 'voted' ? hasVoted(choices, voteId) : awaitsMyVote(choices, keptIds, voteId))

/**
 * The proposals in an order taken earlier, whatever order they arrive in now. A vote changes a
 * proposal's "Trending" score, so without this the card just voted on jumps a few places when the
 * tallies reload. A proposal that was not in the held order is one the member just posted: first.
 */
export function inHeldOrder<V extends {id: number}>(votes: V[], heldOrder: number[] | undefined) {
  if (!heldOrder) return votes
  const rank = Object.fromEntries(heldOrder.map((id, i) => [id, i]))
  return sortBy(votes, (v) => rank[v.id] ?? -1)
}
