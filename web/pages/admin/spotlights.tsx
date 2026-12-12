import {CheckIcon, LockClosedIcon} from '@heroicons/react/20/solid'
import {IS_LOCAL} from 'common/hosting/constants'
import {
  AdminSpotlight,
  formatSpotlightLocation,
  getSpotlightDraftError,
  MAX_SPOTLIGHT_QUOTE_LENGTH,
  MAX_SPOTLIGHT_TAGS,
  MIN_SPOTLIGHT_QUOTE_LENGTH,
  SPOTLIGHT_STATUS_LABELS,
  SpotlightCandidate,
  SpotlightStatus,
} from 'common/profiles/spotlights'
import {groupBy} from 'lodash'
import {useState} from 'react'
import toast from 'react-hot-toast'
import {
  AdminField,
  adminList,
  AdminNotAuthorized,
  AdminPage,
  adminRow,
  AdminSection,
} from 'web/components/admin/admin-layout'
import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {Content} from 'web/components/widgets/editor'
import {ExpandingInput} from 'web/components/widgets/expanding-input'
import {fieldWidth} from 'web/components/widgets/form-field'
import {Input} from 'web/components/widgets/input'
import {linkClass} from 'web/components/widgets/site-link'
import {useAdmin} from 'web/hooks/use-admin'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {api} from 'web/lib/api'
import {cn} from 'web/lib/util/cn'

/**
 * The editorial desk for home-page member spotlights.
 *
 * Admins only, not mods — see `throwErrorIfNotAdmin`. Putting a real member's face and words on the
 * logged-out front page is a publishing decision, not a moderation one.
 *
 * The page is two halves and the order is the workflow: consenting members who have no card yet
 * (write one), then every card that exists (publish, re-order, re-capture, take down).
 */

const STATUS_ORDER: SpotlightStatus[] = ['draft', 'live', 'retired']

const GROUP_NOTE: Record<SpotlightStatus, string> = {
  draft: 'Written but not shown. Publishing puts it straight on the home page.',
  live: 'On the home page right now. Highest rank sits first in the rail.',
  retired: 'Was live, then pulled. Publishing puts it back as it was.',
}

export default function AdminSpotlights() {
  const isAdmin = useAdmin()
  const {data, refresh} = useAPIGetter('get-spotlights-admin', {})

  if (!(isAdmin || IS_LOCAL)) return <AdminNotAuthorized />

  const spotlights = data?.spotlights ?? []
  const candidates = data?.candidates ?? []
  const byStatus = groupBy(spotlights, 'status')

  return (
    <AdminPage
      title="Member spotlights"
      meta={`${spotlights.length} card${spotlights.length === 1 ? '' : 's'}, ${candidates.length} waiting for one`}
      intro={
        <>
          Everything here is a snapshot. The card keeps the name, age, city, photo and headline as
          they were when you captured them, so a member cannot edit the home page by editing their
          profile. Use “Re-capture” when they ask for an update.
        </>
      }
      onRefresh={refresh}
    >
      <AdminSection
        title="Consented, no card yet"
        count={candidates.length}
        note="Members opt in from their settings, under Data & Privacy. A members-only profile can be shown too: the card is public, and its link shows a signed-out visitor the sign-up prompt."
      >
        {candidates.length === 0 ? (
          <div className="text-fg-muted text-small">Nobody new.</div>
        ) : (
          <div className={adminList}>
            {candidates.map((c) => (
              <CandidateRow key={c.userId} candidate={c} onCreated={refresh} />
            ))}
          </div>
        )}
      </AdminSection>

      {STATUS_ORDER.map((status) => {
        const rows = byStatus[status] ?? []
        if (!rows.length) return null
        return (
          <AdminSection
            key={status}
            title={SPOTLIGHT_STATUS_LABELS[status]}
            count={rows.length}
            note={GROUP_NOTE[status]}
          >
            <div className={adminList}>
              {rows.map((s) => (
                <SpotlightRow key={s.id} spotlight={s} onChanged={refresh} />
              ))}
            </div>
          </AdminSection>
        )
      })}
    </AdminPage>
  )
}

/** Name, age, and the username as a link to the profile. */
function SpotlightName({
  name,
  age,
  username,
}: {
  name: string
  age?: number | null
  username?: string | null
}) {
  return (
    <div className="truncate">
      <span className="text-fg font-medium">
        {name}
        {age ? `, ${age}` : ''}
      </span>{' '}
      {username && (
        <a
          className={cn('text-fg-muted text-small', linkClass)}
          href={`/${username}`}
          target="_blank"
          rel="noreferrer"
        >
          @{username}
        </a>
      )}
    </div>
  )
}

