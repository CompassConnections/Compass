import {createHash} from 'crypto'
import {recomputeAllCompatibilityScores} from 'shared/compatibility/compute-scores'
import {encryptMessage} from 'shared/encryption'
import {createSupabaseDirectClient, type SupabaseDirectClient} from 'shared/supabase/init'
import {insert} from 'shared/supabase/utils'

import {seedShowcaseProfile, showcaseUserId} from './seed-showcase'
import {SHOWCASE_PROFILES, SHOWCASE_VIEWER, type ShowcaseProfile} from './showcase-profiles'
import {
  IMPACT_MEMBERS,
  SPACE_ONLY,
  SPOTLIGHTED,
  VEGAN_FIELDS,
  VEGAN_PERSONAS,
} from './space-personas'

/**
 * Seeds what the home page, the space pages and the about page read, so that a dev database shows
 * them as production does (docs/ui-redesign-plan.md, phase 6; docs/spaces.md).
 *
 * Those pages hide whatever is below its floor: a share built on fewer than 50 answers, a member
 * count under 30, a reply rate over fewer than 20 conversations, a row of fewer than four faces. With
 * the twelve showcase personas alone every one of those is hidden, and the pages come out as a hero
 * and a few headings. This adds, in order:
 *
 *  1. the vegan personas of `space-personas.ts`, seeded like any showcase persona;
 *  2. a background membership: people with the facts a profile form asks for and nothing written.
 *     They count in every statistic, as thin profiles do in production, and stay out of the profile
 *     grid for the reason thin profiles do there (no bio and no headline);
 *  3. recent activity for some of them, for "here in the last month";
 *  4. the two spaces: every vegan in the Vegan space, the Impact members with their paths, some of
 *     each findable only inside their space, some verified, and one verification request waiting;
 *  5. spotlight consent and a live spotlight for the personas listed in `SPOTLIGHTED`;
 *  6. first messages between background members, most of them answered, for the reply rate;
 *  7. the founder's account, which the about page links to.
 *
 * Call after `seedShowcaseUsers()` and `seedShowcaseContent()`. Every section checks for its own
 * rows first, so seeding again changes nothing.
 */

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
const ago = (days: number, hours = 0) => new Date(Date.now() - days * DAY - hours * HOUR)

/**
 * A repeatable "random" number below `n` from some text: the same database comes out of every run,
 * which is what lets a capture or a test rely on it.
 */
function pick(n: number, ...parts: (string | number)[]) {
  const hash = createHash('sha256').update(parts.join('|')).digest()
  return hash.readUInt32BE(0) % n
}

/** One of `values` by weight: `[['vegan', 3], ['omnivore', 5]]`. */
function weighted<T>(values: [T, number][], ...parts: (string | number)[]): T {
  const total = values.reduce((sum, [, weight]) => sum + weight, 0)
  let at = pick(total, ...parts)
  for (const [value, weight] of values) {
    if (at < weight) return value
    at -= weight
  }
  return values[0][0]
}

// ─── Background members ───────────────────────────────────────────────────────

/** How many. Above the 100 the home page asks for before it states the member count in block 4. */
const BACKGROUND_COUNT = 180

const FIRST_NAMES = [
  'Anna',
  'Jonas',
  'Mei',
  'Karim',
  'Lucía',
  'Tobias',
  'Ingrid',
  'Rahul',
  'Chloé',
  'Mateo',
  'Aiko',
  'Samuel',
  'Nadia',
  'Felix',
  'Zofia',
  'Omar',
  'Clara',
  'Diego',
  'Freya',
  'Kwame',
  'Elena',
  'Lars',
  'Yara',
  'Pedro',
  'Sana',
  'Hugo',
  'Marta',
  'Arjun',
  'Iris',
  'Emil',
  'Layla',
  'Nico',
  'Astrid',
  'Tariq',
  'Camille',
  'Viktor',
  'Rosa',
  'Kenji',
  'Ada',
  'Bruno',
]
const LAST_INITIALS = 'ABCDEFGHJKLMNPRSTVW'

