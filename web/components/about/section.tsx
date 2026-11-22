import {ReactNode} from 'react'
import {eyebrow} from 'web/components/widgets/surface'
import {cn} from 'web/lib/util/cn'

/**
 * Section chrome for the about page, extracted so that blocks which may render nothing can own their
 * own heading.
 *
 * That is the whole reason this is not still inline in `pages/about.tsx`: several blocks on that page
 * are live-queried and return null when the data is missing (`MemberGrowth`, `StatBand`,
 * `RepoActivity`). A heading and a divider left behind by an absent block is worse
 * than no section at all, so the label has to be inside the thing that decides whether to render.
 *
 * The surface/rhythm tokens this used to own now live in `widgets/surface.tsx`, because `/home` uses
 * them too. What is left here is the chrome specific to the about page's left-aligned, rule-trailing
 * section headings.
 */

export function SectionLabel({children}: {children: ReactNode}) {
  return (
    <div className="flex items-center gap-3 mb-5">
      <span className={cn(eyebrow, 'text-fg-muted shrink-0')}>{children}</span>
      <div className="flex-1 h-px bg-linear-to-r from-surface-sunken to-transparent" />
    </div>
  )
}

export function Divider() {
  return (
    <div className="h-px bg-linear-to-r from-transparent via-surface-sunken to-transparent my-10" />
  )
}
