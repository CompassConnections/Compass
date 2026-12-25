import {range} from 'lodash'
import {useEffect, useState} from 'react'
import {screenTitle} from 'web/components/widgets/headings'
import {isVideo} from 'web/lib/firebase/storage'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * How long the dial searches at least, counted from the press on "Create profile", and how long it
 * then rests on "ready" before the profile opens. The first runs alongside the request, not after
 * it: an answer that takes longer than that adds nothing. Without them a quick answer cut the
 * screen off in the middle of its entrance, which read as a flash.
 */
// The first is the dial drawing itself and one whole swing of the needle; the second is the needle
// settling (700ms) and a moment at rest.
export const CREATING_PROFILE_MIN_MS = 1600
export const CREATING_PROFILE_READY_MS = 1000

const TICKS = 72
// Local to this one drawing, like its coordinates (docs/ui-guidelines.md, section 4).
const SEEK_MS = 900
const TICK_STAGGER_MS = 6
// The last tick is drawn by then.
const FIRST_SWING_MS = 650

/**
 * The whole screen between "Create profile" and the new profile: a compass dial around the
 * member's own photo, its needle searching while the profile is being created, then settling on
 * north when it is there.
 *
 * It replaces the logo turning over one line of text in the middle of the form's page. This is the
 * end of a long form and happens once, so it is one of the moments the motion is spent on
 * (docs/ui-guidelines.md, section 4). One idea only: the dial. What moves is the needle, and it
 * says two true things, "working" and "done".
 *
 * All colours come from the theme roles, so it follows light and dark with no values of its own.
 */
export function CreatingProfileScreen(props: {
  /** The profile is there: the needle settles and the line changes. */
  ready: boolean
  name: string
  photoUrl?: string | null
}) {
  const {ready, name, photoUrl} = props
  const t = useT()
  const creating = t('signup.creating_profile', 'Creating your profile…')
  const done = t('signup.profile_ready', 'Your profile is ready')
  const photo = photoUrl && !isVideo(photoUrl) ? photoUrl : undefined

  // The needle's bearing, in degrees from north. It swings to a new one just as it comes to a
  // stop, like the logo it replaces, and never further than it can come back from directly.
  const [angle, setAngle] = useState(0)
  useEffect(() => {
    if (ready) return setAngle(0)
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let side = 1
    const turn = () => {
      side = -side
      setAngle(side * (25 + Math.random() * 110))
    }
    let id: number | undefined
    const first = window.setTimeout(() => {
      turn()
      id = window.setInterval(turn, SEEK_MS - 50)
    }, FIRST_SWING_MS)
    return () => {
      clearTimeout(first)
      clearInterval(id)
    }
  }, [ready])

  return (
    <div className={cn('creating-profile', ready && 'cp-ready')}>
      <style>{styles}</style>
      <div className="cp-dial">
        <svg viewBox="0 0 400 400" className="cp-lay" aria-hidden>
          {range(TICKS).map((i) => {
            const major = i % 6 === 0
            return (
              <line
                key={i}
                x1="200"
                y1={major ? 22 : 30}
                x2="200"
                y2="44"
                transform={`rotate(${(i * 360) / TICKS} 200 200)`}
                className={major ? 'cp-tick cp-tick-major' : 'cp-tick'}
                // Drawn clockwise from north, one after the other.
                style={{animationDelay: `${i * TICK_STAGGER_MS}ms`}}
              />
            )
          })}
        </svg>
        <div
          className="cp-lay cp-needle"
          style={{
            transform: `rotate(${angle}deg)`,
            transitionDuration: `${ready ? 700 : SEEK_MS}ms`,
          }}
          aria-hidden
        >
          <svg viewBox="0 0 400 400" className="cp-lay">
            {/* One needle through the hub: a stem on each side of the photo ties the tip to its tail. */}
            <line x1="200" y1="80" x2="200" y2="100" className="cp-needle-stem cp-needle-north" />
            <polygon points="200,54 189,82 211,82" className="cp-needle-north" />
            <line x1="200" y1="300" x2="200" y2="334" className="cp-needle-stem cp-needle-south" />
            <circle cx="200" cy="336" r="5" className="cp-needle-south" />
          </svg>
        </div>
        <div className="cp-hub" aria-hidden>
          {photo ? (
            <img src={photo} alt="" className="cp-photo" />
          ) : (
            // Drawn as SVG text so the capital, not its line box, sits on the centre: the baseline
            // is half a cap height (0.66em in Newsreader) under it.
            <svg viewBox="0 0 100 100" className="cp-lay">
              <text x="50" y="68" textAnchor="middle" className="cp-initial">
                {[...name.trim()][0]?.toUpperCase() ?? ''}
              </text>
            </svg>
          )}
        </div>
      </div>
      {/* One line, and it changes once. Both are in the page at all times, one over the other, so
          the block keeps its size while they cross. */}
      <p className={cn(screenTitle, 'cp-text')} aria-hidden>
        <span className="cp-line cp-line-creating">{creating}</span>
        <span className="cp-line cp-line-ready">{done}</span>
      </p>
      {/* What a screen reader is told: the line of the moment, alone in its live region. */}
      <span className="sr-only" role="status" aria-live="polite">
        {ready ? done : creating}
      </span>
    </div>
  )
}

