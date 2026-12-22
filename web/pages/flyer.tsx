import {LOCALES, toSupportedLocale} from 'common/constants'
import {ENV_CONFIG} from 'common/envs/constants'
import {debug} from 'common/logger'
import {type SpaceSlug} from 'common/spaces'
import {Fragment, ReactNode, useRef, useState} from 'react'
import toast from 'react-hot-toast'
import {Button} from 'web/components/buttons/button'
import {docFrame} from 'web/components/doc/doc-header'
import {FlyerPreview} from 'web/components/flyer/flyer-preview'
import {Col} from 'web/components/layout/col'
import {PageBase} from 'web/components/page-base'
import {SEO} from 'web/components/SEO'
import {spaceName} from 'web/components/spaces/space-labels'
import {Checkbox} from 'web/components/widgets/checkbox'
import {ChoicesToggleGroup} from 'web/components/widgets/choices-toggle-group'
import {ExpandingInput} from 'web/components/widgets/expanding-input'
import {fieldHelp, fieldLabel} from 'web/components/widgets/form-field'
import {itemTitle, screenTitle} from 'web/components/widgets/headings'
import {Input} from 'web/components/widgets/input'
import {useIsClient} from 'web/hooks/use-is-client'
import {usePersistentInMemoryState} from 'web/hooks/use-persistent-in-memory-state'
import {usePersistentLocalState} from 'web/hooks/use-persistent-local-state'
import {useSpaces} from 'web/hooks/use-spaces'
import {useUser} from 'web/hooks/use-user'
import {downloadFlyer} from 'web/lib/flyer/file'
import {
  flyerFilename,
  type FlyerHeadline,
  type FlyerLayout,
  flyerModel,
  type FlyerPaper,
  MAX_NAME_LENGTH,
  MAX_NOTE_LENGTH,
} from 'web/lib/flyer/model'
import {useLocale, useT, useTFor} from 'web/lib/locale'
import {track} from 'web/lib/service/analytics'
import {cn} from 'web/lib/util/cn'

/**
 * A flyer or a poster for Compass, made by a member in a minute (docs/invite-flyers.md).
 *
 * It continues "Download the QR code" on `/referrals`, which serves the member who lays out a flyer
 * of their own. This page serves the one who would not: the sheet is already laid out, in the site's
 * own words, around a code that carries their invite link, and it can be signed with a sentence of
 * theirs.
 *
 * **The sheet is complete before anything is typed.** Every choice has a default, so the download
 * works on arrival and each field is an improvement, not a step.
 *
 * **The preview stays in view while the form scrolls**: beside it from `lg` up, pinned above it on a
 * phone. It is the file's own drawing (`FlyerPreview`), so a member sees what will print as they
 * type.
 *
 * **Nothing is sent or stored on our side.** The sheet is drawn in the browser, and the choices are
 * kept on the device for the member who comes back to print one for a second place.
 *
 * Open to a visitor too, like `/referrals`: their flyer credits nobody.
 */

/** What the device remembers. A field left out has never been set, and takes its default. */
type SavedChoices = {
  headline?: FlyerHeadline
  note?: string
  name?: string
  place?: string
  credited?: boolean
  layout?: FlyerLayout
  paper?: FlyerPaper
  language?: string
}

/** Where paper is US Letter: the United States, Canada and Mexico. Elsewhere it is A4. */
const usesLetter = () =>
  typeof navigator !== 'undefined' && /-(US|CA|MX)\b/i.test(navigator.language ?? '')

