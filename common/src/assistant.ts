/**
 * The help assistant: a question box on /help, /faq and /contact, answered by a language model
 * reading the public pages. What it is for, what it reads and what it keeps: docs/ai-assistant.md.
 */

/** A question is one or two sentences. The box counts down to this, and the API refuses more. */
export const MAX_ASSISTANT_QUESTION_LENGTH = 500
export const MIN_ASSISTANT_QUESTION_LENGTH = 3

/** Questions per hour: counted per IP address for a visitor, per account for a member. */
export const ASSISTANT_HOURLY_LIMIT_SIGNED_OUT = 5
export const ASSISTANT_HOURLY_LIMIT_SIGNED_IN = 20

/** Questions per 24 hours from everyone together. Past it the box sends to /contact: it caps the
 *  model's bill whatever the limits above let through. A question costs about two cents, so this is
 *  about two dollars a day (martin/rate-limiting.md). */
export const ASSISTANT_DAILY_CEILING = 100

/** A question and its answer are deleted this many months after they were asked. /privacy and the
 *  line under the box state the figure. */
export const ASSISTANT_RETENTION_MONTHS = 12

/** The pages that carry the box. */
export const ASSISTANT_BOX_PAGES = ['help', 'faq', 'contact'] as const
export type AssistantBoxPage = (typeof ASSISTANT_BOX_PAGES)[number]

/**
 * The pages the assistant knows. One list, three uses: the text it reads (`read`), the links it may
 * give (every path here and no other), and the names the box shows for them.
 *
 * `read` pages are fetched as the site serves them and sent whole with each question. The others
 * hold data more than prose (or sit behind a sign-in): the model gets `about` in their place, so it
 * can send someone there without having read them.
 *
 * Left out on purpose: home and the space landing pages (they state nothing /about does not, and
 * their four-step story has made-up people a model could present as members), and /elsewhere, which
 * is for members only while visitors can ask.
 */
export const ASSISTANT_PAGES = [
  {path: '/help', title: 'Help center', read: true},
  {path: '/faq', title: 'FAQ', read: true},
  {path: '/how-it-works', title: 'How Compass works', read: true},
  {path: '/about', title: 'About', read: true},
  {path: '/safety', title: 'Safety guide', read: true},
  {path: '/values', title: 'Our values', read: true},
  {path: '/compatibility-score', title: 'How the compatibility score works', read: true},
  {path: '/tips-bio', title: 'Writing your bio', read: true},
  {path: '/privacy', title: 'Privacy policy', read: true},
  {path: '/terms', title: 'Terms', read: true},
  {path: '/constitution', title: 'Constitution', read: true},
  {path: '/spaces', title: 'Spaces', read: true},
  {path: '/download', title: 'Get the app', read: true},
  {path: '/contribute', title: 'Support Compass', read: true},
  {path: '/donate', title: 'Donate', read: true},
  {path: '/financials', title: 'Financials', read: true},
  {path: '/careers', title: 'Work on Compass', read: true},
  {path: '/security', title: 'Security', read: true},
  {
    path: '/stats',
    title: 'Statistics',
    read: false,
    about: 'Every live number about the membership, with charts.',
  },
  {
    path: '/contact',
    title: 'Contact',
    read: false,
    about: 'The form that reaches a person on the team.',
  },
  {
    path: '/settings',
    title: 'Settings',
    read: false,
    about: 'Account, notifications, privacy, the data download. Members only.',
  },
  {
    path: '/profile',
    title: 'Your profile',
    read: false,
    about: 'Where a member edits their own profile. Members only.',
  },
  {
    path: '/compatibility',
    title: 'Compatibility questions',
    read: false,
    about: 'Where a member answers the compatibility questions. Members only.',
  },
  {
    path: '/verify-photo',
    title: 'Verify your photos',
    read: false,
    about: 'Where a member takes the selfie that verifies their main photo. Members only.',
  },
  {
    path: '/delete-account',
    title: 'Delete your account',
    read: false,
    about: 'Deletes the account and what it holds.',
  },
  {
    path: '/forum',
    title: 'Forum',
    read: false,
    about: 'Members talking to each other. Members only, reading included.',
  },
  {
    path: '/vote',
    title: 'Proposals',
    read: false,
    about: 'The proposals members make, comment on and vote on.',
  },
  {path: '/members', title: 'Voting members', read: false, about: 'The list of voting members.'},
  {path: '/events', title: 'Events', read: false, about: 'Community events, online and in person.'},
  {
    path: '/referrals',
    title: 'Invite people',
    read: false,
    about: 'What a member has brought, and the tools to invite others.',
  },
  {path: '/press', title: 'Press', read: false, about: 'Articles and posts about Compass.'},
  {
    path: '/testimonials',
    title: 'Testimonials',
    read: false,
    about: 'What members wrote about Compass.',
  },
] as const satisfies readonly AssistantPage[]

export type AssistantPage = {
  path: string
  /** English, for the model and the admin page. The box translates it by `assistantPageKey`. */
  title: string
  read: boolean
  about?: string
}

const PAGE_BY_PATH: Record<string, AssistantPage> = Object.fromEntries(
  ASSISTANT_PAGES.map((page) => [page.path, page]),
)

/** The page a path names, or undefined for one the assistant may not link. */
export const assistantPage = (path: string): AssistantPage | undefined => PAGE_BY_PATH[path]

/** Translation key of a page's name in the box: `assistant.page.how-it-works`. */
export const assistantPageKey = (path: string) => `assistant.page.${path.slice(1)}`

/** What the box gets back. */
export type AssistantAnswer = {
  /** False when the pages do not hold the answer, and when the model gave nothing. */
  answered: boolean
  /** Plain text, in the language of the question. Null when the model gave nothing to show. */
  answer: string | null
  /** Paths from `ASSISTANT_PAGES`, the pages the answer came from. */
  sources: string[]
}

/** How many questions `/admin/assistant` asks for at a time. */
export const ASSISTANT_QUESTIONS_PAGE_SIZE = 50

/** Which questions `/admin/assistant` lists. */
export const ASSISTANT_QUESTION_FILTERS = ['all', 'unanswered'] as const
export type AssistantQuestionFilter = (typeof ASSISTANT_QUESTION_FILTERS)[number]

/** One question asked to the assistant, as `/admin/assistant` shows it. */
export type AssistantQuestion = {
  id: number
  /** Milliseconds since the epoch: a `Date` in a return type would reach the browser as a string. */
  createdTime: number
  question: string
  answer: string | null
  answered: boolean
  sources: string[]
  locale: string | null
  page: string
  /** The address the question came from. */
  ip: string | null
  /** Null for a visitor, and for a member whose `users` row is gone. */
  member: {
    id: string
    name: string
    username: string
    avatarUrl?: string
  } | null
}
