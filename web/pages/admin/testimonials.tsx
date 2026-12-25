import {SPACE_LIST, type SpaceSlug} from 'common/spaces'
import {
  getTestimonialExcerptError,
  MAX_MODERATOR_NOTE_LENGTH,
  MAX_TESTIMONIAL_EXCERPT_LENGTH,
  MIN_TESTIMONIAL_EXCERPT_LENGTH,
  ModTestimonial,
  normalizeTestimonialExcerpt,
  TESTIMONIAL_EXCERPT_CUT,
  TESTIMONIAL_STATUS_LABELS,
  TestimonialStatus,
} from 'common/testimonials/testimonials'
import {groupBy, omit} from 'lodash'
import {useState} from 'react'
import {
  AdminField,
  AdminNotAuthorized,
  AdminPage,
  AdminSection,
} from 'web/components/admin/admin-layout'
import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {TestimonialCard} from 'web/components/testimonials/testimonial-card'
import {
  TestimonialModControls,
  TestimonialPatch,
} from 'web/components/testimonials/testimonial-mod-controls'
import {ExpandingInput} from 'web/components/widgets/expanding-input'
import {fieldWidth} from 'web/components/widgets/form-field'
import {Input} from 'web/components/widgets/input'
import {Select} from 'web/components/widgets/select'
import {linkClass} from 'web/components/widgets/site-link'
import {useAdminOrMod} from 'web/hooks/use-admin'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {api} from 'web/lib/api'
import {cn} from 'web/lib/util/cn'

// Pending first: it is the only group that represents work owed. Rejected last, because it is an
// archive rather than a queue.
const STATUS_ORDER: TestimonialStatus[] = ['pending', 'approved', 'hidden', 'rejected']

const GROUP_NOTE: Record<TestimonialStatus, string> = {
  pending: 'Nobody has seen these yet. Approving one puts it on /testimonials.',
  approved:
    'Live on /testimonials. Featured ones sort to the top. The home page shows three with an excerpt: the first in this order beside the last sign-up button, and the next two of at most 200 characters under the story. A space’s page starts with those set to it.',
  hidden: 'Was live, then taken down. Restoring puts it straight back.',
  rejected: 'Never published. The author can write a new one.',
}

export default function AdminTestimonials() {
  const isMod = useAdminOrMod()

  const {data, refresh} = useAPIGetter('get-testimonials-mod', {})

  const [edits, setEdits] = useState<Record<number, TestimonialPatch>>({})
  const [busyId, setBusyId] = useState<number | null>(null)

  if (!isMod) return <AdminNotAuthorized />

  const rows: ModTestimonial[] = (data?.testimonials ?? []).map((row) => ({
    ...row,
    ...edits[row.id],
  }))
  const byStatus = groupBy(rows, 'status')

  const moderate = async (id: number, patch: TestimonialPatch) => {
    setBusyId(id)
    setEdits((prev) => ({...prev, [id]: {...prev[id], ...patch}}))
    try {
      await api('update-testimonial-status', {id, ...patch})
      await refresh()
    } catch (e) {
      // Take back the optimistic edit, so the card shows what is stored rather than what was refused.
      setEdits((prev) => ({...prev, [id]: omit(prev[id], Object.keys(patch))}))
      throw e
    } finally {
      setBusyId(null)
    }
  }

  return (
    <AdminPage
      title="Testimonials"
      meta={`${rows.length} submitted in all`}
      intro={
        <>
          Everything ever submitted. The same approve and reject buttons also sit on{' '}
          <a className={cn('text-fg underline', linkClass)} href="/testimonials">
            the testimonials page
          </a>
          , which is usually the faster place to clear the queue.
        </>
      }
      onRefresh={refresh}
    >
      {rows.length === 0 && <div className="text-fg-muted text-small">Nothing submitted yet.</div>}

      {STATUS_ORDER.map((status) => {
        const group = byStatus[status] ?? []
        if (!group.length) return null

        return (
          <AdminSection
            key={status}
            title={TESTIMONIAL_STATUS_LABELS[status]}
            count={group.length}
            note={GROUP_NOTE[status]}
          >
            <div className="columns-1 gap-x-10 lg:columns-2 xl:columns-3">
              {group.map((row) => (
                <div key={row.id} className="mb-8 break-inside-avoid">
                  <TestimonialCard
                    testimonial={row}
                    // A rejected or taken-down card should not look publishable at a glance.
                    className={cn(
                      (row.status === 'rejected' || row.status === 'hidden') && 'opacity-60',
                    )}
                  >
                    <TestimonialModControls
                      testimonial={row}
                      onUpdate={moderate}
                      busy={busyId === row.id}
                    />
                    <ModeratorNotes row={row} onSave={moderate} />
                    {/* Only a published one can be on the home page. */}
                    {row.status === 'approved' && <HomeExcerptField row={row} onSave={moderate} />}
                  </TestimonialCard>
                </div>
              ))}
            </div>
          </AdminSection>
        )
      })}
    </AdminPage>
  )
}

