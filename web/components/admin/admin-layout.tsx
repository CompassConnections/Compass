import {ArrowPathIcon} from '@heroicons/react/24/outline'
import {ReactNode, useState} from 'react'
import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {NoSEO} from 'web/components/NoSEO'
import {PageBase} from 'web/components/page-base'
import {Avatar} from 'web/components/widgets/avatar'
import {fieldCol, fieldHelp, fieldLabel} from 'web/components/widgets/form-field'
import {screenTitle, sectionTitle} from 'web/components/widgets/headings'
import {Input} from 'web/components/widgets/input'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {useUser} from 'web/hooks/use-user'
import {cn} from 'web/lib/util/cn'

/**
 * The frame every `/admin` page shares, so the eleven of them read as one tool rather than eleven
 * pages that each picked a title size, a refresh link and a spacing of their own.
 *
 * They used to open with a gold `text-title` div, a middle-dot-joined count beside it and an
 * underlined lowercase "refresh", each slightly different. Now: a real `h1` in the screen-title
 * style, the page's one action at the top right (docs/ui-guidelines.md §3), the counts on a line of
 * their own under it, then the intro.
 *
 * Not translated, like everything under `/admin`: only admins ever see it.
 */
export function AdminPage(props: {
  title: string
  /** Counts and status: "12 posts, 3 drafts". One line, under the title. */
  meta?: ReactNode
  /** What this page is for and what cannot be undone on it. */
  intro?: ReactNode
  /** The page's primary action, top right. A refresh button is added when `onRefresh` is set. */
  action?: ReactNode
  onRefresh?: () => void
  children: ReactNode
}) {
  const {title, meta, intro, action, onRefresh, children} = props
  return (
    <PageBase trackPageView={false} className="px-4 py-6 sm:px-6">
      <NoSEO />
      <Col className="text-fg gap-10">
        <Col className="gap-3">
          <Row className="flex-wrap items-start justify-between gap-x-6 gap-y-3">
            <Col className="min-w-0 gap-1">
              <h1 className={screenTitle}>{title}</h1>
              {meta && <div className="text-fg-muted text-small">{meta}</div>}
            </Col>
            {(action || onRefresh) && (
              <Row className="shrink-0 items-center gap-2">
                {onRefresh && <RefreshButton onRefresh={onRefresh} />}
                {action}
              </Row>
            )}
          </Row>
          {intro && <div className="text-fg-muted max-w-3xl text-small">{intro}</div>}
        </Col>
        {children}
      </Col>
    </PageBase>
  )
}

function RefreshButton({onRefresh}: {onRefresh: () => void}) {
  return (
    <Button color="ghost" size="xs" onClick={onRefresh} aria-label="Refresh">
      <ArrowPathIcon className="size-icon-sm" />
      <span className="ml-1.5">Refresh</span>
    </Button>
  )
}

/** One group on an admin page: a heading, its count, and a sentence on what the group means. */
export function AdminSection(props: {
  title: string
  count?: number
  note?: ReactNode
  action?: ReactNode
  id?: string
  className?: string
  children: ReactNode
}) {
  const {title, count, note, action, id, className, children} = props
  return (
    <section id={id} className={cn('flex scroll-mt-4 flex-col gap-3', className)}>
      <Col className="gap-1">
        <Row className="items-baseline justify-between gap-3">
          <Row className="items-baseline gap-2">
            <h2 className={sectionTitle}>{title}</h2>
            {count !== undefined && (
              <span className="text-fg-muted text-small tabular-nums">{count}</span>
            )}
          </Row>
          {action}
        </Row>
        {note && <div className="text-fg-muted max-w-3xl text-small">{note}</div>}
      </Col>
      {children}
    </section>
  )
}

/**
 * A list is rows between hairlines, not a stack of boxes (docs/ui-guidelines.md §3). The container
 * draws the top rule and each row its bottom one, so the first row is closed off from the heading.
 */
export const adminList = 'flex flex-col border-t border-line'
export const adminRow = 'border-b border-line py-4'

