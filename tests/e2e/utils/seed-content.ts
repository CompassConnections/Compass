import {createHash} from 'crypto'
import {parseJsonContentToText} from 'common/util/parse'
import {recomputeAllCompatibilityScores} from 'shared/compatibility/compute-scores'
import {encryptMessage} from 'shared/encryption'
import {createSupabaseDirectClient, SupabaseDirectClient} from 'shared/supabase/init'
import {insert} from 'shared/supabase/utils'

import {showcaseUserId} from './seed-showcase'
import {SHOWCASE_PROFILES, SHOWCASE_VIEWER, ShowcaseProfile} from './showcase-profiles'

/**
 * Seeds what the showcase personas have *done*, so a seeded database looks like a product in use
 * rather than a list of profiles: answered compatibility prompts, conversations, proposals with votes
 * and arguments, endorsements, starred profiles, events, referrals, testimonials, blog posts and a
 * saved search.
 *
 * Everything hangs off the personas in `showcase-profiles.ts`. The signed-in view is written around
 * the viewer account (`SHOWCASE_VIEWER`, Alex Morel), which is the one persona with a login: it has an
 * inbox with read and unread threads, endorsements on its profile, votes cast, and an event to go to.
 *
 * Deterministic: who answered what, and how, is derived from a hash of the slug and the question, so
 * two seeds of the same database agree and a screenshot can be reproduced.
 *
 * Idempotent per section: each one checks for its own rows and skips if they are there. To change
 * seeded content, reset the database and seed again.
 */

const ALL: ShowcaseProfile[] = [SHOWCASE_VIEWER, ...SHOWCASE_PROFILES]
const id = (slug: string) => showcaseUserId(slug)
const VIEWER = SHOWCASE_VIEWER.slug

/** A stable pseudo-random integer in [0, n) from any number of string parts. */
function pick(n: number, ...parts: (string | number)[]) {
  const hex = createHash('sha256').update(parts.join('|')).digest('hex').slice(0, 8)
  return parseInt(hex, 16) % n
}

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
/** A timestamp `days` and `hours` before the seed runs, so "3 days ago" stays true on any day. */
const ago = (days: number, hours = 0) => new Date(Date.now() - days * DAY - hours * HOUR)

/** Rich text as the editor stores it: one paragraph node per string. */
function doc(...paragraphs: string[]) {
  return {
    type: 'doc',
    content: paragraphs.map((text) => ({type: 'paragraph', content: [{type: 'text', text}]})),
  }
}

// ─── Compatibility prompts ────────────────────────────────────────────────────

type Prompt = {question: string; options: string[]; category: string; core?: boolean}

/**
 * Real questions, written to the rules in docs/compatibility-questions.md: each asks about something
 * where a mismatch is structural, and every option is something a reasonable person would pick.
 * Categories are keys of `COMPATIBILITY_CATEGORIES`. The first twelve are the core ramp, served in
 * this order, mildest first.
 */
const PROMPTS: Prompt[] = [
  {
    question: 'How do you prefer to spend a free weekend?',
    options: [
      'Out with people',
      'One plan, then home',
      'Mostly at home',
      'Outdoors, far from town',
    ],
    category: 'daily_rhythm',
    core: true,
  },
  {
    question: 'How often do you want to see close friends?',
    options: ['Several times a week', 'About weekly', 'A few times a month', 'Rarely, but deeply'],
    category: 'friendship_social',
    core: true,
  },
  {
    question: 'When you disagree with someone close to you, what do you do first?',
    options: ['Talk it through right away', 'Take time, then talk', 'Write it down', 'Let it pass'],
    category: 'relationship_style',
    core: true,
  },
  {
    question: 'How do you feel about moving to another country for a partner or a job?',
    options: [
      'I would go gladly',
      'For the right reason',
      'Only for a while',
      'I am staying where I am',
    ],
    category: 'location_mobility',
    core: true,
  },
  {
    question: 'What is work for, in your life?',
    options: ['A calling', 'A craft I enjoy', 'A means to live well', 'Something to keep small'],
    category: 'work',
    core: true,
  },
  {
    question: 'How should two people who share a life handle money?',
    options: [
      'Everything pooled',
      'Shared costs, separate rest',
      'Fully separate',
      'Depends on earnings',
    ],
    category: 'money',
    core: true,
  },
  {
    question: 'Do you want children?',
    options: ['Yes, definitely', 'Probably', 'Probably not', 'No', 'I already have them'],
    category: 'kids_family',
    core: true,
  },
  {
    question: 'How important is it that someone close to you shares your politics?',
    options: ['Essential', 'Important', 'Nice to have', 'Not at all'],
    category: 'politics',
    core: true,
  },
  {
    question: 'What place does religion or spiritual practice have in your daily life?',
    options: ['Central', 'A regular practice', 'Occasional', 'None'],
    category: 'religion',
    core: true,
  },
  {
    question: 'How much alone time do you need to feel like yourself?',
    options: ['Hours every day', 'A little every day', 'A day a week', 'Very little'],
    category: 'relationship_style',
    core: true,
  },
  {
    question: 'How do you look after your health?',
    options: ['Structured training', 'Active by habit', 'When I remember', 'It is not a priority'],
    category: 'health',
    core: true,
  },
  {
    question: 'Which matters more when the two pull apart?',
    options: ['Honesty', 'Kindness', 'It depends who is asking', 'They never truly pull apart'],
    category: 'values_worldview',
    core: true,
  },
  {
    question:
      'How do you feel about a partner having close friends of the gender they are attracted to?',
    options: [
      'Completely fine',
      'Fine, with openness',
      'It takes me a while',
      'I would rather not',
    ],
    category: 'relationship_style',
  },
  {
    question: 'What do you do with a spare hour?',
    options: ['Read', 'Make something', 'Move', 'Call someone', 'Nothing at all'],
    category: 'interests_leisure',
  },
  {
    question: 'How do you prefer to travel?',
    options: [
      'Planned to the hour',
      'A rough outline',
      'Book the first night only',
      'I would rather stay',
    ],
    category: 'interests_leisure',
  },
  {
    question: 'How much of your income do you think a person should give away?',
    options: [
      'A fixed share, every year',
      'When something moves me',
      'Time rather than money',
      'Little',
    ],
    category: 'values_worldview',
  },
]

