import {githubRepo} from 'common/constants'
import {AUTO_BAN_REVIEW_HOURS, MAX_NEW_CHANNELS_PER_DAY} from 'common/moderation/ban'
import {MIN_BIO_CHARS_TO_MESSAGE, MIN_FIRST_MESSAGE_CHARS} from 'common/moderation/first-message'
import {AboutBlock, AboutNote, AboutPart, AboutText} from 'web/components/about/about-layout'
import {useAboutPart} from 'web/components/about/about-parts'
import {useT} from 'web/lib/locale'

/**
 * Part 7: what happens when something goes wrong, and who answers for it. A named person, how to
 * reach him, what becomes of a report, and the legal status as it is.
 *
 * Getting your data and deleting your account had a paragraph here too. Both are described where
 * the rest of what a member controls is, on `/how-it-works#control`; what is left here is one clause
 * saying that a question about your data comes to the same address.
 *
 * What the site commits to elsewhere is stated here as it is there: the 24 hours come from the terms
 * (holds are reviewed by a person within that time), the rest from the safety guide and the privacy
 * policy. A report and a data request are answered within a business day: Martin's decision of
 * 2026-11-27, and the same promise the home page makes in its block 4, "We earn nothing while
 * you're still looking" (`home.rely.person.text`). The two pages must say the same delay; no delay was given here before.
 *
 * The number of conversations that puts an account on hold, and the hours a hold waits, are the
 * constants the API enforces: the sentence said "more than five" after the limit had gone to ten.
 * So are the length a profile needs before its member can write to anyone and the length of a first
 * message, in the paragraph on scams (Martin's text of 2026-11-28). That paragraph says "within
 * {hours} hours", as the terms do, and not "usually within".
 *
 * Its last sentence, on the selfie check (Martin's wording of 2026-12-20), is the moderator's hold
 * of docs/photo-verification.md §5.1: a person decides that photos look suspicious, nothing
 * automatic does, and /terms and /safety say so in full. One sentence here, as for the other
 * safeguards. /terms also gives a way out without a selfie (write to us), since consent to a
 * biometric check has to be free, and no page may exceed /terms.
 */
export function AboutAccountability() {
  const t = useT()
  const part = useAboutPart('wrong')
  return (
    <AboutPart {...part}>
      <AboutBlock
        aside={
          <AboutNote>
            {t(
              'about.wrong.security_note',
              'For security flaws, see the [security page](/security).',
            )}
          </AboutNote>
        }
      >
        {/* Why a scam does not pay here, in rules a reader could check, and not a claim that there
            are none: every app prints that one. Each figure is the constant the API enforces. */}
        <AboutText>
          {t(
            'about.wrong.scams.v2',
            'We believe Compass is, by design, much safer than other apps. Scams and spam only succeed when bulk messaging is easy. But before contacting their target, a scammer would need to write a long bio ({bio}+ characters). They would then need to write a long opener about the other person ({chars}+ characters). If they send similar messages to different people or contact more than {day} people in a day, they are put on hold. And most scammers use fake profile pictures, so we put accounts on hold until they pass a live selfie check.',
            {
              bio: MIN_BIO_CHARS_TO_MESSAGE,
              chars: MIN_FIRST_MESSAGE_CHARS,
              day: MAX_NEW_CHANNELS_PER_DAY,
              hours: AUTO_BAN_REVIEW_HOURS,
              github: githubRepo,
            },
          )}
        </AboutText>
        <AboutText>
          {t(
            'about.wrong.report.v2',
            'Those safeguards make life pretty hard for a bad actor. If you do notice someone breaking the [terms](/terms), you can report them, which we process within a business day. You can also contact us through [this form](/contact).',
          )}
        </AboutText>
      </AboutBlock>
    </AboutPart>
  )
}
