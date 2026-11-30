import {
  discordLink,
  githubRepo,
  instagramLink,
  mastodonLink,
  supportEmail,
  xLink,
} from 'common/constants'
import {IS_WEBVIEW} from 'common/hosting/constants'
import Link from 'next/link'
import {ComponentType, useEffect, useState} from 'react'
import {FaDiscord, FaGithub, FaInstagram, FaMastodon} from 'react-icons/fa'
import {FaXTwitter} from 'react-icons/fa6'
import {LanguagePicker} from 'web/components/language/language-picker'
import SiteLogo from 'web/components/site-logo'
import {DOWNLOAD_PAGE} from 'web/hooks/use-app-download'
import {useUser} from 'web/hooks/use-user'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'
import {isNativeApp} from 'web/lib/util/webview'

/**
 * A footer link. `key` and `name` follow the sidebar's `Item` shape so the two can share translation
 * keys: a page named "What's new" in the rail is "What's new" down here too, in every language.
 */
export type FooterLink = {
  key: string
  name: string
  href: string
  /**
   * Shown to a signed-in member only: the page behind it sends a signed-out visitor to sign-in, and
   * a footer link that lands on a sign-in form reads as broken.
   */
  membersOnly?: boolean
}

/** The links of a column for this reader: a visitor does not get the ones that need an account. */
export const footerLinksFor = (links: FooterLink[], signedIn: boolean) =>
  links.filter((link) => signedIn || !link.membersOnly)

export type FooterColumn = {
  key: string
  name: string
  links: FooterLink[]
}

/**
 * The footer's link map, in reading order.
 *
 * Kept as data rather than JSX so a test can check every internal `href` against `web/pages` — a
 * footer is the one place on the site that links to the long tail of pages (financials, constitution,
 * delete-account) that nothing else links to, which is exactly where a route can be renamed without
 * anything visibly breaking.
 *
 * What is deliberately *not* here: anything that depends on who is looking (profile, messages,
 * referrals). The footer is the same for everyone, so it renders identically on the server and
 * never has to wait for auth to resolve.
 *
 * One exception since 2026-11-28 (Martin): the compatibility questions are `membersOnly`. Nothing
 * else in the layout links to them for a member (the rail does not), so the row stays for members,
 * and a visitor, whom the page sends to sign-in, does not get it. The server renders the visitor's
 * footer and the row arrives for a member once the session is known, in a column far below the
 * fold.
 */
export const FOOTER_COLUMNS: FooterColumn[] = [
  {
    key: 'footer.explore',
    name: 'Explore',
    links: [
      {key: 'footer.how_it_works', name: 'How Compass works', href: '/how-it-works'},
      {
        key: 'footer.compatibility',
        name: 'Compatibility questions',
        href: '/compatibility',
        membersOnly: true,
      },
      {
        key: 'footer.compatibility_score',
        name: 'Compatibility score',
        href: '/compatibility-score',
      },
      {key: 'nav.blog', name: 'Blog', href: '/blog'},
      {key: 'nav.news', name: "What's new", href: '/news'},
      {key: 'download.cta.generic', name: 'Get the app', href: DOWNLOAD_PAGE},
    ],
  },
  {
    key: 'footer.community',
    name: 'Community',
    // Six rows since 2026-11-28 (Martin): it was the thin column, three rows beside five and six,
    // and the community itself was not in it. The spaces and what members say were in no column,
    // and Discord, where the community talks, was an icon only (the same deliberate overlap as
    // "Source code" and the GitHub icon, see `FOOTER_SOCIALS`).
    links: [
      // The page's own title key, so the row and the page it opens cannot be named differently.
      {key: 'spaces.page.title', name: 'Spaces', href: '/spaces'},
      {key: 'organization.testimonials', name: 'Member stories', href: '/testimonials'},
      // {key: 'social.discord', name: 'Discord', href: discordLink},
      {key: 'nav.vote', name: 'Vote', href: '/vote'},
      {key: 'footer.donate', name: 'Donate', href: '/donate'},
      // "Contribute", not the page's title "Support Compass": beside the "Support & safety" column,
      // which means help, "Support" would read as the help page.
      {key: 'footer.contribute', name: 'Contribute', href: '/contribute'},
      {key: 'footer.source_code', name: 'Source code', href: githubRepo},
    ],
  },
  {
    key: 'footer.organization',
    name: 'Organization',
    links: [
      {key: 'nav.about', name: 'About', href: '/about'},
      {key: 'footer.values', name: 'Our values', href: '/values'},
      {key: 'footer.financials', name: 'Financials', href: '/financials'},
      {key: 'footer.stats', name: 'Statistics', href: '/stats'},
      {key: 'footer.press', name: 'Press', href: '/press'},
      // The page's own title (`careers.headline`). It was "Careers", over a page that holds one
      // open position and is titled "Work on Compass".
      {key: 'careers.headline', name: 'Work on Compass', href: '/careers'},
      // {key: 'footer.constitution', name: 'Constitution', href: '/constitution'},
    ],
  },
  {
    key: 'footer.support',
    name: 'Support & safety',
    links: [
      // "Help", the rail's own word and key. It was "Help & support", under a heading that says
      // "Support" already, while `/support` was the page about giving (now `/contribute`).
      {key: 'nav.help', name: 'Help', href: '/help'},
      {key: 'nav.faq', name: 'FAQ', href: '/faq'},
      {key: 'nav.contact', name: 'Contact', href: '/contact'},
      {key: 'footer.safety', name: 'Safety guide', href: '/safety'},
      {key: 'footer.security', name: 'Security', href: '/security'},
      // {key: 'footer.delete_account', name: 'Delete your account', href: '/delete-account'},
    ],
  },
]

