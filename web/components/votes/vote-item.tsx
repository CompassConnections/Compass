import {JSONContent} from '@tiptap/core'
import {type DisplayUser} from 'common/api/user-types'
import {type VoteComment} from 'common/comment'
import {convertVoteComment} from 'common/supabase/comment'
import {Row as rowFor} from 'common/supabase/utils'
import {richTextToString} from 'common/util/parse'
import {STANCE_CHOICES, STATUS_CHOICES} from 'common/votes/constants'
import {EyeOff, MessageCircle} from 'lucide-react'
import Link from 'next/link'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {VoteButtons, type VoteChoice} from 'web/components/votes/vote-buttons'
import {VoteEditedMarker} from 'web/components/votes/vote-edited-marker'
import {Avatar} from 'web/components/widgets/avatar'
import {Content} from 'web/components/widgets/editor'
import {eyebrow} from 'web/components/widgets/surface'
import {Tooltip} from 'web/components/widgets/tooltip'
import {useUser} from 'web/hooks/use-user'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

export type Vote = rowFor<'votes'> & {
  votes_for: number
  votes_against: number
  votes_abstain: number
  priority: number
  comment_count: number
  status?: string
  // The highlighted argument on each side, ranked by `get_votes_with_results` and returned as the
  // raw vote_comments row (or null). Ranking lives in SQL so the list and the proposal page agree on
  // which two comments those are without the list downloading every comment to work it out.
  top_for: rowFor<'vote_comments'> | null
  top_against: rowFor<'vote_comments'> | null
}

// Status pill colors. Grouped by outcome rather than by exact status so a reader can tell "this is
// settled and good" from "this is settled and bad" from "this is still moving" at a glance, without
// reading the label.
// No `dark:` overrides here: this palette's ramps (primary-*, green-*, red-*) already invert their
// CSS variables per theme — bg-primary-100/text-primary-700 resolves to a dark bronze pill with light
// legible text under the `dark` class with no extra classes needed. Adding `dark:text-primary-300`
// fought that inversion and landed on a dark-on-dark combination that was unreadable.
export const STATUS_COLOR: Record<string, string> = {
  draft: 'bg-surface-sunken text-fg-muted',
  under_review: 'bg-accent-soft text-accent-fg',
  voting_open: 'bg-accent-soft text-accent-fg',
  voting_closed: 'bg-surface-sunken text-fg-muted',
  accepted: 'bg-success-soft text-success-fg',
  pending: 'bg-success-soft text-success-fg',
  implemented: 'bg-success-soft text-success-fg',
  rejected: 'bg-danger-soft text-danger-fg',
  cancelled: 'bg-danger-soft text-danger-fg',
  superseded: 'bg-surface-sunken text-fg-muted',
  expired: 'bg-surface-sunken text-fg-muted',
  archived: 'bg-surface-sunken text-fg-muted',
}

function StatusPill(props: {status: string}) {
  const {status} = props
  const t = useT()
  return (
    <span
      className={cn(
        'rounded-full px-2.5 py-1 text-caption font-semibold whitespace-nowrap',
        STATUS_COLOR[status] ?? 'bg-surface-sunken text-fg-muted',
      )}
    >
      {t(`vote.status.${status}`, STATUS_CHOICES[status])}
    </span>
  )
}

// Presentational: the creator is looked up once for the whole list and handed down. It used to call
// `useUserInStore` per card, and that hook keys its state on the ids it is given, so every card
// fired its own `get_display_users` with a single id — same request N times over when the same
// person authored several proposals.
export function Creator(props: {creator: DisplayUser | undefined}) {
  const {creator} = props
  if (!creator?.username) return null
  return (
    <Link
      href={`/${creator.username}`}
      className="flex items-center gap-1.5 text-fg-muted hover:text-fg"
    >
      <Avatar username={creator.username} avatarUrl={creator.avatarUrl} size="2xs" noLink />
      {creator.username}
    </Link>
  )
}

// What the author of an anonymous proposal sees in the slot everyone else sees as "Anonymous": their
// own name, so they can tell their proposals apart from the rest, and a pill right next to it saying
// the name is hidden — without it, seeing yourself credited on a proposal you asked to be anonymous
// reads as the setting having failed. Nobody else is ever handed the author of an anonymous
// proposal: `creator_id` is nulled in SQL, and "is this mine" comes from the API as the caller.
export function OwnAnonymousAuthor() {
  const user = useUser()
  const t = useT()
  if (!user) return null
  return (
    <Row className="items-center gap-2">
      <Creator creator={user} />
      <Tooltip
        text={t(
          'vote.anonymous.only_you',
          'Only you can see that you wrote this. Everyone else sees it as anonymous.',
        )}
      >
        <span className="inline-flex items-center gap-1 rounded-full bg-surface-sunken px-2 py-0.5 text-caption font-medium text-fg-muted whitespace-nowrap">
          <EyeOff className="size-icon-xs shrink-0" aria-hidden />
          {t('vote.detail.anonymous_author', 'Anonymous')}
        </span>
      </Tooltip>
    </Row>
  )
}

