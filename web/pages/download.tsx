import {githubRepo, IS_IOS_APP_PUBLISHED} from 'common/constants'
import {DEPLOYED_WEB_URL} from 'common/envs/constants'
import Link from 'next/link'
import {FaApple} from 'react-icons/fa'
import {StoreBadge} from 'web/components/download/store-badge'
import {Col} from 'web/components/layout/col'
import {PageBase} from 'web/components/page-base'
import {SEO} from 'web/components/SEO'
import {pageTitle, sectionTitle} from 'web/components/widgets/headings'
import {QRCode} from 'web/components/widgets/qr-code'
import {surface} from 'web/components/widgets/surface'
import {DOWNLOAD_PAGE, useAppDownload} from 'web/hooks/use-app-download'
import {useT} from 'web/lib/locale'
import {track} from 'web/lib/service/analytics'
import {cn} from 'web/lib/util/cn'

/**
 * The canonical install page: one URL that every phone, laptop, QR code and email footer can be
 * pointed at, which then works out where that particular visitor should actually go.
 *
 * **Why this exists at all when the sidebar links straight to the store.** The sidebar knows the
 * device it is being rendered on, so it skips this page — a resolved iPhone gets the App Store in
 * one tap. But everything *off* the site (a QR code on a card, a link in a newsletter opened on who
 * knows what, the `about` page read on a laptop) has no such luck, and the answer to "which store"
 * has to live somewhere it can be computed at open time. That somewhere is here. The two are not
 * redundant: this page is the fallback path, and the sidebar is the shortcut past it.
 *
 * **The QR code is the desktop feature, not decoration.** A laptop visitor cannot install anything;
 * the device they need is in their pocket. So the desktop layout gives the QR the hero's second
 * column rather than burying it, and both store badges sit below as the answer for someone who
 * wants to mail themselves a link instead. On a phone the QR would be an instruction to scan your
 * own screen, so it drops out entirely.
 *
 * Note that an iPhone scanning that QR with the app already installed will open the *app* at this
 * path rather than Safari — `web/public/.well-known/apple-app-site-association` claims `/*`. That
 * is the right outcome (they already have it) and the reason the in-app render hides the CTA.
 *
 * No `getStaticProps`: this page has to survive the static export that becomes the mobile bundle
 * (see the `SSG_PAGES` note in `scripts/build_web_view.sh`), and it has nothing to fetch anyway.
 */
export default function DownloadPage() {
  const t = useT()

  return (
    <PageBase trackPageView={'download'} className="col-span-10">
      <SEO
        title={t('download.seo.title', 'Get the Compass app')}
        description={t(
          'download.seo.description',
          'Compass on Android and iPhone: the same profiles, messages and account, with notifications that reach you.',
        )}
        url="/download"
      />

      {/* `max-w-6xl mx-auto`, the same container `/about` uses. Without it the hero grid stretches
          to the full viewport on a wide screen and the QR panel ends up marooned a foot away from
          the copy it belongs to. */}
      <Col className="mx-auto w-full max-w-6xl px-4 pb-20 sm:px-6">
        <Hero />
        <WhatItAdds />
        <SameCompass />
      </Col>
    </PageBase>
  )
}

// ─── Hero ─────────────────────────────────────────────────────────────────────