/** A few answers come with a sentence of explanation, as real ones do. Keyed by slug, then question. */
const EXPLANATIONS: Record<string, Record<string, string>> = {
  juliensarr: {
    'Do you want children?':
      'Two, ideally. I would rather say it in the first week than find out in the third year.',
    'What is work for, in your life?':
      'I measure snow so that towns downstream know how much water they will have. I would do it unpaid, which my employer must never learn.',
  },
  mayaokonkwo: {
    'Which matters more when the two pull apart?':
      'Honesty delivered without care is usually just aggression with a clear conscience. But I would still rather know.',
  },
  marcusadeyemi: {
    'How do you look after your health?':
      'Twelve years sober changes what "health" means. Mostly it means cooking properly and walking a lot.',
  },
  davidhirsch: {
    'What place does religion or spiritual practice have in your daily life?':
      'Bach is as close as I get, and I am there most mornings.',
  },
  [VIEWER]: {
    'How do you feel about moving to another country for a partner or a job?':
      'I have done it twice. Languages are easier to carry than furniture.',
    'What do you do with a spare hour?':
      'There is always a book within reach, which is the whole problem.',
  },
}

/**
 * The answer itself, for the answers above whose sentence says what it is. Every other answer is
 * drawn from the person's slug (`pick`), and a drawn answer can contradict the sentence under it:
 * Julien's came out as "No" above "Two, ideally", on the profile the store images are shot from, and
 * his bio opens a paragraph with "I want kids". Keyed like EXPLANATIONS; the value is one of the
 * prompt's options, word for word, and the seed stops if it is not.
 */
const ANSWERS: Record<string, Record<string, string>> = {
  juliensarr: {
    'Do you want children?': 'Yes, definitely',
  },
  mayaokonkwo: {
    // "But I would still rather know." It was drawn as "They never truly pull apart".
    'Which matters more when the two pull apart?': 'Honesty',
  },
  marcusadeyemi: {
    // "Cooking properly and walking a lot." It was drawn as "It is not a priority".
    'How do you look after your health?': 'Active by habit',
  },
}

async function seedPromptsAndAnswers(pg: SupabaseDirectClient) {
  const existing = await pg.one<{count: number}>(
    `select count(*)::int as count from compatibility_prompts`,
  )
  if (existing.count > 0) {
    console.log('[content] prompts already present, skipping prompts and answers')
    return
  }

  const coreCount = PROMPTS.filter((p) => p.core).length
  const promptIds: number[] = []
  for (let i = 0; i < PROMPTS.length; i++) {
    const p = PROMPTS[i]
    const row = await insert(pg, 'compatibility_prompts', {
      creator_id: null,
      question: p.question,
      answer_type: 'compatibility_multiple_choice',
      multiple_choice_options: Object.fromEntries(p.options.map((o, n) => [o, n])),
      category: p.category,
      // Descending and non-zero for the core set, mirroring production: `get-compatibility-questions`
      // orders by this DESC, so the highest is asked first. Non-core prompts sit at 0 and are served
      // after the whole core ramp.
      importance_score: p.core ? coreCount - i : 0,
    })
    promptIds.push(row.id)
  }

  let answers = 0
  for (const person of ALL) {
    for (let i = 0; i < PROMPTS.length; i++) {
      const p = PROMPTS[i]
      // Everyone answers the core set; about two in three answer each of the others. The viewer
      // leaves the last three unanswered so "questions to answer" has something in it.
      const skip = p.core
        ? false
        : person.slug === VIEWER
          ? i >= PROMPTS.length - 3
          : pick(3, person.slug, p.question, 'skip') === 0
      if (skip) continue

      const fixed = ANSWERS[person.slug]?.[p.question]
      if (fixed !== undefined && !p.options.includes(fixed))
        throw new Error(`[content] "${fixed}" is not an option of "${p.question}"`)
      const choice =
        fixed !== undefined
          ? p.options.indexOf(fixed)
          : pick(p.options.length, person.slug, p.question)
      // Accept your own answer plus, usually, a neighbour: people are rarely as strict as their own pick.
      const accepted = new Set([choice])
      if (pick(4, person.slug, p.question, 'wide') > 0)
        accepted.add((choice + 1) % p.options.length)
      if (pick(5, person.slug, p.question, 'wider') === 0)
        accepted.add((choice + p.options.length - 1) % p.options.length)

      await insert(pg, 'compatibility_answers', {
        creator_id: id(person.slug),
        question_id: promptIds[i],
        multiple_choice: choice,
        pref_choices: [...accepted].sort((a, b) => a - b),
        // 0 to 3. Weighted toward the middle; the family and values questions run higher.
        importance: Math.min(
          3,
          pick(3, person.slug, p.question, 'imp') +
            (p.category === 'kids_family' || p.category === 'values_worldview' ? 1 : 0),
        ),
        explanation: EXPLANATIONS[person.slug]?.[p.question] ?? null,
      })
      answers++
    }
  }

  await pg.none(
    `update compatibility_prompts p
     set answer_count = (select count(*) from compatibility_answers a where a.question_id = p.id)`,
  )
  console.log(`[content] ${PROMPTS.length} prompts, ${answers} answers`)
}

// ─── Conversations ────────────────────────────────────────────────────────────

type Line = [from: string, text: string]
type Thread = {
  between: [string, string]
  /** Days ago the first message was sent; the rest follow a few hours apart. */
  startedDaysAgo: number
  lines: Line[]
  /** Leaves the viewer's side unread: the last message arrives after they last opened the thread. */
  unreadForViewer?: boolean
}

