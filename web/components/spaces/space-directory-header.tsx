import {RULE_SPACE_SLUGS, type RuleSpaceSlug, SPACES, type SpaceSlug} from 'common/spaces'
import Link from 'next/link'
import {useState} from 'react'
import toast from 'react-hot-toast'
import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Modal} from 'web/components/layout/modal'
import {Row} from 'web/components/layout/row'
import {DirectoryScope, useDirectoryScopes} from 'web/components/spaces/directory-scope'
import {GetVerifiedModal} from 'web/components/spaces/get-verified'
import {ruleSpaceCopy, spaceName} from 'web/components/spaces/space-labels'
import {SpaceRules} from 'web/components/spaces/space-rules'
import {screenTitle} from 'web/components/widgets/headings'
import {linkClass} from 'web/components/widgets/site-link'
import {usePersistentLocalState} from 'web/hooks/use-persistent-local-state'
import {useSpaces} from 'web/hooks/use-spaces'
import {api} from 'web/lib/api'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/** One line on what the members of a space share. The vegan register belongs on its own pages only. */
export const useSpaceTagline = (space: SpaceSlug) => {
  const t = useT()
  return space === 'vegan'
    ? t('spaces.vegan.tagline', "For people who can't ignore the suffering of animals.")
    : space === 'covid-conscious'
      ? t('spaces.covid-conscious.tagline', 'For people who still take COVID seriously.')
      : t('spaces.impact.tagline', 'For people who take doing good seriously.')
}

/**
 * The line a directory opens with: its title at the left, the scopes at the right. The row carries
 * the space a heading normally has around it (24px above, 8px below) and the title carries none
 * (`directoryTitle`): with its own margins the title's box sat 8px under the centre of the line,
 * and the pills beside it looked raised.
 */
const directoryTitleRow = 'mt-6 mb-2 flex-wrap items-center justify-between gap-x-6 gap-y-3'
const directoryTitle = cn(screenTitle, 'my-0')
/**
 * On a phone, a title that has the row of scopes beside it is kept for screen readers only
 * (2026-12-07): the filled pill of the row names the directory, and the row takes the title's
 * place at the left. Beside a title, the pills sat at the top right, where they read as a label
 * of the page and not as a way to another one (`DirectoryScope`).
 */
const titleWithScopes = 'max-sm:sr-only'

/**
 * The top of the People page for a member who is also in a space: the title "People" with the row
 * of scopes at its right, the same line a space's directory opens with, so the pills are in one
 * place on all three pages (Martin, 2026-11-29).
 *
 * A member with no scope to choose gets no title either, as before: the sidebar's active item
 * already says where they are, and the grid starts higher without it.
 *
 * For a member who chose "only my spaces", a line under the title says who the page holds: anyone
 * in at least one of their spaces (Martin, 2026-11-29). It is set like the line under a space's
 * title, and ends on a link the way that one ends on "How this space works": here, to the setting
 * that makes it so. Such a member is in two spaces or more: with one, the root page is that space's
 * directory and this header is not drawn.
 */
export function PeopleDirectoryHeader() {
  const t = useT()
  const scopes = useDirectoryScopes()
  const {isSpaceOnly} = useSpaces()
  // The same stored switch the sidebar reads (`sidebar.tsx`).
  const [sidebarCollapsed] = usePersistentLocalState(false, 'sidebar-collapsed-v1')
  if (!scopes.length) return null
  const titleRow = (
    <Row
      // As in a space's header: with the sidebar collapsed, its toggle floats over the page's
      // top-left corner, where the title starts, so the line steps down under it.
      className={cn(directoryTitleRow, !isSpaceOnly && 'mb-6', sidebarCollapsed && 'lg:mt-12')}
      data-testid="people-directory-header"
    >
      {/* Never without the row: this header is not drawn when there is no scope to choose. */}
      <h1 className={cn(directoryTitle, titleWithScopes)}>{t('profiles.title', 'People')}</h1>
      <DirectoryScope />
    </Row>
  )
  if (!isSpaceOnly) return titleRow
  return (
    // The same block as `SpaceDirectoryHeader`: the title's line, then one line of text.
    <Col className="mb-4 gap-2">
      {titleRow}
      <p className="text-fg-muted max-w-prose text-body" data-testid="people-directory-caption">
        {t('profiles.space_only.caption_many', 'Anyone who is in at least one of your spaces.')}{' '}
        <Link href="/settings#spaces" className={cn('text-accent-fg', linkClass)}>
          {t('profiles.space_only.change', 'Change who you meet')}
        </Link>
      </p>
    </Col>
  )
}

