import {type ImpactPath} from 'common/spaces'

import {type ShowcaseProfile} from './showcase-profiles'

/**
 * The hand-authored members of the two spaces (docs/spaces.md), for the dev and test seed.
 *
 * `SHOWCASE_PROFILES` has one vegan, Julien, and its personas are tuned for the stories the marketing
 * captures tell: nobody there can be made vegan without breaking one. A space landing page needs at
 * least four members to show its row of faces, so the Vegan space gets people of its own here,
 * written the same way: real prose, a profile that says something only that person would say.
 *
 * None of them is a man, vegan, atheist and 24 to 40 near Grenoble: that is Julien alone, on purpose
 * (see the note above his entry).
 *
 * The first four have portraits specified in `scripts/generate-showcase-portraits.ts` under the same
 * slugs, not generated yet. Until they are, each shows the default avatar, as any persona without
 * files does. The last three are the people of the home page's animation, in its portraits.
 */
export const VEGAN_PERSONAS: ShowcaseProfile[] = [
  {
    slug: 'hannekevos',
    name: 'Hanneke Vos',
    email: 'hanneke.vos@compass.showcase',
    age: 34,
    gender: 'female',
    orientation: ['straight'],
    headline:
      'Large-animal vet who changed sides. Looking for someone who can sit with a hard fact.',
    bio: [
      'I trained as a vet for farm animals and practised for six years. I was good at it, which is the uncomfortable part. One winter I signed off a transport I knew was wrong, went home, and did not go back. I work at a sanctuary near Utrecht now, mostly on the animals nobody else will treat.',
      'I am not angry at farmers. I know too many of them, and most are doing what their fathers did with a bank on their neck. I am angry at how easy we made it not to look.',
      'I want a partner, and I would like to stop explaining my job on a first date. I cycle everywhere, I read slowly, and I cook the same six dishes very well.',
    ],
    keywords: ['animal sanctuary', 'veterinary medicine', 'cycling', 'slow reading'],
    city: 'Utrecht',
    region_code: 'UT',
    country: 'Netherlands',
    city_latitude: 52.0907,
    city_longitude: 5.1214,
    born_in_location: 'Netherlands',
    occupation_title: 'Sanctuary Veterinarian',
    company: null,
    university: 'Utrecht University',
    education_level: 'masters',
    languages: ['dutch', 'english', 'german'],
    ethnicity: ['caucasian'],
    height_in_inches: 68,
    religion: ['agnostic'],
    political_beliefs: ['green'],
    diet: ['vegan'],
    mbti: 'istj',
    big5: {
      openness: 64,
      conscientiousness: 88,
      extraversion: 38,
      agreeableness: 71,
      neuroticism: 42,
    },
    relationship_status: ['single'],
    pref_relation_styles: ['relationship'],
    pref_romantic_styles: ['mono'],
    pref_gender: ['male'],
    pref_age_min: 30,
    pref_age_max: 44,
    has_kids: 0,
    wants_kids_strength: 1,
    is_smoker: false,
    drinks_per_month: 2,
    interests: ['Cycling', 'Animal behaviour', 'Bread baking'],
    causes: ['Animal welfare', 'Farm transition'],
    work: ['Veterinary medicine', 'Non-profit'],
    links: {},
    photoCount: 1,
  },
  {
    slug: 'leilanazari',
    name: 'Leila Nazari',
    email: 'leila.nazari@compass.showcase',
    age: 28,
    gender: 'female',
    orientation: ['bisexual'],
    headline: 'Food-systems researcher. I count what a hectare can feed, then I argue about it.',
    bio: [
      'My thesis is on what happens to land when a region stops raising cattle on it. The honest answer is "it depends, and here are the forty things it depends on", which is why I am bad at slogans and worse at parties.',
      'I went vegan at nineteen for the animals and stayed for the arithmetic. I give a tenth of my stipend to corporate welfare campaigns, because the evidence there is better than for anything else I could do with it.',
      'Friends first, and if it turns into more I will say so plainly. I climb indoors, I am learning the oud badly, and I will read your profile twice before I write.',
    ],
    keywords: ['food systems', 'effective giving', 'climbing', 'oud'],
    city: 'Edinburgh',
    region_code: 'SCT',
    country: 'United Kingdom',
    city_latitude: 55.9533,
    city_longitude: -3.1883,
    born_in_location: 'Iran',
    occupation_title: 'PhD Researcher',
    company: null,
    university: 'University of Edinburgh',
    education_level: 'masters',
    languages: ['english', 'persian', 'french'],
    ethnicity: ['middle_eastern'],
    height_in_inches: 64,
    religion: ['atheist'],
    political_beliefs: ['progressive'],
    diet: ['vegan'],
    mbti: 'intp',
    big5: {
      openness: 90,
      conscientiousness: 66,
      extraversion: 41,
      agreeableness: 68,
      neuroticism: 47,
    },
    relationship_status: ['single'],
    pref_relation_styles: ['friendship', 'relationship'],
    pref_romantic_styles: ['mono'],
    pref_gender: ['female', 'male', 'non-binary'],
    pref_age_min: 25,
    pref_age_max: 38,
    has_kids: 0,
    wants_kids_strength: 2,
    is_smoker: false,
    drinks_per_month: 4,
    interests: ['Climbing', 'Statistics', 'Persian music'],
    causes: ['Animal welfare', 'Effective altruism', 'Food security'],
    work: ['Research', 'Academia'],
    links: {},
    photoCount: 1,
  },
  {
    slug: 'beatrizlima',
    name: 'Beatriz Lima',
    email: 'beatriz.lima@compass.showcase',
    age: 41,
    gender: 'female',
    orientation: ['straight'],
    headline: 'Cook with a twelve-seat restaurant and one rule. Divorced, cheerful about it.',
    bio: [
      'I cooked meat for fifteen years in other people’s kitchens. Then my daughter, who was nine, asked me a question about a lamb that I could not answer without lying. I opened my own place two years later. Twelve seats, no menu, nothing from an animal.',
      'I am vegan the quiet way. I do not put it on the door, and half my regulars have not noticed. I would rather someone eats well and wonders afterwards.',
      'I have a teenager, a dog and Mondays off. I am looking for a man who has his own life and wants company in it, and for friends who will eat late.',
    ],
    keywords: ['restaurant kitchen', 'fermentation', 'single mother', 'late dinners'],
    city: 'Porto',
    region_code: '13',
    country: 'Portugal',
    city_latitude: 41.1579,
    city_longitude: -8.6291,
    born_in_location: 'Brazil',
    occupation_title: 'Chef and Owner',
    company: 'Doze',
    university: null,
    education_level: 'high-school',
    languages: ['portuguese', 'english', 'spanish'],
    ethnicity: ['hispanic'],
    height_in_inches: 63,
    religion: ['spiritual'],
    political_beliefs: ['moderate'],
    diet: ['vegan'],
    mbti: 'esfp',
    big5: {
      openness: 77,
      conscientiousness: 72,
      extraversion: 74,
      agreeableness: 66,
      neuroticism: 35,
    },
    relationship_status: ['single'],
    pref_relation_styles: ['relationship', 'friendship'],
    pref_romantic_styles: ['mono'],
    pref_gender: ['male'],
    pref_age_min: 36,
    pref_age_max: 52,
    has_kids: 1,
    wants_kids_strength: 0,
    is_smoker: false,
    drinks_per_month: 8,
    interests: ['Fermentation', 'Markets', 'Fado'],
    causes: ['Animal welfare', 'Local food'],
    work: ['Hospitality', 'Small business'],
    links: {},
    photoCount: 1,
  },
  {
    slug: 'noorjansen',
    name: 'Noor Jansen',
    email: 'noor.jansen@compass.showcase',
    age: 30,
    gender: 'non-binary',
    orientation: ['queer'],
    headline:
      'Campaigner for cage-free laws. Tired, funny, not looking to convert anyone at dinner.',
    bio: [
      'I work for an animal advocacy group in Brussels, on the dull end of it: reading draft regulations, counting votes, writing the briefing an assistant will skim in a lift. It is slower than a protest and it has moved more hens.',
      'Doing this as a job means I need the rest of my life to be about something else. I draw comics nobody has seen, I swim in cold water, and I am good at being quiet with someone.',
      'I would like to meet people who already live this way, so that we can talk about anything but. A partner if it happens, friends in any case.',
    ],
    keywords: ['animal advocacy', 'EU policy', 'comics', 'cold water swimming'],
    city: 'Brussels',
    region_code: 'BRU',
    country: 'Belgium',
    city_latitude: 50.8503,
    city_longitude: 4.3517,
    born_in_location: 'Netherlands',
    occupation_title: 'Policy Campaigner',
    company: null,
    university: 'KU Leuven',
    education_level: 'masters',
    languages: ['dutch', 'french', 'english'],
    ethnicity: ['caucasian'],
    height_in_inches: 67,
    religion: ['atheist'],
    political_beliefs: ['green'],
    diet: ['vegan'],
    mbti: 'infp',
    big5: {
      openness: 85,
      conscientiousness: 61,
      extraversion: 35,
      agreeableness: 80,
      neuroticism: 52,
    },
    relationship_status: ['single'],
    pref_relation_styles: ['friendship', 'relationship'],
    pref_romantic_styles: ['mono'],
    pref_gender: ['female', 'male', 'non-binary'],
    pref_age_min: 26,
    pref_age_max: 40,
    has_kids: 0,
    wants_kids_strength: 0,
    is_smoker: false,
    drinks_per_month: 3,
    interests: ['Comics', 'Open water swimming', 'European politics'],
    causes: ['Animal welfare', 'Effective altruism'],
    work: ['Advocacy', 'Non-profit', 'Policy'],
    links: {},
    photoCount: 1,
  },
  // The three women of the home page's animation (web/components/home/how-it-goes-story.ts), as members,
  // so the Vegan space has faces under it on the home page. They wear the animation's portraits and
  // say what the animation has them say: the headline on each card, and Nora's whole profile, which
  // Sam's message answers. Keep the two in step; a face must not carry two biographies. The search
  // in the animation is for "vegan", so all three being vegan is the story's own premise.
  {
    slug: 'noragirard',
    name: 'Nora Girard',
    email: 'nora.girard@compass.showcase',
    age: 31,
    gender: 'female',
    orientation: ['straight'],
    headline:
      'Nurse, giving a tenth of what I earn. Vegan since a summer on a dairy farm. Looking for an honest life partner.',
    bio: [
      "I'm a nurse, finishing a degree in public health in the evenings, because I want to work on what keeps people out of hospital in the first place. I give a tenth of what I earn to AI safety research, as I'm worried AI may create real harm. I read non-fiction, mostly psychology, because I want to get better at being close to people. I run in the hills on Sundays.",
      "I spent a summer on my uncle's dairy farm when I was twenty-two. I liked him, and I liked the cows, and by August I could not put the two together any more.",
      "One person, for the long run, who is as set on doing some good with their life as I am. It does not have to be the same cause. I want to leave the city within a year, for somewhere with a garden. I'm fairly sure I want children.",
      'Someone who ignores discomfort until it gets unbearable.',
    ],
    keywords: ['nursing', 'public health', 'effective giving', 'trail running'],
    city: 'Lyon',
    region_code: 'ARA',
    country: 'France',
    city_latitude: 45.764,
    city_longitude: 4.8357,
    born_in_location: 'France',
    occupation_title: 'Nurse',
    company: null,
    university: 'Université Claude Bernard Lyon 1',
    education_level: 'bachelors',
    languages: ['french', 'english'],
    ethnicity: ['caucasian'],
    height_in_inches: 66,
    religion: ['agnostic'],
    political_beliefs: ['progressive'],
    diet: ['vegan'],
    mbti: 'isfj',
    big5: {
      openness: 72,
      conscientiousness: 84,
      extraversion: 44,
      agreeableness: 79,
      neuroticism: 38,
    },
    relationship_status: ['single'],
    pref_relation_styles: ['relationship'],
    pref_romantic_styles: ['mono'],
    pref_gender: ['male'],
    pref_age_min: 28,
    pref_age_max: 38,
    has_kids: 0,
    wants_kids_strength: 3,
    is_smoker: false,
    drinks_per_month: 2,
    interests: ['Trail running', 'Psychology', 'Gardening'],
    causes: ['Animal welfare', 'AI safety', 'Global health'],
    work: ['Healthcare', 'Public health'],
    links: {},
    photoCount: 3,
    photoDir: 'home',
    photoSlug: 'nora',
  },
  {
    slug: 'inesferrand',
    name: 'Inès Ferrand',
    email: 'ines.ferrand@compass.showcase',
    age: 29,
    gender: 'female',
    orientation: ['bisexual'],
    headline:
      'Maths teacher, hospice volunteer. Left the church at nineteen and kept the questions.',
    bio: [
      'I teach maths to fifteen-year-olds in a lycée in Grenoble, and on Thursday evenings I sit with people at the hospice who have nobody else coming. The two are less different than they sound: in both, most of the job is staying in the room when it gets hard.',
      'I grew up Catholic and left at nineteen. I kept the questions, and some of the habits: I still think you owe something to people you will never meet, and I still fast, though now it is from animal products, every day, since I was twenty-three.',
      'I would like someone to talk with late about things that do not resolve. A friend first, and maybe more. I hike most weekends and I am bad at chess but I keep playing.',
    ],
    keywords: ['teaching', 'hospice volunteering', 'hiking', 'philosophy of religion'],
    city: 'Grenoble',
    region_code: 'ARA',
    country: 'France',
    city_latitude: 45.1885,
    city_longitude: 5.7245,
    born_in_location: 'France',
    occupation_title: 'Maths Teacher',
    company: null,
    university: 'Université Grenoble Alpes',
    education_level: 'masters',
    languages: ['french', 'english', 'italian'],
    ethnicity: ['caucasian'],
    height_in_inches: 64,
    religion: ['atheist'],
    political_beliefs: ['socialist'],
    diet: ['vegan'],
    mbti: 'infj',
    big5: {
      openness: 86,
      conscientiousness: 74,
      extraversion: 39,
      agreeableness: 77,
      neuroticism: 45,
    },
    relationship_status: ['single'],
    pref_relation_styles: ['friendship', 'relationship'],
    pref_romantic_styles: ['mono'],
    pref_gender: ['female', 'male'],
    pref_age_min: 26,
    pref_age_max: 36,
    has_kids: 0,
    wants_kids_strength: 2,
    is_smoker: false,
    drinks_per_month: 3,
    interests: ['Hiking', 'Chess', 'Philosophy'],
    causes: ['Animal welfare', 'End-of-life care', 'Education'],
    work: ['Education'],
    links: {},
    photoCount: 1,
    photoDir: 'home',
    photoSlug: 'ines',
  },
  {
    slug: 'maudkeller',
    name: 'Maud Keller',
    email: 'maud.keller@compass.showcase',
    age: 34,
    gender: 'female',
    orientation: ['lesbian'],
    headline: 'Left finance for a seed library. No regrets so far.',
    bio: [
      'For eight years I priced commodity futures in Geneva, wheat and soy mostly, without once seeing a field. Now I run a seed library: we keep about four hundred local varieties alive by lending them to gardeners, who bring back seeds at the end of the season. I earn a third of what I did and I sleep.',
      'I went vegan the same year I left the bank, for the same reason: I had been looking at numbers that were animals and harvests and people, and I wanted to look at the things instead.',
      'I am looking for a woman who likes long walks with no destination and a kitchen that is always half full of jars. Directness welcome. I would rather hear it now than in a year.',
    ],
    keywords: ['seed saving', 'gardening', 'fermentation', 'long walks'],
    city: 'Geneva',
    region_code: 'GE',
    country: 'Switzerland',
    city_latitude: 46.2044,
    city_longitude: 6.1432,
    born_in_location: 'Switzerland',
    occupation_title: 'Seed Library Coordinator',
    company: null,
    university: 'University of Geneva',
    education_level: 'masters',
    languages: ['french', 'german', 'english'],
    ethnicity: ['caucasian'],
    height_in_inches: 67,
    religion: ['agnostic'],
    political_beliefs: ['green'],
    diet: ['vegan'],
    mbti: 'intj',
    big5: {
      openness: 80,
      conscientiousness: 79,
      extraversion: 36,
      agreeableness: 62,
      neuroticism: 33,
    },
    relationship_status: ['single'],
    pref_relation_styles: ['relationship'],
    pref_romantic_styles: ['mono'],
    pref_gender: ['female'],
    pref_age_min: 28,
    pref_age_max: 42,
    has_kids: 0,
    wants_kids_strength: 1,
    is_smoker: false,
    drinks_per_month: 4,
    interests: ['Gardening', 'Fermentation', 'Walking'],
    causes: ['Animal welfare', 'Biodiversity', 'Food security'],
    work: ['Non-profit', 'Agriculture'],
    links: {},
    photoCount: 1,
    photoDir: 'home',
    photoSlug: 'maud',
  },
]

