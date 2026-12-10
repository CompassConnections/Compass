import {IS_LOCAL} from 'common/hosting/constants'
import {
  type SpaceVerificationRequestAdmin,
  VERIFICATION_ANSWER_DAYS,
} from 'common/space-verification'
import {
  IMPACT_PATH_CHOICES,
  type ImpactPath,
  SPACE_LIST,
  SPACE_REJOIN_BLOCK_MONTHS,
  type SpaceMemberAdmin,
  SPACES,
  type SpaceSlug,
} from 'common/spaces'
import {DAY_MS} from 'common/util/time'
import {invert} from 'lodash'
import {useRouter} from 'next/router'
import {useEffect, useRef, useState} from 'react'
import toast from 'react-hot-toast'
import {
  AdminField,
  adminList,
  AdminNotAuthorized,
  AdminPage,
  adminRow,
  AdminSection,
  MemberPicker,
  type PickedMember,
} from 'web/components/admin/admin-layout'
import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {MultiCheckbox} from 'web/components/multi-checkbox'
import {Avatar} from 'web/components/widgets/avatar'
import {Checkbox} from 'web/components/widgets/checkbox'
import {ChoicesToggleGroup} from 'web/components/widgets/choices-toggle-group'
import {ConfirmModal} from 'web/components/widgets/confirm-modal'
import {fieldCol, fieldHelp, fieldLabel} from 'web/components/widgets/form-field'
import {Input} from 'web/components/widgets/input'
import {linkClass} from 'web/components/widgets/site-link'
import {useAdmin} from 'web/hooks/use-admin'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {api} from 'web/lib/api'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * The moderator's desk for spaces (docs/spaces.md §5.2 and §10). Admins only.
 *
 * Three parts, in the order they need attention: the verification requests waiting (oldest first,
 * because members were promised an answer within a week), the form that adds a member to a space by
 * hand or verifies them without a request, and the members of each space.
 *
 * `?user=<username>` is how the "Spaces (admin)" link on a profile gets here. It puts that member
 * first: one row per space, saying where they stand with it and holding everything a moderator can do
 * there (add, edit paths and verification, remove, put back, delete the membership), and any
 * verification request of theirs. The form follows it, with the member picked, and keeps them picked
 * after a save.
 */

const PATH_LABELS = invert(IMPACT_PATH_CHOICES) as Record<ImpactPath, string>
const SPACE_CHOICES = Object.fromEntries(SPACE_LIST.map((s) => [s.name, s.slug])) as Record<
  string,
  SpaceSlug
>

/**
 * What the form holds. `editing` is set when it was filled from an existing membership, `restoring`
 * when it was filled from one a moderator removed, to put the member back.
 */
type MemberDraft = {
  member: PickedMember | null
  space: SpaceSlug
  paths: ImpactPath[]
  verifiedPaths: ImpactPath[]
  note: string
  notify: boolean
  editing: boolean
  restoring: boolean
}

const EMPTY_DRAFT: MemberDraft = {
  member: null,
  space: 'impact',
  paths: [],
  verifiedPaths: [],
  note: '',
  notify: true,
  editing: false,
  restoring: false,
}

const errorText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback)

