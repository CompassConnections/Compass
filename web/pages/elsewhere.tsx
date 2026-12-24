import {
  ELSEWHERE_CATEGORIES,
  ELSEWHERE_PLACES,
  type ElsewhereCategory,
  type ElsewherePlace,
  type ElsewherePlatform,
} from 'common/elsewhere'
import {ENV_CONFIG} from 'common/envs/constants'
import {groupBy} from 'lodash'
import Link from 'next/link'
import {buttonClass} from 'web/components/buttons/button'
import {CopyLinkRow} from 'web/components/buttons/copy-link-button'
import {docFrame} from 'web/components/doc/doc-header'
import {NoSEO} from 'web/components/NoSEO'
import {PageBase} from 'web/components/page-base'
import {pageTitle, sectionTitle} from 'web/components/widgets/headings'
import {CompassLoadingIndicator} from 'web/components/widgets/loading-indicator'
import {MarkdownBody} from 'web/components/widgets/markdown-body'
import {rowLink, rowLinkText} from 'web/components/widgets/site-link'
import {useProfile} from 'web/hooks/use-profile'
import {useRedirectIfSignedOut} from 'web/hooks/use-redirect-if-signed-out'
import {useUser} from 'web/hooks/use-user'
import {useT} from 'web/lib/locale'
import {track} from 'web/lib/service/analytics'
import {cn} from 'web/lib/util/cn'

/**
 * Other places to meet people (docs/elsewhere.md): a short list of communities outside Compass, by
 * category, for a member whose search found few people.
 *
 * **Members only.** A visitor is sent to sign in and the list is not rendered for them. On a public
 * page "go and look elsewhere" is the first sentence a visitor reads about a platform they have not
 * tried; to a member looking at an empty search it is help. So it is `noindex`, out of the sitemap,
 * and reached from the end of a short list of results (`ElsewhereLine` in the profile grid), not
 * from the navigation.
 *
 * **Rows between hairlines, no cards**, and no logo beside each name: the platform is a word at the
 * end of the row. The names are links in ink, underlined at rest, like the list on `/organization`.
 */
export default function ElsewherePage() {
  const t = useT()
  const user = useUser()
  useRedirectIfSignedOut()

  return (
    <PageBase trackPageView="elsewhere" className="col-span-8">
      <NoSEO title={t('elsewhere.title', 'Other places to meet people')} />
      {/* `user === null` is on its way to the sign-in page: it gets the wait, not the list. */}
      {user ? <ElsewhereList /> : <CompassLoadingIndicator />}
    </PageBase>
  )
}

function ElsewhereList() {
  const t = useT()
  const byCategory = groupBy(ELSEWHERE_PLACES, 'category')

  const categories: Record<ElsewhereCategory, {title: string; intro?: string}> = {
    vegan: {title: t('elsewhere.category.vegan', 'Vegan')},
    'long-profiles': {
      title: t('elsewhere.category.long-profiles', 'Long written profiles'),
      intro: t(
        'elsewhere.category.long-profiles.intro',
        'For people who would rather read a page about someone than judge a photo. Both grew out of the rationalist and effective altruist communities.',
      ),
    },
    childfree: {title: t('elsewhere.category.childfree', 'Childfree')},
    'covid-conscious': {title: t('elsewhere.category.covid-conscious', 'Covid-conscious')},
  }

  return (
    <div className={cn(docFrame, 'max-w-3xl')} data-testid="elsewhere-page">
      <header className="mb-10 max-w-xl">
        <h1 className={cn(pageTitle, 'mb-5')}>
          {t('elsewhere.title', 'Other places to meet people')}
        </h1>
        <p className="text-lead/8 text-fg">
          {t(
            'elsewhere.lede',
            'Compass is still small, and the person you are looking for may not have joined yet. They may be in one of these communities.',
          )}
        </p>
        {/* Said once, above the list, in place of a warning on each row: listing a place is not
            vouching for what happens in it. */}
        <MarkdownBody className="mt-4 text-fg-muted">
          {t(
            'elsewhere.caution',
            'Compass does not run or moderate them, and is not paid to list them. Each has its own rules, so read them before you post. The advice in our [safety guide](/safety) holds there too.',
          )}
        </MarkdownBody>
        <OwnProfileNote />
      </header>

      {ELSEWHERE_CATEGORIES.map((category) => (
        // `scroll-mt-24`: a space's directory links to its own category (`/elsewhere#vegan`), and
        // the heading has to land under the top bar, not behind it.
        <section
          key={category}
          id={category}
          className="border-line scroll-mt-24 border-t py-8"
          aria-labelledby={`elsewhere-${category}`}
        >
          <h2 id={`elsewhere-${category}`} className={cn(sectionTitle, 'my-0')}>
            {categories[category].title}
          </h2>
          {categories[category].intro && (
            <p className="mt-2 max-w-xl text-fg-muted">{categories[category].intro}</p>
          )}
          <ul className="m-0 mt-4 list-none p-0">
            {(byCategory[category] ?? []).map((place) => (
              <PlaceRow key={place.id} place={place} />
            ))}
          </ul>
        </section>
      ))}

      {/* The one ask of the page, after the list and said once (Martin, 2026-12-13): a member who
          likes Compass may say so in these groups. It asks for their own experience and a question
          to the group, not for an advert, and only where the moderators allow it: a link dropped
          against a group's rules gets the member banned and Compass marked as spam
          (docs/user-acquisition.md §4.2, and §10.4 for what such a post says). The button leads to
          the member's invitation link, so whoever joins is credited to them. */}
      <section className="border-line border-t py-8" data-testid="elsewhere-share">
        <h2 className={cn(sectionTitle, 'my-0')}>
          {t('elsewhere.share.title', 'Share your experience there')}
        </h2>
        <p className="mt-2 max-w-xl text-fg-muted">
          {t(
            'elsewhere.share.body',
            'If Compass seems to have a lot of potential to you, people in these communities may like it too. Where the moderators allow it, write about your own experience: what was missing in the other apps, what you found on Compass, and what is still lacking. Then ask what the group thinks.',
          )}
        </p>
        <Link
          href="/referrals"
          onClick={() => track('elsewhere share click')}
          className={cn(buttonClass('md', 'secondary'), 'mt-5')}
        >
          {t('elsewhere.share.cta', 'Get your invitation link')}
        </Link>
      </section>

      <section className="border-line border-t py-8">
        <h2 className={cn(sectionTitle, 'my-0')}>
          {t('elsewhere.suggest.title', 'Know another place?')}
        </h2>
        <p className="mt-2 max-w-xl text-fg-muted">
          {t(
            'elsewhere.suggest.body',
            'Tell us about a community where you met someone, or about one that should come off this list.',
          )}
        </p>
        <Link href="/contact" className={cn(buttonClass('md', 'secondary'), 'mt-5')}>
          {t('elsewhere.suggest.cta', 'Write to us')}
        </Link>
      </section>
    </div>
  )
}