/** Where they live, weighted roughly as a small European-leaning membership spread thin is. */
const COUNTRIES: [string, number][] = [
  ['United States', 30],
  ['United Kingdom', 22],
  ['Germany', 20],
  ['France', 18],
  ['Netherlands', 12],
  ['Belgium', 10],
  ['Canada', 9],
  ['Spain', 7],
  ['Sweden', 6],
  ['Switzerland', 6],
  ['Australia', 5],
  ['India', 5],
  ['Portugal', 4],
  ['Italy', 4],
  ['Austria', 3],
  ['Denmark', 3],
  ['Ireland', 3],
  ['Brazil', 3],
  ['Poland', 2],
  ['Norway', 2],
  ['Finland', 2],
  ['Czechia', 2],
  ['Mexico', 1],
  ['Japan', 1],
  ['New Zealand', 1],
  ['South Africa', 1],
]

type Background = {
  id: string
  name: string
  username: string
  email: string
  createdTime: Date
  profile: Record<string, unknown>
  diet: string
  isSpaceOnly: boolean
}

const backgroundId = (i: number) =>
  'community' + createHash('sha256').update(`member-${i}`).digest('hex').slice(0, 19)

function backgroundMember(i: number): Background {
  const first = FIRST_NAMES[pick(FIRST_NAMES.length, 'first', i)]
  const initial = LAST_INITIALS[pick(LAST_INITIALS.length, 'last', i)]
  // The make-up the "Who's here" numbers describe: plant-based and secular well above the general
  // population, more men than women, most between 25 and 44.
  const diet = weighted(
    [
      ['vegan', 30],
      ['veg', 16],
      ['omnivore', 38],
      ['pescetarian', 10],
      ['other', 6],
    ],
    'diet',
    i,
  )
  const religion = weighted(
    [
      ['atheist', 38],
      ['agnostic', 24],
      ['spiritual', 14],
      ['christian', 14],
      ['other', 10],
    ],
    'religion',
    i,
  )
  const gender = weighted(
    [
      ['male', 58],
      ['female', 38],
      ['non-binary', 4],
    ],
    'gender',
    i,
  )
  const age =
    weighted(
      [
        [22, 8],
        [27, 24],
        [31, 26],
        [36, 18],
        [42, 12],
        [51, 8],
        [63, 4],
      ],
      'age',
      i,
    ) + pick(4, 'age-jitter', i)
  const seeking = weighted(
    [
      [['relationship'], 46],
      [['relationship', 'friendship'], 28],
      [['friendship'], 16],
      [['friendship', 'collaboration'], 10],
    ],
    'seeking',
    i,
  )
  // Joined over the last fourteen months, more of them lately, so the growth chart climbs.
  const joinedDaysAgo = 3 + Math.floor((pick(1000, 'joined', i) / 1000) ** 1.6 * 420)
  return {
    id: backgroundId(i),
    name: `${first} ${initial}.`,
    username: `${first
      .toLowerCase()
      .normalize('NFD')
      .replace(/[^a-z]/g, '')}${initial.toLowerCase()}${100 + i}`,
    email: `member${i}@compass.showcase`,
    createdTime: ago(joinedDaysAgo, pick(24, 'hour', i)),
    diet,
    // About a fifth of the vegans meet only vegans: the people the join line counts.
    isSpaceOnly: diet === 'vegan' && pick(5, 'only', i) === 0,
    profile: {
      age,
      gender,
      country: weighted(COUNTRIES, 'country', i),
      diet: [diet],
      religion: [religion],
      pref_relation_styles: seeking,
      relationship_status: ['single'],
      education_level: weighted(
        [
          ['bachelors', 40],
          ['masters', 34],
          ['doctorate', 12],
          ['some-college', 14],
        ],
        'education',
        i,
      ),
      languages: ['english'],
      // Nothing written and no photo: a member who signed up and stopped. Members-only, the default.
      visibility: 'member',
    },
  }
}

const BACKGROUND = Array.from({length: BACKGROUND_COUNT}, (_, i) => backgroundMember(i))

async function seedBackgroundMembers(pg: SupabaseDirectClient) {
  const existing = await pg.one<{count: number}>(
    `select count(*)::int as count from users where id = any($1)`,
    [BACKGROUND.map((m) => m.id)],
  )
  if (existing.count > 0) {
    console.log('[community] background members already present, skipping')
    return
  }
  await pg.tx(async (tx) => {
    for (const member of BACKGROUND) {
      await insert(tx, 'users', {
        id: member.id,
        name: member.name,
        username: member.username,
        created_time: member.createdTime.toISOString(),
        data: {},
      } as any)
      await insert(tx, 'private_users', {
        id: member.id,
        data: {id: member.id, email: member.email, blockedUserIds: [], blockedByUserIds: []},
      } as any)
      await insert(tx, 'profiles', {
        user_id: member.id,
        created_time: member.createdTime.toISOString(),
        ...member.profile,
      } as any)
    }
  })
  console.log(`[community] ${BACKGROUND.length} background members created`)
}

