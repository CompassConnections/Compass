import {
  ArrowPathIcon,
  MicrophoneIcon,
  PauseIcon,
  PlayIcon,
  StopIcon,
} from '@heroicons/react/24/solid'
import {useEffect, useRef, useState} from 'react'
import Textarea from 'react-expanding-textarea'
import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {AiMark} from 'web/components/widgets/ai-mark'
import {AudioPlayer} from 'web/components/widgets/audio-player'
import {ExtractionProgressBar} from 'web/components/widgets/extraction-progress-bar'
import {fieldLabel} from 'web/components/widgets/form-field'
import {useAudioRecorder} from 'web/hooks/use-audio-recorder'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'
import {
  clearPendingRecording,
  loadPendingRecording,
  savePendingRecording,
  savePendingTranscript,
} from 'web/lib/util/recording-store'
import {isNativeApp} from 'web/lib/util/webview'

function formatTime(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

/**
 * Talking prompts. Deliberately open-ended and unordered — the point is to unblock someone staring
 * at a mic button, not to turn speaking into another form to fill in.
 */
function useTalkingPoints() {
  const t = useT()
  return [
    t('profile.voice.prompt.who', "What's your gender, how old are you, and where do you live?"),
    t('profile.voice.prompt.work', 'What do you do: work, studies, projects?'),
    t('profile.voice.prompt.time', 'How do you like to spend your time?'),
    t('profile.voice.prompt.care', 'What do you care about most?'),
    t('profile.voice.prompt.looking', 'What kind of connection are you looking for?'),
  ]
}

export function VoiceAutofillSection(props: {
  /** Runs transcription; resolves to the transcript, or null when it failed. */
  onTranscribe: (blob: Blob) => Promise<string | null>
  /** Hands the (possibly edited) transcript to the profile extractor; resolves to whether it worked. */
  onExtract: (transcript: string) => Promise<boolean>
  isExtracting: boolean
  isSubmitting: boolean
  /**
   * A recording left behind by a reload or an earlier session was found and put back. The form opens
   * on the text tab, so it uses this to show the voice tab, where that recording is.
   */
  onRestored?: () => void
}) {
  const {onTranscribe, onExtract, isExtracting, isSubmitting} = props
  // In a ref so that a caller's inline function does not run the restore below a second time.
  const onRestoredRef = useRef(props.onRestored)
  useEffect(() => {
    onRestoredRef.current = props.onRestored
  })
  const t = useT()
  const talkingPoints = useTalkingPoints()
  const recorder = useAudioRecorder({
    onRecorded: (recorded, recordedSeconds) => {
      void savePendingRecording({
        blob: recorded,
        mimeType: recorded.type,
        seconds: recordedSeconds,
        transcript: null,
      })
    },
  })
  const {isRecording, isPaused, seconds, level, blob, previewUrl, restore} = recorder

  const [isTranscribing, setIsTranscribing] = useState(false)
  // Kept in state (not just handed straight to the extractor) so the user can read what we heard and
  // fix any mis-transcribed names or places before it becomes their profile.
  const [transcript, setTranscript] = useState<string | null>(null)

  // Rehydrate whatever was left behind by a reload, an app close, or an earlier session. Runs once;
  // `restore` no-ops if a recording is already under way.
  useEffect(() => {
    let cancelled = false
    loadPendingRecording().then((pending) => {
      if (cancelled || !pending) return
      restore(pending.blob, pending.seconds)
      if (pending.transcript) setTranscript(pending.transcript)
      onRestoredRef.current?.()
    })
    return () => {
      cancelled = true
    }
  }, [restore])

  const busy = isTranscribing || isExtracting || isSubmitting

  const handleTranscribe = async () => {
    if (!blob) return
    setIsTranscribing(true)
    try {
      const text = await onTranscribe(blob)
      if (text) {
        setTranscript(text)
        // Saved alongside the audio so a reload does not force a second (paid) transcription.
        void savePendingTranscript(text)
      }
    } finally {
      setIsTranscribing(false)
    }
  }

  const handleExtract = async () => {
    if (!transcript?.trim()) return
    const extracted = await onExtract(transcript.trim())
    // A failed extraction keeps the recording and the transcript, corrections included, so trying
    // again is one press rather than a second recording and a second (paid) transcription.
    if (!extracted) return
    // The recording has served its purpose; the extracted fields are the artefact now.
    setTranscript(null)
    recorder.reset()
    void clearPendingRecording()
  }

  const startOver = () => {
    setTranscript(null)
    recorder.reset()
    void clearPendingRecording()
  }

  const errorMessage =
    recorder.error === 'permission'
      ? // In the native app there is no browser to change a setting in: the prompt is the OS's, and
        // once denied it can only be undone from the app's own permission screen in system settings.
        isNativeApp()
        ? t(
            'profile.voice.error.permission_app',
            'We could not access your microphone. Allow the Microphone permission for Compass in your device settings, then try again.',
          )
        : t(
            'profile.voice.error.permission',
            'We could not access your microphone. Allow microphone access in your browser, then try again.',
          )
      : recorder.error === 'unsupported'
        ? t(
            'profile.voice.error.unsupported',
            'Your browser does not support voice recording. Try the link or text option instead.',
          )
        : recorder.error
          ? t('profile.voice.error.failed', 'Recording failed. Please try again.')
          : null

  return (
    <Col className="gap-4">
      <Row className="items-center gap-2">
        <div className={fieldLabel}>{t('profile.voice.title', 'Rather talk than type?')}</div>
        <AiMark
          text={t(
            'ai_mark.autofill_voice',
            "Your recording is transcribed by OpenAI, then an AI model (Google's Gemini) turns the text into profile fields. Nothing is saved until you have reviewed it.",
          )}
        />
      </Row>
      <div className="guidance">
        {t(
          'profile.voice.description',
          'Record yourself for a few minutes and we will fill in your profile from what you say.',
        )}
      </div>

      {transcript === null ? (
        <>
          {/* Prompts and mic sit side by side from `sm` up: stacked, they pushed the mic below the
              fold on short viewports. Talking points stay visible while recording — they are the
              script. On mobile they stack, mic underneath. */}
          <Col className="gap-4 sm:flex-row sm:items-center">
            {/* A keyline, not a ringed card. These are talking points beside the mic, not a panel of
                their own — and the page has no other boxes left to be consistent with. */}
            <div className="border-line flex-1 border-l pl-4">
              <p className="text-fg-muted text-small">
                {t('profile.voice.prompts.title', 'Talk freely, or use these as a starting point:')}
              </p>
              <ul className="mt-2 space-y-1 text-small text-fg">
                {talkingPoints.map((point) => (
                  <li key={point} className="flex gap-2">
                    <span aria-hidden className="text-fg-subtle">
                      •
                    </span>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-small text-fg-muted">
                {t(
                  'profile.voice.prompts.footer',
                  'No need to be polished: we clean up the ums and false starts. Skip anything you would rather not share.',
                )}
              </p>
            </div>

            {!blob && (
              <Col className="shrink-0 items-center gap-2 sm:w-48">
                <div className="relative flex size-28 items-center justify-center">
                  {isRecording && !isPaused && (
                    <>
                      <span
                        aria-hidden
                        className="absolute size-20 rounded-full bg-accent/15 will-change-transform"
                        style={{
                          transform: `scale(${1 + level * 1.6})`,
                          opacity: Math.max(0.05, 0.4 - level * 0.25),
                          transition: 'transform 140ms ease-out, opacity 140ms ease-out',
                        }}
                      />
                      <span
                        aria-hidden
                        className="absolute size-20 rounded-full bg-accent/25 will-change-transform"
                        style={{
                          transform: `scale(${1 + level * 0.85})`,
                          transition: 'transform 140ms ease-out',
                        }}
                      />
                    </>
                  )}
                  <button
                    type="button"
                    onClick={isRecording ? recorder.stop : recorder.start}
                    disabled={busy}
                    aria-label={
                      isRecording
                        ? t('profile.voice.stop', 'Stop recording')
                        : t('profile.voice.start', 'Start recording')
                    }
                    className={cn(
                      // `fg-on-primary`, the label colour that is defined against the primary fill. It was
                      // `fg-inverse`, which is the text colour for a dark band: in the dark theme the
                      // primary fill is white and so was the icon.
                      'relative flex size-20 items-center justify-center rounded-full text-fg-on-primary transition-transform active:scale-95 disabled:opacity-50',
                      // The same fill and hover as a primary button: this is the one action here.
                      'bg-primary hover:bg-primary-hover hover:text-fg-on-primary-hover transition-colors duration-(--duration-slow)',
                    )}
                  >
                    {isRecording ? (
                      <StopIcon className="size-8" />
                    ) : (
                      <MicrophoneIcon className="size-9" />
                    )}
                  </button>
                </div>

                {isRecording ? (
                  <>
                    <span className="font-mono text-body tabular-nums text-fg">
                      {formatTime(seconds)}
                    </span>
                    <span
                      className={cn(
                        'text-small',
                        isPaused ? 'text-fg-muted' : 'animate-pulse font-medium text-accent-fg',
                      )}
                    >
                      {isPaused
                        ? t('profile.voice.paused', 'Paused')
                        : t('profile.voice.recording', 'Recording…')}
                    </span>
                    {/* Wraps rather than overflowing the narrow right-hand column. */}
                    <Row className="flex-wrap justify-center gap-2">
                      <Button
                        color="secondary"
                        size="sm"
                        onClick={isPaused ? recorder.resume : recorder.pause}
                      >
                        {isPaused ? (
                          <PlayIcon className="mr-1.5 size-icon-sm" />
                        ) : (
                          <PauseIcon className="mr-1.5 size-icon-sm" />
                        )}
                        {isPaused
                          ? t('profile.voice.resume', 'Resume')
                          : t('profile.voice.pause', 'Pause')}
                      </Button>
                      <Button color="primary" size="sm" onClick={recorder.stop}>
                        {t('profile.voice.done_talking', 'I am done')}
                      </Button>
                    </Row>
                  </>
                ) : (
                  <span className="text-center text-small text-fg-muted">
                    {t('profile.voice.tap_to_record', 'Tap to start recording')}
                  </span>
                )}
              </Col>
            )}
          </Col>

          {blob && !isRecording && (
            <Col className="gap-3">
              <p className="text-small text-fg-muted">
                {t(
                  'profile.voice.review_recording',
                  'Feel free to listen before we transcribe it ({duration} recorded).',
                ).replace('{duration}', formatTime(seconds))}
              </p>
              {previewUrl && <AudioPlayer key={previewUrl} src={previewUrl} />}
              <Row className="flex-wrap gap-2">
                <Button
                  color="primary"
                  onClick={handleTranscribe}
                  loading={isTranscribing}
                  disabled={busy}
                >
                  {isTranscribing
                    ? t('profile.voice.transcribing', 'Transcribing…')
                    : t('profile.voice.transcribe', 'Transcribe my recording')}
                </Button>
                <Button color="secondary" onClick={startOver} disabled={busy}>
                  <ArrowPathIcon className="mr-1.5 size-icon-sm" />
                  {t('profile.voice.record_again', 'Record again')}
                </Button>
              </Row>
            </Col>
          )}
        </>
      ) : (
        <Col className="gap-3">
          <p className="text-small text-fg-muted">
            {t(
              'profile.voice.review_transcript',
              'Here is what we heard. No need to tidy it up: the ums, the false starts, the times you changed your mind mid-sentence are all handled for you, and none of it ends up on your profile. Only worth fixing is what we misheard: names and places are the usual suspects.',
            )}
          </p>
          <Textarea
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            // Corrections to the transcript are persisted too, so a reload does not silently undo
            // the name or city the user just fixed by hand.
            onBlur={() => void savePendingTranscript(transcript)}
            disabled={busy}
            className="border-line bg-surface text-fg focus:border-accent w-full resize-none rounded-field border p-3 text-small leading-relaxed focus:outline-hidden"
          />
          {isExtracting && <ExtractionProgressBar />}
          <Row className="flex-wrap gap-2">
            <Button
              color="primary"
              onClick={handleExtract}
              loading={isExtracting}
              disabled={busy || !transcript.trim()}
            >
              {isExtracting
                ? t('profile.llm.extract.button_extracting', 'Extracting Profile Data')
                : t('profile.voice.fill_profile', 'Fill in my profile')}
            </Button>
            <Button color="secondary" onClick={startOver} disabled={busy}>
              <ArrowPathIcon className="mr-1.5 size-icon-sm" />
              {t('profile.voice.record_again', 'Record again')}
            </Button>
          </Row>
        </Col>
      )}

      {errorMessage && (
        <p className="border rounded-card border-danger text-danger-fg text-small p-2">
          {errorMessage}
        </p>
      )}
    </Col>
  )
}
