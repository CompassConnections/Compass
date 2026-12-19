import {OG_SPACE_CARDS} from 'common/hosting/constants'
import {type ImpactPath, isRuleSpace, SPACES, type SpaceSlug} from 'common/spaces'
import {useState} from 'react'
import toast from 'react-hot-toast'
import {Button} from 'web/components/buttons/button'
import {HomePage} from 'web/components/home/home'
import {HomeLoadingAnimation} from 'web/components/home/home-loading-animation'
import {Col} from 'web/components/layout/col'
import {Modal} from 'web/components/layout/modal'
import {Row} from 'web/components/layout/row'
import {PageBase} from 'web/components/page-base'
import {ProfilesHome} from 'web/components/profiles/profiles-home'
import {SEO} from 'web/components/SEO'
import {ImpactStatement} from 'web/components/spaces/impact-statement'
import {theSpaceName} from 'web/components/spaces/space-labels'
import {useSpaces} from 'web/hooks/use-spaces'
import {useUser} from 'web/hooks/use-user'
import {api} from 'web/lib/api'
import {type HomeData} from 'web/lib/home/home-data'
import {useLocale, useT} from 'web/lib/locale'
import {MIN_MEMBERS_SHOWN, profileWordsShown} from 'web/lib/marketing-stats'
import {ruleSpaceCopy} from 'web/lib/spaces/labels'

/**
 * A space's one address, `/vegan` or `/impact`, which is both its landing page and its directory, the
 * way `/` is both the home page and the general directory (docs/spaces.md §9.1):
 *
 *   signed out                   the landing page
 *   a member of the space        its directory
 *   signed in, not in the space  the landing page, with a way to join if they can
 *
 * The landing page is in the served HTML, with its own title and description, so it is the target
 * for outreach links and for search.
 *
 * With `landing`, the landing page for everyone, whoever is signed in: `/vegan/home` and
 * `/impact/home`, the way `/home` is the visitor's home page at its own address. No directory and no
 * prompt to join, so a member of the space can see what a visitor sees. Its canonical address stays
 * the space's own, so search engines keep one page.
 */
export function SpacePage(props: {space: SpaceSlug; home: HomeData; landing?: boolean}) {
  const {space, home, landing} = props
  const t = useT()
  const user = useUser()
  const {settled, statusOf} = useSpaces()
  const status = statusOf(space)
  const isMember = !landing && !!user && !!status?.membership

  // How much the members of this space write, from the stats the page is built with, so the number
  // is in the served HTML a search engine reads: the same path and the same floors as the space's
  // "Who you'd be joining" (`home-content.ts`) and the home page's own description.
  const {locale} = useLocale()
  const spaceStats = home.stats?.spaces?.[space]
  const averageWords =
    spaceStats && spaceStats.members >= MIN_MEMBERS_SHOWN
      ? profileWordsShown(spaceStats.averageFreeTextChars)
      : undefined
  const words = averageWords?.toLocaleString(locale)

  // Titles for someone searching for a partner, not for a member: "The Vegan space" named a part of
  // Compass nobody outside it has heard of (docs/positioning.md §6, 2026-11-29). The Impact title is
  // the page's headline. New keys, since fr and de resolve ahead of the English fallback.
  // The descriptions since 2026-12-12: the number of words members of the space write, where they
  // said "long written profiles" (the adjective hid a figure that is the best proof the page has),
  // and "a page" when the figure is missing or under its floor. "No investors" left them the same
  // day, as it left the site description.
  const seo =
    space === 'vegan'
      ? {
          title: t('vegan.seo.title.v2', 'Find a vegan partner and close friends'),
          description: words
            ? t(
                'vegan.seo.description_words',
                'Vegans write {words} words on average about who they are, to find a life partner and close friends. Every member of this space is vegan. Free, with no ads.',
                {words},
              )
            : t(
                'vegan.seo.description.v3',
                'Vegans write a page about who they are, to find a life partner and close friends. Every member of this space is vegan. Free, with no ads.',
              ),
        }
      : space === 'covid-conscious'
        ? {
            // docs/covid-conscious-space.md §6.1. "Against COVID" alone here, where the entry rule
            // adds "and other airborne illness": it is what someone searching types.
            title: t(
              'covid-conscious.seo.title',
              'Find a covid-conscious partner and close friends',
            ),
            description: words
              ? t(
                  'covid-conscious.seo.description_words',
                  'Covid-conscious people write {words} words on average about who they are, to find a life partner and close friends. Every member of this space takes precautions against COVID. Free, with no ads.',
                  {words},
                )
              : t(
                  'covid-conscious.seo.description.v2',
                  'Covid-conscious people write a page about who they are, to find a life partner and close friends. Every member of this space takes precautions against COVID. Free, with no ads.',
                ),
          }
        : {
            title: t(
              'impact.seo.title.v2',
              'Find a partner and close friends who take doing good seriously',
            ),
            // Work, money or time: the three paths a member already acts on (docs/spaces.md §5.1).
            description: words
              ? t(
                  'impact.seo.description_words',
                  'People who give their work, money or time to others write {words} words on average about who they are, to find a life partner and close friends. Free, with no ads.',
                  {words},
                )
              : t(
                  'impact.seo.description.v3',
                  'People who give their work, money or time to others write a page about who they are, to find a life partner and close friends. Free, with no ads.',
                ),
          }

  const card = OG_SPACE_CARDS[space]

  // A member waits a moment for their membership rather than see the landing page flash first.
  // Until it is known or the request for it has failed (`settled`): the landing page is drawn then,
  // and the directory follows if the answer comes.
  const waiting = !landing && user !== null && user !== undefined && !settled

  return (
    <PageBase
      trackPageView={landing ? `space ${space} home` : `space ${space}`}
      className={'col-span-10'}
      hideFooter={waiting || undefined}
      wideFooter={!waiting && !isMember}
    >
      {/* The space's own preview card, with its headline, rather than the site's default
          (docs/positioning.md §6). */}
      <SEO
        title={seo.title}
        description={seo.description}
        url={SPACES[space].href}
        image={card.url}
        imageType={card.type}
        imageWidth={card.width}
        imageHeight={card.height}
        imageAlt={card.alt}
      />
      <Col className="items-center">
        <Col className={'w-full rounded-detail px-3 sm:px-4'}>
          {waiting ? (
            <HomeLoadingAnimation />
          ) : isMember ? (
            <ProfilesHome space={space} />
          ) : (
            // The way in stands in the hero, where a visitor has "Write your profile" (Martin,
            // 2026-11-29). It was a box above the landing page: on a phone it pushed the photo, which
            // is meant to open the first screen, half a screen down and touched it.
            <HomePage
              home={home}
              space={space}
              heroAction={user && !landing ? <JoinPrompt space={space} /> : undefined}
            />
          )}
        </Col>
      </Col>
    </PageBase>
  )
}