/** About two in five were here in the last month, and all the personas were. */
async function seedActivity(pg: SupabaseDirectClient) {
  const active = [
    ...BACKGROUND.filter((_, i) => pick(5, 'active', i) < 2).map((m, i) => ({
      id: m.id,
      at: ago(pick(28, 'last-online', i), pick(24, 'last-online-hour', i)),
    })),
    ...[SHOWCASE_VIEWER, ...SHOWCASE_PROFILES, ...VEGAN_PERSONAS].map((p, i) => ({
      id: showcaseUserId(p.slug),
      at: ago(pick(6, 'persona-online', i), pick(24, 'persona-hour', i)),
    })),
  ]
  for (const {id, at} of active) {
    await pg.none(
      `insert into user_activity (user_id, last_online_time) values ($1, $2)
       on conflict (user_id) do nothing`,
      [id, at],
    )
  }
  console.log(`[community] ${active.length} members marked as recently here`)
}

// ─── Spaces ───────────────────────────────────────────────────────────────────

const ALL_PERSONAS: ShowcaseProfile[] = [SHOWCASE_VIEWER, ...SHOWCASE_PROFILES, ...VEGAN_PERSONAS]

async function seedSpaces(pg: SupabaseDirectClient) {
  // Read before the personas join below: they join on every seed (each join is a no-op for a member
  // already in), so a persona added to an already-seeded database still lands in its space; the
  // rest is seeded once.
  const existing = await pg.one<{count: number}>(`select count(*)::int as count from space_members`)

  const join = (
    userId: string,
    space: 'vegan' | 'impact',
    props: {source: string; daysAgo: number; paths?: string[]; verified?: string[]; open?: boolean},
  ) =>
    pg.none(
      `insert into space_members
         (user_id, space, source, joined_at, paths, verified_paths, verified_at, verified_via,
          onboarding_open_to_all)
       values ($(userId), $(space), $(source), $(joinedAt), $(paths), $(verified),
               $(verifiedAt), $(verifiedVia), $(open))
       on conflict (user_id, space) do nothing`,
      {
        userId,
        space,
        source: props.source,
        joinedAt: ago(props.daysAgo),
        paths: props.paths ?? [],
        verified: props.verified ?? [],
        verifiedAt: props.verified?.length ? ago(Math.max(1, props.daysAgo - 3)) : null,
        verifiedVia: props.verified?.length ? 'manual' : null,
        // Only someone who came through a space's onboarding answered the question.
        open: props.source === 'landing' ? (props.open ?? true) : null,
      },
    )

  // The Vegan space: every vegan. The existing ones were moved there; the newer ones signed up from
  // the space's page.
  let vegans = 0
  for (const persona of ALL_PERSONAS.filter((p) => p.diet.includes('vegan'))) {
    const userId = showcaseUserId(persona.slug)
    const fields = VEGAN_FIELDS[persona.slug]
    if (fields) {
      await pg.none(
        `update profiles
         set vegan_since = $(vegan_since), vegan_reasons = $(vegan_reasons),
             diet_details = $(diet_details), vegan_activism = $(vegan_activism),
             vegan_scope = $(vegan_scope)
         where user_id = $(userId)`,
        {userId, ...fields},
      )
    }
    const spaceOnly = SPACE_ONLY.includes(persona.slug)
    await join(userId, 'vegan', {
      source: persona.slug === 'juliensarr' ? 'moved' : 'landing',
      daysAgo: 6 + pick(20, 'vegan-joined', persona.slug),
      open: !spaceOnly,
    })
    vegans++
  }
  if (existing.count > 0) {
    console.log(
      '[community] space memberships already present: vegan personas checked, the rest skipped',
    )
    return
  }
  for (const [i, member] of BACKGROUND.entries()) {
    if (member.diet !== 'vegan') continue
    const fromLanding = pick(3, 'vegan-source', i) === 0
    await join(member.id, 'vegan', {
      source: fromLanding || member.isSpaceOnly ? 'landing' : 'moved',
      daysAgo: 2 + pick(25, 'vegan-joined', i),
      open: !member.isSpaceOnly,
    })
    vegans++
  }

  // The Impact space: the personas Martin would add by hand, and about a fifth of the background,
  // who confirmed the statement themselves and picked their paths.
  let impact = 0
  for (const [slug, member] of Object.entries(IMPACT_MEMBERS)) {
    const userId = showcaseUserId(slug)
    await pg.none(
      `update profiles
       set impact_since = $(impact_since), impact_details = $(impact_details),
           impact_giving = $(impact_giving)
       where user_id = $(userId)`,
      {userId, ...member, impact_giving: member.impact_giving ?? null},
    )
    await join(userId, 'impact', {
      source: 'moved',
      daysAgo: 4 + pick(18, 'impact-joined', slug),
      paths: member.paths,
      verified: member.verified,
    })
    impact++
  }
  // The viewer, so the account captures sign in as has a space directory to open. An open member:
  // signed in as them, both directories are there.
  await join(showcaseUserId(SHOWCASE_VIEWER.slug), 'impact', {
    source: 'self',
    daysAgo: 9,
    paths: ['work'],
  })
  impact++

  const PATH_SETS = [
    ['work'],
    ['giving'],
    ['time'],
    ['preparing'],
    ['work', 'giving'],
    ['time', 'giving'],
  ]
  const backgroundImpact = BACKGROUND.map((member, i) => ({member, i})).filter(
    ({i}) => pick(5, 'impact-member', i) === 0,
  )
  for (const {member, i} of backgroundImpact) {
    const paths = PATH_SETS[pick(PATH_SETS.length, 'impact-paths', i)]
    await join(member.id, 'impact', {
      source: pick(2, 'impact-source', i) === 0 ? 'landing' : 'self',
      daysAgo: 2 + pick(25, 'impact-joined', i),
      paths,
      // One in six showed proof to a moderator.
      verified: pick(6, 'impact-verified', i) === 0 ? [paths[0]] : undefined,
    })
    impact++
  }

  // "Only my spaces", for those who chose it: the personas named for it and their background
  // counterparts. Everyone else keeps the default.
  const spaceOnlyIds = [
    ...SPACE_ONLY.map(showcaseUserId),
    ...BACKGROUND.filter((m) => m.isSpaceOnly).map((m) => m.id),
  ]
  await pg.none(`update profiles set discoverable_outside_spaces = false where user_id = any($1)`, [
    spaceOnlyIds,
  ])

  // One request for the Verified badge waiting in the moderator's queue, from a member without it.
  const applicant = backgroundImpact.find(({i}) => pick(6, 'impact-verified', i) !== 0)
  if (applicant) {
    await pg.none(
      `insert into space_verification_requests
         (user_id, space, path, evidence_url, note, created_time)
       values ($1, 'impact', $2, $3, $4, $5)`,
      [
        applicant.member.id,
        PATH_SETS[pick(PATH_SETS.length, 'impact-paths', applicant.i)][0],
        'https://example.org/staff/' + applicant.member.username,
        'My profile on the staff page of the organisation I work for.',
        ago(2),
      ],
    )
  }

  console.log(
    `[community] spaces: ${vegans} in the Vegan space, ${impact} in the Impact space, ` +
      `${spaceOnlyIds.length} findable only inside their space`,
  )
}