export default function AdminSpaces() {
  const isAdmin = useAdmin()
  const t = useT()
  const router = useRouter()
  const allowed = isAdmin || IS_LOCAL
  const {data: queue, refresh: refreshQueue} = useAPIGetter(
    'get-space-verification-requests',
    allowed ? {} : undefined,
  )
  const {data: memberData, refresh: refreshMembers} = useAPIGetter(
    'get-space-members-admin',
    allowed ? {} : undefined,
  )
  const [draft, setDraft] = useState<MemberDraft>(EMPTY_DRAFT)
  const formRef = useRef<HTMLDivElement>(null)

  // `?user=<username>`: the member a profile's admin link was opened from. Kept with the username
  // it was found for, so that a changed link never shows the member of the one before.
  const preselect = typeof router.query.user === 'string' ? router.query.user : undefined
  const [found, setFound] = useState<{query: string; member: PickedMember} | null>(null)
  const subject = found && found.query === preselect ? found.member : null
  useEffect(() => {
    if (!preselect || !allowed) return
    let cancelled = false
    api('get-profile', {username: preselect})
      .then(({user}) => {
        if (cancelled || !user) return
        const member = {
          id: user.id,
          name: user.name,
          username: user.username,
          avatarUrl: user.avatarUrl,
        }
        setFound({query: preselect, member})
        setDraft((d) => ({...d, member}))
      })
      .catch((e) => toast.error(errorText(e, 'Could not find that member')))
    return () => {
      cancelled = true
    }
  }, [preselect, allowed])

  // The subject's own rows, asked for by member: the lists below stop at 2000 rows, newest first.
  const {data: subjectData, refresh: refreshSubject} = useAPIGetter(
    'get-space-members-admin',
    allowed && subject ? {userId: subject.id} : undefined,
  )

  if (!allowed) return <AdminNotAuthorized />

  const requests = queue?.requests ?? []
  const members = memberData?.members ?? []
  const refreshRows = () => {
    refreshMembers()
    refreshSubject()
  }
  const refresh = () => {
    refreshQueue()
    refreshRows()
  }

  // An empty form still holds the member the page was opened for.
  const emptyDraft: MemberDraft = {...EMPTY_DRAFT, member: subject}
  const fillForm = (next: MemberDraft) => {
    setDraft(next)
    formRef.current?.scrollIntoView({behavior: 'smooth', block: 'start'})
  }

  const fromRow = (m: SpaceMemberAdmin) => ({
    member: {id: m.userId, name: m.name, username: m.username, avatarUrl: m.avatarUrl},
    space: m.space,
    paths: m.paths,
    verifiedPaths: m.verifiedPaths,
    note: m.verificationNote ?? '',
  })

  const edit = (m: SpaceMemberAdmin) =>
    fillForm({
      ...fromRow(m),
      // A correction of paths is not news to the member.
      notify: false,
      editing: true,
      restoring: false,
    })

  // Putting a removed member back is an addition that lifts the block: the form opens with what
  // their row still holds, and they are told as for any addition.
  const restore = (m: SpaceMemberAdmin) =>
    fillForm({...fromRow(m), notify: true, editing: false, restoring: true})

  const late = (queue?.oldestAgeDays ?? 0) > VERIFICATION_ANSWER_DAYS

  const queueSection = (
    <AdminSection
      title={t('admin.spaces.queue.title', 'Verification requests')}
      count={requests.length}
      note={t(
        'admin.spaces.queue.note',
        'Oldest first. Check that the evidence is theirs (the name, and the photo for a link, match the profile) and that it supports the path.',
      )}
    >
      {late && (
        <div className="border-danger bg-danger-soft text-danger-fg border-l-2 py-2 pl-3 text-small font-medium">
          {VERIFICATION_ANSWER_DAYS === 1
            ? t(
                'admin.spaces.queue.late_one_day',
                'The oldest request has waited {days} days. Members were promised an answer within a day. If this keeps happening, appoint a second moderator.',
                {days: Math.floor(queue?.oldestAgeDays ?? 0)},
              )
            : t(
                'admin.spaces.queue.late',
                'The oldest request has waited {days} days. Members were promised an answer within {limit} days. If this keeps happening, appoint a second moderator.',
                {days: Math.floor(queue?.oldestAgeDays ?? 0), limit: VERIFICATION_ANSWER_DAYS},
              )}
        </div>
      )}
      {requests.length === 0 ? (
        <div className="text-fg-muted text-small">
          {queue
            ? t('admin.spaces.queue.empty', 'Nothing waiting.')
            : t('admin.spaces.loading', 'Loading.')}
        </div>
      ) : (
        <div className={adminList}>
          {requests.map((r) => (
            <RequestRow key={r.id} request={r} onDecided={refresh} />
          ))}
        </div>
      )}
    </AdminSection>
  )

  const formSection = (
    <div ref={formRef} className="scroll-mt-4">
      <MemberForm
        draft={draft}
        setDraft={setDraft}
        onReset={() => setDraft(emptyDraft)}
        onSaved={refreshRows}
      />
    </div>
  )

  return (
    <AdminPage
      title={t('admin.spaces.title', 'Spaces')}
      meta={t(
        'admin.spaces.meta',
        '{members} memberships, {requests} verification requests waiting',
        {
          members: members.length,
          requests: requests.length,
        },
      )}
      intro={t(
        'admin.spaces.intro',
        'Adding a member gives membership and no badge, and never changes who can find them. Verifying is the separate tick. What a member sent as evidence is deleted when you decide.',
      )}
      onRefresh={refresh}
    >
      {subject ? (
        <>
          <MemberSpaces
            subject={subject}
            rows={subjectData?.members}
            requests={requests.filter((r) => r.userId === subject.id)}
            onAdd={(space) => fillForm({...emptyDraft, space})}
            onEdit={edit}
            onRestore={restore}
            onChanged={refresh}
          />
          {formSection}
          {queueSection}
        </>
      ) : (
        <>
          {queueSection}
          {formSection}
        </>
      )}

      {SPACE_LIST.map((space) => {
        const rows = members.filter((m) => m.space === space.slug)
        return (
          <AdminSection
            key={space.slug}
            title={t(`spaces.${space.slug}.name`, space.name)}
            count={rows.length}
          >
            {rows.length === 0 ? (
              <div className="text-fg-muted text-small">
                {memberData
                  ? t('admin.spaces.members.empty', 'Nobody yet.')
                  : t('admin.spaces.loading', 'Loading.')}
              </div>
            ) : (
              <div className={adminList}>
                {rows.map((m) => (
                  <MemberRow
                    key={`${m.userId}-${m.space}`}
                    member={m}
                    onEdit={() => edit(m)}
                    onRestore={() => restore(m)}
                    onChanged={refreshRows}
                  />
                ))}
              </div>
            )}
          </AdminSection>
        )
      })}
    </AdminPage>
  )
}

