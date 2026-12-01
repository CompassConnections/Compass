import {HeartIcon} from '@heroicons/react/24/solid'
import {defaultLocale} from 'common/constants'
import {localizeTestimonial, PublicTestimonial} from 'common/testimonials/testimonials'
import Link from 'next/link'
import {ReactNode, useState} from 'react'
import {itemTitle} from 'web/components/widgets/headings'
import {linkClass} from 'web/components/widgets/site-link'
import {useIsClient} from 'web/hooks/use-is-client'
import {useLocale, useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

import {Avatar} from '../widgets/avatar'
import {RatingStars} from './rating-stars'

/**
 * A testimonial written on the way out, after saying they found someone here, is the only one that is
 * also an outcome — so it gets the badge, and everything else stays quiet. If every card were
 * highlighted none of them would be. The badge is the whole highlight: it used to come with a gold
 * tint and ring as well, which on a wall with several of them was gold as a tint on everything.
 */
const isFoundSomeone = (t: PublicTestimonial) => t.source === 'deletion_survey'

function MonthYear({iso}: {iso: string}) {
  const {locale: userLocale} = useLocale()
  // The default locale until mounted: the page is built statically in English, and formatting in the
  // reader's locale on the first client render ("Oktober" against the server's "October") is a
  // hydration mismatch that took down the German and French pages. Same fix as the press page.
  const locale = useIsClient() ? userLocale : defaultLocale
  // Month and year, never a day. A testimonial is not a status update, and an exact date invites the
  // reader to work out how long ago it was instead of reading it.
  return (
    <time dateTime={iso} className="text-caption text-fg-muted">
      {new Date(iso).toLocaleDateString(locale, {month: 'long', year: 'numeric'})}
    </time>
  )
}

/**
 * The heart alone: the page header carries the one line that says what it means, so spelling it out
 * again on every card was the same sentence repeated down the wall. The label stays for screen
 * readers and as a tooltip.
 */
export function FoundSomeoneBadge() {
  const t = useT()
  const label = t('testimonials.badge.found_someone', 'Found someone on Compass')
  return (
    <HeartIcon
      className="size-icon-sm text-accent-fg"
      role="img"
      aria-label={label}
      title={label}
    />
  )
}

/** The id of a testimonial's card on the wall, for a link to it (`/testimonials#testimonial-12`). */
export const testimonialAnchor = (id: number) => `testimonial-${id}`

/**
 * One card on the wall.
 *
 * Not a box: a quote under a hairline, because the places it appears (the wall, the teaser, the admin
 * queue) are all lists, and a list is rows between hairlines rather than a stack of cards
 * (docs/ui-guidelines.md §3).
 *
 * `break-inside-avoid` is load-bearing: the wall is a CSS-columns masonry, and without it a card is
 * free to split across the column boundary mid-sentence.
 *
 * `children` is where the moderation strip injects its approve/reject row, so a moderator reviews the
 * exact card the public will see rather than a table row that approximates it.
 *
 * A reader in another language is shown the translation where there is one (`localizeTestimonial`).
 * The wall says its testimonials are published unedited, so the card then says that this is our
 * translation and gives the member's own words back at one click.
 */
export function TestimonialCard({
  testimonial,
  children,
  className,
}: {
  testimonial: PublicTestimonial
  children?: ReactNode
  className?: string
}) {
  const t = useT()
  const {locale} = useLocale()
  const {author, rating, createdTime} = testimonial
  const localized = localizeTestimonial(testimonial, locale)
  const [showOriginal, setShowOriginal] = useState(false)
  const {headline, body} = showOriginal ? testimonial : localized
  const featured = isFoundSomeone(testimonial)

  return (
    <figure
      // What the home page's excerpt links to ("Read it in full"). The margin keeps the card clear of
      // the top of the window when the link lands on it.
      id={testimonialAnchor(testimonial.id)}
      className={cn(
        'break-inside-avoid border-t border-line pt-6 scroll-mt-24',
        // The quiet card and the found-someone one differ by the badge only — same rule, same spacing,
        // same type. A second card shape would read as a different kind of content rather than a
        // highlight.
        className,
      )}
    >
      {/* The heart rides on the stars' line rather than taking a line of its own above them. */}
      {(featured || rating !== null) && (
        <div className="mb-3 flex items-center gap-3">
          {rating !== null && <RatingStars rating={rating} />}
          {featured && <FoundSomeoneBadge />}
        </div>
      )}

      {headline && <div className={cn(itemTitle, 'mb-2')}>{headline}</div>}

      {/* The oversized decorative quotation mark that sat behind the text is gone: the <blockquote> is
          the quotation, and a faint glyph on every card was decoration repeated down the wall. */}
      <blockquote className="text-body leading-relaxed text-fg">
        <p className="whitespace-pre-line">{body}</p>
      </blockquote>

      {localized.translated && (
        <p className="mt-3 text-caption text-fg-muted">
          {!showOriginal && <>{t('testimonials.translation.note', 'Translated by Compass.')} </>}
          <button
            type="button"
            className={linkClass}
            onClick={() => setShowOriginal((shown) => !shown)}
          >
            {showOriginal
              ? t('testimonials.translation.show_translation', 'Show the translation')
              : t('testimonials.translation.show_original', 'Show the original')}
          </button>
        </p>
      )}

      {/* No rule above the author: the card already sits under one, and a divider inside a block
          between dividers is one too many. */}
      <figcaption className="mt-5 flex items-center gap-3">
        {author ? (
          <>
            <Avatar
              username={author.username ?? undefined}
              avatarUrl={author.avatarUrl}
              size="sm"
              noLink={!author.username}
            />
            <div className="min-w-0 flex-1">
              <div className="text-fg truncate text-small font-medium">
                {author.username ? (
                  <Link href={`/${author.username}`} className={linkClass}>
                    {author.name}
                  </Link>
                ) : (
                  author.name
                )}
              </div>
              <MonthYear iso={createdTime} />
            </div>
          </>
        ) : (
          <>
            <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-sunken text-caption font-medium text-fg-muted">
              ?
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-small font-medium text-fg-muted">
                {t('testimonials.anonymous', 'A member, anonymously')}
              </div>
              <MonthYear iso={createdTime} />
            </div>
          </>
        )}
      </figcaption>

      {children}
    </figure>
  )
}
