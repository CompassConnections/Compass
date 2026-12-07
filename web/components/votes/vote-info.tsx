import {JSONContent} from '@tiptap/core'
import {APIError} from 'common/api/utils'
import {MAX_DESCRIPTION_LENGTH} from 'common/envs/constants'
import {debug, logApiError} from 'common/logger'
import {parseJsonContentToText} from 'common/util/parse'
import {
  BALLOT_FILTER_CHOICES,
  BALLOT_FILTERS,
  BallotFilter,
  DEFAULT_ORDER_BY,
  ORDER_BY,
  ORDER_BY_CHOICES,
  OrderBy,
  STATUS_CHOICES,
} from 'common/votes/constants'
import {compact, keyBy, uniq} from 'lodash'
import {Plus} from 'lucide-react'
import Link from 'next/link'
import {useEffect, useMemo, useState} from 'react'
import toast from 'react-hot-toast'
import {Button} from 'web/components/buttons/button'
import {linkifyUrls} from 'web/components/editor/autolink'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {EnglishOnlyWarning} from 'web/components/news/english-only-warning'
import {choiceFromNumber} from 'web/components/votes/vote-buttons'
import {Vote, VoteItem} from 'web/components/votes/vote-item'
import {TextEditor, useTextEditor} from 'web/components/widgets/editor'
import {screenTitle} from 'web/components/widgets/headings'
import {Input} from 'web/components/widgets/input'
import {NewTabLink} from 'web/components/widgets/new-tab-link'
import {Select} from 'web/components/widgets/select'
import {surface} from 'web/components/widgets/surface'
import {useFitsOneLine} from 'web/hooks/use-fits-one-line'
import {useGetter} from 'web/hooks/use-getter'
import {useUser} from 'web/hooks/use-user'
import {useUsersInStore} from 'web/hooks/use-user-supabase'
import {api} from 'web/lib/api'
import {useT} from 'web/lib/locale'
import {getMyProposalIds, getMyVoteChoices, getVotes} from 'web/lib/supabase/votes'
import {cn} from 'web/lib/util/cn'
import {inHeldOrder, matchesBallotFilter, resolveBallotFilter} from 'web/lib/vote-list'

