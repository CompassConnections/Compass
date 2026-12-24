import {ChevronLeftIcon, ChevronRightIcon, PlusIcon, XMarkIcon} from '@heroicons/react/24/solid'
import {buildArray} from 'common/util/array'
import {uniq} from 'lodash'
import Image from 'next/image'
import {useState} from 'react'
import toast from 'react-hot-toast'
import {Col} from 'web/components/layout/col'
import {fieldBox, fieldFocus, fieldHelp, fieldText} from 'web/components/widgets/form-field'
import {isVideo} from 'web/lib/firebase/storage'
import {useT} from 'web/lib/locale'
import {uploadEachFile, uploadFailureMessage} from 'web/lib/upload-files'
import {cn} from 'web/lib/util/cn'

export const AddPhotosWidget = (props: {
  image_descriptions: Record<string, string> | null
  photo_urls: string[] | null
  pinned_url: string | null
  setPhotoUrls: (urls: string[]) => void
  setPinnedUrl: (url: string) => void
  setDescription: (url: string, description: string) => void
  onUpload?: (uploading: boolean) => void
}) => {
  const {
    photo_urls,
    pinned_url,
    setPhotoUrls,
    setPinnedUrl,
    setDescription,
    image_descriptions,
    onUpload,
  } = props
  const t = useT()

  const [uploadingImages, setUploadingImages] = useState(false)
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null)

  // The order shown is the order stored: the first photo is the profile picture, so `pinned_url` is
  // just a mirror of `urls[0]` rather than something the member picks separately.
  const urls = uniq(buildArray(pinned_url, photo_urls))
  const isEmpty = urls.length === 0

  const commitOrder = (newUrls: string[]) => {
    setPhotoUrls(newUrls)
    setPinnedUrl(newUrls[0] ?? '')
  }

  const moveTo = (from: number, to: number) => {
    if (to < 0 || to >= urls.length || from === to) return
    const newUrls = [...urls]
    const [moved] = newUrls.splice(from, 1)
    newUrls.splice(to, 0, moved)
    commitOrder(newUrls)
  }

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    if (draggedIndex === null || draggedIndex === index) return
    moveTo(draggedIndex, index)
    setDraggedIndex(index)
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => uploadFiles(e.target.files)

  const uploadFiles = async (files: FileList | null) => {
    if (!files?.length || uploadingImages) return
    setUploadingImages(true)
    onUpload?.(true)

    // Convert files to an array and take only the first 6 files
    const selectedFiles = Array.from(files).slice(0, 6)

    // Each file on its own (`uploadEachFile`): one over 20 MB, or in a format we do not take, is left
    // out and named in a toast, and the others are still added. They used to go together, so one
    // refused file lost the whole selection.
    const {uploaded, failures} = await uploadEachFile(selectedFiles, 'profiles')
    for (const failure of failures) {
      console.error(failure.error)
      // Only ever a string to the toast. react-hot-toast renders its argument as a React child, so
      // handing it the rejection itself (a FirebaseError on, say, `storage/retry-limit-exceeded`)
      // throws "Objects are not valid as a React child" out of the toaster's render and takes the
      // whole page down through the error boundary.
      toast.error(
        uploadFailureMessage(
          failure,
          t,
          t('add_photos.upload_failed', 'Could not upload your photos. Please try again.'),
        ),
      )
    }
    const newUrls = uploaded.map((u) => u.url)
    commitOrder(uniq([...urls, ...newUrls]))
    setUploadingImages(false)
    onUpload?.(false)
  }

  return (
    // `w-full`: the form's field column is `items-start`, which shrank this to its content, so the
    // two-column phone grid collapsed to the width of the "Add photos" caption.
    <Col className="w-full gap-2">
      {/* Two to a row on a phone, where one fixed 200px tile per row left a third of the width empty
          and made six photos a 3,000px scroll. Each tile is then as wide as its column. From `sm`
          up the tiles are 200px and wrap. */}
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {urls.map((url, index) => {
          const isProfilePic = index === 0
          return (
            <div
              key={url}
              className={cn(
                // No frame of its own: the photo sits straight on the card. A bordered, padded tile
                // around a bordered textarea, inside the bordered card, was three nested outlines.
                'relative flex flex-col gap-2 sm:w-50',
                // The ink outline, the same "selected" edge as a chosen pill. It was green, the
                // success colour, which says "this went well", not "this one is chosen".
                // Now the same edge on every tile: the check mark alone marks the profile picture.
                // Now no edge at all: a "Profile picture" label names it instead.
                draggedIndex === index && 'opacity-50',
              )}
              onDragOver={(e: React.DragEvent) => handleDragOver(e, index)}
              onDrop={(e: React.DragEvent) => e.preventDefault()}
              onDragEnd={() => setDraggedIndex(null)}
            >
              {/* Every badge and arrow lives in here with the photo. Positioned siblings paint in
                  DOM order, so a control left outside this wrapper ends up *under* the image. They
                  are siblings of the draggable element, not children, so pressing one never starts
                  a drag. */}
              <div className="relative overflow-hidden rounded-media">
                {/* Only the media itself is the drag handle: making the whole card draggable would
                    swallow text selection inside the description textarea. */}
                <div
                  draggable
                  onDragStart={(e: React.DragEvent) => {
                    // Firefox refuses to start a drag unless some data is attached.
                    e.dataTransfer.setData('text/plain', url)
                    e.dataTransfer.effectAllowed = 'move'
                    setDraggedIndex(index)
                  }}
                  className={cn(urls.length > 1 && 'cursor-move')}
                >
                  {isVideo(url) ? (
                    <video
                      src={url}
                      width={80}
                      height={80}
                      className="aspect-square w-full object-cover sm:size-50"
                      autoPlay
                      muted
                      loop
                      playsInline
                    />
                  ) : (
                    <Image
                      src={url}
                      width={80}
                      height={80}
                      alt={`preview ${index}`}
                      className="aspect-square w-full object-cover sm:size-50"
                      draggable={false}
                    />
                  )}
                </div>

                {/* Named in words rather than a check mark, which was easy to miss and needed a
                    sentence of help text to explain. Bottom-left, where the first photo has no
                    "move earlier" arrow to collide with. */}
                {isProfilePic && (
                  <span className="bg-surface/80 text-fg text-caption pointer-events-none absolute bottom-2 left-2 rounded-full px-2 py-0.5 font-medium backdrop-blur-xs">
                    {t('add_photos.profile_picture_label', 'Profile picture')}
                  </span>
                )}
                <OverlayButton
                  label={t('add_photos.remove_photo', 'Remove photo')}
                  className="right-2 top-2"
                  onClick={() => commitOrder(urls.filter((u) => u !== url))}
                >
                  <XMarkIcon className="size-icon-sm" />
                </OverlayButton>

                {/* Drag-and-drop is mouse-only, so the same reordering is reachable by tap and by
                    keyboard through these two arrows. Ends are omitted rather than disabled — a
                    greyed-out control floating over a photo is just noise. In the bottom corners,
                    not mid-height, where they sat on the subject's face. */}
                {index > 0 && (
                  <OverlayButton
                    label={t('add_photos.move_earlier', 'Move photo earlier')}
                    className="bottom-2 left-2"
                    onClick={() => moveTo(index, index - 1)}
                  >
                    <ChevronLeftIcon className="size-icon-sm" />
                  </OverlayButton>
                )}
                {index < urls.length - 1 && (
                  <OverlayButton
                    label={t('add_photos.move_later', 'Move photo later')}
                    className="bottom-2 right-2"
                    onClick={() => moveTo(index, index + 1)}
                  >
                    <ChevronRightIcon className="size-icon-sm" />
                  </OverlayButton>
                )}
              </div>

              <textarea
                aria-label={`description for image ${index}`}
                placeholder={t('add_photos.add_caption', 'Add caption')}
                value={image_descriptions?.[url] ?? ''}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => {
                  e.stopPropagation()
                  const v = e.target.value
                  setDescription(url, v)
                }}
                // One line that grows with the text (`field-sizing-content`; browsers without it keep
                // one line and scroll). Three empty rows made the box nearly as tall as the photo.
                rows={1}
                // The shared field box, at the field text size: 16px also stops iOS zooming the page on focus.
                // (It was smaller text because it captions a thumbnail, not a form row.)
                className={cn(
                  fieldBox,
                  fieldFocus,
                  fieldText,
                  // 48px for one line, the field height everywhere else in the form.
                  'scrollbar-subtle field-sizing-content min-h-12 max-h-32 w-full resize-none overflow-y-auto px-4 py-2.5',
                )}
              />
            </div>
          )
        })}
        {/* After the photos, not before them: the first tile is the profile picture, and new photos
            are appended, so the way to add one sits where the next one will land. */}
        {/* With no photos yet it spans the row and says why, rather than being one small tile in
            an empty grid. Files can be dropped on it as well as picked. */}
        <div
          className={cn('relative', isEmpty && 'col-span-2 sm:w-full')}
          data-testid="profile-upload-photo"
          onDragOver={(e: React.DragEvent) => {
            if (!e.dataTransfer.types.includes('Files')) return
            e.preventDefault()
            e.dataTransfer.dropEffect = 'copy'
          }}
          onDrop={(e: React.DragEvent) => {
            if (!e.dataTransfer.files.length) return
            e.preventDefault()
            uploadFiles(e.dataTransfer.files)
          }}
        >
          {/* Dashed and captioned, matching the empty states elsewhere. A flat grey rectangle with a
              64px plus in it read as a failed image rather than an invitation — and this is the most
              valuable field on the form. `text-fg-subtle` was also an off-palette literal that does not
              flip with the theme. */}
          <label
            className={cn(
              'border-fg-subtle text-fg-muted hover:border-line-strong hover:text-fg flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-media border border-dashed transition-colors',
              // As tall as the photo part of a tile, so the grid's top rows line up.
              isEmpty ? 'px-6 py-10 text-center' : 'aspect-square sm:size-50',
              // One solid 2px edge on focus: the dashes turn solid and a 1px ring sits on the border.
              'has-focus-visible:border-focus has-focus-visible:border-solid has-focus-visible:ring-1 has-focus-visible:ring-focus',
              uploadingImages && 'opacity-50 cursor-not-allowed',
            )}
            htmlFor="photo-upload"
          >
            {/* Inside the tile and `sr-only` rather than `hidden`: a `display: none` input cannot be
                tabbed to, so the main action on the step was out of keyboard reach. The tile shows
                its focus through `has-focus-visible`. */}
            <input
              id="photo-upload"
              type="file"
              onChange={handleFileChange}
              multiple // Allows multiple files to be selected
              className="sr-only"
              disabled={uploadingImages}
            />
            {uploadingImages ? (
              <div className="border-accent size-10 animate-spin rounded-full border-b-2" />
            ) : (
              <>
                <PlusIcon className="size-icon-lg" />
                <span className={cn(isEmpty ? 'text-body text-fg font-medium' : 'text-small')}>
                  {t('profile.optional.add_photos', 'Add photos')}
                </span>
                {isEmpty && (
                  <span className="text-small">
                    {t(
                      'add_photos.empty_hint',
                      'Your photos are the first thing members see. Choose them, or drop them here.',
                    )}
                  </span>
                )}
              </>
            )}
          </label>
        </div>
      </div>
      {/* One line. The label on the photo says which is the profile picture, and the arrows show
          how to reorder, so neither needs a sentence here any more. */}
      {urls.length ? (
        <p className={fieldHelp}>
          {t(
            'add_photos.first_photo_hint',
            'Center your face in the first photo: it is shown on your profile card.',
          )}
        </p>
      ) : null}
    </Col>
  )
}

/** A round icon button floating over a photo — `className` places it. */
const OverlayButton = (props: {
  label: string
  className: string
  onClick: () => void
  children: React.ReactNode
}) => {
  const {label, className, onClick, children} = props
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        // Translucent canvas rather than a solid chip: the photo stays readable underneath, and
        // the blur keeps the icon legible over a busy one either way.
        // `p-1.5` makes it 28px, the compact control height.
        'bg-surface/70 text-fg hover:bg-surface absolute rounded-full p-1.5 backdrop-blur-xs transition-colors',
        // The disc inverts on focus (the primary fill), so the state shows over any photo, not only where the
        // ring happens to contrast with the picture behind it.
        'focus-visible:bg-primary focus-visible:text-fg-on-primary focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus',
        className,
      )}
    >
      {children}
    </button>
  )
}
