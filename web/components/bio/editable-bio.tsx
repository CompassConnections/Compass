import {Editor} from '@tiptap/core'
import {useEditorState} from '@tiptap/react'
import {MIN_BIO_LENGTH} from 'common/constants'
import {MAX_DESCRIPTION_LENGTH} from 'common/envs/constants'
import {Profile, ProfileWithoutUser} from 'common/profiles/profile'
import {richTextToString} from 'common/util/parse'
import {tryCatch} from 'common/util/try-catch'
import {Check} from 'lucide-react'
import {useRouter} from 'next/router'
import {ReactNode, useCallback, useEffect, useState} from 'react'
import toast from 'react-hot-toast'
import ReactMarkdown from 'react-markdown'
import {Button} from 'web/components/buttons/button'
import {linkifyUrls} from 'web/components/editor/autolink'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {DraftOfferModal} from 'web/components/profile/draft-offer-modal'
import {TextEditor, useTextEditor} from 'web/components/widgets/editor'
import {NewTabLink} from 'web/components/widgets/new-tab-link'
import {ShowMore} from 'web/components/widgets/show-more'
import {Tooltip} from 'web/components/widgets/tooltip'
import {useIsNativeApp} from 'web/hooks/use-is-native-app'
import {useProfileDraft} from 'web/hooks/use-profile-draft'
import {updateProfile} from 'web/lib/api'
import {useT} from 'web/lib/locale'
import {bioDraftKey, DraftState, readPendingDraft, removeDraft} from 'web/lib/profile-draft'
import {track} from 'web/lib/service/analytics'
import {cn} from 'web/lib/util/cn'

/**
 * Restores paragraph spacing for bios. The shared editor styling zeroes `p` margins at this size,
 * which suits single-paragraph comments and chat bubbles but runs a multi-paragraph bio together.
 * Must be `!important`: it competes with `prose-p:my-0` on the very same element.
 */
export const BIO_PARAGRAPH_SPACING = 'prose-p:my-3!'

/**
 * 17px bio text (prose-base gives 16px): a bio is read in full to decide on someone, so it gets the
 * comfortable end of the 16–18px body range. Shared by the editor and the profile view so writing and
 * reading look the same. Font size only, so the line height stays the prose one.
 */
export const BIO_TEXT_SIZE = 'text-body!'

/**
 * A bio is read in the ink colour, like the values in the Details rail beside it and like the text
 * in the editor it was written in. `proseClass` makes read-only text one step quieter (`fg-muted`),
 * which suits a comment or a chat bubble; on the profile it left the page's main text dimmer than
 * its metadata, and in the light theme under the 7:1 that docs/ui-guidelines.md asks of body text
 * (2026-12-05). Bold and quoted text follow, or they would be dimmer than the words around them.
 * `!` because `proseClass` comes after the caller's classes on the same element. For the read view
 * only: the editor already types in `fg`.
 */
export const BIO_TEXT_COLOR = 'text-fg! prose-strong:text-fg! prose-blockquote:text-fg!'

