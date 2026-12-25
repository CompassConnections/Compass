import {HEARD_ABOUT_CHANNEL_LABELS, type HeardAboutChannel} from 'common/heard-about'
import {
  PLACE_SUGGESTIONS_PAGE_SIZE,
  PlaceSuggestion,
  PlaceSuggestionSource,
} from 'common/place-suggestions'
import {useEffect, useState} from 'react'
import {adminList, AdminNotAuthorized, AdminPage, adminRow} from 'web/components/admin/admin-layout'
import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {RelativeTimestamp} from 'web/components/relative-timestamp'
import {linkClass} from 'web/components/widgets/site-link'
import {UserAvatarAndBadge} from 'web/components/widgets/user-link'
import {useAdmin} from 'web/hooks/use-admin'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {cn} from 'web/lib/util/cn'

// The question each answer was given, since the same column holds both.
const SOURCE_LABELS: Record<PlaceSuggestionSource, string> = {
  signup: 'Heard about Compass (sign-up)',
  referrals: 'Suggested place (/referrals)',
}

/**
 * Where members heard about Compass and the places they suggest posting it, newest first
 * (common/src/place-suggestions.ts). Not linked from anywhere a member sees.
 */
export default function AdminPlaces() {
  const isAdmin = useAdmin()
  const authorized = isAdmin

  const [limit, setLimit] = useState(PLACE_SUGGESTIONS_PAGE_SIZE)
  const {data, refresh} = useAPIGetter('get-place-suggestions', authorized ? {limit} : undefined)

  // Keep the last answer on screen while "Load more" asks again, as /admin/contact does.
  const [shown, setShown] = useState(data)
  useEffect(() => {
    if (data) setShown(data)
  }, [data])
  const loading = !data

  if (!authorized) return <AdminNotAuthorized />

  const suggestions = shown?.suggestions ?? []

  return (
    <AdminPage
      title="Places"
      meta={shown ? `${shown.total} in all` : 'Loading…'}
      intro="Where members say they heard about Compass, from the optional question on the sign-up name step (the channel they tapped, the group or subreddit they named and, when they said, which post), and the places they suggest from /referrals. When a referrer link was used, the sign-up question asked where they saw the link. Visible to admins only; members were told that nothing is posted in their name."
      onRefresh={refresh}
    >
      <Col className="gap-6">
        {shown && suggestions.length === 0 && (
          <div className="text-fg-muted text-small">No answer yet.</div>
        )}

        {suggestions.length > 0 && (
          <ol className={cn(adminList, loading && 'opacity-60')}>
            {suggestions.map((s) => (
              <PlaceRow key={s.id} suggestion={s} />
            ))}
          </ol>
        )}

        {shown && suggestions.length < shown.total && (
          <Button
            className="self-start"
            color="secondary"
            size="sm"
            loading={loading}
            onClick={() => setLimit((l) => l + PLACE_SUGGESTIONS_PAGE_SIZE)}
          >
            Load more ({shown.total - suggestions.length} left)
          </Button>
        )}
      </Col>
    </AdminPage>
  )
}

function PlaceRow(props: {suggestion: PlaceSuggestion}) {
  const {member, source, place, note, channel, createdTime} = props.suggestion
  // A sign-up answer asked in steps (common/src/heard-about.ts): the channel tapped, the group or
  // subreddit as the place, and which post as the note. Someone who named no group has the
  // channel as their place, so it is not printed twice.
  const channelLabel = HEARD_ABOUT_CHANNEL_LABELS[channel as HeardAboutChannel]

  return (
    <li className={cn(adminRow, 'flex flex-col gap-2')}>
      <Row className="flex-wrap items-start justify-between gap-x-4 gap-y-1">
        {member ? (
          <UserAvatarAndBadge user={member} />
        ) : (
          <span className="text-fg-muted">Deleted account</span>
        )}
        <Row className="items-baseline gap-3">
          <span className="text-fg-muted text-small">{SOURCE_LABELS[source]}</span>
          <RelativeTimestamp time={createdTime} className="text-fg-muted text-small" />
        </Row>
      </Row>

      {channelLabel && channelLabel !== place && (
        <span className="text-fg-muted text-small">{channelLabel}</span>
      )}

      <Place text={place} />

      {note &&
        (channel ? (
          <Col className="gap-1">
            <span className="text-fg-muted text-small">Which post</span>
            <Place text={note} />
          </Col>
        ) : (
          <p className="text-fg-muted max-w-prose whitespace-pre-wrap text-small">{note}</p>
        ))}
    </li>
  )
}

/** The place as typed. A link is made clickable, and opens elsewhere. */
function Place(props: {text: string}) {
  const {text} = props
  if (/^https?:\/\/\S+$/i.test(text)) {
    return (
      <a
        href={text}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className={cn('text-fg max-w-prose font-medium break-all', linkClass)}
      >
        {text}
      </a>
    )
  }
  return <div className="text-fg max-w-prose font-medium break-words">{text}</div>
}
