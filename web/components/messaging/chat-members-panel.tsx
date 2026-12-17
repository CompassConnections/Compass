import {ChevronLeftIcon, ChevronRightIcon} from '@heroicons/react/24/outline'
import {DisplayUser} from 'common/api/user-types'
import {ChatProfilePanel} from 'web/components/messaging/chat-profile-panel'
import {Avatar} from 'web/components/widgets/avatar'
import {sectionTitle} from 'web/components/widgets/headings'
import {pillBase, pillSelected, pillUnselected} from 'web/components/widgets/pill'
import {UserBadge} from 'web/components/widgets/user-link'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'
import {getFirstName} from 'web/lib/util/first-name'

/**
 * The right-hand column of a group conversation on wide screens: who is in it, and the profile of
 * the one member the reader picks.
 *
 * Nobody is picked to begin with. A 1-on-1 has one profile worth showing; a group has several, and
 * opening on one of them would say something about that member the reader never asked. So it opens
 * on the list, and a profile replaces it once a member is chosen: from the list, from the pills
 * above an open profile, or from that member's avatar or name in the thread.
 *
 * Mounted only when it is shown (see `PrivateChat`), like `ChatProfilePanel`.
 */
export function ChatMembersPanel(props: {
  members: DisplayUser[]
  // The member whose profile is open. Usually one of `members`, but it can be someone who wrote in
  // here and has since left: their messages are still in the thread, with their avatar on them.
  selected: DisplayUser | undefined
  onSelect: (userId: string | null) => void
  // The chat's member batch is still in flight: how many rows to hold the place of.
  loadingCount?: number
  className?: string
}) {
  const {members, selected, onSelect, loadingCount, className} = props
  const t = useT()
  const deletedUser = t('messages.deleted_user', 'Deleted user')

  if (!selected) {
    return (
      // Page structure, like `ChatProfilePanel`'s shell: one hairline on the left, nothing rounded.
      <div
        // `scrollbar-subtle`: the same slim bar as the conversation beside it.
        className={cn('scrollbar-subtle min-w-0 overflow-y-auto border-l border-line', className)}
        data-testid="chat-members-panel"
      >
        {/* The profile bar's side padding, so the column's content starts on one line whichever of
            the two is showing. Capped: a name at the left and a chevron a screen away are not a row. */}
        <div className="max-w-lg px-4 sm:px-9 pt-6 pb-8">
          <h2 className={sectionTitle}>{t('messages.members', 'Members')}</h2>
          <p className="mt-1 text-small text-fg-muted">
            {t('messages.members_panel.hint', 'Choose someone to read their profile here.')}
          </p>
          <ul className="mt-4 list-none border-t border-line p-0">
            {members.length === 0 && loadingCount
              ? Array.from({length: loadingCount}, (_, i) => (
                  <li
                    key={i}
                    className="flex animate-pulse items-center gap-3 border-b border-line py-3"
                  >
                    <div className="size-10 shrink-0 rounded-full bg-surface-sunken" />
                    <div className="h-4 w-32 rounded-detail bg-surface-sunken" />
                  </li>
                ))
              : members.map((member) => (
                  <li key={member.id} className="border-b border-line">
                    <button
                      type="button"
                      onClick={() => onSelect(member.id)}
                      // Wider than the row by its own side padding, so the focus ring clears the
                      // avatar and the chevron while both stay on the heading's line. Inset, so it
                      // is drawn between the row's hairlines and not over them. Hover is the sunken
                      // ground every pickable row in the app has, in that same shape.
                      className="group/row -mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-field px-2 py-3 text-left outline-hidden transition-colors duration-(--duration-fast) hover:bg-surface-sunken focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus"
                      data-testid="chat-members-panel-row"
                    >
                      <Avatar
                        avatarUrl={member.avatarUrl}
                        username={member.username}
                        size="md"
                        noLink
                      />
                      <span className="flex min-w-0 flex-1 items-center gap-2">
                        <span className="truncate font-medium text-fg">
                          {member.name || deletedUser}
                        </span>
                        <UserBadge userId={member.id} username={member.username} />
                      </span>
                      <ChevronRightIcon
                        className="size-icon-sm shrink-0 text-fg-subtle group-hover/row:text-fg transition-colors"
                        aria-hidden="true"
                      />
                    </button>
                  </li>
                ))}
          </ul>
        </div>
      </div>
    )
  }

  return (
    <div
      className={cn('flex min-w-0 flex-col border-l border-line', className)}
      data-testid="chat-members-panel"
    >
      {/* Outside the profile's scroller, so it stays put while the profile is read. The way back to
          the list, then one pill per member: switching is one click, not a trip through the list.
          The way back is the plain link of the chat column's own "Back" (`BackButton`), not a
          button: outlined, it sat among the pills as one more member to pick. */}
      {/* The surface of the profile's own bar right under it, so the two read as one header. */}
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line bg-surface px-4 sm:px-9 py-2">
        <button
          type="button"
          onClick={() => onSelect(null)}
          className="mr-2 inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1 rounded-control text-small text-fg-subtle outline-hidden transition-colors hover:text-accent-fg focus-visible:ring-2 focus-visible:ring-focus"
          data-testid="chat-members-panel-back"
        >
          <ChevronLeftIcon className="size-icon-sm" aria-hidden="true" />
          {t('messages.members', 'Members')}
        </button>
        <div
          // Toggle buttons, not radios: each is its own Tab stop, which is the keyboard a button
          // promises and not the arrow keys a radio group does.
          role="group"
          aria-label={t('messages.members_panel.whose_profile', 'Whose profile to show')}
          className="flex min-w-0 flex-wrap items-center gap-2"
        >
          {members.map((member) => (
            <button
              key={member.id}
              type="button"
              aria-pressed={member.id === selected.id}
              onClick={() => onSelect(member.id)}
              className={cn(
                pillBase,
                member.id === selected.id ? pillSelected : pillUnselected,
                'pl-1.5',
              )}
            >
              <Avatar avatarUrl={member.avatarUrl} username={member.username} size="xs" noLink />
              <span className="max-w-40 truncate">
                {member.name ? getFirstName(member.name) : deletedUser}
              </span>
            </button>
          ))}
        </div>
      </div>
      {/* The hairline is this column's, drawn once above; the profile's own shell would add a second. */}
      <ChatProfilePanel
        // Remounted per member, so one profile is never drawn under another's pill while the next
        // one loads.
        key={selected.id}
        member={selected}
        className="min-h-0 flex-1 border-l-0"
      />
    </div>
  )
}