type VeganFields = {
  vegan_since: number
  vegan_reasons: string[]
  diet_details: string
  vegan_activism: string
  vegan_scope: string[]
}

/** What each vegan answers on the "Your veganism" screen. Years are relative, so they do not age. */
const YEAR = new Date().getFullYear()
export const VEGAN_FIELDS: Record<string, VeganFields> = {
  juliensarr: {
    vegan_since: YEAR - 6,
    vegan_reasons: ['animals', 'environment'],
    diet_details: 'I stopped being able to justify the alternative, and the cooking got better.',
    vegan_activism: 'quiet',
    vegan_scope: ['food', 'clothing'],
  },
  hannekevos: {
    vegan_since: YEAR - 4,
    vegan_reasons: ['animals'],
    diet_details:
      'I signed off a transport I knew was wrong. I had treated those animals for six years.',
    vegan_activism: 'community',
    vegan_scope: ['food', 'clothing', 'cosmetics', 'entertainment'],
  },
  leilanazari: {
    vegan_since: YEAR - 9,
    vegan_reasons: ['animals', 'environment'],
    diet_details: 'For the animals at nineteen. I stayed for the arithmetic.',
    vegan_activism: 'community',
    vegan_scope: ['food', 'clothing', 'cosmetics'],
  },
  beatrizlima: {
    vegan_since: YEAR - 5,
    vegan_reasons: ['animals', 'health'],
    diet_details: 'My daughter asked me a question about a lamb that I could not answer honestly.',
    vegan_activism: 'quiet',
    vegan_scope: ['food'],
  },
  noragirard: {
    vegan_since: YEAR - 9,
    vegan_reasons: ['animals'],
    diet_details: "A summer on my uncle's dairy farm. I liked him, and I liked the cows.",
    vegan_activism: 'quiet',
    vegan_scope: ['food', 'clothing', 'cosmetics'],
  },
  inesferrand: {
    vegan_since: YEAR - 6,
    vegan_reasons: ['animals', 'religion_culture'],
    diet_details: 'I used to fast for Lent. Now I just do not eat animals, every day of the year.',
    vegan_activism: 'quiet',
    vegan_scope: ['food', 'clothing'],
  },
  maudkeller: {
    vegan_since: YEAR - 4,
    vegan_reasons: ['animals', 'environment'],
    diet_details:
      'The year I left the bank. I wanted to look at the things instead of the numbers.',
    vegan_activism: 'community',
    vegan_scope: ['food', 'clothing', 'cosmetics'],
  },
  noorjansen: {
    vegan_since: YEAR - 11,
    vegan_reasons: ['animals'],
    diet_details: 'It is my job now, so at home I would rather talk about anything else.',
    vegan_activism: 'advocate',
    vegan_scope: ['food', 'clothing', 'cosmetics', 'entertainment'],
  },
}

