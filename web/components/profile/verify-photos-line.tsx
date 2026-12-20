import {hasVerifiedMainPhoto, PHOTO_VERIFICATION_PATH} from 'common/photo-verification'
import Link from 'next/link'
import {fieldHelp} from 'web/components/widgets/form-field'
import {useProfile} from 'web/hooks/use-profile'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * One quiet line under the photos of the profile form (docs/photo-verification.md): the way to
 * verify them, or, once the main photo is verified, what happens to a photo added here.
 *
 * It reads the saved profile, not the form's draft: verification is about what is saved. Nothing
 * during signup, where there is no profile yet and the link would leave an unsaved form.
 */
export function VerifyPhotosLine(props: {className?: string}) {
  const t = useT()
  const saved = useProfile()
  if (!saved?.pinned_url) return null

  return (
    <p className={cn(fieldHelp, 'mt-3', props.className)} data-testid="verify-photos-line">
      {hasVerifiedMainPhoto(saved) ? (
        t(
          'profile.photos.verified_help',
          'Your main photo is verified. A photo you add is compared with your verified photos when you save, with no new selfie.',
        )
      ) : (
        <>
          {t('profile.photos.verify_help', 'A live selfie can show that these photos are of you.')}{' '}
          <Link
            href={PHOTO_VERIFICATION_PATH}
            className="font-medium text-fg underline decoration-fg-subtle/60 underline-offset-4"
          >
            {t('profile.photos.verify_link', 'Verify my photos')}
          </Link>
        </>
      )}
    </p>
  )
}