/**
 * First messages follow docs/first-messages.md: long enough to say something, and about the person
 * they are written to. The viewer's inbox has a settled thread, a live one with something unread, a
 * new arrival they have not answered, and one they started that is still waiting.
 */
const THREADS: Thread[] = [
  {
    between: ['juliensarr', VIEWER],
    startedDaysAgo: 9,
    lines: [
      [
        'juliensarr',
        'Hello Alex. Your profile says you translate technical documentation and that most of the work is deciding what the author actually meant. I write hydrology reports that have to be read by mayors, and I think I am one of the authors you are describing. We are both in Grenoble and both in the mountains half the year, so I thought I would say hello properly.',
      ],
      [
        VIEWER,
        'That made me laugh, because the worst sentence I translated last month was from a flood-risk assessment. Three nested conditionals and no subject. Where do you ski? I am mostly in Belledonne when the snow allows.',
      ],
      [
        'juliensarr',
        'Belledonne is where two of my snow stations are, so I am up there with a probe and a notebook most weeks from December. If you ever want to see how the measurements are taken, it is a long walk and a short conversation.',
      ],
      [
        VIEWER,
        'I would like that. I also noticed you wrote that you say you want a family on the first date. I am here for friendship and collaboration, so I wanted to be as plain as you are about it.',
      ],
      [
        'juliensarr',
        'Understood, and thank you for saying it straight. A friend who reads is harder to find than a date. Saturday at the Chamrousse car park, eight o’clock? I will bring a second pair of snowshoes.',
      ],
      [VIEWER, 'Saturday at eight. I will bring coffee and no nested conditionals.'],
    ],
  },
  {
    between: ['mayaokonkwo', VIEWER],
    startedDaysAgo: 3,
    unreadForViewer: true,
    lines: [
      [
        'mayaokonkwo',
        'Hi Alex. You mention working through a stack of translated Japanese fiction and losing. I am in the same fight with the Stoics, in translation, and I keep wondering how much of what I admire is Marcus Aurelius and how much is the translator. As someone who does this for a living, how far do you trust a translation of a text you cannot read in the original?',
      ],
      [
        VIEWER,
        'Less than readers do and more than translators admit. A good one is faithful to what the text does, not what it says. For the Meditations I would read two versions side by side. Where they disagree is where the Greek is doing something interesting.',
      ],
      [
        'mayaokonkwo',
        'That is a better method than mine, which was to pick the one with the nicest cover. I have Hays and Hammond on the shelf. I will try a book of each this week and report back. Do you hike when you are not climbing, or is walking beneath you?',
      ],
    ],
  },
  {
    between: ['rafaelmendes', VIEWER],
    startedDaysAgo: 1,
    unreadForViewer: true,
    lines: [
      [
        'rafaelmendes',
        'Hello Alex. I maintain an open-source library for parsing structured documents, and our documentation exists in English only, which locks out most of the people who would use it in Brazil and beyond. You translate technical documentation between French, English and Spanish. I am not asking for free work. I am asking how a small project should organise translation so that it does not rot after the first release.',
      ],
    ],
  },
  {
    between: [VIEWER, 'ellenostrom'],
    startedDaysAgo: 5,
    lines: [
      [
        VIEWER,
        'Hello Elle. Your profile says you are a nurse practitioner and a cross-country skier who is deeply unserious about most things, which is the best sentence I have read on here. I ski tour in the Alps and have never tried proper Nordic distances. How does someone start at thirty-three without embarrassing themselves in front of Swedish children?',
      ],
    ],
  },
  {
    between: ['tomasleclerc', 'joonpark'],
    startedDaysAgo: 6,
    lines: [
      [
        'tomasleclerc',
        'Hello Joon. You host a very small dinner party and you forage. I build furniture in Lyon and have been looking for a reason to make a table that seats exactly six. If you ever want one designed around how you actually serve food, I would enjoy the problem.',
      ],
      [
        'joonpark',
        'Six is exactly the number. Any more and people split into two conversations. My current table is a door on trestles, so the bar is low. What would you need to know?',
      ],
      [
        'tomasleclerc',
        'How you carry dishes in, whether people pass plates or reach, and how long they stay seated. Send me a photo of the room and I will sketch something this weekend.',
      ],
    ],
  },
  {
    between: ['priyaraman', 'aminahaddad'],
    startedDaysAgo: 4,
    lines: [
      [
        'priyaraman',
        'Hi Amina. I model rainfall for a living and you rebuild the systems that have to carry it. I have always wondered how much of my output survives contact with an engineer who has a budget and a deadline. Would you tell me, honestly, what you wish climate people handed you?',
      ],
      [
        'aminahaddad',
        'Honestly: one number I can design to, and how wrong it might be. I get beautiful maps and no figure I can put in a specification. If you can give me a hundred-year storm with error bars, I will name a pump station after you.',
      ],
    ],
  },
]