/**
 * Said on the row of a member whose profile is members-only. Nothing is wrong and nothing is owed:
 * the card is served like any other. It is there because the card is also a link, and for these
 * members a visitor who follows it without an account reads "shares their profile with members
 * only" and a sign-up button, not the profile.
 *
 * Two words and no more: on a phone the name shares its row with the buttons, and the sentence that
 * explains the mark wrapped to five lines there. It is said once, in the note under "Consented, no
 * card yet".
 */
function MembersOnlyMark() {
  return (
    <div className="text-fg-muted mt-1 flex items-center gap-1 text-small">
      <LockClosedIcon className="size-icon-sm flex-none" aria-hidden />
      Members-only profile
    </div>
  )
}

/** The validator returns snake_case codes; say them as a sentence. */
const draftErrorText = (error: string) => {
  const text = error.replace(/_/g, ' ')
  return text.charAt(0).toUpperCase() + text.slice(1) + '.'
}

/** Split "a, b, c" into chips, dropping blanks so a trailing comma is not a tag. */
const parseTags = (raw: string) =>
  raw
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, MAX_SPOTLIGHT_TAGS)

/**
 * One consenting member, with their bio ready to cut down.
 *
 * The bio is shown in full rather than pre-truncated into the quote box: picking the good sentence is
 * the entire job this page exists for, and prefilling the first 200 characters would quietly make
 * "the opening of the bio" the house style.
 */
