import {type ChatMessage} from 'common/chat-message'
import {type ProfileText} from 'common/moderation/first-message'
import {type Profile} from 'common/profiles/profile'
import {type SpaceSlug} from 'common/spaces'
import {useT} from 'web/lib/locale'

/**
 * The example of block 2: Sam searches, reads Nora's profile, writes to her, and she answers
 * (docs/ui-redesign-plan.md, phase 6, "The scroll animation, frame by frame").
 *
 * Everyone in it is made up, and the page says so. Sam has no portrait and no stated gender, so more
 * visitors can read themselves into the searcher. Nora is interested and says so, and in the same
 * message raises the one point where their lives might not fit: directness, the fit conversation and
 * warmth, in a story that still ends well.
 *
 * The words are written for the page, modelled on how members write and never lifted from real
 * messages. English lives here as the fallback of each key.
 */

export type StoryVariant = 'main' | SpaceSlug

/**
 * Portraits of the made-up people. They are generated (scripts/generate-showcase-portraits.ts, the
 * `nora`, `ines` and `maud` entries) and served from `web/public/images/home/`, which the build
 * fetches (web/scripts/fetch-media.mjs). With this off the cards draw the same monogram a member
 * without a photo gets.
 */
export const STORY_PORTRAITS_READY = true
const portrait = (slug: string) => (STORY_PORTRAITS_READY ? `/images/home/${slug}-1.jpg` : null)
/**
 * Nora's three photos. As on a real profile, the first is at the top beside her name and the other
 * two run under the bio, after its last section.
 */
const NORA_PHOTOS = STORY_PORTRAITS_READY ? [1, 2, 3].map((i) => `/images/home/nora-${i}.jpg`) : []

/** Sam's first message, in English: the text the unit test holds against the first-message rules. */
export const SAM_MESSAGE_EN =
  "Hi Nora. I stopped eating animals after reading Animal Liberation and what you wrote about the summer on your uncle's dairy farm moved me. I also read that you want to leave the city within a year. I would love that too, but my work keeps me in Bristol for two more. Would that be a problem for you?"

/**
 * On the Impact page Sam answers what Nora wrote about giving, and the rest of the message is the
 * same: the question about leaving the city is the point of steps 3 and 4 and belongs to no space.
 */
export const SAM_MESSAGE_IMPACT_EN =
  'Hi Nora. I started giving a tenth two years ago, after reading The Life You Can Save, and what you wrote about your three months at the clinic in Burkina Faso moved me. I also read that you want to leave the city within a year. I would love that too, but my work keeps me in Bristol for two more. Would that be a problem for you?'

/**
 * On the Covid-conscious page Sam answers what Nora wrote about her precautions, and the rest is the
 * same. Neither says what a precaution prevents: the page makes no health claim
 * (docs/covid-conscious-space.md §6.1), and two people who take them have no need to.
 */
export const SAM_MESSAGE_COVID_EN =
  'Hi Nora. I have worn a respirator indoors since my father spent a month in hospital, and what you wrote about your two winters on a respiratory ward moved me. I also read that you want to leave the city within a year. I would love that too, but my work keeps me in Bristol for two more. Would that be a problem for you?'

export const NORA_HEADLINE_EN =
  'Nurse, trying to make the world a better place. Vegan for the animals. Looking for a life partner to navigate the hinge of history.'

/**
 * "What I'm looking for", around the one sentence that changes with the page: what she asks about
 * eating animals. One text with a slot, so the rest cannot drift between the pages.
 */
const noraLookingFor = (diet: string) =>
  `You are similarly dedicated to leaving the world a better place, whatever your cause. ${diet} I also want to leave the city within a year, for somewhere with a garden. I'm fairly sure I want children.`