async function seedConversations(pg: SupabaseDirectClient) {
  const existing = await pg.one<{count: number}>(
    `select count(*)::int as count from private_user_message_channels`,
  )
  if (existing.count > 0) {
    console.log('[content] conversations already present, skipping')
    return
  }

  let messages = 0
  for (const thread of THREADS) {
    const started = ago(thread.startedDaysAgo)
    const channel = await pg.one<{id: number}>(
      `insert into private_user_message_channels (created_time, last_updated_time)
       values ($1, $1) returning id`,
      [started],
    )
    const [starter, other] = thread.between
    const replied = thread.lines.some(([from]) => from === other)
    // Whoever starts a conversation has joined it; the other side joins by replying.
    for (const [slug, status] of [
      [starter, 'joined'],
      [other, replied ? 'joined' : 'proposed'],
    ] as const) {
      await pg.none(
        `insert into private_user_message_channel_members (channel_id, user_id, role, status, created_time)
         values ($1, $2, $3, $4, $5)`,
        [channel.id, id(slug), slug === starter ? 'creator' : 'member', status, started],
      )
    }

    let at = started
    for (let i = 0; i < thread.lines.length; i++) {
      const [from, text] = thread.lines[i]
      // A reply comes a few hours later; the same person writing twice in a row, minutes later.
      if (i > 0) {
        const sameAuthor = thread.lines[i - 1][0] === from
        at = new Date(at.getTime() + (sameAuthor ? 0.2 : 3 + pick(9, text)) * HOUR)
      }
      const {ciphertext, iv, tag} = encryptMessage(JSON.stringify(doc(text)))
      await pg.none(
        `insert into private_user_messages (ciphertext, iv, tag, channel_id, user_id, visibility, created_time)
         values ($1, $2, $3, $4, $5, 'private', $6)`,
        [ciphertext, iv, tag, channel.id, id(from), at],
      )
      messages++
    }
    await pg.none(`update private_user_message_channels set last_updated_time = $1 where id = $2`, [
      at,
      channel.id,
    ])

    // Everyone has seen the thread up to its last message, except the viewer where it is marked
    // unread: there the last visit predates the newest message.
    for (const slug of thread.between) {
      const unread = thread.unreadForViewer && slug === VIEWER
      const lastFromOther = thread.lines[thread.lines.length - 1][0] !== slug
      if (unread && lastFromOther) {
        if (thread.lines.length > 1) {
          await pg.none(
            `insert into private_user_seen_message_channels (channel_id, user_id, created_time)
             values ($1, $2, $3)`,
            [channel.id, id(slug), new Date(at.getTime() - HOUR)],
          )
        }
        continue
      }
      await pg.none(
        `insert into private_user_seen_message_channels (channel_id, user_id, created_time)
         values ($1, $2, $3)`,
        [channel.id, id(slug), new Date(at.getTime() + HOUR)],
      )
    }
  }
  console.log(`[content] ${THREADS.length} conversations, ${messages} messages`)
}

// ─── Proposals, votes and arguments ───────────────────────────────────────────

type Stance = 'for' | 'against' | 'both' | 'question' | 'answer'
type Proposal = {
  by: string
  title: string
  description: string[]
  status: string
  daysAgo: number
  /** slug → choice (1 for, 0 neutral, -1 against). Anyone not listed has not voted. */
  ballots: Record<string, -1 | 0 | 1>
  comments: {by: string; stance: Stance; text: string; replyTo?: number}[]
}

const PROPOSALS: Proposal[] = [
  {
    by: 'rafaelmendes',
    title: 'Publish the compatibility score formula on every profile',
    description: [
      'The score decides who people see first, and today the only way to learn how it is computed is to read the source. A member who does not program has to take it on trust.',
      'I propose a "How this score was computed" link beside every score, opening the factors, their weights and which of your own answers moved it.',
    ],
    status: 'voting_open',
    daysAgo: 6,
    ballots: {
      [VIEWER]: 1,
      mayaokonkwo: 1,
      priyaraman: 1,
      joonpark: 1,
      aminahaddad: 0,
      davidhirsch: 1,
      marcusadeyemi: -1,
    },
    comments: [
      {
        by: 'mayaokonkwo',
        stance: 'for',
        text: 'A number nobody can interrogate is a ranking, not information. If the platform says it has no hidden algorithm, the breakdown is the proof.',
      },
      {
        by: 'marcusadeyemi',
        stance: 'against',
        text: 'I worry that once people can see which answers move the score they will write answers to move it. The value of the questions is that people answer them honestly.',
      },
      {
        by: 'rafaelmendes',
        stance: 'answer',
        replyTo: 1,
        text: 'A fair risk. The breakdown would only be shown for your own pairing with one person, not as a recipe. Gaming it means changing who you say you are, to everyone, to impress one profile.',
      },
      {
        by: VIEWER,
        stance: 'question',
        text: 'Would the explanation be translated? The formula in English only would recreate the same problem for half the members.',
      },
    ],
  },
  {
    by: 'ellenostrom',
    title: 'Let members pause their profile without deleting it',
    description: [
      'People go through stretches when they cannot answer messages: a new job, a bereavement, a relationship that might be starting. The only options today are to stay visible and ignore people, or to delete everything.',
      'A pause should take the profile out of search, keep conversations and answers, and be undone with one tap.',
    ],
    status: 'implemented',
    daysAgo: 40,
    ballots: {
      [VIEWER]: 1,
      juliensarr: 1,
      tomasleclerc: 1,
      sofiacosta: 1,
      davidhirsch: 1,
      priyaraman: 1,
      rafaelmendes: 1,
      mayaokonkwo: 0,
    },
    comments: [
      {
        by: 'davidhirsch',
        stance: 'for',
        text: 'After my wife died I deleted two accounts on other services because there was no way to simply stop. I would have come back to both.',
      },
      {
        by: 'sofiacosta',
        stance: 'for',
        text: 'Field seasons. I am on a boat for ten weeks a year with no signal, and I would rather be hidden than look rude.',
      },
    ],
  },
  {
    by: 'tomasleclerc',
    title: 'Show a member’s city only to people who have answered their own',
    description: [
      'Location is the most identifying thing on a profile after a photo. I am comfortable sharing mine with someone who has shared theirs, and less so with an empty account.',
      'I propose that a city is visible only to members whose own profile states one.',
    ],
    status: 'voting_open',
    daysAgo: 2,
    ballots: {
      aminahaddad: 1,
      joonpark: -1,
      [VIEWER]: 0,
      ellenostrom: -1,
      marcusadeyemi: 1,
    },
    comments: [
      {
        by: 'joonpark',
        stance: 'against',
        text: 'This is a transparent directory. The moment fields become conditional on what the reader has filled in, nobody can predict what others see on their own profile.',
      },
      {
        by: 'aminahaddad',
        stance: 'for',
        text: 'Where I live, saying which neighbourhood you are in to a stranger is not a neutral act. A reciprocal rule is the minimum I would ask.',
      },
      {
        by: 'ellenostrom',
        stance: 'both',
        text: 'The concern is right and the mechanism is wrong. Per-field visibility already lets you show a city to members only. I would rather improve that than add a second rule.',
      },
    ],
  },
  {
    by: 'priyaraman',
    title: 'Publish a yearly report on server emissions',
    description: [
      'A platform funded by its members should be able to say what it costs the atmosphere to run. The figures exist in the hosting invoices.',
      'One page a year: energy used, the region it was drawn in, and what was done about it.',
    ],
    status: 'accepted',
    daysAgo: 21,
    ballots: {
      juliensarr: 1,
      sofiacosta: 1,
      mayaokonkwo: 1,
      rafaelmendes: 1,
      [VIEWER]: 1,
      davidhirsch: 0,
    },
    comments: [
      {
        by: 'juliensarr',
        stance: 'for',
        text: 'The financial page already lists the hosting bill line by line. The emissions figure is the same invoice read differently, so this costs almost nothing to do.',
      },
    ],
  },
]