/**
 * For a signed-in member who is not in the space: the way in, above the landing page. Joining is
 * their own act and changes nothing about who can find them. The Vegan space reads the rule off the
 * profile; the Impact space asks for the statement and the paths.
 *
 * No longer above the landing page: it is in the hero, under the lead, where a visitor has the
 * sign-up button (`action` of `HomeHero`). The Impact statement opens in a dialog, as it does in
 * the sign-up form, since unfolding it in the hero pushed the rest of the first screen away.
 */
function JoinPrompt({space}: {space: SpaceSlug}) {
  const t = useT()
  const {statusOf, refresh} = useSpaces()
  const status = statusOf(space)
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(false)
  // The Impact space has no rule a profile is tested against, so it never reads these: a member can
  // always confirm its statement.
  const ruleCopy = ruleSpaceCopy(isRuleSpace(space) ? space : 'vegan', t)

  const join = async (paths?: ImpactPath[]) => {
    setBusy(true)
    try {
      await api('join-space', {space, paths, source: 'self'})
      await refresh()
      toast.success(t('spaces.joined', "You're in {space}.", {space: theSpaceName(space, t)}))
    } catch {
      toast.error(t('spaces.join_failed', 'Could not join the space. Try again?'))
    } finally {
      setBusy(false)
    }
  }

  // The wrapper in `SpacePage` gives it the landing page's width and side padding, so its edges
  // line up with the hero under it.
  // (It is in the hero's text column now, and as wide as that column.)
  const box = 'bg-surface ring-line w-full rounded-card p-5 ring-1 sm:p-6'

  if (status?.removedUntil) {
    return (
      <div className={box}>
        <p className="text-fg text-body">
          {t(
            'spaces.removed_until',
            'You were removed from this space and can join again after {date}. If this seems unfair to you, write to us and a person will read it.',
            {date: new Date(status.removedUntil).toLocaleDateString()},
          )}
        </p>
      </div>
    )
  }

  if (!status?.canJoin) {
    return (
      <div className={box}>
        <p className="text-fg text-body">
          {ruleCopy.notOpen} <span className="text-fg-muted">{ruleCopy.rule}</span>
        </p>
      </div>
    )
  }

  if (space === 'impact') {
    return (
      <div className={box} data-testid="space-join-prompt">
        <Row className="flex-wrap items-center justify-between gap-4">
          <p className="text-fg text-body">
            {t(
              'spaces.impact.prompt',
              'Compass has a space for people who give their work or money to others.',
            )}
          </p>
          <Button color="primary" onClick={() => setOpen(true)}>
            {t('spaces.impact.see_if_fits', 'See if it fits you')}
          </Button>
        </Row>
        <Modal open={open} setOpen={setOpen} size="lg">
          <Col className="bg-surface max-h-[85dvh] overflow-auto rounded-card p-6 sm:p-8">
            <ImpactStatement
              busy={busy}
              onConfirm={(paths) => join(paths)}
              onDecline={() => setOpen(false)}
            />
          </Col>
        </Modal>
      </div>
    )
  }

  return (
    <div className={box} data-testid="space-join-prompt">
      <Row className="flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-fg text-body">{ruleCopy.prompt}</p>
          <p className="text-fg-muted text-small">{ruleCopy.keepsOpen}</p>
        </div>
        <Button color="primary" onClick={() => join()} loading={busy} disabled={busy}>
          {ruleCopy.joinButton}
        </Button>
      </Row>
    </div>
  )
}