/**
 * The two fields that are moderator-only bookkeeping rather than a decision.
 *
 * `show_author = false` hides the name from the public card, so this strip is the only place the
 * author of an anonymous testimonial is visible — that is deliberate, since a takedown request has to
 * be traceable to whoever wrote the thing.
 */
function ModeratorNotes({
  row,
  onSave,
}: {
  row: ModTestimonial
  onSave: (id: number, patch: TestimonialPatch) => void
}) {
  const [note, setNote] = useState(row.moderatorNote ?? '')
  const [rank, setRank] = useState(row.featuredRank === null ? '' : String(row.featuredRank))

  return (
    <Col className="border-line mt-4 gap-3 border-t pt-4">
      <div className="text-fg-muted text-caption">
        {row.showAuthor ? 'Public, written by' : 'Anonymous, written by'} {row.authorSnapshot.name}
        {row.authorSnapshot.username ? ` (@${row.authorSnapshot.username})` : ''}
        {row.authorId === null && ', account since deleted'}
      </div>

      <Row className="items-end gap-3">
        <AdminField label="Internal note" className="min-w-0 flex-1">
          <Input
            className="w-full"
            maxLength={MAX_MODERATOR_NOTE_LENGTH}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onBlur={() => {
              if (note !== (row.moderatorNote ?? '')) onSave(row.id, {moderatorNote: note || null})
            }}
          />
        </AdminField>
        <AdminField label="Rank" className={fieldWidth.short}>
          <Input
            className="w-full"
            type="number"
            min={0}
            max={1000}
            value={rank}
            onChange={(e) => setRank(e.target.value)}
            onBlur={() => {
              const next = rank === '' ? null : Number(rank)
              if (next !== row.featuredRank) onSave(row.id, {featuredRank: next})
            }}
          />
        </AdminField>
      </Row>
    </Col>
  )
}

const EXCERPT_ERROR: Record<NonNullable<ReturnType<typeof getTestimonialExcerptError>>, string> = {
  too_short: `Can't save: at least ${MIN_TESTIMONIAL_EXCERPT_LENGTH} characters.`,
  too_long: `Can't save: at most ${MAX_TESTIMONIAL_EXCERPT_LENGTH} characters.`,
  not_verbatim: `Can't save: every passage has to be the member's own words, in the order they wrote them, with ${TESTIMONIAL_EXCERPT_CUT} between two passages where something is left out.`,
}

/** What "Also shown on" offers: no space, then each space's home page. */
const NO_SPACE = 'none'
const HOME_SPACE_OPTIONS: {value: SpaceSlug | typeof NO_SPACE; label: string}[] = [
  {value: NO_SPACE, label: 'No space’s page'},
  ...SPACE_LIST.map((space) => ({value: space.slug, label: `The ${space.name}’s page`})),
]

