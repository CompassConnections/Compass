/**
 * The unsaved changes of a profile form, kept in the browser (web/lib/profile-draft.ts,
 * docs/profile-drafts.md). What can go wrong silently: a draft that brings back more than was
 * changed and so undoes what was saved since, a form that was only looked at counted as changed,
 * and a draft offered when it has nothing left to offer or is past its time.
 *
 * `testEnvironment` is `node`, so `localStorage` is stubbed by hand, before the module is loaded.
 */

const stored = new Map<string, string>()

Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => stored.get(k) ?? null,
    setItem: (k: string, v: string) => void stored.set(k, v),
    removeItem: (k: string) => void stored.delete(k),
    clear: () => stored.clear(),
  },
})

import {
  applyDraft,
  diffDraftState,
  draftSections,
  DraftState,
  PROFILE_DRAFT_TTL_MS,
  profileDraftKey,
  pruneDraft,
  readDraft,
  readPendingDraft,
  writeDraft,
} from 'web/lib/profile-draft'

const bio = (text: string) => ({
  type: 'doc',
  content: [{type: 'paragraph', content: [{type: 'text', text}]}],
})

const saved = (): DraftState => ({
  profile: {
    headline: 'Climber, reader',
    keywords: ['climbing'],
    bio: bio('Saved bio'),
    bio_length: 9,
    city: 'Lyon',
    company: null,
    diet: null,
    has_kids: 0,
    // The form's state carries the user along. It is not a column.
    user: {id: 'u1', name: 'Ada'},
  } as any,
  name: 'Ada',
  extra: {spaceJoins: {}},
})

const edit = (
  state: DraftState,
  profile: Record<string, unknown>,
  rest: Partial<DraftState> = {},
) => ({...state, ...rest, profile: {...state.profile, ...profile}}) as DraftState

const KEY = profileDraftKey('u1')
const NOW = Date.UTC(2026, 11, 12, 14, 32)

