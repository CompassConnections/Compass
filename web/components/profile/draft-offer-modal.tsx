import {ConfirmModal} from 'web/components/widgets/confirm-modal'
import {useLocale, useT} from 'web/lib/locale'

/** How many places are named before the list ends in "and more". */
const MAX_NAMED = 4

/**
 * "You have unsaved changes": the offer to restore a draft, or to discard it
 * (docs/profile-drafts.md).
 *
 * The form under it shows the saved profile, and the draft is applied only on Restore. Applied
 * without asking, changes someone left behind without a thought would be saved along with the next
 * small edit.
 *
 * It has no way out but its two buttons (`dismissible={false}`): a click beside it or Escape would
 * have to mean one of them, and neither is a safe guess.
 */
export function DraftOfferModal(props: {
  open: boolean
  /** When the draft was last written, in ms. */
  savedAt: number | undefined
  /** Where the changes are, as the form names it ("Bio", "Lifestyle"), in form order. */
  where: string[]
  /** There are changes beyond the places named in `where`. */
  more?: boolean
  onRestore: () => void
  onDiscard: () => void
}) {
  const {open, savedAt, where, more, onRestore, onDiscard} = props
  const t = useT()
  const {locale} = useLocale()

  const date = savedAt
    ? new Intl.DateTimeFormat(locale, {dateStyle: 'medium', timeStyle: 'short'}).format(savedAt)
    : ''
  const named = where.slice(0, MAX_NAMED).join(', ')
  const list =
    named && (more || where.length > MAX_NAMED)
      ? t('profile.draft.and_more', '{list} and more', {list: named})
      : named

  return (
    <ConfirmModal
      open={open}
      dismissible={false}
      testId="draft-offer-modal"
      title={t('profile.draft.title', 'You have unsaved changes')}
      confirmLabel={t('profile.draft.restore', 'Restore')}
      cancelLabel={t('profile.draft.discard', 'Discard')}
      onConfirm={onRestore}
      onCancel={onDiscard}
    >
      <p>
        {list
          ? t(
              'profile.draft.text_in',
              'You made changes on {date} and left without saving them. They are in: {list}.',
              {date, list},
            )
          : t('profile.draft.text', 'You made changes on {date} and left without saving them.', {
              date,
            })}
      </p>
      <p className="mt-1.5">
        {t(
          'profile.draft.note',
          'They are kept on this device only. Restoring puts them back for you to check and save.',
        )}
      </p>
    </ConfirmModal>
  )
}
