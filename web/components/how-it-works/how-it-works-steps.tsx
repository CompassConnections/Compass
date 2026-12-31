import {githubRepo} from 'common/constants'
import {
  AUTO_BAN_REVIEW_HOURS,
  BURST_WINDOW_MINUTES,
  MAX_NEW_CHANNELS_PER_BURST,
  MAX_NEW_CHANNELS_PER_DAY,
} from 'common/moderation/ban'
import {MIN_BIO_CHARS_TO_MESSAGE, MIN_FIRST_MESSAGE_CHARS} from 'common/moderation/first-message'
import {AboutBlock, AboutNote, AboutPart, AboutText} from 'web/components/about/about-layout'
import {AlertEmail} from 'web/components/how-it-works/alert-email'
import {
  type HowItWorksPartId,
  useHowItWorksParts,
} from 'web/components/how-it-works/how-it-works-parts'
import {useProfileWords} from 'web/hooks/use-profile-words'
import {useT} from 'web/lib/locale'

/** The file that computes the score, linked to from the sentence under the worked example. */
const SCORE_CODE_PATH = 'common/src/profiles/compatibility-score.ts'

const SCORE_CODE_URL = `${githubRepo}/blob/main/${SCORE_CODE_PATH}`

/**
 * How Compass works, in the order a member meets it: profile, search, ranking, first message, what
 * follows it, saved search, spaces. This is the reference text of the site, moved from the about page (where it was
 * "How it works, exactly") to a page of its own in 2026-11, each sub-section now a part.
 *
 * The artefacts are the objects themselves: one question as the score reads it, the alert as the
 * email it sends.
 *
 * Each rule's reason is given once, in the part that describes the rule: a rule without a reason
 * reads as arbitrary, and the reason is what a careful reader is checking for. Only reasons that are
 * on record are given (docs/first-messages.md, docs/compatibility-score.md); where the honest answer
 * is "we chose it and have not measured it", the part says that. They used to be repeated in a table
 * of rules at the end, which restated the parts above it. The numbers in the rules come from the
 * constants the composer and the API enforce, so a change to a threshold changes this page with it.
 */
