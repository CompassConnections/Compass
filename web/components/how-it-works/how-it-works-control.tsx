import {
  AboutBlock,
  AboutFigure,
  AboutNote,
  AboutPart,
  AboutSubheading,
  AboutText,
} from 'web/components/about/about-layout'
import {useHowItWorksPart} from 'web/components/how-it-works/how-it-works-parts'
import {AudienceOptions} from 'web/components/profile/audience-chip'
import {surface} from 'web/components/widgets/surface'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * The audience picker of the profile form, as the form draws it: the same component, with "My
 * circle" chosen, and switched off. `inert` takes it out of the tab order and away from pointers
 * and screen readers, so the caption carries what it shows.
 *
 * The real control and not a drawing of it, so it cannot fall behind the form: a fifth audience or a
 * reworded one appears here the day it ships.
 */
function AudiencePickerArtefact() {
  // Read by the caption, commented out below.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const t = useT()
  return (
    <AboutFigure
    // caption={t(
    //   'about.control.picker_caption',
    //   'The audience picker beside each field of the profile form, here set to “My circle”. Shown for reading: it changes nothing on this page.',
    // )}
    >
      <div inert className={cn(surface, 'p-2')}>
        <AudienceOptions value="connected" onPick={() => {}} />
      </div>
    </AboutFigure>
  )
}

/**
 * What a member controls, written as answers to the questions a careful person asks before
 * publishing a page about themselves. It was part 4 of the about page; it is a part of
 * `/how-it-works` now, and the about page answers "who can read my profile?" in two sentences and
 * links here (`/how-it-works#control`), as does its "If something goes wrong" for getting your data
 * and deleting your account.
 */
export function HowItWorksControl() {
  const t = useT()
  const part = useHowItWorksPart('control')
  return (
    <AboutPart {...part}>
      <AboutBlock>
        <AboutText>
          {t(
            'about.control.intro',
            'We take your safety seriously, so we give you full control over your privacy. Here are the questions to ask before you publish your profile.',
          )}
        </AboutText>
      </AboutBlock>

      <AboutSubheading>{t('about.control.read_q', 'Who can read my profile?')}</AboutSubheading>
      <AboutBlock aside={<AudiencePickerArtefact />} asideRunsOn>
        <AboutText>
          {t(
            'about.control.read_a1',
            'You choose between members only and everyone on the web. With members only, a visitor who is not signed in only sees your name.',
          )}
        </AboutText>
        <AboutText>
          {t(
            'about.control.read_a2',
            'Each field can then have an audience of its own: everyone, members, your circle, or only you. Your circle is the members you approved one by one, and you can take someone out of it anytime.',
          )}
        </AboutText>
      </AboutBlock>

      <AboutSubheading>{t('about.control.find_q', 'Who can find me?')}</AboutSubheading>
      <AboutBlock>
        <AboutText>
          {t(
            'about.control.find_a',
            'By default, any member, through the search. If you are in a space you can choose to be found only by its members, for instance if you are exclusively looking for another vegan. You can also pause your profile, which takes you out of the search while your conversations stay.',
          )}
        </AboutText>
      </AboutBlock>

      <AboutSubheading>
        {t('about.control.block_q', 'What if I do not want to hear from someone?')}
      </AboutSubheading>
      <AboutBlock>
        <AboutText>
          {t(
            'about.control.block_a',
            'Hide a profile and it stops appearing in your results. Block someone and the conversation ends, and the two of you disappear from each other. Report them and they will be banned if they violate our terms. The [safety guide](/safety) covers scams, fake profiles and meeting in person.',
          )}
        </AboutText>
      </AboutBlock>

      <AboutSubheading>
        {t('about.control.leave_q', 'Can I take my profile with me, or delete it?')}
      </AboutSubheading>
      <AboutBlock
        aside={
          <AboutNote>
            {t(
              'about.control.leave_note',
              'Messages are stored encrypted (AES-256). They are not end-to-end encrypted yet.',
            )}
          </AboutNote>
        }
      >
        <AboutText>
          {t(
            'about.control.leave_a',
            'Both. Your profile exports as a PDF, a Word document, Markdown, plain text or JSON. Settings also gives you a download of everything we hold about you. [Deleting your account](/delete-account) removes your profile. The messages you sent stay in the other person’s conversation, no longer linked to your profile.',
          )}
        </AboutText>
      </AboutBlock>
    </AboutPart>
  )
}
