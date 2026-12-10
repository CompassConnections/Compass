import {type PublicSpotlight} from 'common/profiles/spotlights'
import {isRuleSpace, MIN_SPACE_COUNT_SHOWN, SPACE_LIST, SPACES, type SpaceSlug} from 'common/spaces'
import Link from 'next/link'
import {useState} from 'react'
import toast from 'react-hot-toast'
import {Button} from 'web/components/buttons/button'
import {SpaceFaces} from 'web/components/home/home-blocks'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {PageBase} from 'web/components/page-base'
import {SEO} from 'web/components/SEO'
import {useSpaceTagline} from 'web/components/spaces/space-directory-header'
import {fieldLabel, fieldTextareaAuto} from 'web/components/widgets/form-field'
import {pageTitle, sectionTitle} from 'web/components/widgets/headings'
import {linkClass} from 'web/components/widgets/site-link'
import {useLiveSpaceFaces} from 'web/hooks/use-live-space-faces'
import {useSpaces} from 'web/hooks/use-spaces'
import {useUser} from 'web/hooks/use-user'
import {api} from 'web/lib/api'
import {getSpaceFacesStaticProps} from 'web/lib/home/home-data'
import {useT} from 'web/lib/locale'
import {ruleSpaceCopy} from 'web/lib/spaces/labels'
import {cn} from 'web/lib/util/cn'
import {promptSignIn} from 'web/lib/util/signup'

/**
 * The list of spaces (docs/spaces.md §9.1): for discovering and joining. A public page that opens
 * with what a space is and the three promises it makes, shows one entry per space with where the
 * reader stands, and ends with how a space comes to exist and a form to propose one.
 *
 * It holds no settings: a member manages their own spaces in their settings, and the entries here
 * link back there. It is linked from the home page's section and from settings, not from the
 * navigation, since most members are in no space.
 *
 * Under each space, the faces of a few of its members, as in the home page's block of the two
 * spaces (Martin, 2026-11-28): who is behind the door. They are members who agreed to be shown,
 * picked when the page is built and checked again in the browser, by the home page's own rules
 * (`web/lib/home/home-data.ts`); a space with too few of them shows none.
 */
export const getStaticProps = getSpaceFacesStaticProps

export default function SpacesPage(props: {faces: Record<SpaceSlug, PublicSpotlight[]>}) {
  const t = useT()
  const faces = useLiveSpaceFaces(props.faces)
  const promises: string[] = [
    // t('spaces.page.promise1', 'Everyone in a space meets its rule.'),
    // t('spaces.page.promise2', 'You decide whether the rest of Compass can find you.'),
    // t('spaces.page.promise3', 'You can leave whenever you like.'),
  ]
  return (
    <PageBase trackPageView="spaces" className="col-span-8">
      <SEO
        title={t('spaces.page.title', 'Spaces')}
        description={t(
          'spaces.page.description',
          'A space is a part of Compass reserved for people who share one way of living. To be in a space you have to meet its rule. Its members can choose to be found only by each other.',
        )}
        url="/spaces"
      />
      <Col className="gap-12 px-4 pb-20 pt-6">
        <header className="max-w-2xl">
          <h1 className={pageTitle}>{t('spaces.page.title', 'Spaces')}</h1>
          {/* A key of its own: the text on the page is no longer the search-engine description
              above, and one key with two English texts would give both the same translation. */}
          <p className="text-fg mt-5 text-lead">
            {t(
              'spaces.page.intro',
              'A space is a part of Compass reserved for people who share one way of living. Search and messages work the same; the difference is the profiles you find.',
            )}
          </p>
          {/* The reason to join, on a line of its own under the opening (Martin, 2026-11-28): it was
              the opening's third sentence, and read as part of the definition. */}
          <p className="text-fg-muted mt-3 text-body">
            {t(
              'spaces.page.join_hint',
              'If a space fits you, join it! Some of its members have chosen to be found only inside it.',
            )}
          </p>
          {!!promises.length && (
            <ul className="list-none pl-0 text-fg-muted mt-6 space-y-1.5 text-body">
              {promises.map((promise) => (
                <li key={promise} className="border-line-strong border-l-2 pl-3">
                  {promise}
                </li>
              ))}
            </ul>
          )}
        </header>

        {/* Rows between hairlines: a list of objects with their own content and action. */}
        <ul className="list-none pl-0 border-line border-t">
          {SPACE_LIST.map(({slug}) => (
            <SpaceRow key={slug} space={slug} faces={faces[slug] ?? []} />
          ))}
        </ul>

        <ProposeSpace />
      </Col>
    </PageBase>
  )
}