async function seedProposals(pg: SupabaseDirectClient) {
  const existing = await pg.one<{count: number}>(`select count(*)::int as count from votes`)
  if (existing.count > 0) {
    console.log('[content] proposals already present, skipping')
    return
  }
  const bySlug = new Map(ALL.map((p) => [p.slug, p]))

  let ballots = 0
  let comments = 0
  for (const proposal of PROPOSALS) {
    const created = ago(proposal.daysAgo)
    const vote = await pg.one<{id: number}>(
      `insert into votes (creator_id, title, description, is_anonymous, status, created_time)
       values ($1, $2, $3, false, $4, $5) returning id`,
      [id(proposal.by), proposal.title, doc(...proposal.description), proposal.status, created],
    )

    for (const [slug, choice] of Object.entries(proposal.ballots)) {
      await pg.none(
        `insert into vote_results (user_id, vote_id, choice, priority, created_time)
         values ($1, $2, $3, $4, $5)`,
        [
          id(slug),
          vote.id,
          choice,
          // Only a vote in favour carries a priority, as in the app: the proposal's priority is the
          // sum over everyone divided by the votes for, so a priority on an abstention pushes it past 100%.
          choice === 1 ? pick(4, slug, proposal.title) : 0,
          new Date(created.getTime() + (2 + pick(40, slug, proposal.title)) * HOUR),
        ],
      )
      ballots++
    }

    const commentIds: number[] = []
    for (let i = 0; i < proposal.comments.length; i++) {
      const c = proposal.comments[i]
      const author = bySlug.get(c.by)!
      const row = await pg.one<{id: number}>(
        `insert into vote_comments
           (vote_id, user_id, user_name, user_username, user_avatar_url, content, reply_to_comment_id, stance, created_time)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning id`,
        [
          vote.id,
          id(c.by),
          author.name,
          author.slug,
          await avatarOf(pg, c.by),
          doc(c.text),
          c.replyTo === undefined ? null : commentIds[c.replyTo],
          c.stance,
          new Date(created.getTime() + (5 + i * 7) * HOUR),
        ],
      )
      commentIds.push(row.id)
      comments++
    }
  }
  console.log(`[content] ${PROPOSALS.length} proposals, ${ballots} votes, ${comments} arguments`)
}

/** The pinned photo a persona was seeded with, so a comment carries the same face as the profile. */
async function avatarOf(pg: SupabaseDirectClient, slug: string) {
  const row = await pg.oneOrNone<{pinned_url: string | null}>(
    `select pinned_url from profiles where user_id = $1`,
    [id(slug)],
  )
  return row?.pinned_url ?? null
}

// ─── Endorsements, stars, saved search ────────────────────────────────────────

const ENDORSEMENTS: {by: string; on: string; text: string; daysAgo: number}[] = [
  {
    by: 'juliensarr',
    on: VIEWER,
    daysAgo: 2,
    text: 'Alex carried half my instruments up to a snow station and asked better questions about the method than most of my colleagues. Precise, funny, and on time at eight in the morning.',
  },
  {
    by: 'mayaokonkwo',
    on: VIEWER,
    daysAgo: 1,
    text: 'The only person who has answered a question about translation by changing how I read. Generous with what they know.',
  },
  {
    by: 'joonpark',
    on: 'tomasleclerc',
    daysAgo: 3,
    text: 'Tomás designed a table around how I actually serve food, sent three sketches in a weekend, and talked me out of the version I asked for. He was right.',
  },
  {
    by: 'aminahaddad',
    on: 'priyaraman',
    daysAgo: 2,
    text: 'Priya gave me a rainfall figure with honest error bars, which in ten years of engineering nobody had done. I meant it about the pump station.',
  },
  {
    by: VIEWER,
    on: 'juliensarr',
    daysAgo: 2,
    text: 'Says what he wants in the first message and means all of it. A good person to walk uphill with.',
  },
  {
    by: 'davidhirsch',
    on: 'marcusadeyemi',
    daysAgo: 12,
    text: 'Marcus cooked for my whole choir after a concert, thirty people, and remembered who could not eat what without writing it down.',
  },
]

/** slug → the profiles they have starred. */
const STARS: Record<string, string[]> = {
  [VIEWER]: ['juliensarr', 'mayaokonkwo', 'ellenostrom', 'tomasleclerc'],
  juliensarr: [VIEWER, 'priyaraman'],
  mayaokonkwo: [VIEWER, 'davidhirsch'],
  joonpark: ['tomasleclerc', 'sofiacosta'],
  rafaelmendes: [VIEWER],
}

