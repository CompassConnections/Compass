import Link from 'next/link'
import {docFrame} from 'web/components/doc/doc-header'
import {PageBase} from 'web/components/page-base'
import {SEO} from 'web/components/SEO'
import {
  FOOTER_COLUMNS,
  FOOTER_LEGAL,
  FOOTER_SOCIALS,
  FooterLink,
  footerLinksFor,
  isExternalHref,
} from 'web/components/site-footer'
import {itemTitle, pageTitle} from 'web/components/widgets/headings'
import {DOWNLOAD_PAGE} from 'web/hooks/use-app-download'
import {useUser} from 'web/hooks/use-user'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * The index of everything that is not a daily screen: what Compass is, how it is run, where to get
 * help, the legal pages, and where it lives elsewhere.
 *
 * **It is the native apps' footer.** On the web the footer carries these links on every page and
 * nothing links here; the apps have no footer, so their drawer opens this page instead (see
 * `appOnly` in `page-base.tsx`). That is why it is built from the footer's own data
 * (`FOOTER_COLUMNS`, `FOOTER_LEGAL`, `FOOTER_SOCIALS`): a page added to the footer shows up here
 * without anyone remembering to add it twice. It used to keep a list of its own, which had drifted:
 * no values, vote, FAQ, blog or release notes, and no way to reach the Discord or the source.
 *
 * What differs from the footer:
 *  - "Get the app" is left out, since the reader this page exists for is in the app;
 *  - three pages the footer has no room for are added to the organisation group (`EXTRA`). Two
 *    since 2026-11-28: the testimonials moved into the footer itself.
 *
 * Rows between hairlines, a group name and its links. It was four cards in a grid, each with an icon
 * in a tinted square, a description and a row of pill buttons: the uniform icon-tile grid
 * (docs/ui-guidelines.md §7), with a filled primary button in every card, so the page had four main
 * actions and none.
 */
export default function Organization() {
  const t = useT()
  // As in the footer: a signed-out reader does not get the links that need an account.
  const signedIn = !!useUser()

  const groups: {key: string; name: string; links: FooterLink[]}[] = [
    ...FOOTER_COLUMNS.map((column) => ({
      ...column,
      links: [
        ...footerLinksFor(column.links, signedIn).filter((link) => link.href !== DOWNLOAD_PAGE),
        ...footerLinksFor(EXTRA[column.key] ?? [], signedIn),
      ],
    })),
    {key: 'organization.legal', name: 'Legal', links: FOOTER_LEGAL},
    {
      key: 'organization.elsewhere',
      name: 'Elsewhere',
      // The network names are proper nouns, so they are not translated (their keys are aria labels
      // in the footer and say the same thing).
      links: FOOTER_SOCIALS.map(({key, name, href}) => ({key, name, href})),
    },
  ]

  return (
    <PageBase trackPageView={'organization'} className="col-span-8">
      <SEO
        title={t('organization.seo.title', 'Organization')}
        description={t('organization.seo.description', 'Organization')}
        url="/organization"
      />

      <div className={cn(docFrame, 'max-w-6xl')}>
        {/* ── Page header ── */}
        <header className="mb-10 max-w-xl">
          <h1 className={cn(pageTitle, 'mb-5')}>{t('organization.title', 'Organization')}</h1>
          <p className="text-lead/8 text-fg-muted">
            {/* `.v2`: the page now also holds help, legal and the places Compass lives elsewhere,
                which "how Compass is run, governed, and built" did not cover. */}
            {t(
              'organization.subtitle.v2',
              'How Compass is run, where to get help, and where else to find it.',
            )}
          </p>
        </header>

        <div className="max-w-3xl">
          {groups.map((group) => (
            <section
              key={group.key}
              className="border-line grid grid-cols-1 gap-x-10 gap-y-3 border-t py-6 sm:grid-cols-[13rem_minmax(0,1fr)]"
            >
              {/* `sm:pt-1.5` sets the group name on the first link's line: a link is a 40px row with its
                  text centred, so its text starts lower than a heading at the top of the cell. */}
              <h2 className={cn(itemTitle, 'my-0 sm:pt-1.5')}>{t(group.key, group.name)}</h2>
              {/* Two columns from `sm`; one on a phone, where each link is a full-width row tall
                  enough to tap (this page is mostly read in the apps). CSS columns, not a grid: they
                  fill down and then across, so the reading order is the phone's and a group of three
                  does not leave one link alone on a second row. */}
              <ul className="m-0 list-none gap-x-8 p-0 sm:columns-2">
                {group.links.map((link) => (
                  <li key={link.href} className="m-0 break-inside-avoid p-0">
                    <GroupLink href={link.href}>{t(link.key, link.name)}</GroupLink>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </PageBase>
  )
}

/**
 * Pages the footer leaves out for space and this page has room for. Keyed by the footer column they
 * join.
 */
const EXTRA: Record<string, FooterLink[]> = {
  // Members only, reading included (docs/forum.md §8): listed for a signed-in member, and not in the
  // footer, whose links the rail already covers for members.
  // In the footer's community column since 2026-12-07, so it comes from there: listed here as well
  // it showed twice for a member.
  // 'footer.community': [{key: 'nav.forum', name: 'Forum', href: '/forum', membersOnly: true}],
  'footer.organization': [
    {key: 'organization.constitution', name: 'Constitution', href: '/constitution'},
    {key: 'organization.members', name: 'Members and administrators', href: '/members'},
    // "Testimonials" is in the footer's community column since 2026-11-28, so it comes from there.
  ],
}

/** Ink, not gold: a page of thirty gold links would spend the accent on everything. Underlined at
 *  rest, in a quieter grey that darkens to the text colour on hover and focus: with no underline a
 *  link looked like any other line of text, and a phone, where this page is mostly read, has no
 *  hover to reveal it. The `span` carries the underline so the 40px row stays the tap target. */
const groupLink =
  'group/link flex min-h-10 items-center rounded-detail text-body text-fg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus'
const groupLinkText =
  'underline decoration-fg-subtle/60 underline-offset-4 transition-colors group-hover/link:decoration-fg group-focus-visible/link:decoration-fg'

function GroupLink(props: {href: string; children: React.ReactNode}) {
  const {href, children} = props
  if (isExternalHref(href))
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={groupLink}>
        <span className={groupLinkText}>{children}</span>
      </a>
    )
  return (
    <Link href={href} className={groupLink}>
      <span className={groupLinkText}>{children}</span>
    </Link>
  )
}
