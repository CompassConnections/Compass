import {useEditorState} from '@tiptap/react'
import {isUrl} from 'common/parsing'
import {AiMark} from 'web/components/widgets/ai-mark'
import {fieldLabel} from 'web/components/widgets/form-field'
import {useT} from 'web/lib/locale'

import {BaseTextEditor} from './bio/editable-bio'
import {Button} from './buttons/button'
import {Col} from './layout/col'
import {Row} from './layout/row'
import {ExtractionProgressBar} from './widgets/extraction-progress-bar'

interface LLMExtractSectionProps {
  parsingEditor: any
  setParsingEditor: (editor: any) => void
  isExtracting: boolean
  isSubmitting: boolean
  onExtract: () => void
}

export function LLMExtractSection({
  parsingEditor,
  setParsingEditor,
  isExtracting,
  isSubmitting,
  onExtract,
}: LLMExtractSectionProps) {
  const t = useT()
  // Subscribe to just the editor's text so only this small section re-renders per keystroke — enough
  // to keep the button's URL-vs-text label live. Previously `onChange` did `setParsingEditor({...})`
  // on every keystroke, which re-rendered the entire profile form (and produced a broken non-Editor
  // copy), which is what made typing here lag.
  const parsingText =
    useEditorState({
      editor: parsingEditor ?? null,
      selector: ({editor}) => editor?.getText?.() ?? '',
    }) ?? ''

  return (
    <Col className={'gap-4'}>
      <Row className="items-center gap-2">
        <div className={fieldLabel}>
          {t('profile.llm.extract.title', 'Paste a link or your text')}
        </div>
        <AiMark
          text={t(
            'ai_mark.autofill_text',
            "An AI model (Google's Gemini) reads your text, or the page you linked, to pre-fill the form. Nothing is saved until you have reviewed it. Every field can also be typed by hand.",
          )}
        />
      </Row>
      <div className="guidance">
        {t(
          'profile.llm.extract.description',
          'Auto-fill your profile by dropping a link (Notion, Google Docs, personal website, etc.) or pasting your content directly.',
        )}
      </div>
      <BaseTextEditor
        onEditor={(e) => {
          if (e) setParsingEditor(e)
        }}
        placeholder={t('profile.llm.extract.placeholder', 'https://…')}
      />
      {isExtracting && <ExtractionProgressBar />}
      <Button
        color="primary"
        onClick={onExtract}
        disabled={isExtracting || !parsingEditor?.getJSON?.() || isSubmitting}
        loading={isExtracting}
        className="self-start"
      >
        {isExtracting
          ? t('profile.llm.extract.button_extracting', 'Extracting profile data')
          : isUrl(parsingText)
            ? t('profile.llm.extract.button_url', 'Extract profile data from URL')
            : t('profile.llm.extract.button_text', 'Extract profile data from text')}
      </Button>
    </Col>
  )
}
