import {debug} from 'common/logger'
import {useEffect, useRef} from 'react'
import {loadFlyerFonts, paintFlyerOn} from 'web/lib/flyer/file'
import {type FlyerLayout, type FlyerModel, type FlyerPaper, flyerText} from 'web/lib/flyer/model'
import {SHEETS} from 'web/lib/flyer/paint'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * The flyer as it will print, repainted on every change of the form (docs/invite-flyers.md §2).
 *
 * It is the file's own drawing at a smaller size (`paintFlyerOn`), not a second layout that looks
 * like it: what a member sees while typing is what comes out of the printer.
 *
 * A canvas is a picture to a screen reader, so it carries the flyer's lines as its description.
 */

/**
 * Pixels across the preview's canvas. About twice the widest it is shown, so it stays sharp on a
 * dense screen, and a tenth of the file's pixels, so a repaint at every keystroke costs nothing.
 */
const PREVIEW_WIDTH = 1100

export function FlyerPreview(props: {
  model: FlyerModel
  paper: FlyerPaper
  layout: FlyerLayout
  className?: string
}) {
  const {model, paper, layout, className} = props
  const t = useT()
  const canvas = useRef<HTMLCanvasElement>(null)

  // The model is a new object at every render; its content is what says whether to paint again.
  const content = JSON.stringify(model)

  useEffect(() => {
    let cancelled = false
    // The first paint waits for the faces: a canvas asked for a face that has not arrived draws in
    // another one and says nothing. Once they are in, this resolves at once.
    loadFlyerFonts().then(() => {
      if (cancelled || !canvas.current) return
      try {
        paintFlyerOn(canvas.current, {model, paper, layout, pixelWidth: PREVIEW_WIDTH})
      } catch (e) {
        debug('Flyer preview failed', e)
      }
    })
    return () => {
      cancelled = true
    }
  }, [content, paper, layout])

  const sheet = SHEETS[paper]

  return (
    <canvas
      ref={canvas}
      role="img"
      aria-label={`${t('flyer.preview.label', 'Preview of the flyer')}: ${flyerText(model).join(' ')}`}
      data-testid="flyer-preview"
      // The sheet's proportions before the first paint, so nothing moves when it arrives. White, as
      // paper is in both themes, with the hairline every surface has.
      style={{aspectRatio: `${sheet.width} / ${sheet.height}`}}
      className={cn('border-line block h-auto w-auto max-w-full border bg-white', className)}
    />
  )
}