async function seedEndorsementsAndStars(pg: SupabaseDirectClient) {
  const existing = await pg.one<{count: number}>(
    `select count(*)::int as count from profile_comments`,
  )
  if (existing.count > 0) {
    console.log('[content] endorsements already present, skipping endorsements and stars')
    return
  }
  const bySlug = new Map(ALL.map((p) => [p.slug, p]))

  for (const e of ENDORSEMENTS) {
    const author = bySlug.get(e.by)!
    await pg.none(
      `insert into profile_comments
         (user_id, user_name, user_username, user_avatar_url, on_user_id, content, created_time)
       values ($1, $2, $3, $4, $5, $6, $7)`,
      [
        id(e.by),
        author.name,
        author.slug,
        await avatarOf(pg, e.by),
        id(e.on),
        doc(e.text),
        ago(e.daysAgo),
      ],
    )
  }

  let stars = 0
  for (const [slug, targets] of Object.entries(STARS)) {
    for (const target of targets) {
      await pg.none(`insert into profile_stars (creator_id, target_id) values ($1, $2)`, [
        id(slug),
        id(target),
      ])
      stars++
    }
  }

  await pg.none(
    `insert into bookmarked_searches (creator_id, search_filters, search_name)
     values ($1, $2, $3)`,
    [id(VIEWER), {name: 'climbing'}, 'People who climb, near Grenoble'],
  )
  console.log(`[content] ${ENDORSEMENTS.length} endorsements, ${stars} stars, 1 saved search`)
}

// ─── Events ───────────────────────────────────────────────────────────────────

const EVENTS: {
  by: string
  title: string
  description: string
  online: boolean
  place: string
  inDays: number
  durationHours: number
  going: string[]
  maybe?: string[]
  max?: number
}[] = [
  {
    by: 'juliensarr',
    title: 'Snow station walk, Belledonne',
    description:
      'A slow walk up to one of the snow measurement stations above Chamrousse. I will show how the snowpack is sampled and what the numbers are used for downstream. Snowshoes available for four people. Bring water and something warm.',
    online: false,
    place: 'Chamrousse 1650 car park, Chamrousse, France',
    inDays: 6,
    durationHours: 5,
    going: ['juliensarr', VIEWER, 'tomasleclerc'],
    maybe: ['sofiacosta'],
    max: 8,
  },
  {
    by: 'mayaokonkwo',
    title: 'Reading the Stoics in two translations',
    description:
      'We read one book of the Meditations in two English versions and talk about where they part ways. No preparation needed beyond having read both, and nobody has to have an opinion about Stoicism.',
    online: true,
    place: 'https://meet.jit.si/compass-stoics',
    inDays: 12,
    durationHours: 1.5,
    going: ['mayaokonkwo', VIEWER, 'davidhirsch', 'rafaelmendes'],
    maybe: ['priyaraman', 'ellenostrom'],
  },
  {
    by: 'joonpark',
    title: 'Dinner for six, foraged where possible',
    description:
      'Six seats, one long table, whatever the forest and the market gave that week. I cook; you bring something to drink and one question you have been turning over.',
    online: false,
    place: 'Neukölln, Berlin, Germany',
    inDays: 19,
    durationHours: 4,
    going: ['joonpark', 'tomasleclerc', 'marcusadeyemi'],
    max: 6,
  },
]

async function seedEvents(pg: SupabaseDirectClient) {
  const existing = await pg.one<{count: number}>(`select count(*)::int as count from events`)
  if (existing.count > 0) {
    console.log('[content] events already present, skipping')
    return
  }
  for (const e of EVENTS) {
    const start = new Date(Date.now() + e.inDays * DAY)
    start.setUTCHours(e.online ? 18 : 8, 0, 0, 0)
    const event = await pg.one<{id: string}>(
      `insert into events
         (creator_id, title, description, location_type, location_address, location_url,
          event_start_time, event_end_time, is_public, max_participants, status)
       values ($1, $2, $3, $4, $5, $6, $7, $8, true, $9, 'active') returning id`,
      [
        id(e.by),
        e.title,
        e.description,
        e.online ? 'online' : 'in_person',
        e.online ? null : e.place,
        e.online ? e.place : null,
        start,
        new Date(start.getTime() + e.durationHours * HOUR),
        e.max ?? null,
      ],
    )
    for (const [slugs, status] of [
      [e.going, 'going'],
      [e.maybe ?? [], 'maybe'],
    ] as const) {
      for (const slug of slugs) {
        await pg.none(
          `insert into events_participants (event_id, user_id, status) values ($1, $2, $3)`,
          [event.id, id(slug), status],
        )
      }
    }
  }
  console.log(`[content] ${EVENTS.length} events`)
}

// ─── Referrals ────────────────────────────────────────────────────────────────

/**
 * slug → the members who signed up through their link. Drives /leaderboard and /referrals.
 *
 * Shaped to exercise the board rather than to be fair: a clear leader, a tie for second (so two rows
 * share a rank), a few with one, and people who referred nobody. The viewer is on it, tied, with a
 * two-generation tree under them (alexmorel → joonpark → tomasleclerc) so their referral sky has an
 * indirect member in it. Must stay a forest: nobody appears twice on the right, and no cycles.
 */
const REFERRALS: Record<string, string[]> = {
  mayaokonkwo: [VIEWER, 'priyaraman', 'davidhirsch', 'sofiacosta'],
  [VIEWER]: ['joonpark', 'ellenostrom'],
  juliensarr: ['rafaelmendes', 'aminahaddad'],
  priyaraman: ['marcusadeyemi'],
  joonpark: ['tomasleclerc'],
}

/**
 * Sets both columns, as signup does: `referred_by_user_id` is what the tree and the leaderboard walk,
 * `referred_by_username` is the unresolved audit trail. Only fills profiles with no referrer yet, so a
 * re-seed is a no-op and never overwrites a referral made by hand on the dev database.
 */
async function seedReferrals(pg: SupabaseDirectClient) {
  let referred = 0
  for (const [referrer, slugs] of Object.entries(REFERRALS)) {
    const result = await pg.result(
      `update profiles
       set referred_by_user_id = $1, referred_by_username = $2
       where user_id = any($3) and referred_by_user_id is null`,
      [id(referrer), referrer, slugs.map(id)],
    )
    referred += result.rowCount
  }
  console.log(`[content] ${referred} referrals`)
}

// ─── Testimonials ─────────────────────────────────────────────────────────────

