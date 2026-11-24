import {ENV_CONFIG} from 'common/envs/constants'
import {SHARE_VIDEO_AVAILABLE} from 'common/share/prompt'
import Link from 'next/link'
import {ReactNode, useEffect, useState} from 'react'
import {buttonClass} from 'web/components/buttons/button'
import {docFrame} from 'web/components/doc/doc-header'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {PageBase} from 'web/components/page-base'
import {SEO} from 'web/components/SEO'
import {ShareAskReferralsBlock} from 'web/components/share-prompt'
import {pageTitle, sectionTitle} from 'web/components/widgets/headings'
import {Input} from 'web/components/widgets/input'
import {QRCode} from 'web/components/widgets/qr-code'
import {ShareCompassButton} from 'web/components/widgets/share-compass-button'
import {UserAvatarAndBadge} from 'web/components/widgets/user-link'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {useUser} from 'web/hooks/use-user'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * What one member has brought, and the tools to bring more.
 *
 * **The result comes first, the tool second.** This page used to open with the link box and put the
 * count of people below it, which is the wrong way round for the one thing it is trying to cause: a
 * member sharing again. Nobody scrolls a page they think they have finished, and the reason to share
 * again is the evidence that the last share worked. So the page opens with the number, and the link is
 * what you reach for once you have seen it.
 *
 * **No cards.** The whole page used to be two `bg-canvas-50` panels, which flattens everything inside
 * them to one importance — the QR code read exactly as loudly as the headline. Sections are separated
 * by rhythm and hairlines instead, the way `/about` and `/home` do it, so the eye can tell what
 * matters. The shared `eyebrow` token is imported rather than re-specified for the same reason those
 * pages share it: three slightly different small-caps labels look like a mistake, not a distinction.
 * (The page no longer uses an eyebrow at all; its sections have plain headings.)
 */