export function VoteComponent() {
  const t = useT()
  const user = useUser()
  const [showForm, setShowForm] = useState(false)
  const [orderBy, setOrderBy] = useState<OrderBy>(DEFAULT_ORDER_BY)

  const {data: votes, refresh: refreshVotes} = useGetter('votes', {orderBy}, getVotes)

  // Which button to highlight on each card, and what the "Your vote" filter goes by. Keyed on the
  // user id rather than fetched once and held, so signing out doesn't leave the previous account's
  // ballots lit up on the cards.
  // The list waits for this answer (see `awaitingBallots`), so a failed read is recorded instead of
  // thrown: the list then shows unfiltered, as it does for a visitor, rather than not at all.
  const [ballotsUnavailable, setBallotsUnavailable] = useState(false)
  const {data: myChoices, refresh: refreshMyChoices} = useGetter(
    'my-vote-choices',
    user ? {userId: user.id} : undefined,
    (params: {userId: string}) =>
      getMyVoteChoices(params).then(
        (choices) => {
          setBallotsUnavailable(false)
          return choices
        },
        (error) => {
          logApiError('get-my-vote-choices', error)
          setBallotsUnavailable(true)
          return undefined
        },
      ),
  )

  // Which cards are the viewer's own anonymous proposals, so those can carry their name where everyone
  // else sees nothing. Same cache entry as the proposal page's "Edit" button.
  const {data: myProposalIds} = useGetter(
    'my-proposal-ids',
    user ? {userId: user.id} : undefined,
    getMyProposalIds,
  )

  // The tallies and the viewer's own ballot come from two queries, so a vote has to invalidate both —
  // refreshing only the tallies would move the counts while the highlight stayed on the old choice.
  const onVoted = async () => {
    await Promise.all([refreshVotes(), refreshMyChoices()])
  }

  // One lookup for every proposal author on the page, rather than one per card. Anonymous proposals
  // are excluded: their card never renders a creator, so fetching them would leak nothing but would
  // still cost a row.
  const creatorIds: string[] = useMemo(() => {
    const ids = ((votes ?? []) as Vote[]).filter((v) => !v.is_anonymous).map((v) => v.creator_id)
    // creator_id is also null once the author has deleted their account.
    return uniq(compact(ids)).sort()
  }, [votes])
  const creators = useUsersInStore(creatorIds, 'vote-creators')
  const creatorsById = useMemo(() => keyBy(creators ?? [], 'id'), [creators])

  const [title, setTitle] = useState<string>('')
  const [editor, setEditor] = useState<any>(null)
  const [isAnonymous, setIsAnonymous] = useState<boolean>(false)
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false)
  // Undefined until the reader picks a chip: the list then opens on the proposals still taking
  // votes, since those are the ones a visitor can act on. See `statusFilter` below.
  const [chosenStatus, setStatusFilter] = useState<string>()
  // Undefined until the member picks one, like the status. See `ballotFilter` below.
  const [chosenBallot, setChosenBallot] = useState<BallotFilter>()
  const [query, setQuery] = useState<string>('')

  // A vote cast on a card must not move the list under the member's hand, and it would twice over:
  // the card stops being "not yet voted" and would vanish, and under "Trending" its score changes and
  // it would jump a few places. A "for" vote is followed by picking a priority on that same card.
  // So a card voted on here stays listed (`keptIds`) until the member sets the filter again, and the
  // list keeps the order it had at the first such vote (`heldOrder`) until they pick another order.
  // Both start empty on the next visit, which is when the list catches up.
  const [keptIds, setKeptIds] = useState<number[]>([])
  const [heldOrder, setHeldOrder] = useState<number[]>()

  const orderedVotes = useMemo(
    () => (votes ? inHeldOrder(votes as Vote[], heldOrder) : undefined),
    [votes, heldOrder],
  )

  const onCardVoted = async (voteId: number) => {
    setKeptIds((ids) => uniq([...ids, voteId]))
    setHeldOrder((order) => order ?? ((votes ?? []) as Vote[]).map((v) => v.id))
    await onVoted()
  }

  const isDescriptionEmpty = useEditorIsEmpty(editor)
  // A title alone used to be enough to post. It isn't: a proposal with no description gives voters
  // nothing to argue with, and the arguments are the whole point of the page.
  const missing = !title.trim()
    ? t('vote.form.needs_title', 'Add a title to post this proposal.')
    : isDescriptionEmpty
      ? t('vote.form.needs_description', 'Add a description: voters decide from it alone.')
      : undefined

  // Only offer statuses that actually appear in this batch of votes — a filter option for a status
  // nothing currently has is a dead end, not a choice.
  const availableStatuses = useMemo(
    () =>
      Object.keys(STATUS_CHOICES).filter((status) => votes?.some((v: Vote) => v.status === status)),
    [votes],
  )

  // Open proposals by default, or every proposal when none is open — an empty list behind a filter
  // the reader never chose would read as "no proposals at all".
  const statusFilter =
    chosenStatus ?? (availableStatuses.includes('voting_open') ? 'voting_open' : 'all')

  // A member's ballots arrive after the proposals. Until they do the list is held back, or it would
  // show every open proposal and then drop most of them.
  const ballotsKnown = !!user && !!myChoices
  const awaitingBallots = !!user && !myChoices && !ballotsUnavailable

  // A member opens on the open proposals they have not voted on yet, the ones they can act on.
  // `resolveBallotFilter` says when that default gives way. Visitors have no ballots to filter on.
  const ballotFilter = resolveBallotFilter({
    chosen: chosenBallot,
    ballotsKnown,
    statusFilter,
    votes,
    choices: myChoices,
    keptIds,
  })

  // The description is tiptap JSON, so searching it means flattening it to text first. Done once per
  // batch of votes rather than inside the filter, or every keystroke would re-walk every document.
  const searchTextById = useMemo(() => {
    const entries = ((votes ?? []) as Vote[]).map((v) => [
      v.id,
      `${v.title ?? ''} ${parseJsonContentToText(v.description as JSONContent)}`.toLowerCase(),
    ])
    return Object.fromEntries(entries) as Record<number, string>
  }, [votes])

  // Every word has to appear somewhere in the title or the description — typing a second word
  // narrows the list, which is what someone hunting for a half-remembered proposal expects.
  const terms = useMemo(() => query.toLowerCase().split(/\s+/).filter(Boolean), [query])

  // Not memoised: it is a pass over a few dozen rows, and the costly part (flattening each
  // description) is already done once in `searchTextById`.
  const filteredVotes = awaitingBallots
    ? undefined
    : orderedVotes?.filter(
        (vote: Vote) =>
          (statusFilter === 'all' || vote.status === statusFilter) &&
          matchesBallotFilter(ballotFilter, myChoices, keptIds, vote.id) &&
          terms.every((term) => (searchTextById[vote.id] ?? '').includes(term)),
      )

  // Sits at the end of the filter row: filtering and sorting are the same kind of control, and belong
  // together. With a single status there is no status filter, so the row is not drawn and the
  // controls join the search row. The status and "Your vote" filters are the same pill as the order:
  // the status was a row of colored chips, which took a line of its own and, beside the "Your vote"
  // filter, read as two filters each with its own "All".
  //
  // The two share a row whenever they fit, which no breakpoint can tell: it depends on the language
  // and on what is selected (`useFitsOneLine`). When they do not fit, wrapping gave two right-aligned
  // lines of different lengths, so they become a grid instead: captions in one column, both pills
  // at one width in the other (`contents` hands each pair's two parts to the grid).
  const showStatusSelect = availableStatuses.length > 1
  const showBallotSelect = !!user && !ballotsUnavailable
  const statusCaption = t('vote.status.label', 'Status:')
  const statusOptions = [
    {value: 'all', label: t('vote.filter.all', 'All')},
    ...availableStatuses.map((status) => ({
      value: status,
      label: t(`vote.status.${status}`, STATUS_CHOICES[status]),
    })),
  ]
  const ballotValue = ballotsKnown ? ballotFilter : (chosenBallot ?? 'unvoted')
  const ballotCaption = t('vote.ballot.label', 'Your vote:')
  const orderCaption = t('vote.order.label', 'Order by:')
  const ballotOptions = BALLOT_FILTERS.map((key) => ({
    value: key,
    label: t(`vote.ballot.${key}`, BALLOT_FILTER_CHOICES[key]),
  }))
  const orderOptions = ORDER_BY.map((key) => ({
    value: key,
    label: t(`vote.sort.${key}`, ORDER_BY_CHOICES[key]),
  }))
  const [controlsEl, setControlsEl] = useState<HTMLDivElement | null>(null)
  const controlsFit = useFitsOneLine(
    controlsEl,
    [
      showStatusSelect && statusCaption,
      showStatusSelect && statusOptions.find((o) => o.value === statusFilter)?.label,
      showBallotSelect && ballotCaption,
      showBallotSelect && ballotOptions.find((o) => o.value === ballotValue)?.label,
      orderCaption,
      orderOptions.find((o) => o.value === orderBy)?.label,
    ].join('|'),
  )
  const controlPair = controlsFit ? 'flex shrink-0 items-center gap-2' : 'contents'
  const listControls = (
    <div
      ref={setControlsEl}
      className={cn(
        'ml-auto items-center text-small',
        controlsFit
          ? 'flex flex-wrap justify-end gap-x-4 gap-y-2'
          : 'grid grid-cols-[auto_auto] gap-2',
      )}
    >
      {showStatusSelect && (
        <div className={controlPair}>
          <span id="status-label" className="text-right text-fg-subtle">
            {statusCaption}
          </span>
          <Select
            id="status"
            aria-labelledby="status-label"
            value={statusFilter}
            onChange={setStatusFilter}
            size="sm"
            className={controlsFit ? undefined : 'w-full'}
            options={statusOptions}
          />
        </div>
      )}
      {/* Shown from the first render for a member, disabled until their ballots are read: appearing
          late it pushed the row onto a second line and the search field down with it. */}
      {showBallotSelect && (
        <div className={controlPair}>
          <span id="ballot-label" className="text-right text-fg-subtle">
            {ballotCaption}
          </span>
          <Select
            id="ballot"
            aria-labelledby="ballot-label"
            value={ballotValue}
            disabled={!ballotsKnown}
            onChange={(value) => {
              setChosenBallot(value)
              setKeptIds([])
            }}
            size="sm"
            className={controlsFit ? undefined : 'w-full'}
            options={ballotOptions}
          />
        </div>
      )}
      <div className={controlPair}>
        <span id="orderBy-label" className="text-right text-fg-subtle">
          {orderCaption}
        </span>
        <Select
          id="orderBy"
          aria-labelledby="orderBy-label"
          value={orderBy}
          onChange={(value) => {
            setOrderBy(value)
            setHeldOrder(undefined)
          }}
          size="sm"
          className={controlsFit ? undefined : 'w-full'}
          options={orderOptions}
        />
      </div>
    </div>
  )

  return (
    <Col className="mx-2 max-w-3xl w-full mx-auto">
      <Row className="items-center justify-between mb-1 gap-3">
        <div>
          <h1 className={cn(screenTitle)}>{t('vote.title', 'Proposals')}</h1>
        </div>
        {/* The page's one primary action, so it gets the primary button and the top-right corner.
            It was a text link ("+ Add a new proposal") under the intro, which is where the sort
            control sat instead. */}
        {user && (
          <Button
            size="sm"
            color={showForm ? 'secondary' : 'primary'}
            className="shrink-0 gap-1.5"
            aria-expanded={showForm}
            onClick={() => setShowForm(!showForm)}
          >
            {!showForm && <Plus className="size-icon-sm" aria-hidden />}
            {showForm ? t('vote.form.cancel', 'Cancel') : t('vote.form.new', 'New proposal')}
          </Button>
        )}
      </Row>

      <p className="custom-link text-small text-fg-muted mt-3">
        {t(
          'vote.discuss.in_app',
          'Open a proposal to read the arguments for and against it before you vote. ',
        )}
        {t('vote.discuss.prefix_other', 'For anything else, use the ')}
        <Link href={'/contact'}>{t('vote.discuss.link_contact', 'contact form')}</Link>.
      </p>

      {/* Hidden, not unmounted, when closed: a half-written proposal survives a stray Cancel. */}
      {user && (
        <Col className={cn('mt-4', !showForm && 'hidden')}>
          <>
            <Col className={cn(surface, 'p-4 sm:p-5 gap-4')}>
              <ProposalGuidance />
              <Col className="gap-1.5">
                <label htmlFor="proposal-title" className="text-small font-semibold text-fg">
                  {t('vote.form.title_label', 'Title')}
                </label>
                <Input
                  id="proposal-title"
                  value={title}
                  placeholder={t(
                    'vote.form.title_placeholder',
                    'e.g. Show the number of arguments on each proposal card',
                  )}
                  className={'w-full'}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                    setTitle(e.target.value)
                  }}
                />
                <p className="text-caption text-fg-subtle">
                  {t(
                    'vote.form.title_hint',
                    'One sentence naming the change itself. Most members read only this line in the list, so "Let members hide their age" beats "About profile privacy".',
                  )}
                </p>
              </Col>
              <Col className="gap-1.5">
                {/* Not a <label>: the editor is a contenteditable div, not a form control, so a
                    label would point at nothing. */}
                <p className="text-small font-semibold text-fg">
                  {t('vote.form.description_label', 'Description')}
                </p>
                <VoteCreator onEditor={(e) => setEditor(e)} />
                <p className="text-caption text-fg-subtle">
                  {t(
                    'vote.form.description_hint',
                    'The problem, the change, who it affects, and what it costs. Everything a voter needs is in here: they cannot ask you before voting.',
                  )}
                </p>
              </Col>
              <Col className="gap-1.5">
                <Row className="items-center gap-2 text-small">
                  <input
                    type="checkbox"
                    id="anonymous"
                    checked={isAnonymous}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setIsAnonymous(e.target.checked)
                    }
                    className="size-icon-sm rounded-field border-line text-accent-fg focus:ring-focus"
                  />
                  <label htmlFor="anonymous" className="text-fg-muted">
                    {t('vote.form.anonymous', 'Anonymous?')}
                  </label>
                </Row>
                <p className="text-caption text-fg-subtle">
                  {t(
                    'vote.form.anonymous_hint',
                    'Your name is hidden from the card and the discussion. You can still reply to arguments, but nobody will know the replies come from the author.',
                  )}
                </p>
              </Col>
              <Row className="items-center justify-end gap-3 flex-wrap">
                {missing && <span className="text-caption text-fg-subtle">{missing}</span>}
                <Button
                  size="sm"
                  color="primary"
                  disabled={!!missing || isSubmitting}
                  loading={isSubmitting}
                  onClick={async () => {
                    if (missing || isSubmitting) return
                    setIsSubmitting(true)
                    linkifyUrls(editor)
                    const data = {
                      title: title.trim(),
                      description: editor.getJSON() as JSONContent,
                      isAnonymous: isAnonymous,
                    }
                    const newVote = await api('create-vote', data)
                      .catch((e) => {
                        // A 403 is a ban or hold: "try again" would be wrong, so say why instead.
                        toast.error(
                          e instanceof APIError && e.code === 403
                            ? e.message
                            : t(
                                'vote.toast.create_failed',
                                'Failed to create vote. Try again or contact us...',
                              ),
                        )
                      })
                      .finally(() => setIsSubmitting(false))
                    if (!newVote) return
                    setTitle('')
                    editor.commands.clearContent()
                    toast.success(t('vote.toast.created', 'Vote created'))
                    debug('Vote created', newVote)
                    setShowForm(false)
                    refreshVotes()
                  }}
                >
                  {t('vote.form.submit', 'Submit')}
                </Button>
              </Row>
            </Col>
          </>
        </Col>
      )}

      {showStatusSelect && (
        <Row className="mt-3 items-center gap-2 flex-wrap">
          {votes && filteredVotes && (
            // Beside the controls when they are stacked, which is two lines tall: the count goes
            // with the first, not halfway between the two. It takes a pill's height then, so its
            // text is level with that pill's label.
            <span
              className={cn(
                'text-caption text-fg-muted tabular-nums',
                !controlsFit && 'inline-flex h-9 items-center self-start',
              )}
            >
              {filteredVotes.length} / {votes.length}
            </span>
          )}
          {listControls}
        </Row>
      )}

      {votes && votes.length > 0 && (
        <Row className="mt-3 items-center gap-3 flex-wrap">
          <Input
            // Deliberately not `type="search"`: Chrome draws its own clear affordance inside the
            // field, doubling the X that `Input` already renders when there's a value.
            searchIcon
            value={query}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setQuery(e.target.value)}
            placeholder={t('vote.search.placeholder', 'Search proposals by keyword...')}
            aria-label={t('vote.search.label', 'Search proposals')}
            // Same shape as the members-page search (`filters/search.tsx`), one size down: this one
            // sits under a row of filters rather than heading the page.
            className="w-full max-w-md"
          />
          {/* The status row already carries the same "shown / total" count, so this one only appears
              when that row doesn't — otherwise the two sit side by side saying the same thing. */}
          {terms.length > 0 && !showStatusSelect && (
            <span className="text-caption text-fg-muted tabular-nums">
              {t('vote.search.matches', 'matching:')} {filteredVotes?.length ?? 0} / {votes.length}
            </span>
          )}
          {!showStatusSelect && listControls}
        </Row>
      )}

      <EnglishOnlyWarning />

      {filteredVotes && filteredVotes.length > 0 ? (
        <Col className={'mt-6'}>
          {filteredVotes.map((vote: Vote) => {
            return (
              <VoteItem
                key={vote.id}
                vote={vote}
                creator={vote.creator_id ? creatorsById[vote.creator_id] : undefined}
                userChoice={choiceFromNumber(myChoices?.[vote.id])}
                isMine={myProposalIds?.includes(vote.id)}
                onVoted={() => onCardVoted(vote.id)}
              />
            )
          })}
        </Col>
      ) : filteredVotes && filteredVotes.length === 0 ? (
        <Col className={cn(surface, 'mt-6 items-center gap-1 px-6 py-12 text-center')}>
          <p className="font-heading text-lead text-fg">
            {terms.length > 0
              ? t('vote.empty.search_title', 'No proposals match that search')
              : ballotFilter === 'unvoted'
                ? t('vote.empty.unvoted_title', 'You have voted on all of these')
                : ballotFilter === 'voted'
                  ? t('vote.empty.voted_title', 'You have not voted on any of these')
                  : statusFilter === 'all'
                    ? t('vote.empty.title', 'No proposals yet')
                    : t('vote.empty.filtered_title', 'No proposals with this status')}
          </p>
          <p className="text-small text-fg-muted max-w-sm">
            {terms.length > 0
              ? t(
                  'vote.empty.search_subtitle',
                  'Nothing with those words in its title or description. Try fewer words, or propose it yourself.',
                )
              : statusFilter === 'all' && ballotFilter === 'all'
                ? t('vote.empty.subtitle', 'Be the first to suggest a change to how Compass works.')
                : t('vote.empty.filtered_subtitle', 'Try a different filter above.')}
          </p>
          {terms.length > 0 && (
            <Button size="sm" color="secondary" className="mt-3" onClick={() => setQuery('')}>
              {t('vote.search.clear', 'Clear search')}
            </Button>
          )}
        </Col>
      ) : null}
    </Col>
  )
}