/**
 * The cut of a testimonial that stands on the home page, beside the last sign-up button or, when it
 * is short, under the story.
 *
 * A testimonial is published whole on the wall, and the first slot holds about seventy words, so the
 * moderator copies the sentences that carry it. Copies, not writes: the check below (and the same one
 * in the API) refuses anything that is not in the testimonial, so the home page cannot say under a
 * member's name what the member did not say. Saved with its own button, not when the field is left
 * like the note above: this one goes on the home page, so the moderator should see that it was saved,
 * or why it was not. Emptying it and saving takes the testimonial off the home page.
 *
 * "Also shown on" sets the space whose page shows the excerpt too (`homeSpace`), saved by the same
 * button. A space's page quotes its own members only, and nothing here can tell that the author is
 * one (the account may be gone), so the moderator says it.
 */
function HomeExcerptField({
  row,
  onSave,
}: {
  row: ModTestimonial
  onSave: (id: number, patch: TestimonialPatch) => Promise<void>
}) {
  const [excerpt, setExcerpt] = useState(row.homeExcerpt ?? '')
  const [space, setSpace] = useState<SpaceSlug | null>(row.homeSpace)
  const [saving, setSaving] = useState(false)
  // What the last press of the button came to; cleared by the next keystroke.
  const [outcome, setOutcome] = useState<{ok: true} | {ok: false; message: string} | null>(null)
  const trimmed = normalizeTestimonialExcerpt(excerpt)
  const error = trimmed ? getTestimonialExcerptError(row.body, trimmed) : null
  const changed = trimmed !== (row.homeExcerpt ?? '') || space !== row.homeSpace

  const save = async () => {
    setSaving(true)
    setOutcome(null)
    try {
      await onSave(row.id, {homeExcerpt: trimmed || null, homeSpace: space})
      // Show the stored spelling, so a typed [...] turns into the mark the home page shows.
      setExcerpt(trimmed)
      setOutcome({ok: true})
    } catch (e) {
      setOutcome({ok: false, message: e instanceof Error ? e.message : 'Something went wrong.'})
    } finally {
      setSaving(false)
    }
  }

  return (
    <Col className="mt-3">
      <AdminField
        label="Home page excerpt"
        help={
          <>
            {trimmed.length}/{MAX_TESTIMONIAL_EXCERPT_LENGTH} characters. Copy the sentences to show
            from the testimonial above, and put {TESTIMONIAL_EXCERPT_CUT} where you leave something
            out between them ([...] works too). A passage may start with a capital, and the excerpt
            may end with a full stop. The home page links to the whole testimonial. Ask the member
            before putting a cut of their words there.
            {error && (
              <span className="text-danger-fg mt-1 block font-medium">{EXCERPT_ERROR[error]}</span>
            )}
          </>
        }
      >
        <ExpandingInput
          className="w-full"
          rows={3}
          value={excerpt}
          onChange={(e) => {
            setExcerpt(e.target.value)
            setOutcome(null)
          }}
        />
      </AdminField>
      <AdminField
        label="Also shown on"
        className="mt-3"
        help="That space’s home page then shows the excerpt too, in place of the profile passage. Only for a testimonial written by a member of the space. The main home page still goes by the rank."
      >
        <Select
          className="w-full"
          value={space ?? NO_SPACE}
          onChange={(value) => {
            setSpace(value === NO_SPACE ? null : value)
            setOutcome(null)
          }}
          options={HOME_SPACE_OPTIONS}
        />
      </AdminField>
      <Row className="mt-2 items-center gap-3">
        <Button
          color="primary"
          size="sm"
          disabled={!changed || !!error}
          loading={saving}
          onClick={save}
        >
          {trimmed || !row.homeExcerpt ? 'Save excerpt' : 'Remove from home page'}
        </Button>
        <span className="text-small" role="status">
          {outcome?.ok && <span className="text-fg-muted">Saved.</span>}
          {outcome && !outcome.ok && (
            <span className="text-danger-fg font-medium">Not saved: {outcome.message}</span>
          )}
        </span>
      </Row>
    </Col>
  )
}