// A short taste of each side's case, so the list itself carries some of the discussion rather than
// only a comment count. A count tells you a thread exists; this tells you whether it raised anything
// that should change your mind before you hit a vote button that is right there on the card.
function ArgumentPreview(props: {voteId: number; comment: VoteComment; stance: 'for' | 'against'}) {
  const {voteId, comment, stance} = props
  const t = useT()

  return (
    <Link
      href={`/vote/${voteId}#comment-${comment.id}`}
      className={cn(
        'group flex flex-col gap-1 border-l-2 py-1 pl-3 pr-2',
        'transition-colors hover:bg-surface-sunken',
        stance === 'for' ? 'border-success' : 'border-danger',
      )}
    >
      <span
        className={cn(
          'text-caption font-bold uppercase tracking-wide',
          stance === 'for' ? 'text-success-fg' : 'text-danger-fg',
        )}
      >
        {stance === 'for'
          ? t('vote.stance.for', STANCE_CHOICES.for)
          : t('vote.stance.against', STANCE_CHOICES.against)}
      </span>
      {/* Plain text, not <Content>: a rendered rich-text body would drag its own headings, images
          and spacing into a three-line teaser. */}
      <p className="line-clamp-3 text-small text-fg-muted">{richTextToString(comment.content)}</p>
      <span className="text-caption text-fg-subtle group-hover:text-accent-fg">
        {comment.userName}
      </span>
    </Link>
  )
}

export function VoteItem(props: {
  vote: Vote
  creator?: DisplayUser
  userChoice?: VoteChoice
  /** Whether the viewer wrote this proposal — the only way an anonymous one gets a byline. */
  isMine?: boolean
  onVoted?: () => void | Promise<void>
}) {
  const {vote, creator, userChoice, isMine, onVoted} = props
  const t = useT()
  const topFor = vote.top_for ? convertVoteComment(vote.top_for) : undefined
  const topAgainst = vote.top_against ? convertVoteComment(vote.top_against) : undefined
  return (
    // A row between hairlines, like the compatibility prompts, not a card: the argument previews
    // inside are already boxes, and a box in a box in a list of boxes left nothing reading as the
    // unit.
    <Col className="border-line border-b py-6 first:pt-2">
      <Row className="items-start justify-between gap-3">
        {/* The title is the permalink: a proposal needs its own URL before its discussion can be
            linked to from a notification, a message, or anywhere else. */}
        <Link
          href={`/vote/${vote.id}`}
          className="font-heading font-medium text-lead text-fg leading-snug hover:text-accent-fg"
        >
          {vote.title}
        </Link>
        {vote.status && <StatusPill status={vote.status} />}
      </Row>

      <Col className="mt-1 text-small text-fg-muted">
        <Content className="w-full" content={vote.description as JSONContent} />
      </Col>

      {(topFor || topAgainst) && (
        <Col className="mt-3 gap-2">
          <p className={cn(eyebrow, 'text-fg-subtle')}>
            {t('vote.comments.highlighted', 'Highlighted arguments')}
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {topFor && <ArgumentPreview voteId={vote.id} comment={topFor} stance="for" />}
            {topAgainst && (
              <ArgumentPreview voteId={vote.id} comment={topAgainst} stance="against" />
            )}
          </div>
        </Col>
      )}

      <Row className="mt-3 items-center justify-between gap-2 flex-wrap text-small">
        <Row className="items-center gap-3">
          {!vote.is_anonymous ? (
            <Creator creator={creator} />
          ) : isMine ? (
            <OwnAnonymousAuthor />
          ) : (
            <span />
          )}
          <VoteEditedMarker voteId={vote.id} editedTime={vote.edited_time} />
          <Link
            href={`/vote/${vote.id}`}
            className="text-fg-subtle hover:text-accent-fg inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <MessageCircle className="size-icon-sm shrink-0" aria-hidden />
            {vote.comment_count
              ? `${vote.comment_count} ${
                  vote.comment_count === 1
                    ? t('vote.comments.count_one', 'comment')
                    : t('vote.comments.count_other', 'comments')
                }`
              : t('vote.comments.start_plain', 'Start the discussion')}
          </Link>
        </Row>
        {!!vote.priority && (
          <span className="rounded-full bg-accent-soft px-2.5 py-1 text-caption font-semibold text-accent-fg">
            {t('vote.priority', 'Priority')} {vote.priority.toFixed(0)}%
          </span>
        )}
      </Row>

      <Row className="mt-4">
        <VoteButtons
          voteId={vote.id}
          counts={{
            for: vote.votes_for,
            abstain: vote.votes_abstain,
            against: vote.votes_against,
          }}
          userChoice={userChoice}
          onVoted={onVoted}
          disabled={vote.status !== 'voting_open'}
        />
      </Row>
    </Col>
  )
}