export const NORA_SECTIONS_EN = {
  about:
    "I'm a nurse finishing a master's in public health as I love to care for people on the ground (including the emotional support). I'm also increasingly worried about the harm AI could soon do, so I'm open to moving into that field somehow. I read non-fiction (mostly psychology) and trail run on Sundays.",
  vegan:
    "I spent a summer on my uncle's dairy farm when I was twenty-two. I used to brush the cows and it was obvious they enjoyed it. I couldn't stand the way they were separated from their babies.",
  // Shown in place of `vegan` on the Impact page, so the passage Sam answers is the space's own.
  giving:
    'I spent three months of my training at a clinic in Burkina Faso. Most of the children on the ward had malaria, and a bed net costs less than my lunch.',
  covid:
    'I worked two winters on a respiratory ward. I still wear a respirator at work and on the train, I keep a filter running at home, and I would rather meet for a walk than in a crowded bar.',
  // What a partner would otherwise find out late, said first, as a list: the shape three of the
  // five real profiles in docs/positioning.md give theirs.
  knowFirst: [
    "I'm very busy at the moment. I work shifts, two weekends a month included, until my master's is done.",
    "I give 10% of my income and I'll probably give more in the future as I expand to other causes like AI safety research. I'm not saving for a big house.",
    'I cry at films, including bad ones. Especially bad ones!',
  ],
  lookingFor: noraLookingFor("You don't eat animals, or you are on your way."),
  // Graded, as members grade what they need, in place
  // On the Vegan page everyone is vegan, so the first condition would say nothing there.
  // Since 2026-11-28 she says so herself, in place of the condition (Martin). It was a stand-in
  // condition ("You don't smoke.") in the "What has to match" section, which is gone.
  lookingForVegan: noraLookingFor('You are vegan (thankfully, so is everyone in this space!).'),
  canDiffer:
    "I typically get along well with religious or spiritual people so that doesn't need to match. It doesn't matter to me how much you earn or if your taste in music differs (mine is terrible).",
  // A way in, as four of the five real profiles end theirs.
  ifYouWrite:
    "Tell me what you last changed your mind about, or what you would plant first in a garden. I don't like to write for weeks. Let's have a short call after a few messages :)",
}

/** The tags under her headline, as the real profile shows a member's keywords. */
export const NORA_TAGS_EN = ['Nurse', 'Vegan', 'Giving 10%', 'Runner']

const noraProfileText = (
  own: 'vegan' | 'giving' | 'covid',
  lookingFor: string = NORA_SECTIONS_EN.lookingFor,
): ProfileText => {
  const {about, knowFirst, canDiffer, ifYouWrite} = NORA_SECTIONS_EN
  return {
    name: 'Nora',
    username: 'nora',
    headline: NORA_HEADLINE_EN,
    keywords: NORA_TAGS_EN,
    bioText: [about, NORA_SECTIONS_EN[own], ...knowFirst, lookingFor, canDiffer, ifYouWrite].join(
      ' ',
    ),
  }
}

/** Nora's profile as the first-message check reads it, for the test. */
export const NORA_PROFILE_TEXT_EN: ProfileText = noraProfileText('vegan')
/** The same, as the Vegan page shows her: one condition of "What has to match" differs. */
// Now one sentence of "What I'm looking for" (`lookingForVegan`).
export const NORA_PROFILE_TEXT_VEGAN_EN: ProfileText = noraProfileText(
  'vegan',
  NORA_SECTIONS_EN.lookingForVegan,
)
/** The same, as the Impact page shows her: the giving section in place of the vegan one. */
export const NORA_PROFILE_TEXT_IMPACT_EN: ProfileText = noraProfileText('giving')
/** The same, as the Covid-conscious page shows her: why she is covid-conscious in its place. */
export const NORA_PROFILE_TEXT_COVID_EN: ProfileText = noraProfileText('covid')

const person = (
  id: string,
  name: string,
  age: number,
  city: string,
  country: string,
  headline: string,
  extra: Partial<Profile> = {},
): Profile =>
  ({
    id: Number(id.replace(/\D/g, '')) || 1,
    user_id: `story-${id}`,
    age,
    gender: 'female',
    city,
    country,
    headline,
    bio_snippet: '',
    keywords: [],
    pinned_url: portrait(id),
    visibility: 'public',
    user: {id: `story-${id}`, name, username: `story-${id}`, createdTime: 0},
    ...extra,
  }) as unknown as Profile

const textDoc = (text: string) => ({
  type: 'doc',
  content: [{type: 'paragraph', content: [{type: 'text', text}]}],
})