/** Name and @username, the latter a link to the profile in a new tab. */
function MemberName(props: {name: string; username: string; avatarUrl?: string | null}) {
  const {name, username, avatarUrl} = props
  return (
    <Row className="min-w-0 items-center gap-3">
      <Avatar username={username} avatarUrl={avatarUrl} size="sm" noLink />
      <div className="min-w-0 truncate">
        <span className="text-fg font-medium">{name}</span>{' '}
        <a
          className={cn('text-fg-muted text-small', linkClass)}
          href={`/${username}`}
          target="_blank"
          rel="noreferrer"
        >
          @{username}
        </a>
      </div>
    </Row>
  )
}

function usePathNames() {
  const t = useT()
  return (paths: ImpactPath[]) =>
    paths.map((path) => t(`spaces.path.${path}`, PATH_LABELS[path])).join(', ')
}

/** A label and its value on one line, for the facts of a request. */
function Fact(props: {label: string; children: React.ReactNode}) {
  return (
    <div className="text-small">
      <span className="text-fg-muted">{props.label}</span>{' '}
      <span className="text-fg wrap-anywhere">{props.children}</span>
    </div>
  )
}

/** One request: who, which path, what they sent, and the two decisions. */
function RequestRow(props: {
  request: SpaceVerificationRequestAdmin
  /** The row's first line in place of the member's name, where the rows are one member's. */
  title?: React.ReactNode
  onDecided: () => void
}) {
  const {request: r, title, onDecided} = props
  const t = useT()
  const pathNames = usePathNames()
  const [declining, setDeclining] = useState(false)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  const decide = async (approve: boolean) => {
    setBusy(true)
    try {
      await api('decide-space-verification', {
        requestId: r.id,
        approve,
        reason: approve ? undefined : reason.trim(),
      })
      toast.success(
        approve
          ? t('admin.spaces.queue.approved', 'Verified {name}', {name: r.name})
          : t('admin.spaces.queue.declined', 'Declined, and {name} was told why', {name: r.name}),
      )
      onDecided()
    } catch (e) {
      toast.error(errorText(e, t('admin.spaces.error', 'That did not work')))
    } finally {
      setBusy(false)
    }
  }

  const days = Math.floor((Date.now() - new Date(r.createdTime).getTime()) / DAY_MS)

  return (
    <div className={adminRow}>
      <Row className="flex-wrap items-center justify-between gap-4">
        {title ?? <MemberName name={r.name} username={r.username} avatarUrl={r.avatarUrl} />}
        <span className="text-fg-muted text-small">
          {t('admin.spaces.queue.sent', 'Sent {date}, {days} days ago', {
            date: new Date(r.createdTime).toLocaleDateString(),
            days,
          })}
        </span>
      </Row>

      <Col className="mt-3 gap-1.5">
        <Fact label={t('admin.spaces.queue.path', 'Path to verify:')}>{pathNames([r.path])}</Fact>
        <Fact label={t('admin.spaces.queue.current_paths', 'Their paths:')}>
          {r.isMember
            ? pathNames(r.currentPaths) || t('admin.spaces.none', 'None')
            : t('admin.spaces.queue.not_member', 'No longer in the space. Decline the request.')}
        </Fact>
        {r.verifiedPaths.length > 0 && (
          <Fact label={t('admin.spaces.queue.already_verified', 'Already verified:')}>
            {pathNames(r.verifiedPaths)}
          </Fact>
        )}
        {r.linkedinUrl && (
          <Fact label={t('admin.spaces.queue.linkedin', 'LinkedIn:')}>
            <a
              className={cn('underline', linkClass)}
              href={r.linkedinUrl}
              target="_blank"
              rel="noopener noreferrer nofollow"
            >
              {r.linkedinUrl}
            </a>
          </Fact>
        )}
        {r.evidenceUrl && (
          <Fact label={t('admin.spaces.queue.link', 'Link:')}>
            <a
              className={cn('underline', linkClass)}
              href={r.evidenceUrl}
              target="_blank"
              rel="noopener noreferrer nofollow"
            >
              {r.evidenceUrl}
            </a>
          </Fact>
        )}
        {r.evidenceFiles.length > 0 && (
          <Fact label={t('admin.spaces.queue.files', 'Files:')}>
            {r.evidenceFiles.map((file, i) => (
              <span key={`${file.name}-${i}`}>
                {i > 0 && ', '}
                {file.url ? (
                  <a
                    className={cn('underline', linkClass)}
                    href={file.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {file.name}
                  </a>
                ) : (
                  t('admin.spaces.queue.file_missing', '{name} (could not be opened)', {
                    name: file.name,
                  })
                )}
              </span>
            ))}
          </Fact>
        )}
        {r.statedIncome && (
          <Fact label={t('admin.spaces.queue.income', 'Stated income:')}>{r.statedIncome}</Fact>
        )}
        {r.note && <Fact label={t('admin.spaces.queue.context', 'Context:')}>{r.note}</Fact>}
      </Col>

      <Row className="mt-4 flex-wrap items-center gap-2">
        <Button
          color="primary"
          size="sm"
          disabled={busy || declining || !r.isMember}
          onClick={() => decide(true)}
        >
          {t('admin.spaces.queue.approve', 'Approve')}
        </Button>
        <Button
          color={declining ? 'ghost' : 'secondary'}
          size="sm"
          disabled={busy}
          onClick={() => setDeclining(!declining)}
        >
          {declining ? t('common.cancel', 'Cancel') : t('admin.spaces.queue.decline', 'Decline')}
        </Button>
      </Row>

      {declining && (
        <Col className="mt-4 gap-3">
          <AdminField
            label={t('admin.spaces.queue.reason', 'Reason')}
            help={t(
              'admin.spaces.queue.reason_help',
              'The member reads this, and can send another request.',
            )}
          >
            <Input
              className="w-full"
              value={reason}
              maxLength={1000}
              onChange={(e) => setReason(e.target.value)}
              autoFocus
            />
          </AdminField>
          <Row>
            <Button
              color="danger-outline"
              size="sm"
              disabled={!reason.trim()}
              loading={busy}
              onClick={() => decide(false)}
            >
              {t('admin.spaces.queue.decline_confirm', 'Decline the request')}
            </Button>
          </Row>
        </Col>
      )}
    </div>
  )
}

/** Add a member to a space, change their paths, or verify them without a request. */
function MemberForm(props: {
  draft: MemberDraft
  setDraft: (draft: MemberDraft) => void
  /** Empties the form. The page decides what empty is: it may keep a member picked. */
  onReset: () => void
  onSaved: () => void
}) {
  const {draft, setDraft, onReset, onSaved} = props
  const t = useT()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const space = SPACES[draft.space]
  const set = (patch: Partial<MemberDraft>) => {
    setError(null)
    setDraft({...draft, ...patch})
  }

  // Filled from a row, active or removed: the form then states the verification, ticks or none.
  const fromRow = draft.editing || draft.restoring
  const needsPath = space.hasPaths && draft.paths.length === 0 && draft.verifiedPaths.length === 0

  const submit = async () => {
    if (!draft.member) return
    setBusy(true)
    setError(null)
    try {
      await api('set-space-member-admin', {
        userId: draft.member.id,
        space: draft.space,
        action: 'add',
        paths: space.hasPaths ? draft.paths : undefined,
        // Left out for a plain addition, so it does not touch a verification the member may hold.
        // Sent when editing or putting back, where an empty list is how a verification is removed.
        verifiedPaths:
          space.verifiable && (fromRow || draft.verifiedPaths.length > 0)
            ? draft.verifiedPaths
            : undefined,
        note: draft.note.trim() || undefined,
        notify: draft.notify,
      })
      const named = {name: draft.member.name, space: t(`spaces.${space.slug}.name`, space.name)}
      toast.success(
        draft.editing
          ? t('admin.spaces.form.saved', 'Saved')
          : draft.restoring
            ? t('admin.spaces.form.restored', 'Put {name} back in the {space}', named)
            : t('admin.spaces.form.added', 'Added {name} to the {space}', named),
      )
      onReset()
      onSaved()
    } catch (e) {
      // The API's own sentence: it is the one that says why the Vegan rule refused.
      setError(errorText(e, t('admin.spaces.error', 'That did not work')))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AdminSection
      title={
        draft.editing
          ? t('admin.spaces.form.title_edit', 'Edit paths and verification')
          : draft.restoring
            ? t('admin.spaces.form.title_restore', 'Put a removed member back')
            : t('admin.spaces.form.title', 'Add a member')
      }
      note={
        draft.restoring
          ? t(
              'admin.spaces.form.note_restore',
              'This lifts the block on joining again. The member is told as for an addition, and can leave in one tap.',
            )
          : t(
              'admin.spaces.form.note',
              'The member gets a notice and one email, and can leave in one tap. A member already in the space is not told again.',
            )
      }
    >
      <Col className="max-w-2xl gap-5">
        <MemberPicker
          picked={draft.member}
          setPicked={(member) => set({member, editing: false, restoring: false})}
          label={t('admin.spaces.form.member', 'Member')}
        />

        <Col className={fieldCol}>
          <span className={fieldLabel}>{t('admin.spaces.form.space', 'Space')}</span>
          <ChoicesToggleGroup
            currentChoice={draft.space}
            choicesMap={SPACE_CHOICES}
            setChoice={(value) =>
              value &&
              set({space: value, paths: [], verifiedPaths: [], editing: false, restoring: false})
            }
            allowDeselect={false}
          />
          {draft.space === 'vegan' && (
            <span className={fieldHelp}>
              {t(
                'admin.spaces.form.vegan_help',
                'The profile must already say vegan and not omnivore: the rule is checked on every read.',
              )}
            </span>
          )}
          {draft.space === 'covid-conscious' && (
            <span className={fieldHelp}>
              {t(
                'admin.spaces.form.covid_help',
                'The profile must already have "Covid-conscious" ticked: the rule is checked on every read.',
              )}
            </span>
          )}
        </Col>

        {space.hasPaths && (
          <Col className={fieldCol}>
            <span className={fieldLabel}>{t('admin.spaces.form.paths', 'Paths')}</span>
            <span className={fieldHelp}>
              {t(
                'admin.spaces.form.paths_help',
                'Shown on their card as if they had picked them. The notice names them, and they can change them.',
              )}
            </span>
            <MultiCheckbox
              choices={IMPACT_PATH_CHOICES}
              selected={draft.paths}
              onChange={(selected) => set({paths: (selected ?? []) as ImpactPath[]})}
              translationPrefix="spaces.path"
            />
          </Col>
        )}

        {space.verifiable && (
          <>
            <Col className={fieldCol}>
              <span className={fieldLabel}>
                {t('admin.spaces.form.verified_paths', 'Verified paths (optional)')}
              </span>
              <span className={fieldHelp}>
                {fromRow
                  ? t(
                      'admin.spaces.form.verified_help_edit',
                      'Gives the Verified badge. Untick them all to remove the verification.',
                    )
                  : t(
                      'admin.spaces.form.verified_help',
                      'Gives the Verified badge with no request, for someone you know or whose profile already shows it.',
                    )}
              </span>
              <MultiCheckbox
                choices={IMPACT_PATH_CHOICES}
                selected={draft.verifiedPaths}
                onChange={(selected) => set({verifiedPaths: (selected ?? []) as ImpactPath[]})}
                translationPrefix="spaces.path"
              />
            </Col>
            {(draft.verifiedPaths.length > 0 || fromRow) && (
              <AdminField
                label={t('admin.spaces.form.note_label', 'Private note (optional)')}
                help={t(
                  'admin.spaces.form.note_help',
                  'What the verification is based on. Only admins see it.',
                )}
              >
                <Input
                  className="w-full"
                  value={draft.note}
                  maxLength={1000}
                  onChange={(e) => set({note: e.target.value})}
                />
              </AdminField>
            )}
          </>
        )}

        <Checkbox
          className="px-0"
          label={t('admin.spaces.form.notify', 'Send the notice, email and push')}
          checked={draft.notify}
          toggle={(notify) => set({notify})}
        />

        {error && (
          <div className="text-danger-fg text-small" role="alert">
            {error}
          </div>
        )}

        <Row className="flex-wrap items-center gap-3">
          <Button
            color="primary"
            size="sm"
            disabled={!draft.member || needsPath}
            loading={busy}
            onClick={submit}
          >
            {draft.editing
              ? t('admin.spaces.form.save', 'Save')
              : draft.restoring
                ? t('admin.spaces.form.submit_restore', 'Put back in the space')
                : t('admin.spaces.form.submit', 'Add to the space')}
          </Button>
          {fromRow && (
            <Button color="ghost" size="sm" disabled={busy} onClick={onReset}>
              {t('common.cancel', 'Cancel')}
            </Button>
          )}
          {draft.member && needsPath && (
            <span className="text-fg-muted text-small">
              {t('admin.spaces.form.needs_path', 'Tick at least one path.')}
            </span>
          )}
        </Row>
      </Col>
    </AdminSection>
  )
}

/**
 * One member across the spaces, for a page opened from their profile: a row per space, in it or
 * not, with what a moderator can do there, then any verification request of theirs still waiting.
 */
function MemberSpaces(props: {
  subject: PickedMember
  /** Their rows, removed ones included. Undefined while loading. */
  rows: SpaceMemberAdmin[] | undefined
  requests: SpaceVerificationRequestAdmin[]
  onAdd: (space: SpaceSlug) => void
  onEdit: (m: SpaceMemberAdmin) => void
  onRestore: (m: SpaceMemberAdmin) => void
  onChanged: () => void
}) {
  const {subject, rows, requests, onAdd, onEdit, onRestore, onChanged} = props
  const t = useT()
  return (
    <AdminSection
      title={t('admin.spaces.subject.title', 'Spaces of {name}', {name: subject.name})}
      note={
        <a className={linkClass} href={`/${subject.username}`} target="_blank" rel="noreferrer">
          @{subject.username}
        </a>
      }
    >
      {!rows ? (
        <div className="text-fg-muted text-small">{t('admin.spaces.loading', 'Loading.')}</div>
      ) : (
        <div className={adminList}>
          {SPACE_LIST.map((space) => {
            const name = t(`spaces.${space.slug}.name`, space.name)
            const row = rows.find((m) => m.space === space.slug)
            if (row) {
              return (
                <MemberRow
                  key={space.slug}
                  title={<span className="text-fg font-medium">{name}</span>}
                  member={row}
                  onEdit={() => onEdit(row)}
                  onRestore={() => onRestore(row)}
                  onChanged={onChanged}
                />
              )
            }
            return (
              <div key={space.slug} className={adminRow}>
                <Row className="flex-wrap items-center justify-between gap-x-4 gap-y-3">
                  <Col className="min-w-0 flex-1 basis-64 gap-1">
                    <span className="text-fg font-medium">{name}</span>
                    <div className="text-fg-muted text-small">
                      {t('admin.spaces.subject.not_in', 'Not in this space.')}
                    </div>
                  </Col>
                  <Button color="secondary" size="xs" onClick={() => onAdd(space.slug)}>
                    {t('admin.spaces.form.submit', 'Add to the space')}
                  </Button>
                </Row>
              </div>
            )
          })}
          {requests.map((r) => (
            <RequestRow
              key={r.id}
              title={
                <span className="text-fg font-medium">
                  {t('admin.spaces.subject.request', 'Verification request, {space}', {
                    space: t(`spaces.${r.space}.name`, SPACES[r.space].name),
                  })}
                </span>
              }
              request={r}
              onDecided={onChanged}
            />
          ))}
        </div>
      )}
    </AdminSection>
  )
}

/**
 * One membership: how it came about, what it shows, and what a moderator can do to it. A removed one
 * can be put back or deleted.
 */
function MemberRow(props: {
  member: SpaceMemberAdmin
  /** The row's first line in place of the member's name: the space, where the rows are one member's. */
  title?: React.ReactNode
  onEdit: () => void
  onRestore: () => void
  onChanged: () => void
}) {
  const {member: m, title, onEdit, onRestore, onChanged} = props
  const t = useT()
  const pathNames = usePathNames()
  const [confirming, setConfirming] = useState<'remove' | 'delete' | null>(null)
  // Whether a removal sends its notice. Ticked each time the dialog opens: silence is the exception.
  const [notifyRemoval, setNotifyRemoval] = useState(true)
  const spaceName = t(`spaces.${m.space}.name`, SPACES[m.space].name)
  const removed = !!m.removedUntil

  const sources: Record<SpaceMemberAdmin['source'], string> = {
    landing: t('admin.spaces.source.landing', 'Signed up from the space page'),
    moved: t('admin.spaces.source.moved', 'Added by a moderator'),
    invited: t('admin.spaces.source.invited', 'Accepted a prompt'),
    self: t('admin.spaces.source.self', 'Joined on their own'),
  }

  const act = async (action: 'remove' | 'delete') => {
    try {
      await api('set-space-member-admin', {
        userId: m.userId,
        space: m.space,
        action,
        // Only a removal has a notice; a deletion never tells the member.
        notify: action === 'remove' ? notifyRemoval : undefined,
      })
      onChanged()
    } catch (e) {
      toast.error(errorText(e, t('admin.spaces.error', 'That did not work')))
      throw e
    }
  }

  const facts = [
    sources[m.source],
    t('admin.spaces.members.joined', 'Joined {date}', {
      date: new Date(m.joinedAt).toLocaleDateString(),
    }),
    SPACES[m.space].hasPaths &&
      t('admin.spaces.members.paths', 'Paths: {paths}', {
        paths: pathNames(m.paths) || t('admin.spaces.none', 'None'),
      }),
    m.verifiedPaths.length > 0 &&
      (m.verifiedVia === 'request'
        ? t('admin.spaces.members.verified_request', 'Verified on request: {paths}', {
            paths: pathNames(m.verifiedPaths),
          })
        : t('admin.spaces.members.verified_manual', 'Verified by hand: {paths}', {
            paths: pathNames(m.verifiedPaths),
          })),
  ].filter(Boolean)

  return (
    <div className={adminRow}>
      <Row className="flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <Col className="min-w-0 flex-1 basis-64 gap-1">
          {title ?? <MemberName name={m.name} username={m.username} avatarUrl={m.avatarUrl} />}
          <div className="text-fg-muted text-small">{facts.join('. ')}.</div>
          {m.verificationNote && (
            <div className="text-fg-muted text-small">
              {t('admin.spaces.members.note', 'Note: {note}', {note: m.verificationNote})}
            </div>
          )}
          {removed && (
            <div className="text-danger-fg text-small font-medium">
              {t('admin.spaces.members.removed_until', 'Removed. Can join again after {date}.', {
                date: new Date(m.removedUntil!).toLocaleDateString(),
              })}
            </div>
          )}
        </Col>
        <Row className="flex-wrap items-center gap-2">
          {!removed && SPACES[m.space].hasPaths && (
            <Button color="secondary" size="xs" onClick={onEdit}>
              {t('admin.spaces.members.edit', 'Edit paths / verification')}
            </Button>
          )}
          {!removed && (
            <Button
              color="secondary"
              size="xs"
              onClick={() => {
                setNotifyRemoval(true)
                setConfirming('remove')
              }}
            >
              {t('admin.spaces.members.remove', 'Remove ({months} months)', {
                months: SPACE_REJOIN_BLOCK_MONTHS,
              })}
            </Button>
          )}
          {removed && (
            <Button color="secondary" size="xs" onClick={onRestore}>
              {t('admin.spaces.members.restore', 'Put back')}
            </Button>
          )}
          <Button color="danger-outline" size="xs" onClick={() => setConfirming('delete')}>
            {t('admin.spaces.members.delete', 'Delete membership')}
          </Button>
        </Row>
      </Row>

      <ConfirmModal
        open={confirming === 'remove'}
        setOpen={(open) => !open && setConfirming(null)}
        title={t('admin.spaces.members.remove_title', 'Remove {name} from the {space}?', {
          name: m.name,
          space: spaceName,
        })}
        confirmLabel={t('admin.spaces.members.remove_confirm', 'Remove')}
        onConfirm={() => act('remove')}
      >
        <Col className="gap-3">
          <div>
            {notifyRemoval
              ? t(
                  'admin.spaces.members.remove_body',
                  'They leave the space, cannot join again for {months} months, and are told why. Their profile is untouched.',
                  {months: SPACE_REJOIN_BLOCK_MONTHS},
                )
              : t(
                  'admin.spaces.members.remove_body_silent',
                  'They leave the space and cannot join again for {months} months. They are not told. Their profile is untouched.',
                  {months: SPACE_REJOIN_BLOCK_MONTHS},
                )}
          </div>
          <Checkbox
            className="px-0"
            label={t('admin.spaces.members.remove_notify', 'Send the notice')}
            checked={notifyRemoval}
            toggle={setNotifyRemoval}
          />
        </Col>
      </ConfirmModal>
      <ConfirmModal
        open={confirming === 'delete'}
        setOpen={(open) => !open && setConfirming(null)}
        title={t('admin.spaces.members.delete_title', 'Delete the membership of {name}?', {
          name: m.name,
        })}
        confirmLabel={t('admin.spaces.members.delete_confirm', 'Delete')}
        tone="danger"
        onConfirm={() => act('delete')}
      >
        {t(
          'admin.spaces.members.delete_body',
          'For undoing a mistake: the row goes, with any verification, and nothing blocks joining again. The member is not told.',
        )}
      </ConfirmModal>
    </div>
  )
}