// ─── Spotlights ───────────────────────────────────────────────────────────────

/** A passage of the bio as the spotlight quotes it: whole sentences, within the 400 characters. */
function quoteFrom(persona: ShowcaseProfile) {
  // The second paragraph is where these personas say what they think; the first says what they do.
  // Julien is in both spaces and his second paragraph is about cooking vegan, which is the wrong
  // closing quote for the Impact page: his first, about the work, serves both.
  const source = persona.slug === 'juliensarr' ? persona.bio[0] : (persona.bio[1] ?? persona.bio[0])
  const sentences = source.match(/[^.!?]+[.!?]+/g) ?? [source]
  let quote = ''
  for (const sentence of sentences) {
    if ((quote + sentence).trim().length > 380) break
    quote += sentence
  }
  return (quote || source.slice(0, 380)).trim()
}

async function seedSpotlights(pg: SupabaseDirectClient) {
  // First, on every run: a seeded persona who is not (or no longer) on the list, or whose photo is
  // the default avatar, has no spotlight. This is what takes the portrait-less ones off a database
  // seeded before the list was cut down; on a fresh one it removes nothing.
  const allowed = SPOTLIGHTED.map(showcaseUserId)
  const removed = await pg.result(
    `delete from profile_spotlights
     where user_id = any($(seeded))
       and (not user_id = any($(allowed)) or photo_url is null or photo_url like '%default-avatar%')`,
    {seeded: ALL_PERSONAS.map((p) => showcaseUserId(p.slug)), allowed},
  )
  if (removed.rowCount) {
    await pg.none(
      `update profiles set spotlight_consent = false
       where user_id = any($(seeded)) and not user_id = any($(allowed))`,
      {seeded: ALL_PERSONAS.map((p) => showcaseUserId(p.slug)), allowed},
    )
    console.log(`[community] ${removed.rowCount} spotlights without a portrait removed`)
  }

  // Per persona, so one added to the list later gets a spotlight on an already-seeded database. A
  // persona with any spotlight row, live or taken down by an admin, is left as it is.
  const existing = new Set(
    (
      await pg.manyOrNone<{user_id: string}>(
        `select distinct user_id from profile_spotlights where user_id is not null`,
      )
    ).map((r) => r.user_id),
  )
  let created = 0
  for (const [rank, slug] of SPOTLIGHTED.entries()) {
    const persona = ALL_PERSONAS.find((p) => p.slug === slug)
    if (!persona) continue
    const userId = showcaseUserId(slug)
    if (existing.has(userId)) continue
    // Consent is the member's own switch; the spotlight is the snapshot an admin made from it. Both
    // are needed for the card to be served (`get-spotlights`). A public profile is not, since
    // 2026-12-12; these are made public so that the card's link opens a profile a visitor can read.
    const profile = await pg.oneOrNone<{pinned_url: string | null}>(
      `update profiles set spotlight_consent = true, visibility = 'public'
       where user_id = $1 returning pinned_url`,
      [userId],
    )
    // No portrait on disk when the persona was seeded: no spotlight, rather than a grey avatar.
    if (!profile?.pinned_url || profile.pinned_url.includes('default-avatar')) continue
    await pg.none(
      `insert into profile_spotlights
         (user_id, name, username, age, city, country, photo_url, headline, quote, tags, status,
          featured_rank)
       values ($(userId), $(name), $(username), $(age), $(city), $(country), $(photoUrl),
               $(headline), $(quote), $(tags), 'live', $(rank))`,
      {
        userId,
        name: persona.name,
        username: persona.slug,
        age: persona.age,
        city: persona.city,
        country: persona.country,
        photoUrl: profile.pinned_url,
        headline: persona.headline,
        quote: quoteFrom(persona),
        tags: persona.keywords.slice(0, 4),
        rank: SPOTLIGHTED.length - rank,
      },
    )
    created++
  }
  console.log(`[community] ${created} members consent to a spotlight and have one live`)
}

