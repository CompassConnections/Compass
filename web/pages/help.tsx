import {ChatBubbleLeftRightIcon, LinkIcon} from '@heroicons/react/24/outline'
import {discordLink, githubIssues, supportEmail} from 'common/constants'
import {MIN_BIO_CHARS_TO_MESSAGE, MIN_FIRST_MESSAGE_CHARS} from 'common/moderation/first-message'
import Head from 'next/head'
import Link from 'next/link'
import {useEffect, useRef, useState} from 'react'
import {AskBox} from 'web/components/assistant/ask-box'
import {buttonClass} from 'web/components/buttons/button'
import {TopicIndex} from 'web/components/doc/topic-index'
import {JsonLd} from 'web/components/json-ld'
import {PageBase} from 'web/components/page-base'
import {SEO} from 'web/components/SEO'
import {itemTitle, pageTitle, sectionTitle} from 'web/components/widgets/headings'
import {MarkdownBody} from 'web/components/widgets/markdown-body'
import {tieClosingMark, toPlainText} from 'web/lib/faq'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

type Topic = {
  id: string
  title: string
  /** `id` is the anchor of the answer, after the topic's: `#account-signin`. Never translated, and
   *  never renamed once shipped: support replies link to it. */
  items: {id: string; q: string; a: string}[]
}

const answerId = (topic: Topic, item: {id: string}) => `${topic.id}-${item.id}`

/**
 * The help center.
 *
 * Most people land here with one concrete problem, so the answers come first: the question box,
 * then the topics. It used to open on three icon cards linking to the pages that hold what this one
 * does not (how Compass works, FAQ, safety guide, a person), which sent readers away before they saw
 * the answers underneath; then on one sentence with the same four links, which went on 2026-12-20.
 * The links that are still needed are in the answers: How Compass works where one gives the rules
 * of a first message, the safety guide in the safety topic, and the contact form in the closing
 * block. The FAQ is not linked from this page (Martin, 2026-12-20): the answer on creating an
 * account no longer says that Compass is free, which was the sentence that led to it. The page closes on one block: how to report a bug
 * well and every way to reach us. The topic answers stay open rather than collapsed, for the reason
 * `DocPage` gives — find-in-page is how people search a help page, and an accordion breaks it.
 *
 * Answers are markdown strings run through `t()`, so a translation can carry its own links. Menu paths
 * ("Settings → General → Account") must match the labels in `components/settings/general-settings.tsx`
 * — if a card is renamed there, rename it here.
 */
export default function HelpPage() {
  const t = useT()
  const topics = useTopics()

  return (
    <PageBase trackPageView={'help'} className={'col-span-8'}>
      <SEO
        title={t('help.seo.title', 'Help center')}
        description={t(
          'help.seo.description',
          'Get help with your Compass account, profile, messages, privacy and safety, or contact the team.',
        )}
        url={`/help`}
      />
      {/* Same structured data as `/faq`. The pre-rendered HTML is English (locale is a cookie,
          resolved after hydration), which is what a crawler reads. */}
      <Head>
        <JsonLd data={helpJsonLd(topics)} />
      </Head>
      <div className="max-w-6xl mx-auto px-5 sm:px-8 pt-12 pb-24">
        {/* ── Header ── */}
        <div>
          <h1 className={cn(pageTitle, 'mb-5 max-w-3xl')}>{t('help.title', 'How can we help?')}</h1>
          <p className="max-w-2xl text-lead leading-relaxed text-fg-muted">
            {t('help.intro', 'Find answers about your account, your profile and your privacy.')}
          </p>
        </div>

        {/*<UrgentNote />*/}
        {/* Under the title and above the topics: a question in the reader's own words, for when the
            topic list does not use them. */}
        <AskBox page="help" className="mt-8" />
        <TopicIndex
          label={t('help.nav.label', 'Help topics')}
          topics={topics.map((topic) => ({href: `#${topic.id}`, title: topic.title}))}
          className="mt-10"
        />

        <TopicsBody topics={topics} />

        <StillNeedHelp />
      </div>
    </PageBase>
  )
}

/**
 * Emergency numbers before anything else a worried reader might scroll past. Mirrors the line at the
 * end of `/safety#if-something-has-gone-wrong`.
 *
 * A rule in `danger-fg` (the step that lightens in the dark theme, to stay above 3:1) and nothing else: no box, no icon. It is the only red on the page, which is
 * what makes it found; it used to be a gold-edged card under three other cards.
 */
