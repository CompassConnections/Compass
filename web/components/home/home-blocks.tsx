import {supportEmail} from 'common/constants'
import {formatSpotlightLocation, type PublicSpotlight} from 'common/profiles/spotlights'
import {MIN_SPACE_COUNT_SHOWN, SPACES, type SpaceSlug} from 'common/spaces'
import {type Stats} from 'common/stats'
import {localizeTestimonial, type PublicTestimonial} from 'common/testimonials/testimonials'
import Image from 'next/image'
import Link from 'next/link'
import {type ReactNode, useRef} from 'react'
import {Button} from 'web/components/buttons/button'
import {type HomeContent} from 'web/components/home/home-content'
import {useSpaceTagline} from 'web/components/spaces/space-directory-header'
import {testimonialAnchor} from 'web/components/testimonials/testimonial-card'
import {Avatar} from 'web/components/widgets/avatar'
// import {Avatar} from 'web/components/widgets/avatar'
import {itemTitle, screenTitle, sectionTitle} from 'web/components/widgets/headings'
import {linkClass} from 'web/components/widgets/site-link'
import {scrollEndFade, useScrollEndFade} from 'web/hooks/use-scroll-end-fade'
import {trackSignUpCta} from 'web/hooks/use-signup-cta-visible'
import {useUser} from 'web/hooks/use-user'
import {useLocale, useT} from 'web/lib/locale'
import {statsHref} from 'web/lib/marketing-stats'
import {cn} from 'web/lib/util/cn'
import {startSignup} from 'web/lib/util/signup'

/**
 * The blocks of the home page below the animation (docs/ui-redesign-plan.md, phase 6): who is here,
 * why it can be relied on, the spaces, and the last call. Each takes its words as props, so a space's
 * landing page is the same blocks with that space's content.
 */

/** One block of the page: a hairline above, the same vertical rhythm for all of them. */
export function HomeBlock(props: {id?: string; className?: string; children: ReactNode}) {
  const {id, className, children} = props
  return (
    <section id={id} className={cn('border-line border-t py-14 sm:py-20', className)}>
      {children}
    </section>
  )
}

/**
 * The one button of the page: sign-up, in the hero and again at the foot. Nothing else on the page
 * is a button, so nothing competes with it. On a space's page it carries the space into onboarding.
 * A signed-in member gets no button: they have a profile.
 */
export function WriteProfileButton(props: {space?: SpaceSlug; className?: string}) {
  const {space, className} = props
  const t = useT()
  const user = useUser()
  if (user) return null
  return (
    <Button
      color="signup"
      size="2xl"
      className={className}
      onClick={() => startSignup(space)}
      ref={trackSignUpCta as any}
      data-testid="home-write-profile"
    >
      {t('home.cta.write_profile', 'Write your profile')}
    </Button>
  )
}

/** Below these, block 4 makes its point about the saved search without the two counts. */
// Switched off with the fact that reads them ("People are here, and they answer" in `RelyOnIt`).
// const MIN_HERE_MEMBERS = 100
// const MIN_HERE_ACTIVE = 30

/** A member's first name: the row and the quote are introductions, not bylines. */
const firstName = (name: string) => name.trim().split(/\s+/)[0]

function MemberPhoto(props: {member: PublicSpotlight; sizes: string; className?: string}) {
  const {member, sizes, className} = props
  return (
    <div className={cn('bg-surface-sunken relative overflow-hidden', className)}>
      {member.photoUrl && (
        <Image src={member.photoUrl} alt="" fill sizes={sizes} className="object-cover" />
      )}
    </div>
  )
}

/**
 * Between blocks 2 and 3. Two short testimonials right under the story, whose people are made up:
 * what happened to real members, before the numbers. In a smaller type than the closing quote, so
 * the two do not compete with it. Two or none (`pickStoryTestimonials`).
 */