/** Table header and cell. Sentence case, muted: never the tracked-out uppercase they used to be. */
export const adminTh =
  'text-fg-muted py-2 pr-4 text-left text-caption font-medium whitespace-nowrap'
export const adminTd = 'py-2.5 pr-4 align-middle'
export const adminTr = 'border-t border-line'

/** A form field with its label above and, optionally, help under it. */
export function AdminField(props: {
  label: string
  help?: ReactNode
  className?: string
  children: ReactNode
}) {
  const {label, help, className, children} = props
  return (
    <label className={cn('flex flex-col', fieldCol, className)}>
      <span className={fieldLabel}>{label}</span>
      {children}
      {help && <span className={fieldHelp}>{help}</span>}
    </label>
  )
}

export type PickedMember = {id: string; name: string; username: string; avatarUrl?: string | null}

/**
 * Find one member by name or username.
 *
 * Picked from `search-users` rather than typed as free text: whatever the page does next belongs to
 * an account, and a name typed by hand is how something ends up credited to the wrong one of two
 * people with the same first name. Shared by donations and the compatibility ranking, which had each
 * written their own copy.
 */
export function MemberPicker(props: {
  picked: PickedMember | null
  setPicked: (m: PickedMember | null) => void
  label?: string
}) {
  const {picked, setPicked, label = 'Member'} = props
  const [term, setTerm] = useState('')
  const query = term.trim()
  const {data: matches} = useAPIGetter(
    'search-users',
    !picked && query.length >= 2 ? {term: query, limit: 8, page: 0} : undefined,
  )

  if (picked) {
    return (
      <Col className={fieldCol}>
        <span className={fieldLabel}>{label}</span>
        <Row className="w-full items-center gap-3">
          <Avatar username={picked.username} avatarUrl={picked.avatarUrl} size="sm" noLink />
          <div className="min-w-0 flex-1">
            <div className="truncate font-medium">{picked.name}</div>
            <div className="text-fg-muted truncate text-small">@{picked.username}</div>
          </div>
          <Button color="secondary" size="xs" onClick={() => setPicked(null)}>
            Change
          </Button>
        </Row>
      </Col>
    )
  }

  return (
    <Col className={cn(fieldCol, 'w-full')}>
      <span className={fieldLabel}>{label}</span>
      <Input
        className="w-full"
        placeholder="Name or username"
        value={term}
        onChange={(e) => setTerm(e.target.value)}
        aria-label={label}
        searchIcon
        autoFocus
      />
      {query.length >= 2 &&
        ((matches ?? []).length === 0 ? (
          <div className="text-fg-muted px-1 py-2 text-small">
            {matches ? 'Nobody by that name.' : 'Searching…'}
          </div>
        ) : (
          <Col className="w-full">
            {(matches ?? []).map((u) => (
              <button
                key={u.id}
                type="button"
                className="hover:bg-surface-sunken focus-visible:ring-focus flex items-center gap-3 rounded-field px-3 py-2 text-left outline-hidden transition-colors duration-(--duration-fast) focus-visible:ring-2"
                onClick={() => setPicked(u)}
              >
                <Avatar username={u.username} avatarUrl={u.avatarUrl} size="xs" noLink />
                <span className="font-medium">{u.name}</span>
                <span className="text-fg-muted text-small">@{u.username}</span>
              </button>
            ))}
          </Col>
        ))}
    </Col>
  )
}

/** For a page an account without the role opens. Same frame, so it does not look like a crash. */
export function AdminNotAuthorized() {
  // Until Firebase has restored the session, nobody knows who is asking, and "not an administrator"
  // is only the default. An administrator used to be shown "Not authorized" for that moment on every
  // admin page (locally it was hidden by the `IS_LOCAL` bypass, now gone). The empty frame instead.
  const user = useUser()
  if (user === undefined) {
    return (
      <PageBase trackPageView={false} className="px-4 py-6 sm:px-6">
        <NoSEO />
      </PageBase>
    )
  }
  return (
    <AdminPage title="Not authorized" intro="This page is for admins only.">
      {null}
    </AdminPage>
  )
}