const message = (id: number, userId: string, text: string): ChatMessage => ({
  id,
  userId,
  channelId: 'story',
  content: textDoc(text),
  createdTime: 0,
  visibility: 'private',
  isEdited: false,
  reactions: {},
})

/**
 * A titled part of Nora's bio, as a member writes one under a heading of their own: a paragraph, or
 * a list whose items may open on a bold label. `highlight` is a passage the reader marks.
 */
export type StorySection = {
  title: string
  text?: string
  highlight?: string
  items?: {label?: string; text: string; highlight?: string}[]
  /**
   * The section the profile is scrolled to while Sam writes (step 3). One per profile. The passage
   * his message answers is marked in it or in a section after it.
   */
  anchor?: boolean
}

export const SAM_ID = 'story-sam'
export const NORA_ID = 'story-nora'

export function useStory(variant: StoryVariant) {
  const t = useT()

  const noraHeadline = t('home.story.nora.headline', NORA_HEADLINE_EN)
  // In the Impact space her card leads with her paths and carries the badge, like any card there.
  const noraSpaces =
    variant === 'impact'
      ? {spaces: [{space: 'impact' as const, paths: ['work', 'giving'] as const, verified: true}]}
      : {}
  // Set in the west of England and south Wales: three cities within the search's sixty miles of
  // each other. (They were Lyon, Grenoble and Geneva.)
  // The country is ours to write, unlike a real member's, which is shown as it was stored.
  const country = t('home.story.country', 'United Kingdom')
  const nora = person('nora', 'Nora', 31, 'Bristol', country, noraHeadline, {
    ...noraSpaces,
    photo_urls: NORA_PHOTOS,
    keywords: [
      t('home.story.nora.tag.nurse', NORA_TAGS_EN[0]),
      t('home.story.nora.tag.vegan', NORA_TAGS_EN[1]),
      t('home.story.nora.tag.giving', NORA_TAGS_EN[2]),
      t('home.story.nora.tag.runner', NORA_TAGS_EN[3]),
    ],
    // Her "Looking for" row, drawn by the real component from these fields. No genders: Sam has no
    // stated gender, and a row naming one would give Sam one.
    pref_relation_styles: ['relationship'],
    pref_age_min: 28,
    pref_age_max: 40,
  } as any)
  const cards = [
    nora,
    person(
      'ines',
      'Inès',
      29,
      'Bath',
      country,
      // The two cards Sam does not open say, like Nora's, what their owner does about the world:
      // the search is for people who act on it, and its results should read that way at a glance.
      t(
        'home.story.ines.headline',
        'Research assistant at an NGO that brings clean water to countries in sub-Saharan Africa. Vegan, and usually on a bike.',
      ),
    ),
    person(
      'maud',
      'Maud',
      34,
      'Cardiff',
      country,
      t(
        'home.story.maud.headline',
        'Animal advocacy is my job, effective altruism my community. Vegan for ten years. Looking for a partner, in no hurry.',
      ),
    ),
  ]

  const chips = [
    t('home.story.chip.relationship', 'Relationship'),
    t('home.story.chip.women', 'Women'),
    t('home.story.chip.age', '27 to 36'),
    // Miles, as an English reader's own filter shows them (the default for the English locale).
    t('home.story.chip.distance', 'Within 60 miles of Bristol'),
    // ...(variant === 'impact' ? [t('spaces.directory.verified_only', 'Verified only')] : []),
  ]

  // On the main page a keyword narrows 214 people to 9. In a space everyone already shares it, so
  // nothing is typed and the count is the space's from the start.
  const search =
    variant === 'vegan'
      ? {keyword: '', before: t('home.story.count.vegans', '9 vegans'), after: ''}
      : variant === 'impact' || variant === 'covid-conscious'
        ? {keyword: '', before: t('home.story.count.members', '12 members'), after: ''}
        : {
            keyword: t('home.story.keyword', 'vegan'),
            before: t('home.story.count.before', '214 people'),
            after: t('home.story.count.after', '9 people'),
          }

  const sections: StorySection[] = [
    {
      title: t('home.story.nora.about.title', 'About me'),
      text: t('home.story.nora.about.text', NORA_SECTIONS_EN.about),
    },
    // The one section that changes with the page: the passage Sam's message answers. An Impact
    // visitor reads her reason for giving, everyone else her reason for being vegan.
    variant === 'impact'
      ? {
          title: t('home.story.nora.giving.title', 'Why I give'),
          text: t('home.story.nora.giving.text', NORA_SECTIONS_EN.giving),
          highlight: t(
            'home.story.nora.giving.highlight',
            'I spent three months of my training at a clinic in Burkina Faso.',
          ),
        }
      : variant === 'covid-conscious'
        ? {
            title: t('home.story.nora.covid.title', "Why I'm covid-conscious"),
            text: t('home.story.nora.covid.text', NORA_SECTIONS_EN.covid),
            highlight: t(
              'home.story.nora.covid.highlight',
              'I worked two winters on a respiratory ward.',
            ),
          }
        : {
            title: t('home.story.nora.vegan.title', "Why I'm vegan"),
            text: t('home.story.nora.vegan.text', NORA_SECTIONS_EN.vegan),
            // Marked as if by the reader: the two things Sam's message will answer.
            highlight: t(
              'home.story.nora.vegan.highlight',
              "I spent a summer on my uncle's dairy farm when I was twenty-two.",
            ),
          },
    {
      title: t('home.story.nora.know.title', 'What you should know'),
      items: NORA_SECTIONS_EN.knowFirst.map((text, i) => ({
        text: t(`home.story.nora.know.item${i + 1}`, text),
      })),
    },
    {
      title: t('home.story.nora.looking.title', "What I'm looking for"),
      // On the Vegan page the sentence about eating animals says what the space already settles.
      text:
        variant === 'vegan'
          ? t('home.story.nora.looking.text_vegan', NORA_SECTIONS_EN.lookingForVegan)
          : t('home.story.nora.looking.text', NORA_SECTIONS_EN.lookingFor),
      highlight: t('home.story.nora.looking.highlight', 'leave the city within a year'),
    },
    // Three sections of their own, not three labelled lines of one: what has to match, what she
    // would prefer, what can differ. Each reads at a glance under its heading.
    {
      title: t('home.story.nora.differ.title', 'What can differ'),
      text: t('home.story.nora.differ.text', NORA_SECTIONS_EN.canDiffer),
    },
    {
      title: t('home.story.nora.write.title', 'If you write'),
      text: t('home.story.nora.write.text', NORA_SECTIONS_EN.ifYouWrite),
    },
  ]

  const samMessage =
    variant === 'impact'
      ? t('home.story.sam.message_impact', SAM_MESSAGE_IMPACT_EN)
      : variant === 'covid-conscious'
        ? t('home.story.sam.message_covid', SAM_MESSAGE_COVID_EN)
        : t('home.story.sam.message', SAM_MESSAGE_EN)
  const conversation = [
    message(1, SAM_ID, samMessage),
    message(
      2,
      NORA_ID,
      t(
        'home.story.nora.reply',
        "Thank you for taking the time to read my profile. Two years is longer than I had in mind, but I can do it for the right person. And I really like that you asked straight away. I'm also fairly sure I want children, and your profile says you are unsure. I don't need an answer today, but is the question open for you? If it is, I'd like to talk properly!",
      ),
    ),
    message(
      3,
      SAM_ID,
      t('home.story.sam.reply', "It is open, and I'd love to talk it through! Thursday at 8?"),
    ),
    // The link is visibly a placeholder, so it can never be someone's real room. Plain text.
    message(
      4,
      NORA_ID,
      t('home.story.nora.link', 'Thursday works! Here is the link: meet.google.com/xxx-xxxx-xxx'),
    ),
  ]

  return {
    variant,
    nora,
    cards,
    chips,
    search,
    searchPlaceholder: t('home.story.search_placeholder', 'Search profiles'),
    fit: t('home.story.fit', '84% fit for you'),
    sections,
    samMessage,
    conversation,
    composerPlaceholder: t('home.story.composer_label', 'Your message to Nora'),
  }
}

export type Story = ReturnType<typeof useStory>