/**
 * The top of a space's directory (docs/spaces.md §8): the name of the place and the people in it,
 * so it reads as somewhere and not as a filtered list. It also holds what belongs to the space alone:
 * the way back to its rules, the other space for a member
 * of two, and, for members who stayed open to everyone, a quiet link to the full directory. A member
 * who chose "only my spaces" gets no such link (§7): their setting is in their preferences.
 *
 * Since 2026-11-29 the other space and the full directory are reached from the row of scopes
 * (`DirectoryScope`), the same row the People page carries. The link to the other space
 * beside the title said the same thing a second time, and went. The row took that link's place, at
 * the right of the title's line.
 */
export function SpaceDirectoryHeader(props: {space: SpaceSlug}) {
  const {space} = props
  const t = useT()
  const {statusOf, refresh} = useSpaces()
  const tagline = useSpaceTagline(space)
  const [rulesOpen, setRulesOpen] = useState(false)
  const [verifying, setVerifying] = useState(false)
  // The same stored switch the sidebar reads (`sidebar.tsx`).
  const [sidebarCollapsed] = usePersistentLocalState(false, 'sidebar-collapsed-v1')
  // Read by the member count under the tagline, commented out below.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const count = statusOf(space)?.memberCount
  // A member found only in this one space has no row, and keeps the title on a phone.
  const hasScopes = useDirectoryScopes(space).length > 0

  // Under "Verified means we checked", the member's own way to the badge (docs/spaces.md §5.2:
  // applied for from the space or from settings). The same three cases as the row in the settings:
  // nothing once verified, the state of a request that is waiting, otherwise the form.
  const status = statusOf(space)
  const membership = status?.membership
  const canAskForBadge =
    SPACES[space].verifiable && !!membership && !membership.verifiedPaths.length
  const verifiedAction = !canAskForBadge ? undefined : status?.verificationPending ? (
    <span className="text-fg-muted text-small" data-testid="space-rules-verification-pending">
      {t('settings.spaces.verification_pending', 'Verification requested')}
    </span>
  ) : (
    <button
      type="button"
      // One dialog at a time: the rules close and the form takes their place.
      onClick={() => {
        setRulesOpen(false)
        setVerifying(true)
      }}
      className={cn('text-accent-fg', linkClass)}
      data-testid="space-rules-get-verified"
    >
      {t('spaces.verify.title', 'Get verified')}
    </button>
  )

  return (
    <Col
      // With the sidebar collapsed, its toggle floats over the page's top-left corner, which is
      // where this title starts: the header steps down under it and keeps the grid's left edge.
      // (The general directory opens with a centred search bar, so it never met the toggle.)
      className={cn('mb-4 gap-2', sidebarCollapsed && 'lg:mt-12')}
      data-testid="space-directory-header"
    >
      {/* The title and the scopes on one line, each centred on the other. On a phone the scopes do
          not fit beside the title and wrap under it, at the left. */}
      {/* Since 2026-12-07 a phone shows the scopes alone, at the left: see `titleWithScopes`. */}
      <Row className={directoryTitleRow}>
        <h1 className={cn(directoryTitle, hasScopes && titleWithScopes)}>{spaceName(space, t)}</h1>
        <Row className="flex-wrap items-center gap-x-5 gap-y-1 text-small">
          <DirectoryScope current={space} />
          {/*{!isSpaceOnly && (*/}
          {/*  <Link href="/" className={cn('text-fg-muted', linkClass)}>*/}
          {/*    {t('spaces.directory.everyone', 'Everyone on Compass')}*/}
          {/*  </Link>*/}
          {/*)}*/}
        </Row>
      </Row>
      <p className="text-fg-muted max-w-prose text-body">
        {tagline} {/*{count !== undefined && count >= MIN_SPACE_COUNT_SHOWN && (*/}
        {/*  <span>{t('spaces.directory.count', '{count} members so far.', {count})} </span>*/}
        {/*)}*/}
        <button
          type="button"
          onClick={() => setRulesOpen(true)}
          className={cn('text-accent-fg', linkClass)}
        >
          {t('spaces.directory.how', 'How this space works')}
        </button>
      </p>
      <Modal open={rulesOpen} setOpen={setRulesOpen} size="lg">
        <Col className="bg-surface text-fg gap-5 rounded-card p-6 sm:p-8">
          <SpaceRules space={space} verifiedAction={verifiedAction} />
          <Row className="justify-end">
            <Button color="primary" onClick={() => setRulesOpen(false)}>
              {t('common.close', 'Close')}
            </Button>
          </Row>
        </Col>
      </Modal>
      {membership && SPACES[space].verifiable && (
        <GetVerifiedModal
          open={verifying}
          setOpen={setVerifying}
          paths={membership.paths}
          onSent={refresh}
        />
      )}
    </Col>
  )
}