export default function ReferralsPage() {
  const user = useUser()
  const t = useT()

  const defaultUrl = user
    ? `https://${ENV_CONFIG.domain}/?referrer=${user.username}`
    : `https://${ENV_CONFIG.domain}/`

  // Editable: the share sheet and the QR code follow whatever is in the field, so a user can tweak the
  // link (a different landing path, an extra param) and still share exactly what they see.
  const [url, setUrl] = useState(defaultUrl)

  // `user` arrives after first paint, so the field starts on the logged-out URL and has to catch up.
  useEffect(() => setUrl(defaultUrl), [defaultUrl])

  const title = t('referrals.title', `Invite someone to join Compass`)

  return (
    <PageBase trackPageView={'referrals'} className="col-span-10">
      <SEO title="Compass" description={title} />

      {/* `max-w-6xl mx-auto` — the container `/about` and `/download` use. Added when the QR moved
          into a right-hand column: unconstrained, on a wide screen it drifted to the far edge of the
          viewport with a screen's width of nothing between it and the link it belongs to. Nothing on
          this page was full-bleed, so the cap costs nothing elsewhere. */}
      {/* `docFrame`: the gutters and top and bottom space every page you read uses. The page had its
          own (`px-4 pb-20`), plus a `pt-8` on the hero and an `mt-3` on its title on top of that. */}
      <Col className={cn(docFrame, 'max-w-6xl')}>
        {user && <ConstellationHero />}

        {/* Invite and Martin's video as two columns from lg up. The hairline under the hero lives on
            this wrapper rather than on either section, so it spans both columns. */}
        <div
          className={cn(
            // One step of space each side of the rule (`mt-10`, `pt-10`), the same between every pair
            // of sections. It was `mt-14`, then `pt-6` here plus `pt-8` on the section inside it, and
            // `mt-14 pt-14` before the list: three different gaps, all larger than anywhere else.
            user && 'border-line mt-10 border-t pt-10',
            SHARE_VIDEO_AVAILABLE &&
              'lg:grid lg:grid-cols-[minmax(0,34rem)_auto] lg:items-start lg:gap-20',
          )}
        >
          <Section first title={title}>
            {/* Two columns from lg up — link on the left, QR on the right — the shape `/download`'s
                hero uses for the same pair of things. Stacked, the QR sat under a `max-w-2xl` input
                row with the whole right half of the section empty beside it; moving it there fills
                that space with the one element that was already competing for the reader's attention
                from below. Below lg it goes back to sitting under the link, which is the only
                sensible order on a narrow screen. Once Martin's video takes the page's right-hand
                column, the QR stacks under the link at every width — there is no room for both. */}
            <div
              className={cn(
                !SHARE_VIDEO_AVAILABLE && 'lg:flex lg:items-start lg:justify-between lg:gap-12',
              )}
            >
              <div className="min-w-0 lg:flex-1">
                <p className="text-fg-muted mt-2 max-w-xl text-body leading-relaxed">
                  {t('referrals.invite.body', 'Anyone who opens this link is credited to you.')}
                </p>

                <div className="mt-5 flex max-w-2xl flex-col gap-3 sm:flex-row sm:items-center">
                  <Input
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    // `flex-1` only in the row: stacked on a phone the column's main axis is vertical,
                    // so `flex-1` shrank the field to a 22px sliver under a 48px button.
                    className="min-w-0 shrink-0 sm:flex-1 sm:shrink"
                    aria-label={t('referrals.link_label', 'Your referral link')}
                  />
                  {/* Same share control and copy as the /about closing block — only the URL differs, carrying
                      this user's ?referrer= tag so the share is credited to them. */}
                  <ShareCompassButton
                    url={url}
                    // `self-start`: the row stacks on mobile, and a flex column stretches its children
                    // to full width by default — which turned the share button into a full-bleed bar wider
                    // than the heading above it. It should be the size of its own label.
                    className="shrink-0 self-start sm:self-center"
                  />
                </div>
              </div>

              {/* The QR is for handing your phone to someone standing in front of you. Kept modest and
                  captioned: at the 200px it used to be, it outweighed everything else on the page — but it
                  still has to be comfortably scannable from across a table.

                  Unframed, unlike `/download`'s equivalent panel. That page frames things; this one
                  deliberately doesn't (see the "No cards" note at the top of this file), and a
                  `surface` around a QR — which is already a white plate — would be a frame inside a
                  frame either way. */}
              <div
                className={cn(
                  'mt-6 flex flex-col items-start gap-3',
                  !SHARE_VIDEO_AVAILABLE &&
                    'lg:mt-0 lg:w-56 lg:shrink-0 lg:items-center lg:gap-0 lg:text-center',
                )}
              >
                {/* Sized in CSS, not by the `width` prop, because the two contexts want different
                    things. On a phone this is the working end of the page — you hold the screen up
                    for someone to scan across a table — so it gets 250px, and the caption sits under
                    it rather than stealing half the row. In the desktop column it is a secondary
                    option beside the link, so 160px. The props stay as the intrinsic size for a
                    no-CSS render; `max-w-full` keeps it from overflowing a sub-282px viewport, which
                    degrades better than a horizontal scrollbar. */}
                <QRCode
                  url={url}
                  width={250}
                  height={250}
                  className={cn(
                    // 200px on a phone, down from 250: still scannable across a table, and the link,
                    // the share button and the code now fit one screen together.
                    'h-auto w-50 max-w-full rounded-field',
                    !SHARE_VIDEO_AVAILABLE && 'lg:w-40',
                  )}
                />
                <span
                  className={cn(
                    'text-fg-subtle max-w-sm text-small',
                    !SHARE_VIDEO_AVAILABLE && 'lg:mt-4 lg:max-w-56',
                  )}
                >
                  {t(
                    'referrals.qr_caption',
                    'Or let someone scan this, if they’re standing next to you.',
                  )}
                </span>
              </div>
            </div>
          </Section>

          {/* Martin's ask, kept here for good once the prompt has shown it. Beside the invite from lg up
              (the video is portrait, so stacked it left the width beside it empty), below it on phones —
              after the link, so someone arriving from the prompt lands on the tools, not the video. */}
          {SHARE_VIDEO_AVAILABLE && (
            <Section
              className="lg:mt-0 lg:border-t-0 lg:pt-0"
              // One line: the column is sized by this title, while the video below keeps its own
              // fixed width (see `ShareAskReferralsBlock`).
              titleClassName="lg:whitespace-nowrap"
              title={t('share_prompt.title', "Let's grow Compass together")}
            >
              <ShareAskReferralsBlock />
            </Section>
          )}
        </div>

        {user && <InvitedList />}
      </Col>
    </PageBase>
  )
}

/** Eyebrow (optional), heading and the hairline that separates one block from the last. */
// The eyebrow is gone: nothing passed one any more once the invited list got a real heading.
function Section(props: {
  title?: string
  titleClassName?: string
  first?: boolean
  className?: string
  children: ReactNode
}) {
  const {title, titleClassName, first, className, children} = props
  return (
    <section className={cn(!first && 'border-line mt-10 border-t pt-10', className)}>
      {/* No `Reveal`: a fade and slide on every section as it scrolls in is motion as decoration
          (docs/ui-guidelines.md §7). */}
      {title && (
        // `sectionTitle`, the heading every section in the app takes. It was a hand-set
        // `text-headline`, the size of a screen title, so the page read as two page titles.
        <h2 className={cn(sectionTitle, 'mt-0 max-w-3xl', titleClassName)}>{title}</h2>
      )}
      {children}
    </section>
  )
}

/**
 * The number, and the door to the picture of it.
 *
 * Leads on the total rather than on the people this member invited personally, because the total is
 * the part they have no other way of knowing: they can name the people they invited, and cannot
 * possibly name the sixty who came after them.
 */
