import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

// The "app is loading" screen, shown on the home page while the user is still resolving, on /signin
// and /register once the credentials are accepted, and on the settings while the account is deleted.
//
// It is the compass mark and one turning arc, on the page's own flat background. It used to be the
// full "Compass App Loading" design: an igniting rose, a radar sweep, sonar rings, blips, a glow, a
// flash and a filling progress ring over a radial backdrop with a vignette. On a screen that lasts
// a second or two, that was four metaphors in pale gold on near-white, most of it under 1.5:1, on a
// surface that did not match the page around it. The arc is the only part that ever said "loading",
// so it is the only part that moves.
//
// All colours come from the theme roles, so it follows light and dark with no values of its own.
export function HomeLoadingAnimation(props: {
  className?: string
  /**
   * Leaves out the line about the server. For the copy in the home page's served HTML, which a
   * visitor never sees and a search engine reads: the mark is a drawing, the line is a sentence
   * about a server on the page that says what Compass is.
   */
  withoutSlowNote?: boolean
}) {
  const {className, withoutSlowNote} = props
  const t = useT()

  return (
    <div
      className={cn('compass-load', className)}
      role="status"
      aria-live="polite"
      aria-label={t('profiles.loading', 'Loading…')}
    >
      <style>{styles}</style>
      <div className="cl-stage">
        <svg viewBox="0 0 200 200" className="cl-lay" aria-hidden>
          {/* track, and the arc that turns on it */}
          <circle cx="100" cy="100" r="94" fill="none" className="cl-track" strokeWidth="2" />
          <circle
            cx="100"
            cy="100"
            r="94"
            fill="none"
            className="cl-arc"
            strokeWidth="3"
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray="0.22 0.78"
          />
        </svg>

        {/* compass rose + heart, scaled up to fill the ring */}
        <svg viewBox="0 0 200 200" className="cl-lay cl-rose" aria-hidden>
          <g>
            <polygon points="100,54 97,100 103,100" className="cl-ray-major" />
            <polygon
              points="100,54 97,100 103,100"
              className="cl-ray-major"
              transform="rotate(90 100 100)"
            />
            <polygon
              points="100,54 97,100 103,100"
              className="cl-ray-major"
              transform="rotate(180 100 100)"
            />
            <polygon
              points="100,54 97,100 103,100"
              className="cl-ray-major"
              transform="rotate(270 100 100)"
            />
            <polygon
              points="100,66 98,100 102,100"
              className="cl-ray-minor"
              transform="rotate(45 100 100)"
            />
            <polygon
              points="100,66 98,100 102,100"
              className="cl-ray-minor"
              transform="rotate(135 100 100)"
            />
            <polygon
              points="100,66 98,100 102,100"
              className="cl-ray-minor"
              transform="rotate(225 100 100)"
            />
            <polygon
              points="100,66 98,100 102,100"
              className="cl-ray-minor"
              transform="rotate(315 100 100)"
            />
          </g>
          <circle cx="100" cy="100" r="30" fill="none" className="cl-innerring" strokeWidth="1.5" />
          <g className="cl-heart">
            <path
              d="M100 115 C89 105 79 99 79 90.5 C79 84.5 84 81 89.5 82 C94 82.8 98 86.5 100 90 C102 86.5 106 82.8 110.5 82 C116 81 121 84.5 121 90.5 C121 99 111 105 100 115 Z"
              className="cl-heart-path"
            />
          </g>
        </svg>
      </div>

      {/* Nothing is said while the load is quick. This one line appears only if it drags, because
          then there is something true to say: the API sleeps when idle and takes a few seconds to
          start. It replaces a heading ("Loading dashboard…", a word the product uses nowhere else)
          and four rotating lines of encouragement. */}
      {!withoutSlowNote && (
        <p className="cl-slow">
          {t('profiles.loading_dashboard_desc', 'The server is waking up, hang tight.')}
        </p>
      )}
    </div>
  )
}

const styles = `
.compass-load{
  /* Fills the content area and at least the viewport, so the footer stays below the fold and the
     page does not jump when the content arrives. The app chrome (sidebar, bottom nav) stays
     visible around it. */
  position:relative;flex:1 1 auto;align-self:stretch;min-height:100dvh;
  display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1.5rem;
  background:var(--color-page);
  /* Held back for 300ms: a load that finishes sooner never shows it, which is most of them. */
  opacity:0;animation:cl-in .3s ease .3s both;
}
.cl-stage{position:relative;width:128px;height:128px}
.cl-lay{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.cl-rose{transform:scale(1.5)}
.cl-track{stroke:var(--color-line)}
.cl-arc{stroke:var(--color-accent);transform-box:fill-box;transform-origin:center;
  animation:cl-turn 1.2s linear infinite}
/* The rose in the ink colour: navy on the light page, near-white on the dark one. */
.cl-ray-major{fill:var(--color-fg)}
.cl-ray-minor{fill:color-mix(in srgb,var(--color-fg) 55%,transparent)}
.cl-innerring{stroke:var(--color-fg)}
.cl-heart{transform-box:fill-box;transform-origin:center;animation:cl-beat 1.8s ease-in-out infinite}
.cl-heart-path{fill:var(--color-accent);stroke:var(--color-page);stroke-width:2;paint-order:stroke}
/* Out of the flow, under the mark: the mark is then centred by itself, and stays where it is
   whether this line is there or not (the home page's served HTML leaves it out). */
.cl-slow{position:absolute;top:calc(50% + 64px + 1.5rem);left:50%;transform:translateX(-50%);
  margin:0;width:max-content;max-width:min(340px,90vw);text-align:center;font-size:var(--text-small);
  color:var(--color-fg-muted);opacity:0;animation:cl-in .5s ease 4s both}
@keyframes cl-in{to{opacity:1}}
@keyframes cl-turn{to{transform:rotate(360deg)}}
@keyframes cl-beat{0%,40%,100%{transform:scale(1)}8%{transform:scale(1.12)}16%{transform:scale(1.02)}26%{transform:scale(1.08)}}
@media (prefers-reduced-motion: reduce){
  .cl-arc,.cl-heart{animation:none}
  .compass-load,.cl-slow{animation-duration:.001s}
}
`