export function HowItWorksSteps() {
  const t = useT()
  const parts = useHowItWorksParts()
  const part = (id: HowItWorksPartId) => parts.find((p) => p.id === id)!
  const words = useProfileWords()

  return (
    <>
      <AboutPart {...part('profile')}>
        <AboutBlock
          aside={
            <AboutNote>
              {t(
                'how_it_works.profile.reason',
                'Profiles are long because research in relationship science showed that shared values are much more linked to couple satisfaction than appearance.',
              )}
            </AboutNote>
          }
        >
          <AboutText>
            {t(
              'about.how.profile_p1',
              'A profile is a bio in your own words, answers to prompts, the causes you care about, your work, your politics, religion, diet, and what you are looking for. A first version takes about twenty minutes. Every member can read your profile, so write what someone needs to know to tell whether you could fit, dealbreakers included, and keep what is sensitive for a private conversation.',
            )}
          </AboutText>
          {/* What members put in a profile, and how long it is: the average read live, and the
              sentence without its figure when the number is missing or under its floor. */}
          <AboutText>
            {words
              ? t(
                  'how_it_works.profile.shape_words',
                  'Profiles run to {words} words on average, much longer than on any social platform you have likely encountered. Members share what matters to them: what has to match, what they would like, and what they do not mind.',
                  {words},
                )
              : t(
                  'how_it_works.profile.shape',
                  'Members tend to say how much each thing matters to them: what has to match, what they would like, and what they do not mind.',
                )}
          </AboutText>
        </AboutBlock>
      </AboutPart>

      <AboutPart {...part('search')}>
        <AboutBlock
          aside={
            <AboutNote>
              {t(
                'about.how.reason_open',
                "We don't earn anything by deciding who you see and keeping you on the platform.",
              )}
            </AboutNote>
          }
        >
          <AboutText>
            {t(
              'about.how.search_p1',
              "The directory is open. You can look at the members whenever you want and in whatever order you like. We don't pick a daily handful for you. There are more than twenty filters (age, distance, relationship style, diet, religion, politics and others) and a free-text search that reads what people wrote. Type “effective altruism” or “emotionally intelligent” and you get the people whose profile mentions it.",
            )}
          </AboutText>
        </AboutBlock>
      </AboutPart>

      <AboutPart {...part('score')}>
        <AboutBlock
          aside={
            <AboutNote>
              {t(
                'about.how.score_note',
                "The score is a rough estimate. A high one makes someone worth reading but we can't promise more.",
              )}
            </AboutNote>
          }
        >
          <AboutText>
            {t(
              'about.how.score_p1',
              'For each compatibility question you give three answers: your own, the ones you would accept from someone else, and how much the question matters to you. The score compares these with the other person’s answers, then adds what your two profiles say about children, distance, age and more. One important mismatch (such as where to live) sinks the score instead of getting averaged away by small agreements (like shared hobbies).',
            )}
          </AboutText>
          {/*<ScoreExample />*/}
        </AboutBlock>
        <AboutBlock>
          <AboutText>
            {t(
              'how_it_works.score.code',
              '[How the score works](/compatibility-score) walks through the arithmetic, with the research behind it.',
              {url: SCORE_CODE_URL},
            )}
          </AboutText>
        </AboutBlock>
      </AboutPart>

      <AboutPart {...part('message')}>
        <AboutBlock>
          <AboutText>
            {t(
              'about.how.message_p1',
              'A first message is at least {count} characters and has to be about the person you are writing to. That rule answers what members report most: generic openers and comments on looks.',
              {count: MIN_FIRST_MESSAGE_CHARS},
            )}
          </AboutText>
          {/* The two conditions the API checks before it opens a conversation, each with its reason:
              the verified address (`emailVerified` in `create-private-user-message-channel.ts`) was
              voted in by members: the link opens that proposal. */}
          <AboutText>
            {t(
              'how_it_works.message.before',
              'Before you can write messages, you must verify your email address (members [voted for that](/vote/8)) and your bio needs {count} characters, so that the person you write to can know you too.',
              {count: MIN_BIO_CHARS_TO_MESSAGE},
            )}
          </AboutText>
        </AboutBlock>
        <AboutBlock
        // aside={
        //   <AboutNote>
        //     {t(
        //       'about.how.message_note',
        //       'This is the one place where your profile is sent to a language model without you starting it. The [privacy policy](/privacy) lists what is sent and what is kept.',
        //     )}
        //   </AboutNote>
        // }
        >
          <AboutText>
            {/* `how_it_works.message.rules`, since 2026-12-31: no model reads a first message
                (`OPENER_REVIEW_MODE`). The sentence it replaces ('about.how.message_p2') still said
                a language model sent generic messages back, which ended on 2026-12-29. */}
            {t(
              'how_it_works.message.rules',
              'Your first message is checked by fixed rules in our code, and no AI reads it. If it is too short, has a link, or contains insults, threats, sexually explicit words or a request for money, it comes back to you with the exact reason. If it is a copy of one you already sent, we put the account on hold until our team has reviewed it, normally within {hours} hours.',
              {hours: AUTO_BAN_REVIEW_HOURS},
            )}
          </AboutText>
        </AboutBlock>
        {/* The numbers are the constants the API enforces (`common/src/moderation/ban.ts`), as the
            notice shown to a held account reads them: the daily one went from 5 to 10, and a
            sentence with the figure typed in kept saying 5. The reason is the one the terms give. */}
        <AboutBlock>
          <AboutText>
            {t(
              'how_it_works.message.limit',
              'To catch scripted accounts, there is also a limit on how many conversations you can start back to back: {burst} within {minutes} minutes, or {day} within 24 hours. Very rarely it catches a genuine member, but nothing you wrote is lost during a hold.',
              {
                burst: MAX_NEW_CHANNELS_PER_BURST,
                minutes: BURST_WINDOW_MINUTES,
                day: MAX_NEW_CHANNELS_PER_DAY,
              },
            )}
          </AboutText>
        </AboutBlock>
        {/* The other hold a member can meet (docs/photo-verification.md §5.1): a moderator's, when
            the photos look like someone else's. Its reason is the one /terms gives. The selfie is
            a choice for everyone else, which the last sentence says so that the rule does not read
            as applying to all. The reason is about the held account only ("the person behind the
            account"), never "the person you write to": no check runs on every member. */}
        <AboutBlock>
          <AboutText>
            {t(
              'how_it_works.message.photo_check',
              'A moderator can put an account on hold when its photos look as if they show someone else. The hold lifts by itself once a live selfie matches the main photo, which shows that the person behind the account is the one in that photo. For everyone else the selfie is a choice, and a photo that matched carries a "Verified photo" mark.',
            )}
          </AboutText>
        </AboutBlock>
        {/* The other thing a profile offers beside the Message button, and the two questions members
            ask about it: does the other person see anything (no, and it does not move you in their
            results: nothing reads a signal but the check for a mutual one), and what is it for. The
            reason is Martin's, given to a member who asked (2026-12-03). */}
        <AboutBlock>
          <AboutText>
            {t(
              'how_it_works.message.signal',
              'A profile also lets you signal your interest privately: you pick what you would be open to with that person, and they are told only if they pick the same thing, at which point you both are. Until then nothing changes on their side, including where you appear in their results. It is made for someone you already know where disclosing feelings is uncomfortable. With a stranger, a message works better.',
            )}
          </AboutText>
        </AboutBlock>
      </AboutPart>

      {/* What follows the first message. "Your circle" is used in "What you control" further down
          as an audience for a field; how someone gets into it is said here, where a member meets
          it (docs/profile-visibility.md: one-directional, and nothing but the owner's approval
          grants it). */}
      <AboutPart {...part('after')}>
        <AboutBlock>
          <AboutText>
            {t(
              'how_it_works.after.p1',
              'Once a first message is delivered, the conversation is between you two. At this point, you can add that person to your circle, which lets them read the information in your profile you keep for your circle (such as the company you work for or how much you smoke). We recommend a video call early, to check that the person is who they say they are. Once you trust them, you can move to the messaging app you prefer.',
            )}
          </AboutText>
        </AboutBlock>
      </AboutPart>

      <AboutPart {...part('alert')}>
        {/* The email in the margin, beside the paragraph that describes it, as the other figures of
            these pages sit; under the paragraph on a narrower screen. It was in the text column. */}
        <AboutBlock aside={<AlertEmail />}>
          <AboutText>
            {t(
              'about.how.alert_p1',
              'Often nobody fits today as Compass is still small, and what you are looking for may be specific. Set your filters, choose “Get notified”, and the search is saved. We email you the day someone who matches it joins, so you do not have to come back and look.',
            )}
          </AboutText>
        </AboutBlock>
      </AboutPart>

      <AboutPart {...part('spaces')}>
        <AboutBlock>
          <AboutText>
            {t(
              'about.how.spaces_p1.v2',
              "A [space](/spaces) is a part of Compass reserved for people who share one way of living. We currently have a [Vegan space](/vegan), an [Impact space](/impact), and a [Covid-conscious space](/covid-conscious). Those spaces are exclusive: we verify their members to the extent that it's possible.",
            )}
          </AboutText>
          <AboutText>
            {t(
              'about.how.spaces_p2.v2',
              'Members of a space can choose to be found only by each other. You can be in several spaces, and you can leave one whenever you like. You can report people for not belonging in a space.',
            )}
          </AboutText>
        </AboutBlock>
      </AboutPart>
    </>
  )
}