export default function FlyerPage() {
  const user = useUser()

  // Below `lg` the sheet is pinned over the top of the screen. A field reached with Tab that lies
  // under it counts as in view, so the browser leaves it there, focused and unseen. This brings
  // it clear: the whole field, its label and help with it (`data-flyer-field`), since a box whose
  // label is under the sheet does not say what it asks. Measured, not left to a scroll margin:
  // browsers do not agree on when a margin makes them scroll (Chrome ignores it for the caret of
  // a textarea, and for a box that is in the window already).
  const sheetBand = useRef<HTMLDivElement>(null)
  const keepClearOfSheet = (focused: Element) => {
    // After the browser's own scroll on focus, which comes after the event.
    requestAnimationFrame(() => {
      const band = sheetBand.current?.getBoundingClientRect()
      if (!band) return
      const field = (focused.closest('[data-flyer-field]') ?? focused).getBoundingClientRect()
      // Above the form, not beside it (from `lg` up nothing is covered).
      const above = band.left < field.right && field.left < band.right
      if (above && field.top < band.bottom && field.bottom > band.top) {
        window.scrollBy({top: field.top - band.bottom - 12})
      }
    })
  }
  const t = useT()
  const {locale} = useLocale()
  const isClient = useIsClient()

  // The destination is the one picked on `/referrals` (same key), so a member who chose a space
  // there arrives with its flyer. Only a space they are in, as there.
  const {memberships} = useSpaces()
  const [chosen, setChosen] = usePersistentInMemoryState<SpaceSlug | 'compass'>(
    'compass',
    'referral-target',
  )
  const space = memberships.some((m) => m.space === chosen) ? (chosen as SpaceSlug) : undefined

  const [saved, setSaved] = usePersistentLocalState<SavedChoices>({}, 'flyer-choices-v1')
  const set = (change: SavedChoices) => setSaved((before) => ({...before, ...change}))

  const headline = saved.headline ?? 'page'
  const note = saved.note ?? ''
  // Filled with the member's first name until they change it (Martin, 2026-12-22): a signed flyer
  // reads as one person's word, and most members would not think to type it.
  const name = saved.name ?? user?.name?.trim().split(/\s+/)[0] ?? ''
  const place = saved.place ?? ''
  const credited = saved.credited ?? true
  const layout = saved.layout ?? 'poster'
  // Read on the device, so not before the page is in the browser: the served HTML says A4.
  const paper = saved.paper ?? (isClient && usesLetter() ? 'letter' : 'a4')
  // The flyer's language is a choice of its own: it is read where it hangs. It starts as the
  // member's, and a language the site has since dropped reads as English.
  const language = toSupportedLocale(saved.language ?? locale)
  const flyerT = useTFor(language)

  const model = flyerModel(
    {space, headline, note, name, place, username: user && credited ? user.username : undefined},
    flyerT,
    ENV_CONFIG.domain,
  )

  const [busy, setBusy] = useState<'pdf' | 'png' | null>(null)
  const download = async (format: 'pdf' | 'png') => {
    setBusy(format)
    try {
      const done = await downloadFlyer({
        model,
        paper,
        layout,
        format,
        filename: flyerFilename(space, format),
      })
      if (!done) throw new Error('No code for the flyer link')
      // What was chosen, never what was written: the note, the name and the place stay on the device.
      track('download referral flyer', {
        format,
        headline,
        layout,
        paper,
        language,
        space: space ?? 'compass',
        hasNote: !!model.note,
        hasName: !!model.invitedBy || (!!model.note && !!name.trim()),
        hasPlace: model.url.includes('utm_source='),
        credited: model.url.includes('referrer='),
      })
    } catch (e) {
      debug('Flyer download failed', e)
      toast.error(t('flyer.download.error', 'The flyer could not be saved. Try again.'))
    } finally {
      setBusy(null)
    }
  }

  const title = t('flyer.title', 'Make a flyer or a poster')

  return (
    <PageBase trackPageView={'flyer'} className="col-span-10">
      <SEO title={title} description={title} />

      <Col className={cn(docFrame, 'max-w-6xl')}>
        <h1 className={screenTitle}>{title}</h1>
        <p className="text-fg-muted mt-3 max-w-xl text-body leading-relaxed">
          {t(
            'flyer.intro',
            'Pin it where people already share an interest: a vegan café, a meetup, a campus board. Ask the place first.',
          )}
        </p>

        <div className="mt-8 flex flex-col gap-8 lg:grid lg:grid-cols-[minmax(0,30rem)_minmax(0,1fr)] lg:items-start lg:gap-16">
          {/* The sheet. First on a phone, where it stays pinned to the top while the form scrolls
              under it, on a band of the page's own ground so the fields do not show through. Beside
              the form from `lg` up, pinned too, as tall as the window allows. */}
          <div
            ref={sheetBand}
            className={cn(
              'bg-page sticky top-0 z-10 -mx-5 flex justify-center px-5 py-3 sm:-mx-8 sm:px-8',
              'border-line border-b lg:border-b-0',
              'lg:top-8 lg:order-last lg:mx-0 lg:justify-start lg:p-0',
            )}
          >
            <FlyerPreview
              model={model}
              paper={paper}
              layout={layout}
              className="max-h-[38svh] lg:max-h-[calc(100dvh-4rem)]"
            />
          </div>

          <form
            className="min-w-0"
            onFocus={(e) => keepClearOfSheet(e.target)}
            onSubmit={(e) => {
              e.preventDefault()
              download('pdf')
            }}
            data-testid="flyer-form"
          >
            <Group first title={t('flyer.group.says', 'What it says')}>
              {user && memberships.length > 0 && (
                <Choice label={t('referrals.target.label', 'Invite to')} id="flyer-target">
                  <ChoicesToggleGroup
                    currentChoice={space ?? 'compass'}
                    choicesMap={{
                      [t('referrals.target.compass', 'Compass')]: 'compass',
                      ...Object.fromEntries(
                        memberships.map((m) => [spaceName(m.space, t), m.space]),
                      ),
                    }}
                    setChoice={(choice) =>
                      setChosen((choice ?? 'compass') as SpaceSlug | 'compass')
                    }
                    allowDeselect={false}
                  />
                </Choice>
              )}

              <Choice label={t('flyer.headline.label', 'Headline')} id="flyer-headline">
                <ChoicesToggleGroup
                  currentChoice={headline}
                  choicesMap={{
                    [t('flyer.headline.page', 'Who is on Compass')]: 'page',
                    [t('flyer.headline.question', 'A question about dating apps')]: 'question',
                  }}
                  setChoice={(choice) => set({headline: (choice ?? 'page') as FlyerHeadline})}
                  allowDeselect={false}
                />
              </Choice>

              <Col className="w-full gap-1.5" data-flyer-field>
                <label htmlFor="flyer-note" className={fieldLabel}>
                  {t('flyer.note.label', 'A note in your words')} <Optional />
                </label>
                <p id="flyer-note-help" className={fieldHelp}>
                  {t(
                    'flyer.note.help',
                    'What was missing elsewhere, and what you found on Compass. One or two sentences, printed in quotation marks.',
                  )}
                </p>
                <ExpandingInput
                  id="flyer-note"
                  aria-describedby="flyer-note-help"
                  rows={3}
                  maxLength={MAX_NOTE_LENGTH}
                  className="w-full"
                  value={note}
                  onChange={(e) => set({note: e.target.value})}
                />
              </Col>

              <Col className="w-full gap-1.5" data-flyer-field>
                <label htmlFor="flyer-name" className={fieldLabel}>
                  {t('flyer.name.label', 'Signed')} <Optional />
                </label>
                <p id="flyer-name-help" className={fieldHelp}>
                  {t(
                    'flyer.name.help',
                    'Printed under your note, or as “Invited by” at the foot. Leave it empty for no name.',
                  )}
                </p>
                <Input
                  id="flyer-name"
                  type="text"
                  aria-describedby="flyer-name-help"
                  maxLength={MAX_NAME_LENGTH}
                  autoComplete="given-name"
                  value={name}
                  onChange={(e) => set({name: e.target.value})}
                />
              </Col>
            </Group>

            <Group title={t('flyer.group.leads', 'Where it leads')}>
              <Col className="w-full gap-1.5" data-flyer-field>
                <label htmlFor="flyer-place" className={fieldLabel}>
                  {t('flyer.place.label', 'Where will it hang?')} <Optional />
                </label>
                <p id="flyer-place-help" className={fieldHelp}>
                  {t(
                    'flyer.place.help',
                    'It goes into the address of the code, so we can tell which places bring people. A person who scans the code can read it.',
                  )}
                </p>
                <Input
                  id="flyer-place"
                  type="text"
                  aria-describedby="flyer-place-help"
                  // Typed freely, then cut to the link's own cap (`placeSlug`): accents and spaces
                  // do not all count, so the field allows more than the link keeps.
                  maxLength={60}
                  placeholder={t('flyer.place.placeholder', 'A vegan café in Brussels')}
                  value={place}
                  onChange={(e) => set({place: e.target.value})}
                />
              </Col>

              {user && (
                <Col className="w-full gap-1" data-flyer-field>
                  <Checkbox
                    label={t('flyer.credit.label', 'Credit the sign-ups to me')}
                    checked={credited}
                    toggle={(checked) => set({credited: checked})}
                    className="px-0 text-body"
                  />
                  <p className={fieldHelp}>
                    {t(
                      'flyer.credit.help',
                      'The code then carries your username, which a person who scans it can read.',
                    )}
                  </p>
                </Col>
              )}

              {/* What the code holds, in full: nothing on the sheet is hidden from its maker. */}
              <p className={cn(fieldHelp, 'wrap-anywhere')} data-testid="flyer-link">
                <span className="text-fg font-medium">
                  {t('flyer.link.label', 'The code opens')}
                </span>{' '}
                {/* A line may end before `?` and before each `&`, where an address reads as
                    broken on purpose, and not in the middle of "flyer". */}
                {model.url
                  .replace(/^https:\/\//, '')
                  .split(/(?=[?&])/)
                  .map((part, index) => (
                    <Fragment key={index}>
                      {index > 0 && <wbr />}
                      {part}
                    </Fragment>
                  ))}
              </p>
            </Group>

            <Group title={t('flyer.group.paper', 'Paper')}>
              <Choice label={t('flyer.layout.label', 'On the sheet')} id="flyer-layout">
                <ChoicesToggleGroup
                  currentChoice={layout}
                  choicesMap={{
                    [t('flyer.layout.poster', 'One poster')]: 'poster',
                    [t('flyer.layout.handouts', 'Four handouts to cut')]: 'handouts',
                  }}
                  setChoice={(choice) => set({layout: (choice ?? 'poster') as FlyerLayout})}
                  allowDeselect={false}
                />
              </Choice>

              <Choice label={t('flyer.paper.label', 'Size')} id="flyer-paper">
                <ChoicesToggleGroup
                  currentChoice={paper}
                  choicesMap={{A4: 'a4', [t('flyer.paper.letter', 'US Letter')]: 'letter'}}
                  setChoice={(choice) => set({paper: (choice ?? 'a4') as FlyerPaper})}
                  allowDeselect={false}
                />
              </Choice>

              <Choice label={t('flyer.language.label', 'Language')} id="flyer-language">
                <ChoicesToggleGroup
                  currentChoice={language}
                  choicesMap={Object.fromEntries(
                    Object.entries(LOCALES).map(([code, label]) => [label, code]),
                  )}
                  setChoice={(choice) => set({language: String(choice ?? locale)})}
                  allowDeselect={false}
                />
              </Choice>
            </Group>

            <div className="border-line mt-8 flex flex-wrap items-center gap-3 border-t pt-8">
              <Button
                type="submit"
                color="primary"
                size="lg"
                loading={busy === 'pdf'}
                disabled={busy !== null}
                data-testid="flyer-download-pdf"
              >
                {t('flyer.download.pdf', 'Download the PDF')}
              </Button>
              {/* The same sheet as a picture, for a group chat or another tool. The quieter of the
                  two: a printer wants the PDF. */}
              <Button
                type="button"
                color="quiet"
                size="lg"
                loading={busy === 'png'}
                disabled={busy !== null}
                onClick={() => download('png')}
                data-testid="flyer-download-png"
              >
                {t('flyer.download.png', 'Download as an image')}
              </Button>
            </div>
          </form>
        </div>
      </Col>
    </PageBase>
  )
}

/** A few fields under one heading, ruled off from the group before it. */
function Group(props: {title: string; first?: boolean; children: ReactNode}) {
  const {title, first, children} = props
  return (
    <section className={cn(!first && 'border-line mt-8 border-t pt-8')}>
      <h2 className={itemTitle}>{title}</h2>
      <Col className="mt-4 gap-5">{children}</Col>
    </section>
  )
}

/** A row of pills with its label, tied together for a screen reader. */
function Choice(props: {label: string; id: string; children: ReactNode}) {
  const {label, id, children} = props
  return (
    <div role="group" aria-labelledby={`${id}-label`} data-testid={id} data-flyer-field>
      <p className={cn(fieldLabel, 'mb-2')} id={`${id}-label`}>
        {label}
      </p>
      {children}
    </div>
  )
}

function Optional() {
  const t = useT()
  return (
    <span className="text-fg-muted font-normal">{t('referrals.place.optional', '(optional)')}</span>
  )
}
