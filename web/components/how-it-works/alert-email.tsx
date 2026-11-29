import {AboutFigure} from 'web/components/about/about-layout'
import {surface} from 'web/components/widgets/surface'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

function Person(props: {name: string; handle: string}) {
  return (
    <div className="flex items-center gap-2.5">
      <span
        aria-hidden
        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-sunken text-small font-medium text-fg-muted"
      >
        {props.name.charAt(0)}
      </span>
      <span className="min-w-0">
        <span className="block text-small font-medium text-fg">{props.name}</span>
        <span className="block text-caption text-fg-muted">{props.handle}</span>
      </span>
    </div>
  )
}

/**
 * The saved-search alert, shown as the email it sends.
 *
 * A static rendering in the site's own tokens of what `backend/email/emails/new-search-alerts.tsx`
 * produces: the subject as the heading, the saved search as a section title, one member per row,
 * and the button. The template itself is backend code and is not imported here. The subject and the
 * button reuse the email's own translation keys, so they read exactly as the email does in the
 * reader's language; the search and the two members are made up for the page, and the caption says
 * so.
 *
 * It replaces a screen recording of the same flow, which could follow neither the theme nor the
 * language and went stale with every change to the interface.
 *
 * As a margin figure since 2026-11-28 (Martin): the subject is the figure's title, small and hung
 * from a hairline like the other margin figures' titles, and the card under it holds the search and
 * the two members, side by side on one line. The button is gone: it started nothing on this page,
 * and a second button beside the text column competed with the real ones.
 */
export function AlertEmail() {
  const t = useT()
  return (
    <AboutFigure caption={t('about.how.alert_caption', 'The email a saved search sends.')}>
      {/*<p className="mb-3 mt-0 border-t border-line pt-3 text-small font-semibold text-fg">*/}
      {/*  {t('email.search_alerts.subject', 'People aligned with your values just joined')}*/}
      {/*</p>*/}
      <div className={cn(surface, 'p-4')}>
        <p className="m-0 text-small font-medium text-fg">
          {t('about.how.alert_search', 'Relationship, vegan, 27 to 36, within 60 miles of Bristol')}
        </p>
        {/* On one line; they wrap under each other only where the margin is too narrow for both. */}
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-3 border-t border-line pt-3">
          <Person name={t('about.how.alert_person1', 'Nora')} handle="@nora" />
          <Person name={t('about.how.alert_person2', 'Inès')} handle="@ines" />
        </div>
      </div>
    </AboutFigure>
  )
}