/**
 * In the general directory, for a vegan who has not joined the Vegan space: the honest reason to
 * join, which is the members they cannot otherwise find (docs/spaces.md §7.2). A count and no names;
 * the server leaves the count out when it is small. Dismissed once, it does not come back.
 */
export function SpaceJoinLine() {
  // One per space a member enters by an answer of their profile: the same line for a covid-conscious
  // member who has not joined the Covid-conscious space. Each is dismissed on its own.
  return (
    <>
      {RULE_SPACE_SLUGS.map((space) => (
        <SpaceJoinLineFor key={space} space={space} />
      ))}
    </>
  )
}

function SpaceJoinLineFor({space}: {space: RuleSpaceSlug}) {
  const t = useT()
  const {statusOf, refresh} = useSpaces()
  const [dismissed, setDismissed] = usePersistentLocalState<boolean>(
    false,
    `space-join-line-dismissed-${space}-v1`,
  )
  const [busy, setBusy] = useState(false)
  const status = statusOf(space)
  if (dismissed || !status?.canJoin || !status.spaceOnlyCount) return null

  const join = async () => {
    setBusy(true)
    try {
      await api('join-space', {space, source: 'invited'})
      await refresh()
      toast.success(ruleSpaceCopy(space, t).joined)
    } catch {
      toast.error(t('spaces.join_failed', 'Could not join the space. Try again?'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="bg-surface ring-line mb-3 w-full rounded-card px-4 py-3.5 ring-1 sm:px-5"
      data-testid="space-join-line"
    >
      <Row className="flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p className="text-fg text-small">
          {space === 'vegan'
            ? t(
                'spaces.vegan.join_line',
                '{count} vegans on Compass only meet other vegans. Join the Vegan space to find them.',
                {count: status.spaceOnlyCount},
              )
            : t(
                'spaces.covid-conscious.join_line',
                '{count} covid-conscious people on Compass only meet others who are. Join the Covid-conscious space to find them.',
                {count: status.spaceOnlyCount},
              )}
        </p>
        <Row className="gap-2">
          <Button size="sm" color="primary" onClick={join} loading={busy} disabled={busy}>
            {t('spaces.join', 'Join')}
          </Button>
          <Button size="sm" color="ghost" onClick={() => setDismissed(true)} disabled={busy}>
            {t('profiles.dismiss', 'Dismiss')}
          </Button>
        </Row>
      </Row>
    </div>
  )
}