function Hero() {
  const t = useT()
  const {device, store, apk} = useAppDownload()

  // Before hydration `device` is 'unknown' and this is false, so the prerendered HTML — the copy
  // Google indexes and the no-JS render — is the desktop one, which names both platforms and
  // explains itself. Sharpening downward on a phone is safe; the reverse would ship a page telling
  // a search crawler to scan a QR code.
  const onPhone = device === 'ios' || device === 'android'

  return (
    <section className="relative grid grid-cols-1 items-center gap-10 pt-14 pb-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-16 lg:pt-20">
      {/* Same radial wash as the / hero, so arriving here from the landing page feels like the same
          site rather than a utility page bolted on. */}

      <div className="min-w-0">
        <h1 className={cn(pageTitle, 'mt-4 max-w-2xl')}>
          {t('download.title', 'Compass, in your pocket')}
        </h1>

        {/* `.v2`: names both things the page goes on to say, once. The old line ("Everything you
            already have on the web, plus notifications…") was the first of four places that said
            the app and the site are the same thing. */}
        <p className="text-fg-muted mt-5 max-w-xl text-lead leading-relaxed">
          {t(
            'download.subtitle.v2',
            'The site you already use, with notifications when someone writes to you.',
          )}
        </p>

        {/* min-h so the row does not jump when the resolved badge replaces the generic pair on
            hydration — the CTA moving under a thumb already reaching for it is the one layout shift
            that actually costs something here. */}
        <div className="mt-8 flex min-h-15.5 flex-wrap items-center gap-3">
          {store === 'android' && <StoreBadge store="android" large />}
          {store === 'ios' && <StoreBadge store="ios" large />}
          {!store && (
            <>
              <StoreBadge store="android" large />
              {IS_IOS_APP_PUBLISHED && <StoreBadge store="ios" large />}
            </>
          )}
        </div>

        {/* The APK for Android phones without Play, under the badges rather than beside them: Play
            stays the answer for nearly everyone, and this is the exit for the few it does not suit.
            Null until a release carries the APK (`IS_ANDROID_APK_PUBLISHED`), and on iOS. */}
        {apk && <ApkLink href={apk} />}

        {/* What each store asks of the phone, as one quiet line under the badges. It was a panel of
            three bordered rows (Android, iPhone, Browser) inside a tinted box further down: a card
            for each item inside another card, with the store named a second time beside its own
            badge. */}
        {/*<p className="text-fg-subtle mt-3 text-small">*/}
        {/*  {IS_IOS_APP_PUBLISHED*/}
        {/*    ? t('download.requirements', 'Android 6.0 or later, iOS 15 or later.')*/}
        {/*    : t('download.requirements_android', 'Android 6.0 or later.')}*/}
        {/*</p>*/}

        {/* The one place the iOS gap is stated plainly rather than papered over. Disappears on its
            own the moment `IOS_APP_URL` stops being a placeholder. */}
        {!IS_IOS_APP_PUBLISHED && <IosPending />}
      </div>

      {!onPhone && <QrPanel />}
    </section>
  )
}

/**
 * The desktop hand-off: scan this with the device you actually want it on.
 *
 * Points at this page rather than at a store, deliberately — the phone that scans it re-runs the
 * same resolution and lands on its own store, so one printed code serves both platforms and keeps
 * working when a third one appears.
 */
function QrPanel() {
  const t = useT()
  const url = DEPLOYED_WEB_URL + DOWNLOAD_PAGE

  return (
    // No entrance animation, here or below: every section of the page used to fade and slide up as
    // it scrolled in, which is motion as decoration (docs/ui-guidelines.md §7).
    <div className="hidden lg:block">
      <div className={cn(surface, 'w-72 shrink-0 p-7 text-center')}>
        <QRCode url={url} width={180} height={180} className="mx-auto rounded-field" />
        <p className="text-fg mt-5 text-small font-semibold">
          {t('download.qr.title', 'Scan with your phone')}
        </p>
        <p className="text-fg-subtle mt-1.5 text-caption leading-relaxed">
          {t(
            'download.qr.caption',
            'It opens this page on the phone and sends it to the right store.',
          )}
        </p>
      </div>
    </div>
  )
}

/**
 * The APK on GitHub Releases (docs/apk-distribution.md), as one line of small text with a link. Not a
 * badge: it is not a store, and a third badge would compete with the two that are.
 */
function ApkLink(props: {href: string}) {
  const t = useT()

  return (
    <p className="text-fg-subtle mt-3 max-w-xl text-small">
      {t('download.apk.lead', 'Android phone without Google Play?')}{' '}
      <a href={props.href} onClick={() => track('download: apk')} className={textLink}>
        {t('download.apk.link', 'Download the APK')}
      </a>
      {/* The hero above promises notifications, and push needs Google Play services, which most
          phones without Play also lack (docs/apk-distribution.md). Said here, where the promise is. */}
      {'. '}
      {t(
        'download.apk.note',
        'Without Google Play services on the phone, notifications come by email.',
      )}
    </p>
  )
}

/** Placeholder state for the App Store listing — see `IS_IOS_APP_PUBLISHED` in `common/constants`. */
function IosPending() {
  const t = useT()

  return (
    <div className="mt-5 flex max-w-xl items-start gap-3 rounded-card bg-page p-4">
      <FaApple className="text-fg-muted mt-0.5 size-icon shrink-0" aria-hidden />
      <p className="text-fg-muted text-small leading-relaxed">
        {/* `.v2`: "then" where the sentence had an arrow. */}
        {t(
          'download.ios_pending.v2',
          'The iPhone app is with Apple for review. Until it clears, open compassmeet.com in Safari, tap Share, then Add to Home Screen. It behaves like an app, notifications included.',
        )}
      </p>
    </div>
  )
}

// ─── What the app adds ────────────────────────────────────────────────────────

