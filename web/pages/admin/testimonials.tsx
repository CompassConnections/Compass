import {IS_LOCAL} from 'common/hosting/constants'
import {
  MAX_MODERATOR_NOTE_LENGTH,
  ModTestimonial,
  TESTIMONIAL_STATUS_LABELS,
  TestimonialStatus,
} from 'common/testimonials/testimonials'
import {groupBy} from 'lodash'
import {useState} from 'react'
import {
  AdminField,
  AdminNotAuthorized,
  AdminPage,
  AdminSection,
} from 'web/components/admin/admin-layout'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {TestimonialCard} from 'web/components/testimonials/testimonial-card'
import {
  TestimonialModControls,
  TestimonialPatch,
} from 'web/components/testimonials/testimonial-mod-controls'
import {fieldWidth} from 'web/components/widgets/form-field'
import {Input} from 'web/components/widgets/input'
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
  approved: 'Live on /testimonials. Featured ones sort to the top.',
  hidden: 'Was live, then taken down. Restoring puts it straight back.',
  rejected: 'Never published. The author can write a new one.',
}

export default function AdminTestimonials() {
  const isMod = useAdminOrMod()

  const {data, refresh} = useAPIGetter('get-testimonials-mod', {})

  const [edits, setEdits] = useState<Record<number, TestimonialPatch>>({})
  const [busyId, setBusyId] = useState<number | null>(null)

  if (!(isMod || IS_LOCAL)) return <AdminNotAuthorized />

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