/**
 * The legal pair, in the bottom bar beside the copyright line instead of a column: that is where
 * people look for them, and it keeps the columns to things someone might actually want to read.
 */
export const FOOTER_LEGAL: FooterLink[] = [
  {key: 'footer.privacy', name: 'Privacy policy', href: '/privacy'},
  // The document's own name, which the page and the sign-up form use. It was "Terms of service".
  {key: 'footer.terms.v2', name: 'Terms and conditions', href: '/terms'},
]

/**
 * Where Compass lives elsewhere. The GitHub icon and the "Source code" row above overlap on
 * purpose: the row is for someone reading the columns, the icon for someone scanning for a logo.
 * The contact page lists the same channels by name.
 */
export const FOOTER_SOCIALS: {
  key: string
  name: string
  href: string
  icon: ComponentType<{className?: string}>
  // `me` is what lets Mastodon verify that this site and the account belong to the same owner.
  rel?: string
}[] = [
  {key: 'social.github', name: 'GitHub', href: githubRepo, icon: FaGithub},
  {key: 'social.discord', name: 'Discord', href: discordLink, icon: FaDiscord},
  {key: 'social.x', name: 'X / Twitter', href: xLink, icon: FaXTwitter},
  {key: 'social.instagram', name: 'Instagram', href: instagramLink, icon: FaInstagram},
  {key: 'social.mastodon', name: 'Mastodon', href: mastodonLink, icon: FaMastodon, rel: 'me'},
]

export const isExternalHref = (href: string) =>
  /^(https?:)?\/\//.test(href) || href.startsWith('mailto:')

/**
 * Whether we're inside the native shell, settled in two steps so the server and the first client
 * render agree. `IS_WEBVIEW` is the build-time answer and is what the app's static export is built
 * with, so in production the footer is simply never in the app's markup. `isNativeApp()` is the
 * runtime answer, which additionally covers the dev mode where the shell loads the dev server over
 * the LAN: there the prerendered HTML says "web", and reading Capacitor during render would make the
 * hydration disagree with it. Reading it in an effect instead means that one mode shows the footer
 * for a frame and then drops it, which is the harmless version of the mismatch.
 */
function useIsNativeApp() {
  const [isApp, setIsApp] = useState(IS_WEBVIEW)
  useEffect(() => {
    setIsApp(isNativeApp())
  }, [])
  return isApp
}

/** The home strip's ring, with the offset matched to the espresso so it stays visible here. */
const focusRingDark =
  'rounded-detail focus:outline-hidden focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface-inverse'

const linkClass = cn(
  'text-body text-fg-inverse/70 transition-colors duration-(--duration-fast) hover:text-fg-inverse',
  focusRingDark,
)

function FooterAnchor(props: {href: string; className?: string; children: React.ReactNode}) {
  const {href, className, children} = props
  if (isExternalHref(href))
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
        {children}
      </a>
    )
  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  )
}

/**
 * The site-wide footer: the long tail of pages, the places Compass lives off-site, and the legal
 * links, on the same espresso as the sidebar rail so the two read as one frame around the page.
 *
 * Web only. In the native apps the bottom of every page is the tab bar, the store listings carry the
 * legal links, and App Review does not love "download the app" rows inside the app.
 */