const styles = `
.creating-profile{
  /* Over everything, the form's own header included: nothing here can be pressed until it is done. */
  position:fixed;inset:0;z-index:50;
  display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2rem;
  padding:1.5rem;background:var(--color-page);
  animation:cp-in .15s ease both;
}
.cp-dial{position:relative;flex:none;width:min(84vw,52dvh,30rem);aspect-ratio:1}
.cp-lay{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.cp-tick{stroke:color-mix(in srgb,var(--color-fg) 28%,transparent);stroke-width:2;stroke-linecap:round;
  opacity:0;animation:cp-in .2s ease both}
.cp-tick-major{stroke:var(--color-fg);stroke-width:3}
.cp-needle{transition:transform ease-in-out;opacity:0;animation:cp-in .3s ease .5s both}
/* Settling overshoots north once and comes back, as a needle does. */
.cp-ready .cp-needle{transition-timing-function:cubic-bezier(.3,1.7,.5,1)}
.cp-needle-north{fill:var(--color-accent);stroke:var(--color-accent)}
.cp-needle-south{fill:var(--color-accent);stroke:var(--color-accent)}
.cp-needle-stem{stroke-width:3;stroke-linecap:round}
polygon.cp-needle-north,circle.cp-needle-south{stroke:none}
.cp-hub{position:absolute;inset:27%;border-radius:9999px;overflow:hidden;
  display:flex;align-items:center;justify-content:center;
  background:var(--color-surface);
  box-shadow:0 0 0 1px var(--color-line);
  transition:box-shadow .5s ease;
  animation:cp-hub .6s cubic-bezier(.3,1.4,.5,1) both}
/* The one change of colour: the ring around the photo takes the accent when the profile exists. */
.cp-ready .cp-hub{box-shadow:0 0 0 4px var(--color-accent)}
.cp-photo{width:100%;height:100%;object-fit:cover}
.cp-initial{font-family:var(--font-heading);font-weight:600;fill:var(--color-fg);font-size:55px}
.cp-text{display:grid;margin:0;text-align:center;animation:cp-in .3s ease .3s both}
.cp-line{grid-area:1/1;transition:opacity .3s ease,transform .3s ease}
.cp-line-ready{opacity:0;transform:translateY(.4rem)}
.cp-ready .cp-line-creating{opacity:0;transform:translateY(-.4rem)}
.cp-ready .cp-line-ready{opacity:1;transform:none}
@keyframes cp-in{from{opacity:0}to{opacity:1}}
@keyframes cp-hub{from{opacity:0;transform:scale(.9)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion: reduce){
  .creating-profile,.cp-tick,.cp-needle,.cp-hub,.cp-text{animation-duration:.001s;animation-delay:0s!important}
  .cp-needle,.cp-line{transition:none}
}
`
