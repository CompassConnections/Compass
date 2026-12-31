import {getProfileOgProps} from 'common/profiles/og-image'
import {Profile} from 'common/profiles/profile'
import {User} from 'common/user'
import {useLayoutEffect, useRef, useState} from 'react'
import {CARD_H, CARD_W, ProfileCardLayout} from 'web/components/og/profile-card'
import {useT} from 'web/lib/locale'

/**
 * A member's profile card, drawn in the page from what the page already has, so it is there at once:
 * no image to wait for. The layout is `ProfileCardLayout`, the one the image of a link preview is
 * made from (`web/pages/api/og/profile.tsx`), so the card on screen and the one a shared link shows
 * are the same card.
 *
 * The layout is 1200 x 630 px whatever the screen. The frame keeps that shape at the width it is
 * given, and the layout is scaled down to fill it.
 */
export const ProfileCardViewer = (props: {user: User; profile: Profile}) => {
  const {user, profile} = props
  const t = useT()
  const frame = useRef<HTMLDivElement>(null)
  // Unknown until the frame is measured, which happens before the first paint.
  const [scale, setScale] = useState<number>()

  useLayoutEffect(() => {
    const el = frame.current
    if (!el) return
    const measure = () => setScale(el.clientWidth / CARD_W)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      ref={frame}
      role="img"
      aria-label={t('profile_card.alt', "{username}'s profile card", {username: user.username})}
      className="relative w-full overflow-hidden rounded-card ring-1 ring-line/60 dark:ring-line/40"
      style={{aspectRatio: `${CARD_W} / ${CARD_H}`}}
    >
      {scale !== undefined && (
        <div
          aria-hidden
          // What the image starts from, in place of what the page would hand down: Satori draws in
          // Geist, regular only (so a bold is not thickened here either), at a line height of 1.2.
          style={{
            width: CARD_W,
            height: CARD_H,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            fontFamily: "'Geist', sans-serif",
            fontSize: 16,
            fontWeight: 400,
            fontSynthesis: 'none',
            lineHeight: 1.2,
            letterSpacing: 'normal',
            textAlign: 'left',
            color: '#000',
          }}
        >
          <ProfileCardLayout {...getProfileOgProps(user, profile)} />
        </div>
      )}
    </div>
  )
}