// ─── First messages, for the reply rate ───────────────────────────────────────

/** Conversations opened inside the window the reply rate is measured over (14 to 90 days ago). */
const OPENERS = 36

const OPENER_TEXT =
  'I read your profile twice before writing. You say you would rather hear a hard thing early than late, and so would I, so here is mine: I am not sure about children, and I would like to know where you stand before either of us gets attached. What does a good ordinary week look like for you?'
const REPLY_TEXT =
  'Thank you for asking it straight. I lean towards yes on children, but not at any price, and I would rather talk about it than guess. An ordinary good week has two evenings alone in it and one long walk. Yours?'

const messageDoc = (text: string) => ({
  type: 'doc',
  content: [{type: 'paragraph', content: [{type: 'text', text}]}],
})

async function seedFirstMessages(pg: SupabaseDirectClient) {
  const existing = await pg.one<{count: number}>(
    `select count(*)::int as count from private_user_message_channel_members
     where user_id = any($1)`,
    [BACKGROUND.map((m) => m.id)],
  )
  if (existing.count > 0) {
    console.log('[community] first messages already present, skipping')
    return
  }

  let replied = 0
  for (let n = 0; n < OPENERS; n++) {
    const opener = BACKGROUND[(n * 2) % BACKGROUND.length]
    const other = BACKGROUND[(n * 2 + 1) % BACKGROUND.length]
    const started = ago(16 + pick(70, 'opened', n), pick(24, 'opened-hour', n))
    // A little under three in four get an answer.
    const answered = pick(100, 'answered', n) < 72
    const channel = await pg.one<{id: number}>(
      `insert into private_user_message_channels (created_time, last_updated_time)
       values ($1, $1) returning id`,
      [started],
    )
    for (const [userId, role, status] of [
      [opener.id, 'creator', 'joined'],
      [other.id, 'member', answered ? 'joined' : 'proposed'],
    ] as const) {
      await pg.none(
        `insert into private_user_message_channel_members (channel_id, user_id, role, status, created_time)
         values ($1, $2, $3, $4, $5)`,
        [channel.id, userId, role, status, started],
      )
    }
    const lines: [string, string, Date][] = [[opener.id, OPENER_TEXT, started]]
    if (answered) {
      lines.push([
        other.id,
        REPLY_TEXT,
        new Date(started.getTime() + (4 + pick(40, 'reply', n)) * HOUR),
      ])
      replied++
    }
    for (const [userId, text, at] of lines) {
      const {ciphertext, iv, tag} = encryptMessage(JSON.stringify(messageDoc(text)))
      await pg.none(
        `insert into private_user_messages (ciphertext, iv, tag, channel_id, user_id, visibility, created_time)
         values ($1, $2, $3, $4, $5, 'private', $6)`,
        [ciphertext, iv, tag, channel.id, userId, at],
      )
    }
    await pg.none(`update private_user_message_channels set last_updated_time = $1 where id = $2`, [
      lines[lines.length - 1][2],
      channel.id,
    ])
  }
  console.log(`[community] ${OPENERS} first messages, ${replied} answered`)
}