export function BioTips({
  onOpenGuide,
  aside,
}: {
  /**
   * In the native app, called instead of following the link to the full guide: the link cannot open
   * a tab there, so it would leave the page and drop a form that is not saved yet.
   */
  onOpenGuide?: () => void
  aside?: ReactNode
}) {
  const t = useT()
  const isNative = useIsNativeApp()
  const tips = t(
    'profile.bio.tips_list',
    `
- Your core values, interests, and activities
- Personality traits, what makes you unique and what you care about
- Connection goals (collaborative, friendship, romantic)
- Expectations and boundaries
- Availability, how to contact you or start a conversation (email, social media, etc.)
- Optional: romantic preferences, lifestyle habits, and conversation starters
`,
  )

  let href = '/tips-bio'

  const router = useRouter()
  if (router.pathname === '/signup') {
    href += '?fromSignup=true'
  }

  return (
    <ShowMore
      labelClosed={t('profile.bio.tips', 'Tips')}
      labelOpen={t('profile.bio.hide_info', 'Hide info')}
      aside={aside}
      // `text-fg-muted!`: these are tips on how to answer, so they take the help-text colour. `prose`
      // sets its own body colour (the primary one), which made the tips louder than the field's label.
      // `whitespace-normal`: the profile page's bio block is `whitespace-pre-line`, which rendered the
      // line breaks the markdown list has between its items as blank lines.
      // `max-w-none`: `prose` caps the block at 65ch, which stopped the count on the toggle's line
      // 60px short of the editor's right edge on a wide screen.
      className={
        'custom-link text-small text-fg-muted! prose prose-neutral dark:prose-invert whitespace-normal max-w-none'
      }
    >
      <p>
        {t(
          'profile.bio.tips_intro',
          'Write a clear and engaging bio to help others understand who you are and the connections you seek. Include:',
        )}
      </p>
      <ReactMarkdown>{tips}</ReactMarkdown>
      <NewTabLink
        href={href}
        onClick={
          onOpenGuide && isNative
            ? (e) => {
                e.preventDefault()
                onOpenGuide()
              }
            : undefined
        }
      >
        {t('profile.bio.tips_link', 'Read full tips for writing a high-quality bio')}
      </NewTabLink>
    </ShowMore>
  )
}

export function EditableBio(props: {profile: Profile; onSave: () => void; onCancel?: () => void}) {
  const {profile, onCancel, onSave} = props
  const [editor, setEditor] = useState<Editor | null>(null)
  const t = useT()

  // What is typed here is kept in the browser until it is saved or cancelled, like the changes of
  // the edit form (docs/profile-drafts.md): a click away from the page used to lose it.
  const draftKey = bioDraftKey(profile.user_id)
  const [saved] = useState<DraftState>(() => ({
    profile: {bio: profile.bio, bio_length: profile.bio_length},
  }))
  const [pendingDraft, setPendingDraft] = useState(() => readPendingDraft(draftKey, saved))
  const draft = useProfileDraft({
    storageKey: draftKey,
    base: saved,
    current: saved,
    paused: !!pendingDraft,
  })

  // The same function at every render. `BaseBio` hands the editor over again whenever this
  // changes, and a listener was added to the editor each time: one more per key press, each
  // reading the whole text, so typing slowed down the longer it went on.
  const onEditor = useCallback((e: Editor | null) => {
    setEditor(e)
    draft.setBioEditor(e)
  }, [])
  const textLength =
    useEditorState({
      editor,
      selector: ({editor}) => editor?.getText().length ?? 0,
    }) ?? 0

  const hideButtons = textLength === 0 && !profile.bio

  const restoreDraft = () => {
    if (!pendingDraft || !editor) return
    editor.commands.setContent((pendingDraft.profile.bio as any) ?? '')
    setPendingDraft(undefined)
  }
  // With no bio saved there is nothing a draft could replace, and the editor is on the page without
  // being asked for: the text comes back without a question. Otherwise the member is asked.
  const askAboutDraft = !!pendingDraft && !!profile.bio
  useEffect(() => {
    if (pendingDraft && !profile.bio && editor) restoreDraft()
  }, [editor])

  const saveBio = async () => {
    if (!editor) return false
    linkifyUrls(editor)
    // console.log(editor.getText().length)
    const {error} = await tryCatch(
      updateProfile({
        bio: editor.getJSON(),
        bio_length: editor.getText().length,
      }),
    )

    if (error) {
      console.error(error)
      // The editor stays open with the text in it. It used to close as if the bio had been saved.
      toast.error(t('profile.bio.save_failed', 'Your bio could not be saved. Please try again.'))
      return false
    }

    draft.finish()
    track('edited profile bio')
    return true
  }

  return (
    <Col className="relative w-full">
      <DraftOfferModal
        open={askAboutDraft}
        savedAt={pendingDraft?.savedAt}
        where={[t('profile.basics.bio', 'Bio')]}
        onRestore={restoreDraft}
        onDiscard={() => {
          removeDraft(draftKey)
          setPendingDraft(undefined)
        }}
      />
      <BaseBio
        defaultValue={profile.bio}
        onEditor={onEditor}
        toolbarEnd={
          !hideButtons && (
            // Handed to the editor's format bar (`h-9` in sticky-format-menu.tsx), which pins them at
            // its right end and scrolls the format buttons up to them. They used to be laid over the
            // bar from here, and on a phone covered the buttons underneath. `pl-2 pr-2` clears the
            // last format button and the editor's rounded corner. The buttons are the smallest size:
            // at `xs` they are 32px in a 36px bar and touch its top border.
            <Row className="shrink-0 items-center gap-2 pl-2 pr-2">
              {onCancel && (
                <Button
                  size="2xs"
                  color="secondary"
                  onClick={() => {
                    // Cancelled on purpose: what was typed is not kept.
                    draft.finish()
                    onCancel()
                  }}
                >
                  {t('profile.bio.cancel', 'Cancel')}
                </Button>
              )}
              <Button
                size="2xs"
                color="primary"
                onClick={async () => {
                  if (await saveBio()) onSave()
                }}
              >
                {t('profile.bio.save', 'Save')}
              </Button>
            </Row>
          )
        }
      />
    </Col>
  )
}