export function MembersSay({testimonials}: {testimonials: PublicTestimonial[]}) {
  const t = useT()
  if (!testimonials.length) return null
  return (
    <HomeBlock id="members-say">
      <h2 className={sectionTitle}>{t('home.members_say.heading', 'What members say')}</h2>
      <div className="mt-8 grid gap-10 lg:grid-cols-2 lg:gap-x-16">
        {testimonials.map((testimonial) => (
          <TestimonialExcerpt key={testimonial.id} testimonial={testimonial} small />
        ))}
      </div>
    </HomeBlock>
  )
}

/**
 * Block 3. The numbers first, each one a sentence a visitor could repeat, then four or five members
 * with their photo, first name, city and headline. Numbers and no adjectives: "62% atheist or
 * agnostic" tells a visitor they would not be the odd one out here, which "open-minded" never does.
 * (That figure has since left the main page for "words per profile": a belief told the other 40%
 * that they were the odd one out. The principle stands, with a number about what members do.)
 * A number below its floor is absent. The row has no floor (`MIN_MEMBER_ROW`, 0 since 2026-12-14):
 * it is shown with whoever consents, and absent only when nobody but the hero does.
 */
export function WhosHere(props: {
  content: HomeContent['whosHere']
  row: PublicSpotlight[]
  /** On a space's landing page, the breakdown links to the numbers of that space. */
  space?: SpaceSlug
}) {
  const {content, row, space} = props
  const t = useT()
  if (!content.numbers.length && !row.length) return null

  return (
    <HomeBlock id="whos-here">
      <h2 className={sectionTitle}>{content.heading}</h2>

      {!!content.numbers.length && (
        <>
          {/* Two columns even on a phone: one per row left half of each row empty and made the
              numbers alone about 180px taller than they need to be. */}
          <ul className="list-none pl-0 mt-8 grid grid-cols-2 gap-x-6 gap-y-5 sm:gap-x-10 lg:grid-cols-4">
            {content.numbers.map((sentence) => (
              <li key={sentence} className="border-line-strong border-l-2 pl-4">
                <StatSentence sentence={sentence} />
              </li>
            ))}
          </ul>
          {/* Right under the numbers it breaks down. Below the member row it sat ~500px away on a
              phone and read as a link about the members. */}
          <p className="mt-6 text-body">
            <Link href={statsHref(space)} className={cn('text-accent-fg', linkClass)}>
              {t('home.whos_here.link', 'The full breakdown')}
            </Link>
          </p>
        </>
      )}

      {!!row.length && (
        <>
          <MemberRow row={row} />
          <p className="text-fg-muted mt-4 text-small">{content.rowNote}</p>
        </>
      )}
    </HomeBlock>
  )
}

/**
 * Scrolls sideways on a phone, where five portraits side by side would be thumbnails. 144px cards
 * there, so two fit whole and a sliver of the third says the row scrolls; snapping keeps a card from
 * resting half cut at the left edge, and the right edge fades while there are members left to scroll
 * to, thinning out as the last one comes in. From lg it is a grid with nothing to scroll.
 *
 * Also the row of faces in "Who is here" on the about page, with the same members: `className`
 * replaces the space above it there.
 */
export function MemberRow({row, className}: {row: PublicSpotlight[]; className?: string}) {
  const ref = useRef<HTMLUListElement>(null)
  useScrollEndFade(ref)
  return (
    <ul
      ref={ref}
      className={cn(
        'list-none pl-0 mt-12 flex gap-4 overflow-x-auto pb-2 [scrollbar-width:none]',
        'snap-x snap-mandatory scroll-px-4 sm:scroll-px-0',
        '-mx-4 px-4 sm:mx-0 sm:px-0 lg:grid lg:snap-none lg:overflow-visible',
        scrollEndFade,
        'lg:[mask-image:none]',
        row.length === 5 ? 'lg:grid-cols-5' : 'lg:grid-cols-4',
        className,
      )}
    >
      {row.map((member) => (
        <li key={member.id} className="w-36 shrink-0 snap-start sm:w-44 lg:w-auto">
          <MemberCard member={member} />
        </li>
      ))}
    </ul>
  )
}

/**
 * A number and what it counts, the number set large. The sentence arrives whole and translated
 * ("44% vegetarian or vegan"); its leading figure is lifted out here, so word order stays the
 * translator's and a language that puts the figure elsewhere simply renders as a plain sentence.
 */