function CandidateRow({
  candidate: c,
  onCreated,
}: {
  candidate: SpotlightCandidate
  onCreated: () => void
}) {
  const [open, setOpen] = useState(false)
  const [quote, setQuote] = useState('')
  const [quoteContext, setQuoteContext] = useState('')
  const [tags, setTags] = useState('')
  const [busy, setBusy] = useState(false)

  const error = getSpotlightDraftError({quote, quoteContext, tags: parseTags(tags)})

  const create = async () => {
    setBusy(true)
    try {
      await api('create-spotlight', {
        userId: c.userId,
        quote: quote.trim(),
        quoteContext: quoteContext.trim() || null,
        tags: parseTags(tags),
      })
      toast.success(`Draft created for ${c.name}`)
      setOpen(false)
      onCreated()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not create that spotlight')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={adminRow}>
      <Row className="items-center gap-4">
        <div className="min-w-0 flex-1">
          <SpotlightName name={c.name} age={c.age} username={c.username} />
          <div className="text-fg-muted truncate text-small">
            {formatSpotlightLocation(c) ?? 'No location'}
            {c.headline ? `. ${c.headline}` : ''}
          </div>
          {/* Only the yes is worth a mark. Nobody should have to read the absence of a badge as a
              prohibition, but the presence of one is what tells a video shoot which profiles it may
              actually use — and that consent cannot be read off the profile page. */}
          {c.socialConsent && (
            <div className="text-success-fg mt-1 inline-flex items-center gap-1 text-small font-medium">
              <CheckIcon className="size-icon-sm" aria-hidden />
              May be filmed for social media
            </div>
          )}
          {c.membersOnly && <MembersOnlyMark />}
        </div>
        <Button color={open ? 'ghost' : 'secondary'} size="xs" onClick={() => setOpen(!open)}>
          {open ? 'Cancel' : 'Write a card'}
        </Button>
      </Row>

      {open && (
        <Col className="mt-5 gap-5">
          {c.bio ? (
            // Rendered as the member wrote it — headings, lists, emphasis and all. The quote gets
            // copied out of here by hand, and paragraph breaks are most of what makes a passage
            // findable at a glance. A rule marks it as the member's words, not a box in the row.
            <div className="border-line-strong text-fg-muted max-h-96 overflow-y-auto border-l-2 pl-4">
              <Content content={c.bio} size="sm" />
            </div>
          ) : (
            <div className="text-fg-muted text-small">
              No bio text: there is nothing to quote, so this member is probably not a candidate
              yet.
            </div>
          )}
          <AdminField
            label="Quote"
            help={`${quote.trim().length}/${MAX_SPOTLIGHT_QUOTE_LENGTH} characters, at least ${MIN_SPOTLIGHT_QUOTE_LENGTH}. Copy it from the bio above and cut it down.`}
          >
            <ExpandingInput
              className="w-full"
              value={quote}
              onChange={(e) => setQuote(e.target.value)}
              rows={4}
            />
          </AdminField>
          <Row className="flex-wrap gap-4">
            <AdminField label="Context (optional)" className="min-w-60 flex-1">
              <Input
                className="w-full"
                placeholder="On leaving academia"
                value={quoteContext}
                onChange={(e) => setQuoteContext(e.target.value)}
              />
            </AdminField>
            <AdminField
              label="Tags"
              help={`Comma-separated, up to ${MAX_SPOTLIGHT_TAGS}.`}
              className="min-w-60 flex-1"
            >
              <Input className="w-full" value={tags} onChange={(e) => setTags(e.target.value)} />
            </AdminField>
          </Row>
          <Row className="items-center gap-3">
            <Button color="primary" size="sm" disabled={!!error || busy} onClick={create}>
              Create draft
            </Button>
            {error && <span className="text-fg-muted text-small">{draftErrorText(error)}</span>}
          </Row>
        </Col>
      )}
    </div>
  )
}

/** One existing card: publish, re-order, edit the editorial fields, re-capture, take down. */
function SpotlightRow({
  spotlight: s,
  onChanged,
}: {
  spotlight: AdminSpotlight
  onChanged: () => void
}) {
  const [quote, setQuote] = useState(s.quote)
  const [quoteContext, setQuoteContext] = useState(s.quoteContext ?? '')
  const [tags, setTags] = useState(s.tags.join(', '))
  const [busy, setBusy] = useState(false)

  const dirty =
    quote !== s.quote || quoteContext !== (s.quoteContext ?? '') || tags !== s.tags.join(', ')

  const patch = async (props: Parameters<typeof api<'update-spotlight'>>[1]) => {
    setBusy(true)
    try {
      await api('update-spotlight', props)
      onChanged()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'That did not work')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={adminRow}>
      <Row className="flex-wrap items-center gap-4">
        <div className="min-w-0 flex-1">
          <SpotlightName name={s.name} age={s.age} username={s.username} />
          <div className="text-fg-muted truncate text-small">
            {formatSpotlightLocation(s) ?? 'No location'}. Captured{' '}
            {new Date(s.capturedTime).toLocaleDateString()}.
          </div>
          {s.membersOnly && <MembersOnlyMark />}
        </div>
        <Row className="flex-wrap items-center gap-2">
          {s.status !== 'live' && (
            <Button
              color="secondary"
              size="xs"
              disabled={busy || !s.consents || !s.isMember}
              onClick={() => patch({id: s.id, status: 'live'})}
            >
              Publish
            </Button>
          )}
          {s.status === 'live' && (
            <Button
              color="danger-outline"
              size="xs"
              disabled={busy}
              onClick={() => patch({id: s.id, status: 'retired'})}
            >
              Take down
            </Button>
          )}
          <Button
            color="secondary"
            size="xs"
            disabled={busy}
            onClick={() => patch({id: s.id, refreshSnapshot: true})}
          >
            Re-capture
          </Button>
        </Row>
      </Row>

      {/* Consent withdrawn while the card is live is the one state that needs to stand out: the
          public endpoint has already stopped serving it, so the rail is silently short until someone
          retires it. */}
      {!s.consents && (
        <div className="border-danger bg-danger-soft text-danger-fg mt-3 border-l-2 py-2 pl-3 text-small font-medium">
          Consent withdrawn. The card is already hidden from the public; take it down.
        </div>
      )}

      {/* Paused is not withdrawn: nothing is owed, the card returns with the member. Said here so a
          short rail, or a Publish button that does nothing, has its reason beside it. */}
      {s.consents && !s.isMember && (
        <div className="border-warning bg-warning-soft text-warning-fg mt-3 border-l-2 py-2 pl-3 text-small font-medium">
          {s.status === 'live'
            ? 'Profile paused or account suspended. The card is hidden from the public until the member is back.'
            : 'Profile paused or account suspended. It can be published once the member is back.'}
        </div>
      )}

      <Col className="mt-5 gap-5">
        <AdminField label="Quote">
          <ExpandingInput
            className="w-full"
            value={quote}
            onChange={(e) => setQuote(e.target.value)}
            rows={3}
          />
        </AdminField>
        <Row className="flex-wrap items-end gap-4">
          <AdminField label="Context (optional)" className="min-w-60 flex-1">
            <Input
              className="w-full"
              value={quoteContext}
              onChange={(e) => setQuoteContext(e.target.value)}
            />
          </AdminField>
          <AdminField label="Tags" className="min-w-60 flex-1">
            <Input className="w-full" value={tags} onChange={(e) => setTags(e.target.value)} />
          </AdminField>
          <AdminField label="Rank" className={fieldWidth.short}>
            <Input
              className="w-full"
              type="number"
              defaultValue={s.featuredRank ?? ''}
              disabled={busy}
              onBlur={(e) => {
                const raw = e.target.value.trim()
                const next = raw === '' ? null : Number(raw)
                if (next !== s.featuredRank) patch({id: s.id, featuredRank: next})
              }}
            />
          </AdminField>
          <Button
            color="primary"
            size="lg"
            disabled={
              busy ||
              !dirty ||
              !!getSpotlightDraftError({quote, quoteContext, tags: parseTags(tags)})
            }
            onClick={() =>
              patch({
                id: s.id,
                quote: quote.trim(),
                quoteContext: quoteContext.trim() || null,
                tags: parseTags(tags),
              })
            }
          >
            Save changes
          </Button>
        </Row>
      </Col>
    </div>
  )
}
