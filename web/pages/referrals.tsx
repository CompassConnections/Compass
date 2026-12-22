import {ENV_CONFIG} from 'common/envs/constants'
import {SHARE_VIDEO_AVAILABLE} from 'common/share/prompt'
import {SPACES, type SpaceSlug} from 'common/spaces'
import Link from 'next/link'
import {ReactNode, useEffect, useState} from 'react'
import {buttonClass} from 'web/components/buttons/button'
import {docFrame} from 'web/components/doc/doc-header'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {PageBase} from 'web/components/page-base'
import {DownloadQrButton} from 'web/components/referrals/download-qr-button'
import {SuggestPlaceForm} from 'web/components/referrals/suggest-place-form'
import {SEO} from 'web/components/SEO'
import {ShareAskReferralsBlock} from 'web/components/share-prompt'
import {spaceName, theSpaceName} from 'web/components/spaces/space-labels'
import {ChoicesToggleGroup} from 'web/components/widgets/choices-toggle-group'
import {pageTitle, sectionTitle} from 'web/components/widgets/headings'
import {Input} from 'web/components/widgets/input'
import {QRCode} from 'web/components/widgets/qr-code'
import {ShareCompassButton} from 'web/components/widgets/share-compass-button'
import {linkClass} from 'web/components/widgets/site-link'
import {UserAvatarAndBadge} from 'web/components/widgets/user-link'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {usePersistentInMemoryState} from 'web/hooks/use-persistent-in-memory-state'
import {useSpaces} from 'web/hooks/use-spaces'
import {useUser} from 'web/hooks/use-user'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'
import {compassUrl} from 'web/lib/util/compass-url'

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

  // Where the link leads: Compass, or one of the spaces this member is in (Martin, 2026-11-29). A
  // member of a space can invite to it, with a link to the space's own page that carries their
  // `?referrer=` like the general one. The visitor lands on what the member wanted them to see, signs
  // up from there into the space (`startSignup(space)`), and is credited to the member all the same,
  // since the referrer is read on whatever page the visitor lands on (`SaveReferral`).
  // Only their own spaces: nobody invites to a space they are not in.
  const {memberships} = useSpaces()
  // Kept across navigation: the link under the field opens the landing page in this tab, and the
  // member who comes back finds the space they had picked.
  const [chosen, setChosen] = usePersistentInMemoryState<SpaceSlug | 'compass'>(
    'compass',
    'referral-target',
  )
  // A space the member has since left is no longer a choice.
  const target = memberships.some((m) => m.space === chosen) ? (chosen as SpaceSlug) : undefined
  const path = target ? SPACES[target].href : '/'

  const defaultUrl = user
    ? `https://${ENV_CONFIG.domain}${path}?referrer=${user.username}`
    : `https://${ENV_CONFIG.domain}/`

  // Editable: the share sheet and the QR code follow whatever is in the field, so a user can tweak the
  // link (a different landing path, an extra param) and still share exactly what they see.
  // The field shows the link the way a person would say it, "compassmeet.com/?referrer=alice", with
  // no `https://` and no `www.` (Martin, 2026-11-29): the start of the field is what is seen in a
  // narrow one, and it was spent on the part that never changes. What is shared and what the QR code
  // encodes is still the whole address (`url` below), or a chat would not turn it into a link.
  const [shown, setShown] = useState(shortAddress(defaultUrl))

  // `user` arrives after first paint, so the field starts on the logged-out URL and has to catch up.
  useEffect(() => setShown(shortAddress(defaultUrl)), [defaultUrl])

  const url = fullAddress(shown)

  // The field can be edited, and the QR code is drawn for Compass's own addresses only
  // (`compassUrl`): with anything else in the field there is no code, and a line says why.
  const isOurs = !!compassUrl(url)

  // What the newcomer will see. The link itself shows a member something else (the directory at `/`
  // and at a space's address), so they could not read the page before sending it; `/home` and
  // `/vegan/home` show it to everyone (docs/spaces.md §9.1). Offered only while the field holds the
  // link we wrote: once edited, we no longer know where it leads.
  const landingHref = target ? `${SPACES[target].href}/home` : '/home'
  const showLanding = !!user && shown === shortAddress(defaultUrl)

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
                  {t('referrals.invite.body', 'Newcomers from this link are credited to you.')}
                </p>

                {/* One of a few, so a row of pills (docs/ui-guidelines.md). Above the field it
                    changes, and absent for a member of no space, who has one link. */}
                {user && memberships.length > 0 && (
                  <div
                    className="mt-5"
                    role="group"
                    aria-labelledby="referral-target-label"
                    data-testid="referral-target"
                  >
                    <p className="text-fg mb-2 text-small font-medium" id="referral-target-label">
                      {t('referrals.target.label', 'Invite to')}
                    </p>
                    <ChoicesToggleGroup
                      currentChoice={target ?? 'compass'}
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
                    {target && (
                      <p className="text-fg-muted mt-2 max-w-xl text-small" role="status">
                        {t(
                          'referrals.target.space_note',
                          'Use this link to invite people who belong to {space}.',
                          {space: theSpaceName(target, t)},
                        )}
                      </p>
                    )}
                  </div>
                )}

                <div className="mt-5 flex max-w-2xl flex-col gap-3 sm:flex-row sm:items-center">
                  <Input
                    value={shown}
                    onChange={(e) => setShown(e.target.value)}
                    // An address typed or pasted whole is shortened like the one we wrote.
                    onBlur={() => setShown(shortAddress(shown))}
                    // `flex-1` only in the row: stacked on a phone the column's main axis is vertical,
                    // so `flex-1` shrank the field to a 22px sliver under a 48px button.
                    className="min-w-0 shrink-0 sm:flex-1 sm:shrink"
                    aria-label={t('referrals.link_label', 'Your referral link')}
                  />
                  {/* (2026-11-29: the /about closing block is gone; this is `ShareCompassButton`, also in
                      the share prompt, the soft gate and the panel before deleting an account.)
                      Same share control and copy as the /about closing block — only the URL differs, carrying
                      this user's ?referrer= tag so the share is credited to them. */}
                  <ShareCompassButton
                    url={url}
                    // Named after what the link opens. Since 2026-11-29 the message and the post
                    // that go with it name the space too (`space`); they were the general ones about
                    // Compass either way.
                    space={target}
                    label={
                      target
                        ? t('referrals.share_space', 'Share {space}', {
                            space: theSpaceName(target, t),
                          })
                        : undefined
                    }
                    trackingProps={target ? {space: target} : undefined}
                    // `self-start`: the row stacks on mobile, and a flex column stretches its children
                    // to full width by default — which turned the share button into a full-bleed bar wider
                    // than the heading above it. It should be the size of its own label.
                    className="shrink-0 self-start sm:self-center"
                  />
                </div>

                {showLanding && (
                  <p className="mt-3 text-small">
                    <Link
                      href={landingHref}
                      className={cn('text-accent-fg', linkClass)}
                      data-testid="referral-landing-link"
                    >
                      {t('referrals.see_landing', 'See the page they will land on')}
                    </Link>
                  </p>
                )}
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
                  {isOurs
                    ? t(
                        'referrals.qr_caption',
                        'Or let someone scan this, if they’re standing next to you.',
                      )
                    : null}
                </span>
                {/* The code as a file, for a flyer or a poster (Martin, 2026-12-15). Not what the code
                    is here for, so it comes after the caption and stays small. Named after what the
                    link opens, so the general code and a space's code are two files. */}
                {isOurs && (
                  <DownloadQrButton
                    url={url}
                    filename={`compass${target ? `-${target}` : ''}-qr-code.png`}
                    trackingProps={target ? {space: target} : undefined}
                    className={cn(!SHARE_VIDEO_AVAILABLE && 'lg:mt-4')}
                  />
                )}
                {/* For the member who would not lay one out: the flyer or poster already made, round
                    this code (docs/invite-flyers.md). A link, as it goes to a page; the space picked
                    above goes with it (the two pages share `referral-target`). */}
                {isOurs && (
                  <Link
                    href="/flyer"
                    className={cn(
                      'text-accent-fg text-small',
                      linkClass,
                      !SHARE_VIDEO_AVAILABLE && 'lg:mt-3',
                    )}
                    data-testid="referral-flyer-link"
                  >
                    {t('referrals.flyer', 'Make a flyer or a poster')}
                  </Link>
                )}
                {/* The code is gone, not greyed: a code that cannot be scanned still looks like one. */}
                {!isOurs && (
                  <p
                    className="text-fg-muted max-w-sm text-small"
                    role="status"
                    data-testid="referral-qr-refused"
                  >
                    {t(
                      'referrals.qr_refused',
                      'No QR code for this link. A code is drawn only for a Compass address.',
                    )}
                  </p>
                )}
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

        {/* Another way to bring people, after the invite tools and what they brought: a place online
            where Compass would fit. Members only, like the hero and the list above, since the answer
            is stored with the member who sent it. */}
        {user && (
          <Section title={t('referrals.place.title', 'Know a place where Compass would fit?')}>
            <SuggestPlaceForm />
          </Section>
        )}
      </Col>
    </PageBase>
  )
}

/** An address as the field shows it: without the scheme and without `www.`. */
const shortAddress = (address: string) =>
  address
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')

/**
 * The whole address behind what the field shows. `https`, or `http` for a developer's own machine,
 * which serves nothing else. Text that already names a scheme is left as it is.
 */
const fullAddress = (shown: string) => {
  const text = shown.trim()
  if (!text || /^[a-z][a-z0-9+.-]*:\/\//i.test(text)) return text
  return `${/^(localhost|127\.0\.0\.1)(:|\/|$)/i.test(text) ? 'http' : 'https'}://${text}`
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