/**
 * Three things, all of which are true of the shipped app and none of which the browser can do.
 *
 * The temptation on a page like this is a feature list of things the *product* does — search,
 * filters, profiles — but a visitor here already knows what Compass is; they are deciding whether
 * the app is worth an install over the tab they already have open. So every row is a delta.
 *
 * Rows between hairlines, name on the left and one sentence on the right. They were three columns,
 * each with an icon in a tinted square over a bold title: the uniform icon-tile grid the guidelines
 * list first among the things that look generated (docs/ui-guidelines.md §7), and the icons said
 * nothing the titles did not.
 */
function WhatItAdds() {
  const t = useT()

  const rows: {title: string; text: string}[] = [
    {
      title: t('download.adds.push.title.v2', 'Notifications'),
      text: t(
        'download.adds.push.text.v2',
        'Your phone tells you when someone writes. On the web you get an email, or you find the message the next time you open the tab.',
      ),
    },
    {
      title: t('download.adds.home.title.v2', 'No signing in again'),
      text: t(
        'download.adds.home.text.v2',
        'An icon on your home screen that opens Compass with your account already there.',
      ),
    },
    {
      // Renamed off `...updates.*`: the copy changed from self-updating to full-screen, and a key
      // that still says "updates" is how fr/de end up translating a claim the page stopped making.
      title: t('download.adds.screen.title.v2', 'The whole screen'),
      text: t(
        'download.adds.screen.text.v2',
        'No address bar and no browser buttons around the page.',
      ),
    },
  ]

  return (
    <section className={sectionClass}>
      <h2 className={cn(sectionTitle, 'mt-0')}>
        {t('download.adds.title.v2', 'What the app adds')}
      </h2>

      {/* Unframed, with a hairline rule on top of each. These are supporting notes under a heading
          that already states the claim, not peers of it; boxing them made three items of quite
          different weight look identical and forced all three to the tallest one's height. */}
      <dl className="mt-6 max-w-3xl">
        {rows.map((r) => (
          <div
            key={r.title}
            className="border-line grid grid-cols-1 gap-x-10 gap-y-1 border-t py-5 sm:grid-cols-[13rem_minmax(0,1fr)]"
          >
            <dt className="text-fg text-body font-medium">{r.title}</dt>
            <dd className="text-fg-muted m-0 text-body leading-relaxed">{r.text}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

/** One section rhythm for the page: a hairline, then the same space above every heading. */
const sectionClass = 'border-line mt-14 border-t pt-12 sm:mt-16 sm:pt-14'

// ─── The honest bit ───────────────────────────────────────────────────────────

/**
 * What the app actually is, said before anyone has to find out.
 *
 * A transparency-first project that ships a native wrapper and lets people assume it is a
 * ground-up native client has spent exactly the credibility it is trying to accumulate. It is also
 * genuinely reassuring here — "same code, same account" is the answer to "do I now have two
 * Compasses that can disagree with each other".
 *
 * The page ends here. It used to go on to a closing card ("Not on a phone? Nothing is missing.")
 * that said a third time that the site and the app are the same; that visitor now gets the last
 * paragraph of this section and a plain link, which is the exit the card was for: someone on a
 * desktop who is not going to pick up their phone is better sent to the product than left on an
 * install page they have no use for.
 */
function SameCompass() {
  const t = useT()

  return (
    <section className={sectionClass}>
      <h2 className={cn(sectionTitle, 'mt-0 mb-4 max-w-2xl')}>
        {t('download.same.title', 'Same Compass, in a native shell')}
      </h2>

      <div className="text-fg-muted max-w-2xl text-body leading-relaxed [&>p+p]:mt-4">
        <p>
          {t(
            'download.same.p1.v2',
            'Both apps wrap the web app you are reading now. Nothing is stored on the phone that isn’t on the site, and there is no second version that can drift from this one.',
          )}
        </p>
        <p>
          {t(
            'download.same.p2',
            'The shells are in the same public repository as everything else, so you can read exactly what the app asks your phone for before you let it.',
          )}
        </p>
      </div>

      <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
        <Link href={githubRepo} target="_blank" rel="noopener noreferrer" className={textLink}>
          {t('download.same.link.source', 'Read the source')}
        </Link>
        <Link href="/privacy" className={textLink}>
          {t('download.same.link.privacy', 'What we collect')}
        </Link>
        <Link href="/" className={textLink}>
          {t('download.closing.cta', 'Browse members')}
        </Link>
      </div>
    </section>
  )
}

/** The link `MarkdownBody` draws, so a link here reads like one on the doc pages. */
const textLink =
  'font-medium text-accent-fg underline decoration-accent/35 underline-offset-2 transition-colors hover:decoration-accent'