export function SignupBio(props: {
  onChange: (e: Editor) => void
  profile?: ProfileWithoutUser | undefined
  onOpenGuide?: () => void
  onEditor?: (editor: any) => void
}) {
  const {onChange, profile, onOpenGuide, onEditor} = props
  const [editor, setEditor] = useState<any>(null)

  // Keep the editor content in sync with profile.bio when it becomes available
  useEffect(() => {
    if (!editor) return
    const profileText = profile?.bio ? richTextToString(profile.bio as any) : ''
    const currentText = editor?.getText?.() ?? ''
    // Only update if the underlying text differs to avoid clobbering user input unnecessarily
    if (profileText !== currentText) {
      editor.commands.setContent(profile?.bio ?? '')
    }
  }, [profile?.bio, editor])

  return (
    <Col className="relative w-full -mt-4" data-testid="signup-bio">
      <BaseBio
        defaultValue={profile?.bio}
        onBlur={(editor) => {
          if (!editor) return
          onChange(editor)
        }}
        onOpenGuide={onOpenGuide}
        onEditor={(e) => {
          setEditor(e)
          onEditor?.(e)
        }}
      />
    </Col>
  )
}

interface BaseBioProps {
  defaultValue?: any
  onBlur?: (editor: any) => void
  onEditor?: (editor: any) => void
  onOpenGuide?: () => void
  /** Pinned at the right end of the format bar; the format buttons scroll up to it. */
  toolbarEnd?: ReactNode
}

export function BaseBio({defaultValue, onBlur, onEditor, onOpenGuide, toolbarEnd}: BaseBioProps) {
  const t = useT()
  const editor = useTextEditor({
    // extensions: [StarterKit],
    max: MAX_DESCRIPTION_LENGTH,
    defaultValue: defaultValue,
    // `proseClass` zeroes paragraph margins at this size — right for comments and chat bubbles,
    // which are usually a single paragraph, but it makes a multi-paragraph bio render as one
    // undifferentiated wall of text. `!` because it has to beat `prose-p:my-0` on the same element.
    className: cn(BIO_PARAGRAPH_SPACING, BIO_TEXT_SIZE),
    // What you're looking for is left out: the "Looking for" row above the bio already holds it.
    placeholder: t(
      'profile.bio.placeholder.v2',
      "Who you are, what has to match, where you're happy to differ, and what someone should know first.",
    ),
  })
  // Subscribe to the text length; the editor no longer re-renders us per keystroke (see editor.tsx).
  const textLength =
    useEditorState({
      editor,
      selector: ({editor}) => editor?.getText().length ?? 0,
    }) ?? 0
  const remainingChars = MIN_BIO_LENGTH - textLength

  useEffect(() => {
    onEditor?.(editor)
  }, [editor, onEditor])

  return (
    <div>
      {textLength < MIN_BIO_LENGTH && (
        <p className={'guidance hidden'}>
          {remainingChars === 1
            ? t(
                'profile.bio.add_characters_one',
                'Add {count} more character so you can appear in search results, or take your time and start by exploring others.',
                {count: remainingChars},
              )
            : t(
                'profile.bio.add_characters_many',
                'Add {count} more characters so you can appear in search results, or take your time and start by exploring others.',
                {count: remainingChars},
              )}
        </p>
      )}
      {/* The count shares the Tips line, at its right end: under the editor it would sit beneath the
          Save and Cancel buttons that `EditableBio` pins to the format bar. It is in the line's flow,
          not laid over it, so it drops under the toggle when the two do not fit: the open label is
          "Informationen ausblenden" in German, which with the count is wider than a phone. */}
      <BioTips onOpenGuide={onOpenGuide} aside={<BioCharCount textLength={textLength} />} />
      <TextEditor editor={editor} toolbar="full" onBlur={() => onBlur?.(editor)}>
        {toolbarEnd}
      </TextEditor>
    </div>
  )
}