function usePlatformName(): Record<ElsewherePlatform, string> {
  const t = useT()
  return {
    // The network's own name, a proper noun.
    reddit: 'Reddit',
    discord: t('elsewhere.platform.discord', 'Discord server'),
    facebook: t('elsewhere.platform.facebook', 'Facebook group'),
    website: t('elsewhere.platform.website', 'Website'),
    blog: t('elsewhere.platform.blog', 'Blog'),
  }
}

function PlaceRow({place}: {place: ElsewherePlace}) {
  const t = useT()
  const platformName = usePlatformName()

  return (
    <li className="border-line m-0 border-b py-3 last:border-b-0" data-testid="elsewhere-place">
      {/* The name and what it is on one line, the platform at the far end. `flex-wrap`: on a 360px
          screen "Plenty of Vegan Singles" and "Facebook group" do not fit side by side. */}
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <a
          href={place.url}
          target="_blank"
          rel="noopener noreferrer"
          className={rowLink}
          onClick={() => track('elsewhere place click', {place: place.id})}
        >
          <span className={cn(rowLinkText, 'font-medium')}>{place.name}</span>
        </a>
        <span className="text-small text-fg-muted">{platformName[place.platform]}</span>
      </div>
      <p className="max-w-xl text-fg-muted">
        {t(`elsewhere.place.${place.id}`, place.description)}
      </p>
    </li>
  )
}

/**
 * At the top of the page, under the caution: a member who introduces themselves in one of these
 * places can post the link to their Compass profile instead of writing themselves up again
 * (Martin, 2026-12-13). The profile is the longer and better-kept text, and a link stays current
 * where a pasted copy does not.
 *
 * It was a note under the Date Me Directory alone ("You can add your own page to it"), the one
 * place that takes such a link by design. It now speaks of every place on the list, so it says
 * "where links are allowed": many groups remove a link to another platform.
 *
 * The link is offered only for a public profile. A members-only profile shows a visitor the sign-in
 * panel, so its link would lead nowhere; the note says so and points to where the choice is made,
 * without pushing: public or not is theirs to decide (docs/profile-visibility.md).
 *
 * The link is bare, with no `?referrer=`: it sits in a public post under the member's name, and
 * who came from that place is recorded without it (`signup_sources`, the referring site).
 */
function OwnProfileNote() {
  const t = useT()
  const profile = useProfile()
  const isPublic = profile?.visibility === 'public'

  return (
    <div className="mt-6" data-testid="elsewhere-own-profile">
      <p className="text-fg">
        {t(
          'elsewhere.own.body',
          'When you introduce yourself there, you can post the link to your Compass profile instead of writing a new presentation, where links are allowed. It reads better than a long post, and it stays up to date.',
        )}
      </p>
      {profile && isPublic && (
        <CopyLinkRow
          url={`https://${ENV_CONFIG.domain}/${profile.user.username}`}
          eventTrackingName="elsewhere own profile"
          linkBoxClassName="mt-3 w-full max-w-sm gap-3"
        />
      )}
      {profile && !isPublic && (
        <>
          <p className="mt-3 text-fg-muted">
            {t(
              'elsewhere.own.members_only.v2',
              'Today only members can read your profile, so its link would show the sign-in page.',
            )}
          </p>
          <Link href="/profile" className={cn(rowLink, 'w-fit')}>
            <span className={rowLinkText}>
              {t('elsewhere.own.change', 'Make your profile public')}
            </span>
          </Link>
        </>
      )}
    </div>
  )
}
