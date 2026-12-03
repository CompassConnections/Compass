import {usePersistentLocalState} from 'web/hooks/use-persistent-local-state'

/**
 * "Tell {name} a short "no" is a fine answer" on a first message (docs/closed-conversations.md): on by default,
 * and the member's last choice is remembered on this device for the next first message they write.
 */
export const useShortNoWelcome = () => usePersistentLocalState<boolean>(true, 'short-no-welcome-v1')