describe('profile draft', () => {
  beforeEach(() => stored.clear())

  describe('what counts as a change', () => {
    it('is nothing for a form that was only opened', () => {
      expect(diffDraftState(saved(), saved())).toBeUndefined()
    })

    it('is nothing for a field touched and emptied again', () => {
      // `null` from the database, and `''`, `[]`, `{}` or `undefined` from the form: no answer.
      const touched = edit(saved(), {company: '', diet: [], field_visibility: {}, mbti: undefined})
      expect(diffDraftState(saved(), touched)).toBeUndefined()
    })

    it('tells an answer of zero or false from no answer', () => {
      const changes = diffDraftState(saved(), edit(saved(), {has_kids: null, is_smoker: false}))
      expect(changes?.profile).toEqual({has_kids: null, is_smoker: false})
    })

    it('ignores the user the form carries along', () => {
      const other = edit(saved(), {user: {id: 'u1', name: 'Ada', avatarUrl: 'x'}})
      expect(diffDraftState(saved(), other)).toBeUndefined()
    })

    it('holds the changed fields and nothing else', () => {
      const changes = diffDraftState(
        saved(),
        edit(saved(), {headline: 'Climber, reader, cook', keywords: ['climbing', 'cooking']}),
      )
      expect(changes).toEqual({
        profile: {headline: 'Climber, reader, cook', keywords: ['climbing', 'cooking']},
      })
    })

    it('takes the length with the bio', () => {
      const changes = diffDraftState(saved(), edit(saved(), {bio: bio('New bio!'), bio_length: 8}))
      expect(changes?.profile).toEqual({bio: bio('New bio!'), bio_length: 8})
    })

    it('holds the name, and what the page keeps beside the profile', () => {
      const changes = diffDraftState(
        saved(),
        edit(saved(), {}, {name: 'Ada L.', extra: {spaceJoins: {vegan: true}}}),
      )
      expect(changes).toEqual({
        profile: {},
        name: 'Ada L.',
        extra: {spaceJoins: {vegan: true}},
      })
    })

    it('keeps a field the form holds as undefined apart from one set to null', () => {
      // The save leaves an undefined column out of the request and clears a null one.
      const changes = diffDraftState(saved(), edit(saved(), {city: undefined, headline: null}))
      expect(changes).toEqual({profile: {headline: null}, cleared: ['city']})
    })
  })

  describe('restoring', () => {
    it('puts the changes on top of the profile as it is now', () => {
      const draft = diffDraftState(saved(), edit(saved(), {headline: 'Draft headline'}))!
      // Saved since, from somewhere else.
      const now = edit(saved(), {city: 'Paris', bio: bio('A newer bio'), bio_length: 11})
      const restored = applyDraft(now, draft)
      expect(restored.profile).toMatchObject({
        headline: 'Draft headline',
        city: 'Paris',
        bio: bio('A newer bio'),
      })
      expect(restored.name).toBe('Ada')
    })

    it('survives the trip through storage, undefined fields included', () => {
      const edited = edit(
        saved(),
        {city: undefined, headline: 'Draft headline'},
        {name: 'Ada L.', extra: {spaceJoins: {vegan: true}}},
      )
      writeDraft(KEY, diffDraftState(saved(), edited)!, NOW)
      const restored = applyDraft(saved(), readDraft(KEY, NOW)!)
      expect(restored.profile.headline).toBe('Draft headline')
      expect('city' in restored.profile).toBe(true)
      expect(restored.profile.city).toBeUndefined()
      expect(restored.name).toBe('Ada L.')
      expect(restored.extra).toEqual({spaceJoins: {vegan: true}})
      // And the form it gives is the form that was left.
      expect(diffDraftState(edited, restored)).toBeUndefined()
    })
  })

  describe('what is offered', () => {
    it('is the stored draft, with its date', () => {
      writeDraft(KEY, diffDraftState(saved(), edit(saved(), {headline: 'Draft'}))!, NOW)
      expect(readPendingDraft(KEY, saved(), NOW + 1000)).toEqual({
        profile: {headline: 'Draft'},
        savedAt: NOW,
      })
    })

    it('leaves out a field the saved profile now agrees with', () => {
      const draft = {
        ...diffDraftState(saved(), edit(saved(), {headline: 'Draft', city: 'Paris'}))!,
        savedAt: NOW,
      }
      // The city was saved from another device in the meantime.
      expect(pruneDraft(draft, edit(saved(), {city: 'Paris'}))).toEqual({
        profile: {headline: 'Draft'},
        savedAt: NOW,
      })
    })

    it('is nothing, and removed, once the saved profile agrees with all of it', () => {
      writeDraft(KEY, diffDraftState(saved(), edit(saved(), {headline: 'Draft'}))!, NOW)
      expect(readPendingDraft(KEY, edit(saved(), {headline: 'Draft'}), NOW)).toBeUndefined()
      expect(stored.has(KEY)).toBe(false)
    })

    it('is kept for thirty days, then removed', () => {
      writeDraft(KEY, diffDraftState(saved(), edit(saved(), {headline: 'Draft'}))!, NOW)
      expect(readDraft(KEY, NOW + PROFILE_DRAFT_TTL_MS)).toBeDefined()
      expect(readDraft(KEY, NOW + PROFILE_DRAFT_TTL_MS + 1)).toBeUndefined()
      expect(stored.has(KEY)).toBe(false)
    })

    it('is nothing for what is not a draft', () => {
      stored.set(KEY, 'not json')
      expect(readDraft(KEY, NOW)).toBeUndefined()
      expect(stored.has(KEY)).toBe(false)
      stored.set(KEY, JSON.stringify({profile: {headline: 'No date'}}))
      expect(readDraft(KEY, NOW)).toBeUndefined()
    })

    it('belongs to one member', () => {
      writeDraft(KEY, diffDraftState(saved(), edit(saved(), {headline: 'Draft'}))!, NOW)
      expect(readPendingDraft(profileDraftKey('u2'), saved(), NOW)).toBeUndefined()
    })
  })

  describe('where the changes are', () => {
    it('names the sections in form order, once each', () => {
      const where = draftSections({
        profile: {diet: ['vegan'], bio: bio('x'), bio_length: 1, headline: 'h', keywords: ['k']},
        cleared: ['city'],
      })
      expect(where).toEqual({
        sections: ['basics', 'profile_card', 'bio', 'lifestyle'],
        name: false,
        other: false,
      })
    })

    it('says when the name changed, and when something belongs to no section', () => {
      expect(draftSections({profile: {visibility: 'public'}, name: 'Ada L.'})).toEqual({
        sections: [],
        name: true,
        other: true,
      })
      expect(draftSections({profile: {}, extra: {spaceJoins: {vegan: true}}}).other).toBe(true)
    })
  })
})