// function UrgentNote() {
//   const t = useT()
//   return (
//     <div className="mt-8 max-w-2xl border-l-2 border-danger-fg pl-4">
//       <MarkdownBody className="text-fg!">
//         {t(
//           'help.urgent',
//           '**If you are in immediate danger, call your local emergency number** (112 in the EU and UK, 911 in the US and Canada). If someone has asked you for money or is threatening you, read [what to do next](/safety#if-something-has-gone-wrong) and report their account.',
//         )}
//       </MarkdownBody>
//     </div>
//   )
// }

function helpJsonLd(topics: Topic[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: topics.flatMap((topic) =>
      topic.items.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: {'@type': 'Answer', text: toPlainText(item.a)},
      })),
    ),
  }
}

function useTopics(): Topic[] {
  const t = useT()
  return [
    {
      id: 'getting-started',
      title: t('help.topics.start.title', 'Getting started'),
      items: [
        {
          id: 'signup',
          q: t('help.topics.start.signup.q', 'How do I create an account?'),
          a: t(
            'help.topics.start.signup.a.v2',
            '[Register](/register) with Google, with Apple on iPhone, or with an email and password.',
          ),
        },
        {
          id: 'profile',
          q: t('help.topics.start.profile.q', 'What makes a good profile?'),
          a: t(
            'help.topics.start.profile.a',
            'Write about what you care about and what you are looking for, in your own words, and answer a few compatibility questions: they are what your [compatibility score](/compatibility-score) with other members is built from. The [bio tips](/tips-bio) walk through it.',
          ),
        },
        {
          id: 'app',
          q: t('help.topics.start.app.q', 'Is there a mobile app?'),
          a: t(
            'help.topics.start.app.a',
            'Yes, on Android and iPhone. The app adds push notifications for new messages and keeps you signed in. [Get the app](/download).',
          ),
        },
        {
          id: 'questions',
          q: t('help.topics.start.questions.q', 'Where do I answer compatibility questions?'),
          a: t(
            'help.topics.start.questions.a',
            'On the [compatibility questions](/compatibility) page. You can search the questions, skip the ones that do not matter to you, and come back to change an answer.',
          ),
        },
      ],
    },
    {
      id: 'account',
      title: t('help.topics.account.title', 'Signing in & your account'),
      items: [
        {
          id: 'signin',
          q: t('help.topics.account.signin.q', "I can't sign in"),
          a: t(
            'help.topics.account.signin.a',
            'Use the same method you registered with: Google, Apple, or email. The [sign-in page](/signin) marks the one you used last on this device. If you use email, choose **Forgot password?** to receive a reset link, and check your spam folder if it does not arrive within a few minutes.',
          ),
        },
        {
          id: 'email',
          q: t('help.topics.account.email.q', 'How do I change or verify my email address?'),
          a: t(
            'help.topics.account.email.a',
            'Go to [Settings](/settings) → **General** → **Account**. From there you can change your email, resend the verification email, and send yourself a password reset link.',
          ),
        },
        {
          id: 'language',
          q: t('help.topics.account.language.q', 'How do I change the language or theme?'),
          a: t(
            'help.topics.account.language.a',
            'Under [Settings](/settings) → **General** → **Appearance & language** you can choose the language, light or dark theme, font, and metric or imperial units.',
          ),
        },
      ],
    },
    {
      id: 'profile',
      title: t('help.topics.profile.title', 'Profile & visibility'),
      items: [
        {
          id: 'visibility',
          q: t('help.topics.profile.visibility.q', 'Who can see my profile?'),
          a: t(
            'help.topics.profile.visibility.a',
            'You choose. In your profile editor, under **Who can see this**, pick **Compass members only** (visible only to signed-in members) or **Everyone on the web**. You can change it at any time.',
          ),
        },
        {
          id: 'photos',
          q: t('help.topics.profile.photos.q', 'How do I add or change photos?'),
          a: t(
            'help.topics.profile.photos.a',
            'In your [profile editor](/profile), choose **Add photos**. Drag the photos or use the arrows to reorder them, and add a description to each if you like. The first photo is your profile picture.',
          ),
        },
        {
          id: 'update',
          q: t('help.topics.profile.update.q', 'My changes are not showing'),
          a: t(
            'help.topics.profile.update.a',
            'Your public profile page is refreshed in the background after you save, so a change can take up to a minute to appear. Refresh the page. If it still does not show, [tell us](/contact) what you changed and on which device.',
          ),
        },
        {
          id: 'hidden',
          q: t('help.topics.profile.hidden.q', 'How do I see profiles I have hidden?'),
          a: t(
            'help.topics.profile.hidden.a',
            '[Settings](/settings) → **General** → **Privacy** → **Hidden profiles** lists everyone you have hidden, and lets you show them again.',
          ),
        },
        {
          id: 'pause',
          q: t('help.topics.profile.pause.q', 'Can I take a break without deleting my account?'),
          a: t(
            'help.topics.profile.pause.a',
            'Yes. [Settings](/settings) → **General** → **Account** → **Pause your profile** takes you out of search and hides your profile from other members. Your conversations and what you wrote stay, and you can resume at any time.',
          ),
        },
      ],
    },
    {
      id: 'search',
      title: t('help.topics.search.title', 'Finding people'),
      items: [
        {
          id: 'filters',
          q: t('help.topics.search.filters.q', 'How do I narrow down who I see?'),
          a: t(
            'help.topics.search.filters.a',
            'Use the search bar and the filters on the [People](/) page: location, age, what someone is looking for, interests and more. To stop seeing one person, hide their profile from its menu.',
          ),
        },
        {
          id: 'saved',
          q: t('help.topics.search.saved.q', 'Can I be told when someone new matches my search?'),
          a: t(
            'help.topics.search.saved.a',
            'Yes. Set your filters, then choose **Get notified**. Compass saves the search and tells you when a new profile matches it. **Saved searches** lists the ones you have, to open or delete.',
          ),
        },
      ],
    },
    {
      id: 'messages',
      title: t('help.topics.messages.title', 'Messages & notifications'),
      items: [
        {
          id: 'first',
          q: t('help.topics.messages.first.q', 'What does a first message need?'),
          a: t(
            // v6: no model reads a first message since 2026-12-31 (`OPENER_REVIEW_MODE`).
            'help.topics.messages.first.a.v6',
            'At least {chars} characters, about something the person wrote in their profile: a value, a prompt answer, a cause. Keep links for once they have answered: a first message with one is sent back, with the exact reason, and so is one with insults, threats, sexually explicit words or a request for money. Do not reuse an opener, or your account is put on hold for review, and do not open on looks. These checks are fixed rules in our code, and no AI reads your message. Replies have no such rules. [How Compass works](/how-it-works#message) gives the reason for each rule.',
            {chars: MIN_FIRST_MESSAGE_CHARS},
          ),
        },
        {
          id: 'cant',
          q: t('help.topics.messages.cant.q', "Why can't I start a conversation?"),
          a: t(
            'help.topics.messages.cant.a',
            'Your own profile needs a bio of at least {chars} characters first, so the other person has something to go on: [write your bio](/profile). Starting many conversations in a short time also places a temporary hold on your account while the team reviews it. Conversations you already have are not affected.',
            {chars: MIN_BIO_CHARS_TO_MESSAGE},
          ),
        },
        {
          id: 'notify',
          q: t('help.topics.messages.notify.q', 'How do I choose what I am notified about?'),
          a: t(
            'help.topics.messages.notify.a',
            'Open [Settings](/settings) → **Notifications**. For each event (a new message, an endorsement, a mention, a saved-search alert) choose whether it reaches you by email, in the app, or as a push notification on your phone. You can also opt out of everything at once.',
          ),
        },
        {
          id: 'missing',
          q: t('help.topics.messages.missing.q', 'I am not receiving emails'),
          a: t(
            'help.topics.messages.missing.a',
            'Check your spam or promotions folder, and mark Compass as a safe sender. Then confirm in [Settings](/settings) that your email address is verified and that the notifications you want are switched on.',
          ),
        },
      ],
    },
    {
      id: 'privacy',
      title: t('help.topics.privacy.title', 'Privacy & your data'),
      items: [
        {
          id: 'export',
          q: t('help.topics.privacy.export.q', 'Can I download my data?'),
          a: t(
            'help.topics.privacy.export.a',
            'Yes. [Settings](/settings) → **General** → **Data & Privacy** → **Download all my data** gives you a copy of everything Compass holds about you.',
          ),
        },
        {
          id: 'policy',
          q: t('help.topics.privacy.policy.q', 'What does Compass do with my data?'),
          a: t(
            'help.topics.privacy.policy.a',
            'Compass shows no ads and does not sell data. The [privacy policy](/privacy) explains what is collected, why, and for how long; the [terms of service](/terms) cover the rules of the platform.',
          ),
        },
      ],
    },
    {
      id: 'safety',
      title: t('help.topics.safety.title', 'Safety & reporting'),
      items: [
        {
          id: 'report',
          q: t('help.topics.safety.report.q', 'How do I report or block someone?'),
          a: t(
            'help.topics.safety.report.a',
            'Open their profile and use the **⋯** menu at the top, or the menu in the conversation header, then choose **Report** or **Block**. Reports are private: the other person is never told. Blocking ends the conversation and hides you from each other. [More on reporting](/safety#reporting-and-blocking).',
          ),
        },
        {
          id: 'hide-or-block',
          q: t(
            'help.topics.safety.hide_or_block.q',
            'What is the difference between hiding and blocking someone?',
          ),
          a: t(
            'help.topics.safety.hide_or_block.a',
            '**Hiding** takes someone out of your own results and changes nothing else: they are not told, they still see your profile and can still write to you. **Blocking** cuts both ways: neither of you can find, read or write to the other, and they are not told either. Both can be undone in [Settings](/settings) → **General** → **Privacy**, under **Hidden profiles** and **Blocked members**.',
          ),
        },
        {
          id: 'money',
          q: t('help.topics.safety.money.q', 'Someone asked me for money'),
          a: t(
            'help.topics.safety.money.a',
            'Do not send it, in any form: transfer, crypto, gift cards or "investments". Report the account, then follow the [safety guide](/safety#if-something-has-gone-wrong) on what to do next, especially if money has already moved.',
          ),
        },
      ],
    },
    {
      id: 'delete',
      title: t('help.topics.delete.title', 'Closing your account'),
      items: [
        {
          id: 'how',
          q: t('help.topics.delete.how.q', 'How do I delete my account?'),
          a: t(
            'help.topics.delete.how.a',
            'Go to [Settings](/settings) → **General** → **Danger Zone** → **Delete account**. You will be asked why before anything is removed. If you can no longer sign in, [request deletion by email](/delete-account) instead.',
          ),
        },
      ],
    },
  ]
}

