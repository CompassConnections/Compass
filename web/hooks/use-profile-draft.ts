import type {Editor} from '@tiptap/core'
import {debounce, isEqual, omit} from 'lodash'
import Router from 'next/router'
import {useEffect, useMemo, useRef} from 'react'
import {
  diffDraftState,
  DraftState,
  readDraft,
  removeDraft,
  sameDraftValue,
  writeDraft,
} from 'web/lib/profile-draft'

/** How long after the last change the draft is written. Leaving the page writes it at once. */
const WRITE_DELAY_MS = 1000

/**
 * Keeps the unsaved changes of a profile form in the browser while it is edited
 * (docs/profile-drafts.md). It writes; reading a draft and deciding what to do with it is the
 * page's (`readPendingDraft`).
 *
 * Nothing runs per key press beyond restarting a timer. The comparison with the saved profile, the
 * serialisation and the write happen once, `WRITE_DELAY_MS` after the last change, and when the
 * page is left: a route change (a link, the back button), the tab hidden or closed, a reload.
 *
 * The bio is read from its editor at that moment. The form only learns of it when the editor loses
 * focus, so that typing in it does not render the form again, and a back button pressed with the
 * cursor still in the bio never gets that far. Hand the editor over with `setBioEditor`.
 *
 * - `base`: the saved state the draft is the difference to. Keep it the same object.
 * - `paused`: nothing is written, and the stored draft is left as it is. For as long as the page
 *   has not settled what to do with the draft it found.
 * - `finish()`: the form was saved (or given up): the draft is removed and nothing more is written.
 */
export function useProfileDraft(props: {
  storageKey: string | undefined
  base: DraftState
  current: DraftState
  paused?: boolean
}) {
  const latest = useRef(props)
  latest.current = props
  const stopped = useRef(false)
  // `baseline`: the editor's own rendering of the saved bio, taken before anything was typed. A bio
  // the editor has merely loaded can come back in another shape than the stored one.
  const bio = useRef<{editor?: Editor; touched: boolean; baseline?: unknown}>({touched: false})

  const draft = useMemo(() => {
    const snapshot = (): DraftState => {
      const {current, base} = latest.current
      const {editor, touched, baseline} = bio.current
      const fromEditor = !!editor && !editor.isDestroyed && touched
      const doc = fromEditor ? editor.getJSON() : current.profile.bio
      let profile: DraftState['profile']
      if (baseline !== undefined && isEqual(doc, baseline)) {
        // Typed and taken back, or only clicked into: the saved bio.
        profile = {
          ...current.profile,
          bio: base.profile.bio,
          bio_length: base.profile.bio_length,
        }
      } else if (fromEditor) {
        profile = {
          ...current.profile,
          bio: editor.isEmpty ? null : (doc as any),
          bio_length: editor.getText().length,
        }
      } else return current
      return {...current, profile}
    }

    const changes = () => diffDraftState(latest.current.base, snapshot())

    const write = () => {
      const {storageKey, paused} = latest.current
      if (!storageKey || paused || stopped.current) return
      const next = changes()
      if (!next) return removeDraft(storageKey)
      // Unchanged since it was written (a draft just restored): it keeps its date.
      const stored = readDraft(storageKey)
      if (stored && isEqual(omit(stored, 'savedAt'), next)) return
      writeDraft(storageKey, next)
    }
    const schedule = debounce(write, WRITE_DELAY_MS)

    const onBioUpdate = () => {
      bio.current.touched = true
      schedule()
    }

    return {
      schedule,
      /** The form's bio editor, each time there is a new one. */
      setBioEditor: (editor: Editor | null | undefined) => {
        const held = bio.current
        if (held.editor === (editor ?? undefined)) return
        held.editor?.off('update', onBioUpdate)
        held.editor = editor ?? undefined
        held.touched = false
        if (!editor) return
        const {current, base} = latest.current
        if (held.baseline === undefined && sameDraftValue(current.profile.bio, base.profile.bio)) {
          held.baseline = editor.getJSON()
        }
        editor.on('update', onBioUpdate)
      },
      /** Whether the form holds anything the saved profile does not. Computed when asked. */
      hasChanges: () => !stopped.current && !latest.current.paused && !!changes(),
      finish: () => {
        stopped.current = true
        schedule.cancel()
        const {storageKey} = latest.current
        if (storageKey) removeDraft(storageKey)
      },
    }
  }, [])

  // A change in the form: only the timer starts again.
  const seen = useRef(props.current)
  useEffect(() => {
    const before = seen.current
    const now = props.current
    seen.current = now
    if (
      before.profile === now.profile &&
      before.name === now.name &&
      before.username === now.username &&
      before.extra === now.extra
    )
      return
    draft.schedule()
  }, [props.current.profile, props.current.name, props.current.username, props.current.extra])

  // Leaving within the delay: write now. `flush` does nothing when no write is waiting.
  useEffect(() => {
    const flush = () => draft.schedule.flush()
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush()
    }
    Router.events.on('routeChangeStart', flush)
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      Router.events.off('routeChangeStart', flush)
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', onVisibility)
      flush()
    }
  }, [])

  return draft
}