function SpaceRow({space, faces}: {space: SpaceSlug; faces: PublicSpotlight[]}) {
  const t = useT()
  const user = useUser()
  const tagline = useSpaceTagline(space)
  const {statusOf, refresh} = useSpaces()
  const status = statusOf(space)
  const [busy, setBusy] = useState(false)

  const title =
    space === 'vegan'
      ? t('home.spaces.vegan.title', 'The Vegan space')
      : space === 'covid-conscious'
        ? t('home.spaces.covid-conscious.title', 'The Covid-conscious space')
        : t('home.spaces.impact.title', 'The Impact space')
  const rule = isRuleSpace(space)
    ? ruleSpaceCopy(space, t).accessRule
    : t(
        'spaces.impact.rule',
        'Access rule: you confirm that helping others is central to your life, and say how.',
      )

  const join = async () => {
    setBusy(true)
    try {
      await api('join-space', {space, source: 'self'})
      await refresh()
    } catch {
      toast.error(t('spaces.join_failed', 'Could not join the space. Try again?'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="border-line border-b py-7">
      <Row className="flex-wrap items-start justify-between gap-x-8 gap-y-4">
        <div className="max-w-xl min-w-0">
          <h2 className={sectionTitle}>
            <Link href={SPACES[space].href} className={linkClass}>
              {title}
            </Link>
          </h2>
          <p className="text-fg mt-2 text-body">{tagline}</p>
          <p className="text-fg-muted mt-1 text-body">{rule}</p>
          {/* Faces, then how many, then the way in: the order of the home page's block. The count
              was under the link, away from the people it counts. */}
          <SpaceFaces members={faces} className="mt-5" />
          {status?.memberCount !== undefined && status.memberCount >= MIN_SPACE_COUNT_SHOWN && (
            <p className={cn('text-fg-muted text-body', faces.length ? 'mt-3' : 'mt-1')}>
              {t('spaces.directory.count', '{count} members so far.', {
                count: status.memberCount,
              })}
            </p>
          )}
          <p className="mt-3 text-body">
            <Link href={SPACES[space].href} className={cn('text-accent-fg font-medium', linkClass)}>
              {space === 'vegan'
                ? t('home.spaces.vegan.link', 'Visit the Vegan space')
                : space === 'covid-conscious'
                  ? t('home.spaces.covid-conscious.link', 'Visit the Covid-conscious space')
                  : t('home.spaces.impact.link', 'Visit the Impact space')}
            </Link>
          </p>
        </div>
        {/* Where the reader stands. Signed out there is nothing to say: the link above is the way in. */}
        {user && status && (
          <Col className="items-start gap-2 sm:items-end" data-testid={`space-status-${space}`}>
            {status.membership ? (
              <>
                <p className="text-fg text-body font-medium">
                  {t('spaces.status.in', "You're in")}
                </p>
                <Link href="/settings#spaces" className={cn('text-accent-fg text-body', linkClass)}>
                  {t('spaces.status.manage', 'Manage')}
                </Link>
              </>
            ) : status.canJoin ? (
              <>
                <p className="text-fg-muted text-body">
                  {t('spaces.status.can_join', 'You can join')}
                </p>
                {isRuleSpace(space) ? (
                  <Button color="primary" onClick={join} loading={busy} disabled={busy}>
                    {ruleSpaceCopy(space, t).joinButton}
                  </Button>
                ) : (
                  // The Impact space asks for a statement and paths: its own page holds that.
                  <Link
                    href={SPACES[space].href}
                    className={cn('text-accent-fg text-body', linkClass)}
                  >
                    {t('spaces.impact.see_if_fits', 'See if it fits you')}
                  </Link>
                )}
              </>
            ) : (
              <p className="text-fg-muted text-body">
                {t('spaces.status.not_open', 'Not open to you yet')}
              </p>
            )}
          </Col>
        )}
      </Row>
    </li>
  )
}

/** How a space comes to exist (the three tests of docs/spaces.md §2), and the form to propose one. */
function ProposeSpace() {
  const t = useT()
  const user = useUser()
  const [open, setOpen] = useState(false)
  const [whoFor, setWhoFor] = useState('')
  const [why, setWhy] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)

  const send = async () => {
    setBusy(true)
    try {
      await api('propose-space', {whoFor, why})
      setSent(true)
    } catch {
      toast.error(t('spaces.propose.failed', 'Could not send your proposal. Try again?'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="max-w-xl">
      <h2 className={sectionTitle}>{t('spaces.propose.heading', 'How a space comes to exist')}</h2>
      <p className="text-fg-muted mt-3 text-body">
        {t(
          'spaces.propose.text',
          'A space is for an identity people name when asked who they are, that most of them look for in a partner, and that makes two strangers expect to get along.',
        )}
      </p>
      {sent ? (
        <p className="text-fg mt-6 text-body" role="status">
          {t(
            'spaces.propose.sent',
            'Thank you. Martin will read your proposal and answer within a few business days.',
          )}
        </p>
      ) : !open ? (
        <Button
          className="mt-6"
          color="secondary"
          onClick={() => (user ? setOpen(true) : promptSignIn())}
        >
          {t('spaces.propose.button', 'Propose a space')}
        </Button>
      ) : (
        <Col className="mt-6 gap-5">
          <label className="block">
            <span className={cn(fieldLabel, 'mb-1.5 block')}>
              {t('spaces.propose.who', 'Who is it for?')}
            </span>
            <textarea
              className={cn(fieldTextareaAuto, 'min-h-20')}
              value={whoFor}
              maxLength={300}
              onChange={(e) => setWhoFor(e.target.value)}
            />
          </label>
          <label className="block">
            <span className={cn(fieldLabel, 'mb-1.5 block')}>
              {t('spaces.propose.why', 'Why would they mostly want to meet each other?')}
            </span>
            <textarea
              className={cn(fieldTextareaAuto, 'min-h-32')}
              value={why}
              maxLength={2000}
              onChange={(e) => setWhy(e.target.value)}
            />
          </label>
          <Row className="gap-2">
            <Button
              color="primary"
              onClick={send}
              loading={busy}
              disabled={busy || whoFor.trim().length < 3 || why.trim().length < 10}
            >
              {t('spaces.propose.send', 'Send')}
            </Button>
            <Button color="ghost" onClick={() => setOpen(false)} disabled={busy}>
              {t('common.cancel', 'Cancel')}
            </Button>
          </Row>
        </Col>
      )}
    </section>
  )
}