const TESTIMONIALS: {by: string; headline: string; body: string; rating: number; rank?: number}[] =
  [
    {
      by: 'davidhirsch',
      headline: 'I came for company and found a choir',
      body: 'At sixty-one I did not expect to make new friends through a website. I searched for people within fifty miles who sing, wrote to four of them properly, and three now rehearse with me on Thursdays. Nobody was ranked for me. I read, I chose, I wrote.',
      rating: 5,
      rank: 1,
    },
    {
      by: 'aminahaddad',
      headline: 'The first place I could search for what I needed',
      body: 'I wanted to find people who work on water, anywhere, and who run. That is not a filter any other service offers. Here it took one search, and the person I found answered a professional question I had carried for years.',
      rating: 5,
      rank: 2,
    },
    {
      by: 'joonpark',
      headline: 'Slow, and better for it',
      body: 'Writing a first message takes me twenty minutes because it has to be about the person. I send far fewer than I would elsewhere and almost all of them are answered. My dinner table is full for the next two months.',
      rating: 4,
      rank: 3,
    },
    {
      by: 'sofiacosta',
      headline: 'Good, with one thing missing',
      body: 'I like that everything is in the open and that I can see how a score was reached. I am away at sea for weeks at a time and used to worry about looking rude, until the pause option arrived. I would still like better search by field of study.',
      rating: 4,
    },
  ]

/**
 * A parting testimonial: written in the deletion survey by someone leaving because they found who they
 * were looking for, so the wall has a hearted story to show. Seeded as `delete-me` leaves it once the
 * account is gone: `author_id` is null (the `on delete set null`), the name and handle survive as a
 * snapshot, and there is no avatar, since the photos go with the account. The API drops the handle for
 * a null author, so the card shows the name without a profile link.
 */
const PARTING_TESTIMONIAL = {
  name: 'Lena Brandt',
  username: 'lenabrandt',
  headline: 'Leaving, for the best reason',
  body: 'I searched for someone who reads philosophy and wants a quiet life in the country. We wrote long messages for a month before we met, and we have not needed the site since. Thank you for making it easy to be specific.',
  rating: 5,
}

async function seedTestimonials(pg: SupabaseDirectClient) {
  const existing = await pg.one<{count: number}>(`select count(*)::int as count from testimonials`)
  if (existing.count > 0) {
    console.log('[content] testimonials already present, skipping')
    return
  }
  const bySlug = new Map(ALL.map((p) => [p.slug, p]))
  for (let i = 0; i < TESTIMONIALS.length; i++) {
    const t = TESTIMONIALS[i]
    const author = bySlug.get(t.by)!
    await pg.none(
      `insert into testimonials
         (author_id, author_name, author_username, author_avatar_url, headline, body, rating,
          show_author, source, status, featured_rank, created_time, moderated_time)
       values ($1, $2, $3, $4, $5, $6, $7, true, 'member', 'approved', $8, $9, $9)`,
      [
        id(t.by),
        author.name,
        author.slug,
        await avatarOf(pg, t.by),
        t.headline,
        t.body,
        t.rating,
        t.rank ?? null,
        ago(30 - i * 6),
      ],
    )
  }
  const parting = PARTING_TESTIMONIAL
  await pg.none(
    `insert into testimonials
       (author_id, author_name, author_username, author_avatar_url, headline, body, rating,
        show_author, source, status, created_time, moderated_time)
     values (null, $1, $2, null, $3, $4, $5, true, 'deletion_survey', 'approved', $6, $6)`,
    [parting.name, parting.username, parting.headline, parting.body, parting.rating, ago(12)],
  )
  console.log(`[content] ${TESTIMONIALS.length + 1} testimonials`)
}

// ─── Blog ─────────────────────────────────────────────────────────────────────

/** A blog body: a line starting with `## ` becomes a heading, every other line a paragraph. */
function article(...blocks: string[]) {
  return {
    type: 'doc',
    content: blocks.map((block) =>
      block.startsWith('## ')
        ? {type: 'heading', attrs: {level: 2}, content: [{type: 'text', text: block.slice(3)}]}
        : {type: 'paragraph', content: [{type: 'text', text: block}]},
    ),
  }
}

/**
 * Posts for /blog and /admin/blog. Three published, so the list has a page to it and a newest post,
 * plus one draft and one taken down, so the admin page shows every status.
 *
 * `author_id` is null on all of them: no seeded persona is an admin, and a post by a member would be
 * wrong. A null author renders under the site name, which is what an editorial post is anyway.
 * Published posts get a `notified_time`, as though the broadcast had gone out, so nobody re-sends one
 * from the admin page against a seeded database.
 */