function StatSentence({sentence}: {sentence: string}) {
  const match = sentence.match(/^([\d.,\s]*\d\s?%?)\s+(.*)$/)
  // One figure per sentence. A sentence that carries several (the four paths of the Impact space)
  // stays a sentence: lifting its first number would promote one path and bury the other three.
  const severalFigures = !!match && /\d/.test(match[2])
  if (!match || severalFigures) return <p className="text-fg text-body">{sentence}</p>
  return (
    <p className="text-fg-muted text-body">
      <span className="font-heading text-fg block text-headline font-semibold">{match[1]}</span>
      {match[2]}
    </p>
  )
}

function MemberCard({member}: {member: PublicSpotlight}) {
  const location = formatSpotlightLocation({city: member.city, country: null})
  const card = (
    <article className="group">
      <MemberPhoto
        member={member}
        sizes="(min-width: 1024px) 18vw, (min-width: 640px) 176px, 144px"
        className="aspect-4/5 rounded-media"
      />
      <p className="text-fg mt-3 text-body font-semibold">{firstName(member.name)}</p>
      {location && <p className="text-fg-muted text-small">{location}</p>}
      {/* Two lines on a phone: under a 144px photo, three lines of grey were most of the reading
          in the block, and the photo is meant to be the subject. */}
      {member.headline && (
        <p className="text-fg-muted mt-1.5 line-clamp-2 text-small sm:line-clamp-3">
          {member.headline}
        </p>
      )}
    </article>
  )
  if (!member.username) return card
  return (
    <Link
      href={`/${member.username}`}
      className="focus-visible:ring-focus block rounded-media focus:outline-hidden focus-visible:ring-2 focus-visible:ring-offset-2"
    >
      {card}
    </Link>
  )
}

/**
 * Block 4, the same on every page. Compass presents itself as a project (donations, volunteers, no
 * investors), which is what makes "no ads, no hidden algorithm" believable, and which raises three
 * doubts in someone deciding whether to spend an hour on a profile: that it will vanish, that it is
 * empty, that nobody answers for it. One fact against each, after the incentive that explains all of
 * them. Facts and figures, not reassurance: a number is what makes a promise checkable.
 */
