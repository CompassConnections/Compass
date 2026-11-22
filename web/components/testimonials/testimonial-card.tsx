import {HeartIcon} from '@heroicons/react/24/solid'
import {PublicTestimonial} from 'common/testimonials/testimonials'
import Link from 'next/link'
import {ReactNode} from 'react'
import {useLocale, useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

import {Avatar} from '../widgets/avatar'
import {RatingStars} from './rating-stars'

/**
 * A testimonial written on the way out, after saying they found someone here, is the only one that is
 * also an outcome — so it gets the warm treatment and the badge, and everything else stays quiet. If
 * every card were highlighted none of them would be.
 */
const isFoundSomeone = (t: PublicTestimonial) => t.source === 'deletion_survey'

function MonthYear({iso}: {iso: string}) {
  const {locale} = useLocale()
  // Month and year, never a day. A testimonial is not a status update, and an exact date invites the
  // reader to work out how long ago it was instead of reading it.
  return (
    <time dateTime={iso} className="text-fg-subtle text-caption">
      {new Date(iso).toLocaleDateString(locale, {month: 'long', year: 'numeric'})}
    </time>
  )
}

export function FoundSomeoneBadge() {
  const t = useT()
  return (
    <span className="bg-accent-soft text-accent-fg dark:bg-surface-inverse/40 dark:text-accent inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-caption font-semibold">
      <HeartIcon className="size-icon-xs" aria-hidden />
      {t('testimonials.badge.found_someone', 'Found someone on Compass')}
    </span>
  )
}

/**
 * One card on the wall.
 *
 * `break-inside-avoid` is load-bearing: the wall is a CSS-columns masonry, and without it a card is
 * free to split across the column boundary mid-sentence.
 *
 * `children` is where the moderation strip injects its approve/reject row, so a moderator reviews the
 * exact card the public will see rather than a table row that approximates it.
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
  const {author, headline, body, rating, createdTime} = testimonial
  const featured = isFoundSomeone(testimonial)

  return (
    <figure
      className={cn(
        'break-inside-avoid rounded-card p-6 transition-shadow duration-200',
        // The quiet card and the warm one differ by ring and tint only — same radius, same padding, same
        // type. A second card shape would read as a different kind of content rather than a highlight.
        featured
          ? 'from-accent-soft ring-focus/70 dark:from-surface-inverse/20 dark:ring-accent/50 bg-linear-to-br to-surface ring-1'
          : 'bg-surface ring-line/70 ring-1',
        className,
      )}
    >
      {featured && (
        <div className="mb-3">
          <FoundSomeoneBadge />
        </div>
      )}

      {rating !== null && <RatingStars rating={rating} className="mb-3" />}

      {headline && (
        <div className="text-fg mb-2 text-body font-semibold leading-snug">{headline}</div>
      )}

      <blockquote className="text-fg relative text-body leading-relaxed">
        {/* Decorative only — the real quotation is the <blockquote>, and a screen reader announcing a
            stray glyph before every card is noise. */}
        <span
          aria-hidden
          className="text-accent/15 pointer-events-none absolute -left-1 -top-6 select-none font-serif text-display leading-none"
        >
          &ldquo;
        </span>
        <p className="relative whitespace-pre-line">{body}</p>
      </blockquote>

      <figcaption className="border-line/70 mt-5 flex items-center gap-3 border-t pt-4">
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
                  <Link href={`/${author.username}`} className="hover:text-accent-fg">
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
            <div className="bg-page text-fg-subtle flex size-8 shrink-0 items-center justify-center rounded-full text-caption font-semibold">
              ?
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-fg-subtle truncate text-small font-medium italic">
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