/**
 * How long the bio is against `MIN_BIO_LENGTH`, the length from which a profile appears in search by
 * default and may send a first message. A plain count while short, the count with a check once there.
 * Not a live region: it changes on every keystroke.
 */
export function BioCharCount({textLength}: {textLength: number}) {
  const t = useT()
  const reached = textLength >= MIN_BIO_LENGTH
  return (
    // The tooltip says what the number is for. Without it "408 / 500" read as a limit being used up,
    // the way a character count usually does, when it is the least we ask for.
    <Tooltip
      text={t(
        'profile.bio.char_count_tooltip',
        'A bio of at least {min} characters puts your profile in search results by default and lets you send a first message. Beyond that, you can write as much as you like.',
        {min: MIN_BIO_LENGTH},
      )}
      placement="top-end"
      // `ml-auto`: stays at the right end when it has wrapped under the toggle too.
      className="ml-auto"
      testId="bio-char-count"
    >
      {/* A `span`, not a `p`: it sits inside the tips' `prose` block, which gives paragraphs margins. */}
      <span className="text-small text-fg-muted flex cursor-help items-center gap-1 tabular-nums">
        {/* The check has a place of its own, there whether or not it is shown, as the spinner of
            `Button` has: put straight before the count, it crashed the page when the browser had
            translated it, on the keystroke that reached the minimum (COMPASS-3W). */}
        <span className="contents">
          {reached && (
            <>
              <Check className="text-success-fg size-icon-sm shrink-0" aria-hidden />
              <span className="sr-only">{t('profile.bio.min_reached', 'Minimum reached:')}</span>
            </>
          )}
        </span>
        {/* A new element for each count: on a translated page React would go on writing in the text
            node the translation took out, and the count on screen would stand still. */}
        <span key={textLength}>
          {reached
            ? t('profile.bio.char_count', '{count} characters', {count: textLength})
            : t('profile.bio.char_count_min', '{count} characters, {min} minimum', {
                count: textLength,
                min: MIN_BIO_LENGTH,
              })}
        </span>
      </span>
    </Tooltip>
  )
}

interface BaseTextEditorProps {
  placeholder?: any
  defaultValue?: any
  onBlur?: (editor: any) => void
  onEditor?: (editor: any) => void
  onChange?: () => void
}

export function BaseTextEditor({
  placeholder,
  defaultValue,
  onBlur,
  onEditor,
  onChange,
}: BaseTextEditorProps) {
  const t = useT()
  const editor = useTextEditor({
    max: MAX_DESCRIPTION_LENGTH,
    defaultValue: defaultValue,
    placeholder: placeholder ?? t('common.text_editor.placeholder', 'Write here...'),
    onChange: onChange,
  })

  useEffect(() => {
    onEditor?.(editor)
  }, [editor, onEditor])

  return <TextEditor editor={editor} onBlur={() => onBlur?.(editor)} />
}