export function SiteFooter(props: {className?: string; wide?: boolean}) {
  const {className, wide} = props
  const t = useT()
  const isApp = useIsNativeApp()
  // `undefined` (not known yet) counts as signed out, so the server and the first client render agree.
  const signedIn = !!useUser()

  if (isApp) return null

  const year = new Date().getFullYear()

  return (
    <footer
      data-testid="site-footer"
      // `sidebar-nav` for the same serif the rail uses, so the frame is set in one face.
      className={cn(
        'sidebar-nav bg-surface-inverse text-fg-inverse/70 border-t border-fg-inverse/10',
        className,
      )}
    >
      <div
        className={cn(
          'mx-auto w-full px-4 py-12 sm:px-6 sm:py-16',
          // The same edges as the page above it: the landing pages are wider than the rest
          // (`homeContainer`). Their content sits 3.5rem from the edge of the page column at `lg`
          // and 4rem from `xl` (the page's own padding and the container's), and is at most 89rem
          // wide, so this box pads the same and is 89 + 2 × 4 = 97rem.
          wide ? 'max-w-388 lg:px-14 xl:px-16' : 'max-w-6xl',
        )}
      >
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4 xl:grid-cols-[1.6fr_repeat(4,1fr)]">
          {/* Brand column: full width on phones, where five columns would be unreadable, then its own
              wider column from lg. */}
          {/* From `xl` since 2026-11-28, not `lg`: at 1024px the sidebar leaves the footer about
              820px, and five columns there were 130px each, so "How Compass works" and "Work on
              Compass" broke over two lines. */}
          <div className="col-span-2 md:col-span-4 xl:col-span-1 flex flex-col gap-4">
            <SiteLogo
              className={cn('text-black invert pb-0! pt-0! sm:pt-0! w-fit', focusRingDark)}
            />
            <p className="max-w-xs text-body text-fg-inverse/70">
              {t(
                // The site description (`OG_DESCRIPTION`) under the home page's one sentence. A new
                // key, so the translations of the old wording are not shown in its place.
                // Since 2026-11-29 (`.v4`, docs/positioning.md §6): the one fact every page and
                // share now carries, long written profiles, in place of "search long profiles by
                // shared values".
                'footer.tagline.v4',
                'For people who talk about what matters first. A free directory of long written profiles, to find a life partner and close friends. No ads, no investors.',
              )}
            </p>
            <ul
              className="m-0 flex list-none flex-wrap gap-1 p-0"
              aria-label={t('footer.socials', 'Compass elsewhere')}
            >
              {FOOTER_SOCIALS.map(({key, name, href, icon: Icon, rel}) => (
                <li key={key}>
                  <a
                    href={href}
                    target="_blank"
                    rel={rel ? `${rel} noopener noreferrer` : 'noopener noreferrer'}
                    aria-label={t(key, name)}
                    title={t(key, name)}
                    className={cn(
                      'flex size-10 items-center justify-center rounded-field text-fg-inverse/70 transition-colors duration-(--duration-fast) hover:text-fg-inverse',
                      focusRingDark,
                    )}
                  >
                    <Icon className="size-icon" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {FOOTER_COLUMNS.map((column) => (
            <nav key={column.key} aria-labelledby={`${column.key}-heading`} className="min-w-0">
              <h2
                id={`${column.key}-heading`}
                className="text-fg-inverse mb-3 text-body font-semibold"
              >
                {t(column.key, column.name)}
              </h2>
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {footerLinksFor(column.links, signedIn).map((link) => (
                  <li key={link.key}>
                    <FooterAnchor href={link.href} className={linkClass}>
                      {t(link.key, link.name)}
                    </FooterAnchor>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-12 flex flex-col gap-5 border-t border-fg-inverse/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1 text-caption text-fg-inverse/60">
            <p>
              {t('footer.copyright', '© {year} Compass.', {year})}{' '}
              {t('footer.open_source', 'Free and open source under the AGPL-3.0 license.')}
            </p>
            <p>
              {t('footer.contact_line', 'Questions? Write to')}{' '}
              <a
                href={`mailto:${supportEmail}`}
                className={cn('text-fg-inverse/70 hover:text-fg-inverse', focusRingDark)}
              >
                {supportEmail}
              </a>
            </p>
            <ul className="m-0 mt-1 flex list-none flex-wrap gap-x-4 gap-y-1 p-0">
              {FOOTER_LEGAL.map((link) => (
                <li key={link.key}>
                  <Link
                    href={link.href}
                    className={cn('text-fg-inverse/70 hover:text-fg-inverse', focusRingDark)}
                  >
                    {t(link.key, link.name)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex items-center gap-3">
            {/* A caption tied to the picker with `aria-labelledby`, not a `<label for>`: a real label
                passes its hover on to the control, so pointing at the word lit the picker's border.
                Screen readers still announce "Language". */}
            <span id="footer-locale-label" className="text-caption text-fg-inverse/60">
              {t('footer.language', 'Language')}
            </span>
            <LanguagePicker
              id="footer-locale-picker"
              labelledBy="footer-locale-label"
              className={'bg-transparent border-fg-inverse/20 text-fg-inverse'}
            />
          </div>
        </div>
      </div>
    </footer>
  )
}
