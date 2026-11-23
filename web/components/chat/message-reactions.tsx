import {ChatMessage} from 'common/chat-message'
import {Dispatch, SetStateAction, useMemo} from 'react'
import {useUser} from 'web/hooks/use-user'
import {updateReactionUI} from 'web/lib/supabase/chat-messages'
import {cn} from 'web/lib/util/cn'
import {handleReaction, MESSAGE_REACTIONS_ENABLED} from 'web/lib/util/message-reactions'

interface MessageReactionsProps {
  message: {
    id: number
    reactions?: Record<string, string[]>
  }
  className?: string
  setMessages?: Dispatch<SetStateAction<ChatMessage[] | undefined>>
}

export function MessageReactions({message, className, setMessages}: MessageReactionsProps) {
  const user = useUser()
  const reactions = message.reactions || {}
  // console.log(reactions)

  const reactionGroups = useMemo(() => {
    const groups: {emoji: string; users: string[]}[] = []

    // Group reactions by emoji
    for (const [emoji, userIds] of Object.entries(reactions)) {
      if (userIds && userIds.length > 0) {
        groups.push({
          emoji,
          users: Array.isArray(userIds) ? userIds : [userIds as unknown as string],
        })
      }
    }

    return groups
  }, [reactions])

  if (reactionGroups.length === 0) return null

  return (
    // negative top margin: tuck the chips up against the bubble they belong to
    <div className={cn('-mt-1 flex flex-wrap gap-1', className)}>
      {reactionGroups.map(({emoji, users}) => {
        const hasReacted = users.includes(user?.id || '')
        return (
          <button
            key={emoji}
            // With reactions off, a chip is only a way to take your own reaction back: tapping
            // someone else's would add yours to it.
            disabled={!MESSAGE_REACTIONS_ENABLED && !hasReacted}
            onClick={async () => {
              updateReactionUI(message, user, emoji, setMessages, true)
              await handleReaction(emoji, message.id, true)
            }}
            className={cn(
              'flex items-center gap-1 rounded-full border px-2 py-0.5 text-small',
              hasReacted
                ? 'bg-accent-soft border-accent/30 text-accent-fg'
                : 'bg-surface border-line text-fg-muted hover:bg-surface',
            )}
          >
            <span className="text-body">{emoji}</span>
            <span className="text-caption">{users.length}</span>
          </button>
        )
      })}
    </div>
  )
}
