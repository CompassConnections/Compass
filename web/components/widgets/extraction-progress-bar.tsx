import {useEffect, useRef} from 'react'

/** Estimated progress (0–100) of a profile extraction after `elapsed` seconds. Extraction reports
 * no real progress, so this is a guess: two thirds over the first 20s, then a crawl up to ~93% at
 * 60s, where it holds until the request returns. */
export function estimateExtractionProgress(elapsed: number) {
  if (elapsed < 20) return (elapsed / 30) * 100
  return (2 / 3) * 100 + ((Math.min(elapsed, 60) - 20) / 150) * 100
}

/** Progress bar shown while a profile is being extracted. Mount it when extraction starts and
 * unmount it when it ends.
 *
 * It drives itself: the width is written straight to the DOM on every animation frame, so the bar
 * moves at the display's refresh rate without re-rendering the (very large) profile form around it,
 * which is what made it stutter when the form held the progress in state. */
export function ExtractionProgressBar() {
  const barRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const startTime = performance.now()
    let frame = requestAnimationFrame(function tick(now) {
      if (barRef.current) {
        const elapsed = (now - startTime) / 1000
        barRef.current.style.width = `${estimateExtractionProgress(elapsed)}%`
      }
      frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [])

  return (
    <div className="w-full h-2 bg-surface-sunken rounded-full overflow-hidden">
      <div ref={barRef} className="h-full bg-accent rounded-full" style={{width: 0}} />
    </div>
  )
}
