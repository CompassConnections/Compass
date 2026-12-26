import {
  HEARD_ABOUT_CHANNEL_LABELS,
  HEARD_ABOUT_CHANNELS,
  HEARD_ABOUT_OTHER_PLACE,
  HEARD_ABOUT_UNKNOWN_PLACE,
  type HeardAboutAnswer,
  heardAboutAsksPost,
  type HeardAboutChannel,
  heardAboutPlaceIsTyped,
  heardAboutSuggestions,
} from 'common/heard-about'
import {MAX_PLACE_LENGTH, MAX_PLACE_NOTE_LENGTH} from 'common/place-suggestions'
import {type SpaceSlug} from 'common/spaces'
import {invert} from 'lodash'
import {Col} from 'web/components/layout/col'
import {ChoicesToggleGroup} from 'web/components/widgets/choices-toggle-group'
import {fieldLabel} from 'web/components/widgets/form-field'
import {Input} from 'web/components/widgets/input'
import {Select} from 'web/components/widgets/select'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

// The pills, label to value, in the order of the list. The labels are the English fallbacks of
// `signup.heard_about.channel.<id>`.
const CHANNEL_CHOICES = invert(HEARD_ABOUT_CHANNEL_LABELS) as Record<string, HeardAboutChannel>
const CHANNEL_ORDER = HEARD_ABOUT_CHANNELS.map((c) => HEARD_ABOUT_CHANNEL_LABELS[c])

// The second question, worded for the channel, in English: the fallbacks of
// `signup.heard_about.place.<id>` and `signup.heard_about.place_hint.<id>`. The hint is the
// placeholder of the field the place is typed in, and shows how little is enough.
const PLACE_QUESTIONS: Record<HeardAboutChannel, {label: string; hint: string}> = {
  friend: {label: 'Who told you about it?', hint: 'A first name is fine'},
  facebook: {label: 'Which group or page?', hint: 'A rough name is fine'},
  reddit: {label: 'Which subreddit?', hint: 'e.g. r/datingoverthirty'},
  discord: {label: 'Which server?', hint: 'A rough name is fine'},
  instagram: {label: 'Which account or video?', hint: 'A rough description is fine'},
  search: {label: 'What were you looking for?', hint: 'e.g. dating without swiping'},
  website: {label: 'Which one?', hint: 'Its name or its address'},
  flyer: {label: 'Where was it?', hint: 'e.g. a café in Brussels'},
  other: {label: 'Where?', hint: 'A podcast, an event, a newspaper…'},
}

// The label of a follow-up: the field label, one step quieter than the question it belongs to.
const followUpLabel = cn(fieldLabel, 'font-normal text-fg-muted')

/**
 * "Where did you hear about Compass?" on the name step of /signup, asked in steps
 * (common/src/heard-about.ts): the channel as a row of pills, then the place under that channel,
 * then which post once a group or a subreddit is named. Each step appears when the one before it
 * is answered, and all of it is optional.
 *
 * Any change the visitor makes drops `guessed`, the mark of an answer preselected from the link:
 * from then on it is their answer and is sent.
 */
export function HeardAboutQuestion(props: {
  answer: HeardAboutAnswer
  onChange: (answer: HeardAboutAnswer) => void
  /** A referrer is cached: the link says who sent them, so the question asks where they saw it. */
  viaLink: boolean
  /** The space they are signing up from: its groups and subreddits come first in the list. */
  space?: SpaceSlug
}) {
  const {answer, onChange, viaLink, space} = props
  const t = useT()
  const {channel} = answer

  const set = (changes: Partial<HeardAboutAnswer>) =>
    onChange({...answer, ...changes, guessed: undefined})

  const suggestions = channel ? heardAboutSuggestions(channel, space) : []
  const question = channel && {
    label: t(`signup.heard_about.place.${channel}`, PLACE_QUESTIONS[channel].label),
    hint: t(`signup.heard_about.place_hint.${channel}`, PLACE_QUESTIONS[channel].hint),
  }

  return (
    <Col className="gap-3" data-testid="signup-heard-about">
      <Col className="gap-2">
        <span className={cn(fieldLabel)}>
          {viaLink
            ? t('signup.heard_about.label_link', 'Where did you see the link to Compass?')
            : t('signup.heard_about.label', 'Where did you hear about Compass?')}
          {/* The marker the contact form uses: the field says it is optional, rather than
              the required ones carrying an asterisk. */}{' '}
          <span className="font-normal text-fg-muted">
            {t('signup.heard_about.optional', '(optional)')}
          </span>
        </span>
        <ChoicesToggleGroup
          currentChoice={channel}
          choicesMap={CHANNEL_CHOICES}
          choiceOrder={CHANNEL_ORDER}
          translationPrefix="signup.heard_about.channel"
          // A new channel starts its own follow-up: the group named under Facebook says nothing
          // about Reddit. Clicking the selected pill clears the whole answer.
          setChoice={(c) => onChange(c ? {channel: c} : {})}
        />
      </Col>

      {channel && question && (
        <Col className="gap-2">
          <label
            id="signup-heard-about-place-label"
            htmlFor="signup-heard-about-place"
            className={followUpLabel}
          >
            {question.label}
          </label>
          {suggestions.length > 0 && (
            <Select
              className="w-full"
              aria-labelledby="signup-heard-about-place-label"
              data-testid="signup-heard-about-suggestions"
              value={answer.placeId}
              onChange={(placeId) => set({placeId})}
              placeholder={t('signup.heard_about.pick', 'Pick one…')}
              options={[
                // Proper nouns, so they are not translated (common/src/elsewhere.ts).
                ...suggestions.map((p) => ({value: p.id, label: p.name})),
                {
                  value: HEARD_ABOUT_OTHER_PLACE,
                  label: t('signup.heard_about.another', 'Another one'),
                },
                {
                  value: HEARD_ABOUT_UNKNOWN_PLACE,
                  label: t('signup.heard_about.unknown', "I don't remember"),
                },
              ]}
            />
          )}
          {heardAboutPlaceIsTyped(answer) && (
            <Input
              id="signup-heard-about-place"
              type="text"
              maxLength={MAX_PLACE_LENGTH}
              placeholder={question.hint}
              value={answer.place ?? ''}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => set({place: e.target.value})}
              data-testid="signup-heard-about-place"
            />
          )}
        </Col>
      )}

      {heardAboutAsksPost(answer) && (
        <Col className="gap-2">
          <label htmlFor="signup-heard-about-post" className={followUpLabel}>
            {t('signup.heard_about.post', 'Which post was it?')}
          </label>
          <Input
            id="signup-heard-about-post"
            type="text"
            maxLength={MAX_PLACE_NOTE_LENGTH}
            // Short enough to fit the field on a phone.
            placeholder={t('signup.heard_about.post_hint', 'Its link, or what it was about')}
            value={answer.post ?? ''}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => set({post: e.target.value})}
            data-testid="signup-heard-about-post"
          />
        </Col>
      )}
    </Col>
  )
}