// `_props`: the numbers are passed in for the fourth fact, "People are here, and they answer", which
// is switched off (it is the last, commented entry of `facts`). Its text is kept here as a comment
// with the two floors above: to bring the fact back, take `{stats}` from the props again and
// uncomment the three together.
export function RelyOnIt(_props: {stats: Stats | null}) {
  const t = useT()
  // const {locale} = useLocale()

  // const here =
  //   // Both figures or neither: "0 of them here in the last month" under this heading would argue
  //   // against it, and a number that reads as empty is left out, not shown small.
  //   stats && stats.profiles >= MIN_HERE_MEMBERS && stats.activeMembers >= MIN_HERE_ACTIVE
  //     ? t(
  //         'home.rely.here.text',
  //         '{members} members, {activeMembers} of them here in the last month. Where nobody near you fits yet, save your search and we email you the day someone does.',
  //         {
  //           members: stats.profiles.toLocaleString(locale),
  //           activeMembers: stats.activeMembers.toLocaleString(locale),
  //         },
  //       )
  //     : t(
  //         'home.rely.here.text_no_numbers',
  //         'Where nobody near you fits yet, save your search and we email you the day someone does.',
  //       )

  const facts = [
    // The first fact is the proof of the heading since 2026-12-24: what Compass is paid by, then
    // where to check it. Until then it was "We work in the open".
    // {
    //   title: t('home.rely.hidden.title', 'We work in the open'),
    //   text: t(
    //     'home.rely.hidden.text',
    //     'No ads, no investors, no paid tier. The scoring code and our financials are public.',
    //   ),
    // },
    {
      title: t('home.rely.income.title', 'Donations are our only income'),
      text: t(
        'home.rely.income.text',
        'No ads, no subscription, no profit-hungry investors. Our financials and code are public.',
      ),
    },
    {
      title: t('home.rely.lasts.title', "We won't shut down"),
      text: t(
        'home.rely.lasts.text',
        'Running Compass costs less than $100 a month. The founder pays it himself, whatever donations come in.',
      ),
    },
    {
      title: t('home.rely.person.title', 'Our team is available'),
      text: t(
        'home.rely.person.text',
        'We review reports and data requests within a business day. Write to {address}.',
        {
          address: supportEmail,
        },
      ),
    },
    // {title: t('home.rely.here.title', 'People are here, and they answer'), text: here},
  ]

  const links = [
    // {href: '/compatibility-score', label: t('home.rely.link.score', 'How the score works')},
    // {href: '/financials', label: t('home.rely.link.books', 'The books')},
    {href: '/about', label: t('home.rely.link.about', 'How we do it')},
  ]

  return (
    <HomeBlock id="rely">
      <h2 className={cn(sectionTitle, 'max-w-2xl')}>
        {/* {t('home.rely.heading', 'We earn nothing by keeping you here')} */}
        {t('home.rely.heading.v2', "We earn nothing while you're still looking")}
      </h2>
      {/* The one line of the page about the other ways of being paid (2026-12-24). It is about a
          way of earning money and names no app (docs/page-roles.md, "Facts that several pages
          state"); the full argument is on /values. */}
      {/* `max-w-xl`, as the line under the next block's heading: at `max-w-2xl` its first line
          ran to about 89 characters. */}
      <p className="text-fg-muted mt-3 max-w-xl text-body">
        {t(
          'home.rely.models',
          'An app paid by subscription earns from every month you stay single. One paid by ads earns from every hour you scroll.',
        )}
      </p>
      {/* As many columns as facts, so three fill the width instead of leaving a fourth empty. Three
          go side by side from md (two then one would leave an orphan), with a wider gap from lg. */}
      <dl
        className={cn(
          'mt-8 grid gap-x-10 gap-y-8',
          facts.length === 4
            ? 'sm:grid-cols-2 lg:grid-cols-4'
            : // Without the wider gap from `xl` (6rem) since 2026-12-24: "Donations are our only
              // income" needs about 260px, and the columns it left at 1280px were 252px wide, so
              // that title alone took two lines.
              'md:grid-cols-3 lg:gap-x-16',
        )}
      >
        {/* Each fact shares the two rows of the list (title, text), so where a title does wrap,
            on a narrower window or in French, the three texts still start on one line. */}
        {facts.map((fact) => (
          <div key={fact.title} className="md:row-span-2 md:grid md:grid-rows-subgrid md:gap-y-0">
            <dt className={itemTitle}>{fact.title}</dt>
            <dd className="text-fg-muted mt-2 text-body">{fact.text}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-body">
        {links.map((link) => (
          <Link key={link.href} href={link.href} className={cn('text-accent-fg', linkClass)}>
            {link.label}
          </Link>
        ))}
      </p>
    </HomeBlock>
  )
}

/**
 * Block 5 of the main page: a door for the vegan or impact-minded visitor who landed on the general
 * page. The only place on it where "vegan" and "impact" appear as labels. The wording stays neutral
 * here: non-vegans read this page, and the register of the vegan pages would read as an accusation
 * from Compass itself (docs/spaces.md §9.2).
 *
 * Under each space, the faces of a few of its members and how many there are: who is behind the
 * door, which an icon or a drawing could not say. Each is absent below its floor, as everywhere on
 * the page; the title, the line and the link stand on their own.
 */
export function SpacesBlock(props: {
  stats: Stats | null
  faces: Record<SpaceSlug, PublicSpotlight[]> | undefined
}) {
  const {stats, faces} = props
  const t = useT()
  const {locale} = useLocale()
  const fmt = (n: number) => n.toLocaleString(locale)
  const veganLine = useSpaceTagline('vegan')
  const impactLine = useSpaceTagline('impact')
  const covidLine = useSpaceTagline('covid-conscious')
  const vegan = stats?.spaces?.vegan
  const impact = stats?.spaces?.impact
  const covid = stats?.spaces?.['covid-conscious']
  // The Covid-conscious space opened with nobody in it (docs/covid-conscious-space.md §6), and a door
  // on this page to a near-empty room breaks a space's third promise on the first visit
  // (docs/spaces.md §2). So unlike the two others it is listed here only once it holds enough
  // members for its count to be shown. `/spaces` lists it from the start, for whoever looks for it.
  const covidShown = !!covid && covid.members >= MIN_SPACE_COUNT_SHOWN

  const veganCount =
    vegan && vegan.members >= MIN_SPACE_COUNT_SHOWN
      ? vegan.countries >= 2
        ? t('home.spaces.vegan.count', '{members} vegans across {countries} countries', {
            members: fmt(vegan.members),
            countries: fmt(vegan.countries),
          })
        : t('home.spaces.vegan.count_members', '{members} vegans', {members: fmt(vegan.members)})
      : null
  const impactCount =
    impact && impact.members >= MIN_SPACE_COUNT_SHOWN
      ? // The effective altruists, not the verified members: "1 verified" under 74 members said that
        // 73 were not, where this names who the space has drawn, as "vegans" does beside it. The
        // same count as on the space's own page (`Stats.spaces.impact.effectiveAltruists`).
        impact.effectiveAltruists > 0
        ? t(
            'home.spaces.impact.count_effective_altruists',
            '{members} members, {count} effective altruists',
            {members: fmt(impact.members), count: fmt(impact.effectiveAltruists)},
          )
        : t('home.spaces.impact.count_members', '{members} members', {
            members: fmt(impact.members),
          })
      : null

  const cards = [
    {
      space: 'vegan' as const,
      title: t('home.spaces.vegan.title', 'The Vegan space'),
      line: veganLine,
      count: veganCount,
      link: t('home.spaces.vegan.link', 'Visit the Vegan space'),
    },
    {
      space: 'impact' as const,
      title: t('home.spaces.impact.title', 'The Impact space'),
      line: impactLine,
      count: impactCount,
      link: t('home.spaces.impact.link', 'Visit the Impact space'),
    },
    ...(covidShown
      ? [
          {
            space: 'covid-conscious' as const,
            title: t('home.spaces.covid-conscious.title', 'The Covid-conscious space'),
            line: covidLine,
            count:
              covid.countries >= 2
                ? t(
                    'home.spaces.covid-conscious.count',
                    '{members} members across {countries} countries',
                    {members: fmt(covid.members), countries: fmt(covid.countries)},
                  )
                : t('home.spaces.covid-conscious.count_members', '{members} members', {
                    members: fmt(covid.members),
                  }),
            link: t('home.spaces.covid-conscious.link', 'Visit the Covid-conscious space'),
          },
        ]
      : []),
  ]
  return (
    <HomeBlock id="spaces">
      <h2 className={sectionTitle}>
        {cards.length === 2
          ? t('home.spaces.heading', 'Two spaces inside Compass')
          : t('home.spaces.heading_three', 'Three spaces inside Compass')}
      </h2>
      <p className="text-fg-muted mt-3 max-w-xl text-body">
        {t('home.spaces.lead', 'A space is reserved for people who share the same way of living.')}
      </p>
      {/* A list of two, not two cards: each under a hairline, as on /spaces. Side by side from md,
          so the block uses the page's width instead of a narrow column with half the page empty. */}
      <ul
        className={cn(
          'list-none pl-0 mt-8 grid gap-x-12 md:grid-cols-2',
          cards.length === 3 && 'lg:grid-cols-3',
        )}
      >
        {cards.map((card) => {
          const members = faces?.[card.space] ?? []
          return (
            <li key={card.space} className="border-line border-t py-6">
              <h3 className={itemTitle}>{card.title}</h3>
              <p className="text-fg-muted mt-1.5 text-body">{card.line}</p>
              <SpaceFaces members={members} className="mt-5" />
              {card.count && (
                <p className={cn('text-fg text-small', members.length ? 'mt-3' : 'mt-4')}>
                  {card.count}
                </p>
              )}
              <p className="mt-3 text-body">
                <Link
                  href={SPACES[card.space].href}
                  className={cn('text-accent-fg font-medium', linkClass)}
                >
                  {card.link}
                </Link>
              </p>
            </li>
          )
        })}
      </ul>
      {/*<p className="mt-6 text-body">*/}
      {/*  <Link href="/spaces" className={cn('text-accent-fg', linkClass)}>*/}
      {/*    {t('home.spaces.all', 'All spaces')}*/}
      {/*  </Link>*/}
      {/*</p>*/}
    </HomeBlock>
  )
}

/**
 * The faces of a few members of one space, under its name: on the home page's block 5 and on
 * `/spaces`. Nothing when there are none (no consenting member of the space; `MIN_SPACE_FACES`
 * is 0, so one is enough).
 */
export function SpaceFaces(props: {members: PublicSpotlight[]; className?: string}) {
  const {members, className} = props
  if (!members.length) return null
  return (
    // Decorative: the people are named on their profiles and on the space's page, and a
    // screen reader gets the count below, which says the same thing in words.
    <ul className={cn('list-none pl-0 flex gap-3', className)} aria-hidden>
      {members.map((member) => (
        <li key={member.id}>
          <MemberPhoto
            member={member}
            sizes="80px"
            // The field radius, not the media one: 2rem is half a 64px tile, which
            // turned the photos into circles on a phone and squircles on a desktop.
            // 80px only from lg: between md and lg the two columns are ~344px wide,
            // and four 80px tiles with their gaps need 356.
            className="size-16 rounded-field lg:size-20"
          />
        </li>
      ))}
    </ul>
  )
}

/**
 * Block 6. A member's own words beside the second and last sign-up button. Without a testimonial to
 * quote the line and the button stand alone: the placement is left out, never filled.
 *
 * The words are always a testimonial, one a moderator has cut for the home page (`testimonial`): by
 * this block the page has shown members' own profiles three times, and what it has not shown is a
 * member saying how Compass compares. It was a passage of a member's profile where no testimonial
 * had been cut, until 2026-12-09: that showed a profile once more, and on a page with few members
 * the same face again.
 *
 * On a space's page the testimonial is one a moderator has set to that space (`homeSpace`) where
 * there is one, and the highest ranked of all otherwise (`homeTestimonialsProps`,
 * `pickHomeTestimonial`). So the person quoted there is not always a member of the space; the line
 * under the words says "a member", which is true of both.
 */
export function LastCall(props: {
  content: HomeContent['lastCall']
  testimonial?: PublicTestimonial | null
  space?: SpaceSlug
}) {
  const {content, space} = props
  const testimonial = props.testimonial?.homeExcerpt ? props.testimonial : null
  return (
    <HomeBlock id="join" className="pb-24">
      {/* The button's column only as wide as its line, the quote taking the rest: with fixed shares */}
      {/* (3fr and 2fr), the right-aligned line left four times the side margin empty at 125% zoom. */}
      {/* The quote stops at 42rem, under 80 characters a line; from 1600px the line takes the width */}
      {/* beyond that on one line, rather than leaving it to the gap. */}
      <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-x-16">
        {testimonial ? <TestimonialExcerpt testimonial={testimonial} /> : <div />}
        <div className="flex flex-col items-start gap-5 lg:items-end lg:text-right">
          <p className={cn(screenTitle, 'text-balance lg:max-w-xs min-[1600px]:max-w-none')}>
            {content.line}
          </p>
          <WriteProfileButton space={space} />
        </div>
      </div>
    </HomeBlock>
  )
}

/**
 * A testimonial in the last block or under the story: the passage a moderator cut from it
 * (`homeExcerpt`), who wrote it, and a link to the whole of it on the wall.
 *
 * The link is not optional. The passage leaves out part of what the member wrote, `[…]` says where,
 * and the wall says its testimonials are published unedited: the reader has to be one click from
 * the whole text, reservations included, for the cut not to be a way of hiding them.
 *
 * Laid out as the profile passage it replaced (same type, the photo in the same place): a
 * `QuoteFigure`.
 *
 * In the reader's language where the passage has a translation (`localizeTestimonial`). The line
 * under it then says "translated": these are no longer the member's own words, and the link leads
 * to a card where the original is one click away.
 */
function TestimonialExcerpt(props: {
  testimonial: PublicTestimonial
  /** One of the two under the story (`MembersSay`), rather than the closing quote. */
  small?: boolean
}) {
  const {testimonial, small} = props
  const t = useT()
  const {locale} = useLocale()
  const {author} = testimonial
  const {homeExcerpt, excerptTranslated} = localizeTestimonial(testimonial, locale)
  return (
    <QuoteFigure
      quote={homeExcerpt ?? ''}
      small={small}
      // No photo for an anonymous one: a placeholder face beside a quote is a face all the same.
      photo={
        author && (
          <Avatar
            username={author.username ?? undefined}
            avatarUrl={author.avatarUrl}
            size="xl"
            noLink
            className={cn('size-12', !small && 'sm:size-24')}
          />
        )
      }
    >
      {author
        ? t('home.last_call.testimonial_by', '{name}, a member', {
            name: firstName(author.name),
          })
        : t('testimonials.anonymous', 'A member, anonymously')}
      {excerptTranslated && <> ({t('testimonials.translation.tag', 'translated')})</>}
      <Link
        href={`/testimonials#${testimonialAnchor(testimonial.id)}`}
        className={cn('text-accent-fg mt-1 block w-fit', linkClass)}
      >
        {t('home.last_call.testimonial_full', 'Read it in full')}
      </Link>
    </QuoteFigure>
  )
}

/**
 * The quote of the last block, a testimonial: the words in the heading
 * face, the member's photo, and under the words the line that says whose they are.
 *
 * On a phone the words take the whole width, and the photo, small, sits under them on the row of
 * that line. Beside the words, an 80px photo left them two thirds of a 390px screen: about 25
 * characters a line, and a testimonial of five sentences ran to sixteen lines. Under the words and
 * not above them: the quote is what the block is for, and "Read it in full" only means something
 * to a reader who has read the passage. From `sm` the photo stands beside the words at full size.
 *
 * One photo that the layout moves, rather than two of which one is hidden. In the markup it comes
 * after the words, which is the order on a phone and the order a screen reader should have.
 *
 * On a phone it is a wrapping flex row and not a grid with the words across two columns: a grid
 * shares the width of an item that spans two `auto` columns between them, so wherever the column
 * template is not applied (a stylesheet older than the markup did it during a hot reload) the photo's
 * column took half the width and the caption started in the middle of the screen. No item spans
 * two columns from `sm` either. There the second row is the flexible one so that, beside a quote
 * shorter than the photo, the spare height goes under the caption and not between it and the words.
 *
 * `small` is a quote of the pair under the story: the phone's layout at every width, in smaller type.
 */
function QuoteFigure(props: {
  photo?: ReactNode
  quote: string
  small?: boolean
  children: ReactNode
}) {
  const {photo, quote, small, children} = props
  return (
    <figure
      className={cn(
        photo && 'flex flex-wrap items-center gap-3',
        photo && small && 'content-start',
        photo &&
          !small &&
          'sm:grid sm:grid-cols-[auto_minmax(0,1fr)] sm:grid-rows-[auto_1fr] sm:items-start sm:gap-x-5',
      )}
    >
      <blockquote
        className={cn(
          'font-heading text-fg max-w-2xl text-pretty',
          // `text-title` shrinks to the size of `text-lead` on a phone, so the pair steps down there.
          small ? 'text-body lg:text-lead' : 'text-title',
          // The whole width, so that the photo and the caption wrap to a row of their own.
          photo && 'w-full sm:col-start-2 sm:row-start-1',
        )}
      >
        “{quote}”
      </blockquote>
      {photo && (
        // `flex`: the avatar is an inline-block, and in a plain block it would stand on a text
        // baseline with a few pixels of descender under it.
        <div className="flex shrink-0 sm:col-start-1 sm:row-span-2 sm:row-start-1">{photo}</div>
      )}
      <figcaption
        className={cn(
          'text-fg-muted text-small',
          photo ? 'min-w-0 flex-1 sm:col-start-2 sm:row-start-2' : 'mt-3',
        )}
      >
        {children}
      </figcaption>
    </figure>
  )
}