const BLOG_POSTS: {
  slug: string
  title: string
  excerpt: string
  status: 'draft' | 'published' | 'archived'
  /** Days before the seed; for a draft, when it was last edited. */
  daysAgo: number
  blocks: string[]
}[] = [
  {
    slug: 'why-there-is-no-swiping',
    title: 'Why there is no swiping on Compass',
    excerpt:
      'A swipe asks you to judge a person in a second, from a photo. We built the opposite: you search for what matters to you, read, and choose.',
    status: 'published',
    daysAgo: 64,
    blocks: [
      'Most apps for meeting people are built around one gesture: a face appears, and you decide in under a second whether it stays. That gesture is very good at keeping people on an app. It is not good at helping them find someone they will still be talking to in a year.',
      '## Search instead of a stack',
      'On Compass there is no stack of cards and no algorithm deciding who you see next. You search the whole membership with the filters that matter to you: values, interests, where someone lives, whether they want children, what they are looking for. The results are the same for anyone who runs the same search.',
      '## Reading takes longer, and that is the point',
      'Profiles are written to be read. A good one takes a few minutes, and by the end you know whether you have something to say to that person. That is a better basis for a first message than a photo, and it is the reason first messages here have to be about the person you are writing to.',
      'If you want to see how this works in practice, open the search page, set two or three filters you actually care about, and read the first profile that comes up all the way through.',
    ],
  },
  {
    slug: 'how-the-compatibility-score-works',
    title: 'How the compatibility score works',
    excerpt:
      'Dealbreakers first, then a weighted mix of your answers and your profiles. Every part of it is written down, and you can see how any score was reached.',
    status: 'published',
    daysAgo: 31,
    blocks: [
      'Every pair of members on Compass has a compatibility score. We would rather you understood it than trusted it, so here is what goes into it.',
      '## Dealbreakers come first',
      'Some differences are not a matter of degree. If one of you wants children and the other is certain they do not, no amount of shared taste in books makes up for it. Those fields act as a gate: a pair that fails one does not get a high score, whatever else they share.',
      '## Then the factors',
      'Past the gate, the score combines several factors: your answers to the compatibility prompts, and the parts of your profiles that bear on a long-term connection, such as distance, languages, and how you each want to live. The prompts carry the most weight, because they are where you say the most about yourself.',
      '## Nothing is hidden',
      'The full method, with every weight, is on the compatibility score page. On any profile you can see which answers you share and where you differ. A score is a starting point for reading a profile, not a replacement for it.',
    ],
  },
  {
    slug: 'writing-a-first-message-worth-answering',
    title: 'Writing a first message worth answering',
    excerpt:
      'The messages that get replies are about the person receiving them. A few things we have learned from watching which openers start conversations.',
    status: 'published',
    daysAgo: 9,
    blocks: [
      'The single best predictor of whether a first message gets an answer is whether it could only have been sent to that one person. "Hey, how are you?" could go to anyone, and it reads that way.',
      '## Start from something they wrote',
      'Pick one thing in their profile that you have a real reaction to: a book they love, a question they answered differently from you, a place they mention. Say what it made you think. A specific disagreement is often a better opener than a vague compliment.',
      '## Ask one real question',
      'One question they would enjoy answering beats three they could answer in a word. If you ask about something they care about, they will usually tell you more than you asked.',
      '## Leave the photos out of it',
      'Comments on how someone looks are the thing members report most. They also say nothing about why you, specifically, want to talk to this person. Compass checks first messages for this, and for openers pasted to many people at once.',
      'Writing like this takes longer. It also means you send fewer messages and most of them are answered, which is a better trade than it sounds.',
    ],
  },
  {
    slug: 'introducing-spaces',
    title: 'Introducing spaces',
    excerpt:
      'Some members want to meet people who share one commitment above all. Spaces are a way to find each other without leaving the rest of Compass.',
    status: 'draft',
    daysAgo: 2,
    blocks: [
      'Draft. Copy to come once the Vegan and Impact spaces are live.',
      '## What a space is',
      'A space is a part of Compass for members who share one commitment: the first two are for vegans and for people working on high-impact causes. Joining one is a choice you make on your profile, and you can leave at any time.',
    ],
  },
  {
    slug: 'what-we-changed-in-october',
    title: 'What we changed in October',
    excerpt: 'A round-up of the month: search alerts, faster profile pages, and a pause option.',
    status: 'archived',
    daysAgo: 45,
    blocks: [
      'Taken down after publication: superseded by the release notes, and kept so the slug stays claimed.',
      'This month we added search alerts, so a saved search can tell you when someone new matches it, made profile pages load faster, and added a way to pause your profile while you are away.',
    ],
  },
]

async function seedBlogPosts(pg: SupabaseDirectClient) {
  const existing = await pg.one<{count: number}>(`select count(*)::int as count from blog_posts`)
  if (existing.count > 0) {
    console.log('[content] blog posts already present, skipping')
    return
  }
  for (const post of BLOG_POSTS) {
    const content = article(...post.blocks)
    // As `create-blog-post` stores it: the flattened text is what the reading time is computed from.
    const contentText = parseJsonContentToText(content)
    const time = ago(post.daysAgo)
    const published = post.status === 'draft' ? null : time
    await pg.none(
      `insert into blog_posts
         (slug, title, excerpt, content, content_text, status, author_id, published_time,
          notified_time, created_time, updated_time)
       values ($1, $2, $3, $4, $5, $6, null, $7, $7, $8, $9)`,
      [
        post.slug,
        post.title,
        post.excerpt,
        content,
        contentText,
        post.status,
        published,
        ago(post.daysAgo + 3),
        post.status === 'archived' ? ago(post.daysAgo - 10) : time,
      ],
    )
  }
  console.log(`[content] ${BLOG_POSTS.length} blog posts`)
}

// ─── Entry point ──────────────────────────────────────────────────────────────

/**
 * Seeds all of the above. Call after `seedShowcaseUsers()`: every row refers to a persona by id.
 * A section that fails is reported and the rest still run, so one bad table does not leave the
 * database with nothing in it.
 */
export async function seedShowcaseContent() {
  const pg = createSupabaseDirectClient()
  const present = await pg.one<{count: number}>(
    `select count(*)::int as count from users where id = any($1)`,
    [ALL.map((p) => id(p.slug))],
  )
  if (present.count < ALL.length) {
    console.warn(
      `[content] only ${present.count} of ${ALL.length} personas exist; content that refers to a ` +
        `missing one will fail. The viewer (${SHOWCASE_VIEWER.slug}) needs a Firebase account: see seed-showcase.ts.`,
    )
  }

  const sections: [string, (pg: SupabaseDirectClient) => Promise<void>][] = [
    ['prompts and answers', seedPromptsAndAnswers],
    ['conversations', seedConversations],
    ['proposals', seedProposals],
    ['endorsements and stars', seedEndorsementsAndStars],
    ['events', seedEvents],
    ['referrals', seedReferrals],
    ['testimonials', seedTestimonials],
    ['blog posts', seedBlogPosts],
  ]
  for (const [name, run] of sections) {
    try {
      await run(pg)
    } catch (err) {
      console.error(`[content] ${name} failed:`, err)
    }
  }

  // Pair scores are cached; the answers above are useless to the profile grid until this has run.
  try {
    await recomputeAllCompatibilityScores()
    console.log('[content] compatibility scores recomputed')
  } catch (err) {
    console.error('[content] recomputing compatibility scores failed:', err)
  }
}