/** The topic answers, with a sticky rail on wide screens — the same layout as `DocPage`. */
function TopicsBody({topics}: {topics: Topic[]}) {
  const t = useT()
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({})
  const [active, setActive] = useState<string | undefined>(topics[0]?.id)

  // Position-based scroll-spy, for the reason spelled out in `doc-page.tsx`.
  useEffect(() => {
    const update = () => {
      const line = 140
      let current: string | undefined
      for (const [id, el] of Object.entries(sectionRefs.current)) {
        if (el && el.getBoundingClientRect().top <= line) current = id
      }
      setActive(current ?? topics[0]?.id)
    }
    update()
    window.addEventListener('scroll', update, {passive: true})
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [topics])

  return (
    <div className="mt-16 grid gap-10 lg:grid-cols-[210px_minmax(0,1fr)] lg:gap-14">
      <nav aria-label={t('help.nav.label', 'Help topics')} className="hidden lg:block">
        <div className="sticky top-24">
          {/* No label over the list, as in `DocPage`: "Topics" in small capitals said nothing the
              list did not. */}
          {/* `list-none pl-0 mt-0` — globals.css puts a disc and a 1.25rem indent on every `ul`. */}
          <ul className="mt-0 list-none space-y-1 pl-0">
            {topics.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className={cn(
                    'block border-l-2 py-1.5 pl-3 text-small leading-snug transition-colors',
                    s.id === active
                      ? 'border-accent font-semibold text-accent-fg'
                      : 'border-line text-fg-muted hover:border-line hover:text-fg',
                  )}
                >
                  {s.title}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </nav>

      <div className="min-w-0 max-w-2xl">
        {topics.map((topic, i) => (
          <section
            key={topic.id}
            id={topic.id}
            ref={(el) => {
              sectionRefs.current[topic.id] = el
            }}
            className={cn('scroll-mt-24', i > 0 && 'mt-12')}
          >
            {/* The shared `sectionTitle`, as `DocPage` now uses. It was an uppercase eyebrow with a
                gradient rule; see the note there on why that went. */}
            <h2 className={cn(sectionTitle, 'mb-5 mt-0')}>{topic.title}</h2>
            <div className="divide-y divide-line">
              {topic.items.map((item) => {
                const id = answerId(topic, item)
                return (
                  <div key={item.id} className="py-4 first:pt-0 last:pb-0">
                    {/* The anchor shows on hover and on keyboard focus only: a link icon beside all
                        of the questions at once would be noise. The id works regardless. */}
                    <h3
                      id={id}
                      className="group mb-1.5 mt-0 scroll-mt-24 font-figtree text-body font-semibold text-fg"
                    >
                      {tieClosingMark(item.q)}
                      <a
                        href={`#${id}`}
                        aria-label={t('help.anchor', 'Link to this answer')}
                        className="-my-0.5 ml-1.5 inline-block rounded-detail p-0.5 align-middle text-fg-muted opacity-0 transition-opacity hover:text-fg focus-visible:opacity-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus group-hover:opacity-100"
                      >
                        <LinkIcon className="size-icon-sm" strokeWidth={2} aria-hidden />
                      </a>
                    </h3>
                    <MarkdownBody className="text-fg!">{item.a}</MarkdownBody>
                  </div>
                )
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}

/**
 * The closing block, in the dark treatment `/faq` and `/about` end on: who answers and how fast, what
 * a useful bug report contains (the single thing that most shortens the back-and-forth), then every
 * channel, with the specialised ones named so a security researcher or journalist does not land in
 * the general inbox.
 *
 * It was two blocks, a white "Something not working?" card and this band, and both ended on the
 * contact form. The `report-a-problem` id moved here with the card's content.
 */
function StillNeedHelp() {
  const t = useT()
  const mailto = `mailto:${supportEmail}`
  const inverseLink = 'text-fg-inverse/75 underline underline-offset-2 hover:text-fg-inverse'
  const steps = [
    t('help.report.what', 'What you were trying to do, and the page you were on'),
    t('help.report.expected', 'What you expected to happen, and what happened instead'),
    t('help.report.device', 'Your device and browser, or the app version on mobile'),
    t('help.report.screenshot', 'A screenshot or screen recording, if you can'),
  ]
  const channels = [
    {
      label: t('help.contact.email_label', 'Email'),
      link: (
        <a href={mailto} className={inverseLink}>
          {supportEmail}
        </a>
      ),
    },
    {
      label: t('help.contact.github_label', 'Bugs, in public'),
      link: (
        <a href={githubIssues} target="_blank" rel="noopener noreferrer" className={inverseLink}>
          {t('help.contact.github_link', 'GitHub issues')}
        </a>
      ),
    },
    {
      label: t('help.contact.security_label', 'Security vulnerabilities'),
      link: (
        <Link href="/security" className={inverseLink}>
          {t('help.contact.security_link', 'Responsible disclosure')}
        </Link>
      ),
    },
    {
      label: t('help.contact.press_label', 'Press & partnerships'),
      link: (
        <Link href="/press" className={inverseLink}>
          {t('help.contact.press_link', 'Press page')}
        </Link>
      ),
    },
  ]

  return (
    <section
      id="report-a-problem"
      // Capped below `lg` so the band ends where the answers above it do; from `lg` it spans the
      // rail and the column.
      className="mt-16 max-w-2xl scroll-mt-24 rounded-media bg-surface-inverse px-7 py-10 sm:px-10 lg:max-w-none"
    >
      <div className="grid gap-10 md:grid-cols-2 md:gap-14">
        <div>
          <h2 className={cn(sectionTitle, 'mt-0 mb-3 text-fg-inverse')}>
            {t('help.contact.title', 'Still need help?')}
          </h2>
          <p className="text-body leading-relaxed text-fg-inverse/75">
            {t(
              'help.contact.text',
              'Compass is a small platform, and we take every member seriously and cherish them. A person on the team reads every message, and we usually reply within 12 hours.',
            )}
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/contact" className={buttonClass('md', 'primary')}>
              {t('help.contact.form', 'Contact us')}
            </Link>
            <a
              href={discordLink}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(buttonClass('md', 'secondary'), 'gap-2')}
            >
              <ChatBubbleLeftRightIcon className="size-icon-sm" strokeWidth={2} />
              {t('help.contact.discord', 'Ask on Discord')}
            </a>
          </div>
        </div>

        <div>
          <h3 className={cn(itemTitle, 'mt-0 mb-3 text-fg-inverse')}>
            {t('help.report.title', 'Something not working?')}
          </h3>
          {/* A paragraph used to sit here linking to the contact form and to GitHub issues. Both are
              already in this band (the button, the channel row), so the list follows the heading. */}
          <p className="mb-3 mt-0 text-body leading-relaxed text-fg-inverse/75">
            {t('help.report.include', 'A good report includes:')}
          </p>
          {/* `pl-5 mt-0`: a real bulleted list, with the indent globals.css gives a `ul`. */}
          <ul className="mt-0 list-disc space-y-1.5 pl-5 text-body leading-relaxed text-fg-inverse/75">
            {steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      </div>

      <dl className="mt-10 grid gap-5 border-t border-fg-inverse/10 pt-6 text-small leading-relaxed sm:grid-cols-2 xl:grid-cols-4">
        {channels.map((c) => (
          <div key={c.label}>
            <dt className="font-semibold text-fg-inverse">{c.label}</dt>
            <dd className="m-0">{c.link}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
