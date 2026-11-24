import {CompatibilityRankingEntry} from 'common/api/types'
import {IS_LOCAL} from 'common/hosting/constants'
import {Profile} from 'common/profiles/profile'
import Link from 'next/link'
import {useState} from 'react'
import toast from 'react-hot-toast'
import {
  AdminNotAuthorized,
  AdminPage,
  MemberPicker,
  PickedMember,
} from 'web/components/admin/admin-layout'
import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {CompatibilityBreakdownModal} from 'web/components/profile/compatibility-breakdown-modal'
import {Avatar} from 'web/components/widgets/avatar'
import {fieldWidth} from 'web/components/widgets/form-field'
import {linkClass} from 'web/components/widgets/site-link'
import {useAdmin} from 'web/hooks/use-admin'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {api} from 'web/lib/api'
import {cn} from 'web/lib/util/cn'

type PickedUser = PickedMember

const LIMIT = 100

/**
 * Pick a member, see who the algorithm puts first for them, and open any pair's breakdown — the
 * same modal members get, computed from the two full profiles plus the stored prompt score. For
 * checking that the score and the sort behave; nothing here writes.
 */
export default function AdminCompatibilityPage() {
  const isAdmin = useAdmin()
  const [picked, setPicked] = useState<PickedUser | null>(null)

  if (!(isAdmin || IS_LOCAL)) return <AdminNotAuthorized />

  return (
    <AdminPage
      title="Compatibility ranking"
      intro={
        <>
          The {LIMIT} people the Compatible sort would show this member first, in that order: by the
          low end of the likely range, the point estimate breaking ties. Every stored pair counts,
          including members not currently looking for matches. Nothing here writes.
        </>
      }
    >
      <Col className="gap-8">
        <div className={fieldWidth.medium}>
          <MemberPicker picked={picked} setPicked={setPicked} />
        </div>
        {picked && <Ranking picked={picked} />}
      </Col>
    </AdminPage>
  )
}

/** The full profile of a member, with `user` folded in, as the breakdown needs it. */
const loadProfile = async (username: string): Promise<Profile | null> => {
  const {user, profile} = await api('get-profile', {username})
  if (!user || !profile) return null
  return {...profile, user}
}

function Ranking(props: {picked: PickedUser}) {
  const {picked} = props
  const {data: entries} = useAPIGetter('get-compatibility-ranking', {
    userId: picked.id,
    limit: LIMIT,
  })
  // The picked member's full profile, loaded once; the other side of each pair, loaded on demand
  // and kept, so reopening a breakdown costs nothing.
  const {data: viewer} = useAPIGetter('get-profile', {username: picked.username})
  const [profiles, setProfiles] = useState<Record<string, Profile>>({})
  const [openFor, setOpenFor] = useState<CompatibilityRankingEntry | null>(null)
  const [loading, setLoading] = useState<string | null>(null)

  const viewerProfile: Profile | null =
    viewer?.user && viewer.profile ? {...viewer.profile, user: viewer.user} : null

  const openBreakdown = async (entry: CompatibilityRankingEntry) => {
    if (!profiles[entry.userId]) {
      setLoading(entry.userId)
      try {
        const profile = await loadProfile(entry.username)
        if (!profile) {
          toast.error(`Could not load ${entry.name}'s profile`)
          return
        }
        setProfiles((p) => ({...p, [entry.userId]: profile}))
      } finally {
        setLoading(null)
      }
    }
    setOpenFor(entry)
  }

  if (!entries) return <p className="text-fg-muted text-small">Loading…</p>
  if (entries.length === 0) {
    return (
      <p className="text-fg-muted text-small">
        No stored pairs for {picked.name}. Either every pair hits a dealbreaker, or the cache has
        not been rebuilt since they joined.
      </p>
    )
  }

  const other = openFor ? profiles[openFor.userId] : undefined

  return (
    <Col className="overflow-x-auto">
      <div className="text-fg-muted grid min-w-160 grid-cols-[2rem_1fr_7rem_7rem_5rem_6rem] items-center gap-3 px-2 pb-2 text-caption font-medium">
        <span>Rank</span>
        <span>Member</span>
        <span className="text-right">Overall</span>
        <span className="text-right">Prompts</span>
        <span className="text-right">Shared answers</span>
        <span />
      </div>
      {entries.map((entry, i) => (
        <div
          key={entry.userId}
          className="border-line grid min-w-160 grid-cols-[2rem_1fr_7rem_7rem_5rem_6rem] items-center gap-3 border-t px-2 py-2.5"
          data-testid="compatibility-ranking-row"
        >
          <span className="text-fg-muted text-small tabular-nums">{i + 1}</span>
          <Row className="min-w-0 items-center gap-2">
            <Avatar username={entry.username} avatarUrl={entry.avatarUrl} size="xs" noLink />
            <Link
              href={`/${entry.username}`}
              target="_blank"
              className={cn('truncate font-medium', linkClass)}
            >
              {entry.name}
            </Link>
          </Row>
          <ScoreCell score={entry.score} low={entry.low} high={entry.high} />
          {entry.prompt ? (
            <ScoreCell score={entry.prompt.score} low={entry.prompt.low} high={entry.prompt.high} />
          ) : (
            <span className="text-fg-muted text-right text-small">—</span>
          )}
          <span className="text-fg-muted text-right text-small tabular-nums">
            {entry.sharedAnswers ?? 0}
          </span>
          <Button
            color="secondary"
            size="2xs"
            loading={loading === entry.userId}
            disabled={!viewerProfile}
            onClick={() => openBreakdown(entry)}
          >
            Breakdown
          </Button>
        </div>
      ))}
      {openFor && other && viewerProfile && (
        <CompatibilityBreakdownModal
          open
          setOpen={(open) => !open && setOpenFor(null)}
          viewer={viewerProfile}
          profile={other}
          compatibility={openFor}
        />
      )}
    </Col>
  )
}

function ScoreCell(props: {score: number; low?: number; high?: number}) {
  const {score, low, high} = props
  const pct = (v: number) => Math.round(v * 100)
  return (
    <span className="text-right text-small tabular-nums">
      <span className="text-fg font-medium">{pct(score)}%</span>
      {low != null && high != null && (
        <span className="text-fg-muted text-caption">
          {' '}
          {pct(low)}–{pct(high)}
        </span>
      )}
    </span>
  )
}