// ─── The founder ──────────────────────────────────────────────────────────────

/**
 * The about page is a letter from the founder: it shows his photo (the pinned photo of the profile
 * `Martin`) and links to that profile. In production that is a real account. Here it is a stand-in
 * with the facts the page itself states and no photo, so the link resolves and the page shows what
 * it shows for a founder without a portrait. Nobody signs in as it.
 */
async function seedFounder(pg: SupabaseDirectClient) {
  const existing = await pg.oneOrNone(`select id from users where username = 'Martin'`)
  if (existing) return
  const id = showcaseUserId('martin-founder')
  await pg.tx(async (tx) => {
    await insert(tx, 'users', {
      id,
      name: 'Martin Braquet',
      username: 'Martin',
      created_time: ago(430).toISOString(),
      data: {},
    } as any)
    await insert(tx, 'private_users', {
      id,
      data: {id, email: 'martin@compass.showcase', blockedUserIds: [], blockedByUserIds: []},
    } as any)
    await insert(tx, 'profiles', {
      user_id: id,
      created_time: ago(430).toISOString(),
      headline: 'Founder of Compass. A stand-in for the real profile, in this seeded database.',
      country: 'United Kingdom',
      languages: ['english', 'french'],
      visibility: 'public',
    } as any)
  })
  console.log('[community] founder stand-in created at /Martin')
}

export async function seedCommunity() {
  const pg = createSupabaseDirectClient()

  let created = 0
  for (const persona of VEGAN_PERSONAS) {
    if (await seedShowcaseProfile(persona, showcaseUserId(persona.slug))) created++
  }
  console.log(`[community] ${created}/${VEGAN_PERSONAS.length} space personas created`)

  const sections: [string, (pg: SupabaseDirectClient) => Promise<void>][] = [
    ['background members', seedBackgroundMembers],
    ['activity', seedActivity],
    ['spaces', seedSpaces],
    ['spotlights', seedSpotlights],
    ['first messages', seedFirstMessages],
    ['founder', seedFounder],
  ]
  // A section that fails is reported and the rest still run, as in `seedShowcaseContent`.
  for (const [name, run] of sections) {
    try {
      await run(pg)
    } catch (err) {
      console.error(`[community] ${name} failed:`, err)
    }
  }

  // The content seeding scored the pairs that existed then. The new personas have profiles the grid
  // ranks, so the cache is rebuilt once more when any of them was created in this run.
  if (created > 0) {
    try {
      await recomputeAllCompatibilityScores()
      console.log('[community] compatibility scores recomputed')
    } catch (err) {
      console.error('[community] recomputing compatibility scores failed:', err)
    }
  }
}
