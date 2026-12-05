import {debug} from 'common/logger'
import {MAX_PLACE_LENGTH, MAX_PLACE_NOTE_LENGTH} from 'common/place-suggestions'
import {FormEvent, useState} from 'react'
import toast from 'react-hot-toast'
import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {ExpandingInput} from 'web/components/widgets/expanding-input'
import {fieldHelp, fieldLabel} from 'web/components/widgets/form-field'
import {Input} from 'web/components/widgets/input'
import {api} from 'web/lib/api'
import {useT} from 'web/lib/locale'

/**
 * "Know a place where Compass would fit?" on /referrals: a member names a group, forum, newsletter or
 * server, and Martin reads it at /admin/places (common/src/place-suggestions.ts).
 *
 * A standing form rather than a one-off prompt, so it can be used again: a sent place clears the
 * fields and says so in a toast, with no list of past suggestions under it. The button is outlined,
 * not filled: the page's one filled button is the share button above.
 */
export function SuggestPlaceForm() {
  const t = useT()
  const [place, setPlace] = useState('')
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const canSubmit = !!place.trim() && !submitting

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return
    setSubmitting(true)
    try {
      await api('create-place-suggestion', {
        place: place.trim(),
        note: note.trim() || undefined,
      })
      setPlace('')
      setNote('')
      toast.success(t('referrals.place.sent', 'Thank you. Martin will read it.'))
    } catch (err) {
      debug('create-place-suggestion failed', err)
      toast.error(
        t('referrals.place.not_sent', 'Your suggestion was not sent. Try again in a moment.'),
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <p className="text-fg-muted mt-2 max-w-xl text-body leading-relaxed">
        {t(
          'referrals.place.body',
          'A group, forum, newsletter or server you are part of, where people would like Compass. Martin (the founder) will read your answer and promote Compass there.',
        )}
      </p>

      <form onSubmit={submit} className="mt-5 max-w-xl" data-testid="suggest-place-form">
        <Col className="gap-5">
          <Col className="w-full gap-1.5">
            <label htmlFor="suggest-place" className={fieldLabel}>
              {t('referrals.place.label', 'The place')}
            </label>
            <Input
              id="suggest-place"
              type="text"
              // `aria-required`, not `required`: `Input` paints an `:invalid` field red, and an
              // empty required field is invalid before anything is typed. The button stays disabled
              // until a place is written.
              aria-required
              maxLength={MAX_PLACE_LENGTH}
              placeholder={t('referrals.place.placeholder', 'Its name or a link')}
              value={place}
              onChange={(e) => setPlace(e.target.value)}
            />
          </Col>

          <Col className="w-full gap-1.5">
            <label htmlFor="suggest-place-note" className={fieldLabel}>
              {t('referrals.place.note_label', 'Anything we should know?')}{' '}
              <span className="font-normal text-fg-muted">
                {t('referrals.place.optional', '(optional)')}
              </span>
            </label>
            {/* Label, help, control: the order of every field in the profile form (form-field.ts). */}
            <p id="suggest-place-note-help" className={fieldHelp}>
              {t(
                'referrals.place.note_help',
                'For example whether promotion is allowed there, and whether you would post yourself.',
              )}
            </p>
            <ExpandingInput
              id="suggest-place-note"
              aria-describedby="suggest-place-note-help"
              rows={3}
              maxLength={MAX_PLACE_NOTE_LENGTH}
              className="w-full"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </Col>

          <Button
            type="submit"
            color="secondary"
            size="lg"
            className="self-start"
            disabled={!canSubmit}
            loading={submitting}
          >
            {t('referrals.place.submit', 'Send suggestion')}
          </Button>
        </Col>
      </form>
    </>
  )
}
