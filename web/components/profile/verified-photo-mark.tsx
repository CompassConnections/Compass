import {BadgeCheck} from 'lucide-react'
import {Tooltip} from 'web/components/widgets/tooltip'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * The mark of a verified photo (docs/photo-verification.md §1), drawn over the photo it is about.
 *
 * On the photo and never beside the name: what was checked is that the person in this photo took a
 * live selfie that matched it, not who they are or what they wrote, and a mark next to a name reads
 * as "this person is verified". The Impact space's badge, which is about the person, sits beside
 * the name for the same reason.
 *
 * With `label` it says "Verified photo" in words: once per profile, on the main photo. The other
 * photos carry the icon, with the words for a screen reader and the sentence in the tooltip. The
 * caller's box is `relative`; the mark takes its top-left corner unless `className` says otherwise.
 */
export function VerifiedPhotoMark(props: {label?: boolean; className?: string}) {
  const {label, className} = props
  const t = useT()
  const name = t('profile.photos.verified', 'Verified photo')
  return (
    <Tooltip
      text={t(
        'profile.photos.verified.tooltip',
        'The person in this photo took a live selfie, and it matched. Nothing else on this profile was checked.',
      )}
      placement="bottom"
      className={cn('absolute left-2 top-2 z-10 inline-flex', className)}
    >
      <span
        // A scrim and label for a mark over a photo, legible on any picture, in either theme: the
        // same one as the photo count.
        className={cn(
          'inline-flex items-center gap-1 rounded-control bg-surface-inverse/70 text-fg-inverse',
          'text-caption font-medium leading-none',
          label ? 'py-1 pl-1.5 pr-2.5' : 'p-1',
        )}
        data-testid="verified-photo-mark"
      >
        <BadgeCheck className="size-icon-sm" aria-hidden />
        {label ? name : <span className="sr-only">{name}</span>}
      </span>
    </Tooltip>
  )
}