type ImpactMember = {
  paths: ImpactPath[]
  /** Paths a moderator confirmed: the member carries the Verified badge. */
  verified?: ImpactPath[]
  impact_since: number
  impact_details: string
  impact_giving?: string
}

/**
 * The personas whose profile plainly shows a path of docs/spaces.md §5.1, as Martin would add them
 * by hand, with the paths he would tick. Most are showcase personas, so the Impact page has portraits
 * for its hero, its row and its closing quote.
 */
export const IMPACT_MEMBERS: Record<string, ImpactMember> = {
  aminahaddad: {
    paths: ['work', 'giving'],
    verified: ['work'],
    impact_since: YEAR - 8,
    impact_details:
      'I rebuild water networks. After the port explosion I stopped taking the commercial contracts, and I have not missed them.',
    impact_giving: '5_to_10',
  },
  juliensarr: {
    paths: ['work', 'giving'],
    verified: ['giving'],
    impact_since: YEAR - 5,
    impact_details:
      'I took the pledge the year I got a salary. Ten percent, mostly to climate and animal welfare work that publishes its numbers.',
    impact_giving: 'over_10',
  },
  ellenostrom: {
    paths: ['work'],
    impact_since: YEAR - 12,
    impact_details:
      'I chose the clinic four hours north because nobody else applied. The pay is worse and the work matters more.',
  },
  priyaraman: {
    paths: ['work'],
    verified: ['work'],
    impact_since: YEAR - 10,
    impact_details:
      'I model monsoon failure for the districts that will be hit first. I turned down the insurance job twice.',
  },
  sofiacosta: {
    paths: ['preparing', 'time'],
    impact_since: YEAR - 3,
    impact_details:
      'I am finishing a doctorate chosen for where it leads, and I run the volunteer dive surveys on weekends until it does.',
  },
  davidhirsch: {
    paths: ['time', 'giving'],
    impact_since: YEAR - 7,
    impact_details:
      'Since I retired I see patients two days a week at a free clinic, and I give away what I do not need.',
    impact_giving: 'over_10',
  },
  leilanazari: {
    paths: ['giving', 'preparing'],
    impact_since: YEAR - 4,
    impact_details:
      'A tenth of a stipend is not much, but the habit is the point. The thesis is the rest of the plan.',
    impact_giving: 'over_10',
  },
  noorjansen: {
    paths: ['work'],
    verified: ['work'],
    impact_since: YEAR - 6,
    impact_details:
      'I left a consultancy to read draft regulations for an advocacy group. It is slower than a protest and it has moved more hens.',
  },
}

/**
 * Personas who chose "only my spaces": found and written to only by members of a space they are in.
 * Open their profile as the viewer (who is in the Impact space and not the Vegan one) to see the
 * line that takes the message button's place.
 */
export const SPACE_ONLY = ['hannekevos', 'beatrizlima']

/**
 * Personas who agreed to be shown on the home page and the space pages, with a live spotlight. Only
 * personas with portraits: a spotlight is a face on the front page, and the first four vegan
 * personas above have none yet. Add them here once their portraits are generated. Nora, Inès and
 * Maud wear the animation's portraits, which with Julien gives the Vegan space the four faces its
 * landing page needs for its row and the three the home page needs under it.
 */
export const SPOTLIGHTED = [
  'juliensarr',
  'aminahaddad',
  'priyaraman',
  'ellenostrom',
  'sofiacosta',
  'davidhirsch',
  'mayaokonkwo',
  'tomasleclerc',
  // Last, so the members already featured keep their rank.
  'noragirard',
  'inesferrand',
  'maudkeller',
]