function ConstellationHero() {
  const t = useT()
  const {data} = useAPIGetter('get-referral-tree', {})

  // Reserve nothing while it loads. A skeleton here would push the invite link down the page and then
  // yank it back up, which is worse than the block simply arriving.
  if (!data) return null

  const {stats} = data
  const empty = stats.total === 0

  return (
    <section className="relative">
      <div className="relative">
        {/*<p className={cn(eyebrow, 'text-primary-700')}>*/}
        {/*  {t('referrals.hero.label', 'Your constellation')}*/}
        {/*</p>*/}

        <h1 className={cn(pageTitle, 'max-w-3xl')}>
          {empty ? (
            t('referrals.hero.empty', 'Your constellation starts with one person')
          ) : (
            <>
              {/* In the headline's own ink. It was gold: one word of a headline picked out in colour
                  (docs/ui-guidelines.md §2). */}
              <span className="tabular-nums">{stats.total}</span>{' '}
              {t('referrals.hero.title', 'people are here because of you')}
            </>
          )}
        </h1>

        {empty ? (
          // The size and spacing of the intro under any page title (`DocHeader`). It was body size.
          <p className="text-fg-muted mt-5 max-w-xl text-lead/8">
            {t(
              'referrals.none_yet_note',
              "Invite like-minded people. They'll bring their circles with them.",
            )}
          </p>
        ) : (
          <dl className="mt-7 grid max-w-lg grid-cols-3">
            <Stat value={stats.direct} label={t('referrals.stat.direct', 'you invited')} />
            <Stat value={stats.indirect} label={t('referrals.stat.indirect', 'they brought')} />
            <Stat value={stats.maxDepth} label={t('referrals.stat.generations', 'generations')} />
          </dl>
        )}

        {/* Two destinations, one emphasis. The constellation is what this member made and keeps the
            filled button; the leaderboard is a comparison against everyone else, which is worth
            offering and not worth pushing, so it is a quiet link beside it rather than a second
            button competing with the first. */}
        <Row className="mt-6 flex-wrap items-center gap-x-6 gap-y-3">
          {/* The label alone. It had a sparkle in front and an arrow behind that slid on hover:
              "the pill is the whole statement" (docs/ui-guidelines.md §7). */}
          {/* Outlined while there is nobody in it yet: then the page's one filled button is "Share
              Compass" below, which is the thing to do next, and this one would open an empty sky. */}
          <Link
            href="/constellation"
            className={cn(buttonClass('lg', empty ? 'secondary' : 'primary'), 'w-fit')}
          >
            {t('referrals.cta.button', 'See your constellation')}
          </Link>

          <Link
            href="/leaderboard"
            className="text-fg decoration-fg-subtle/60 hover:decoration-fg text-small font-medium underline underline-offset-4 transition-colors"
          >
            {/*<TrophyIcon className="text-primary-700 h-4 w-4" />*/}
            {/* Underlined, without the arrow: an arrow on every link is a habit, and the underline is
                what says "link" on a phone. */}
            {t('referrals.cta.leaderboard', 'Who has invited the most people')}
          </Link>
        </Row>
      </div>
    </section>
  )
}

/**
 * One figure. Ruled off from its neighbour rather than boxed, so three of them read as one row.
 *
 * A fixed three-column grid rather than a wrapping flex row: wrapped items would carry their divider
 * to the start of the next line, where it separates nothing.
 */
function Stat({value, label}: {value: number; label: string}) {
  return (
    <div className="border-line flex flex-col gap-0.5 px-4 first:pl-0 [&+&]:border-l sm:flex-row sm:items-baseline sm:gap-2">
      <dt className="sr-only">{label}</dt>
      <dd className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-2">
        <span className="font-heading text-fg text-title leading-none tabular-nums sm:text-headline/9">
          {value}
        </span>
        <span className="text-fg-subtle text-small leading-tight">{label}</span>
      </dd>
    </div>
  )
}

/**
 * The people this member invited personally, newest first.
 *
 * Depth 1 only. Everyone further out is real and counted in the number above, but they are not names
 * this member can place — those belong to the picture, not to a list. Two columns rather than one:
 * forty names in a single file is a scroll, and in two it is a block you can take in.
 */
function InvitedList() {
  const t = useT()
  const {data} = useAPIGetter('get-referral-tree', {})

  const direct = (data?.nodes ?? [])
    .filter((n) => n.depth === 1)
    .sort((a, b) => (a.joinedTime < b.joinedTime ? 1 : -1))

  if (!direct.length) return null

  return (
    // A section heading like the one above it. It was an accent-coloured small-caps eyebrow with no
    // heading under it, the only one on the page.
    <Section title={t('referrals.invited.label', 'The people you invited')}>
      <div className="mt-5 grid gap-x-10 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
        {direct.map((m) => (
          <Row key={m.username} className="min-w-0 items-center gap-2">
            <UserAvatarAndBadge user={{...m, avatarUrl: m.avatarUrl ?? undefined}} />
            <span className="text-fg-muted ml-auto shrink-0 text-caption tabular-nums">
              {new Date(m.joinedTime).toLocaleDateString()}
            </span>
          </Row>
        ))}
      </div>
    </Section>
  )
}