/**
 * The counterpart to `DiscussionGuidance` on the proposal page, and for the same reason: it sits
 * above the fields rather than behind a "guidelines" link, because a composer already in front of
 * you is exactly what makes someone skip the advice. A proposal is harder to fix after the fact than
 * a comment — once people start voting, editing the text moves the ground under ballots already
 * cast — so the guidance is worth more here than anywhere else on the page.
 */
function ProposalGuidance() {
  const t = useT()

  const points = [
    t(
      'vote.form.guidance.duplicate',
      'Skim the other proposals first. If yours is already there, add your argument to that thread instead.',
    ),
    t(
      'vote.form.guidance.title',
      'Put the change itself in the title, not the topic nor the problem ("my profile layout looks bad"). Someone scrolling the list should be able to tell what they would be voting for without opening it.',
    ),
    t(
      'vote.form.guidance.detail',
      'Describe the problem before the solution: what happens today, why it is worth changing, and what exactly would be different afterwards.',
    ),
    t(
      'vote.form.guidance.cons',
      'Name the strongest objection yourself, and who is worse off if this passes. A proposal that admits its cost gets taken seriously.',
    ),
    t(
      'vote.form.guidance.invite',
      'End with what you are unsure about and what would change your mind.',
    ),
  ]

  return (
    // A rule instead of a panel: inside the composer card, a bordered box around the guidance made
    // three nested rectangles before the first field, and the fields have to be boxes.
    <Col className="gap-2 border-b border-line/70 pb-4">
      <p className="text-small font-semibold text-fg">
        {t('vote.form.guidance.title_heading', 'Write it so people can argue with it')}
      </p>
      <p className="text-small text-fg-muted">
        {t(
          'vote.form.guidance.intro',
          'Every member can vote on this, and most will decide from your text and the arguments under it, not from a conversation with you. That is worth some care:',
        )}
      </p>
      <ul className="list-disc space-y-1.5 pl-5 text-small text-fg-muted marker:text-fg-subtle">
        {points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
      {/* The way out for a proposal that is not ready: the forum's Ideas category holds exactly that
          (docs/forum.md §2). The link opens `/forum` on that category with the form for a new thread
          open; in a new tab on the web, so what is already typed here is not lost. `mt-2`: the list
          has that margin above it, so the same space sits on both sides of it. */}
      <p className="custom-link mt-2 text-small text-fg-muted">
        {t('vote.form.guidance.forum_prefix', 'Not sure yet what exactly to propose? ')}
        <NewTabLink href="/forum?category=ideas&new=1">
          {t('vote.form.guidance.forum_link', 'Start a thread under Ideas in the forum')}
        </NewTabLink>
        {t(
          'vote.form.guidance.forum_suffix',
          ', and propose it here once the idea is clear: a proposal is hard to change after members have voted on it.',
        )}
      </p>
    </Col>
  )
}

/**
 * `useTextEditor` sets `shouldRerenderOnTransaction: false`, so `editor.isEmpty` read during render
 * never updates — the submit button would stay disabled through a whole typed description. Subscribe
 * to the editor's own updates instead, same as `CharacterCounter` in the discussion composer.
 */
function useEditorIsEmpty(editor: any) {
  const [isEmpty, setIsEmpty] = useState(true)

  useEffect(() => {
    if (!editor) {
      setIsEmpty(true)
      return
    }
    const update = () => setIsEmpty(editor.isEmpty)
    update()
    editor.on('update', update)
    return () => {
      editor.off('update', update)
    }
  }, [editor])

  return isEmpty
}

interface VoteCreatorProps {
  defaultValue?: any
  onBlur?: (editor: any) => void
  onEditor?: (editor: any) => void
}

export function VoteCreator({defaultValue, onBlur, onEditor}: VoteCreatorProps) {
  const t = useT()
  const editor = useTextEditor({
    // extensions: [StarterKit],
    max: MAX_DESCRIPTION_LENGTH,
    defaultValue: defaultValue,
    placeholder: t(
      'vote.creator.placeholder',
      'What happens today, what should change, who it affects, what it costs, and what would change your mind…',
    ),
  })

  useEffect(() => {
    onEditor?.(editor)
  }, [editor, onEditor])

  return (
    <div className={'mb-2'}>
      {/*<p>Description</p>*/}
      <TextEditor editor={editor} onBlur={() => onBlur?.(editor)} />
    </div>
  )
}
