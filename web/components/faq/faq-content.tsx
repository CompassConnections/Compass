'use client'

import {ChatBubbleLeftRightIcon, MagnifyingGlassIcon} from '@heroicons/react/24/outline'
import {discordLink} from 'common/constants'
import Link from 'next/link'
import {useEffect, useMemo, useRef, useState} from 'react'
import {AskBox} from 'web/components/assistant/ask-box'
import {buttonClass} from 'web/components/buttons/button'
import {TopicIndex} from 'web/components/doc/topic-index'
import {pageTitle, sectionTitle} from 'web/components/widgets/headings'
import {Input} from 'web/components/widgets/input'
import {MarkdownBody} from 'web/components/widgets/markdown-body'
import {surface} from 'web/components/widgets/surface'
import {FaqDoc, FaqQuestion, normalizeForSearch, toPlainText} from 'web/lib/faq'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

import {FaqItem} from './faq-item'

/**
 * The FAQ page body.
 *
 * Three things carry it, in order of how much they matter for a 22-question page:
 *
 * 1. **Search.** Collapsing the answers is what makes the page scannable, but it also breaks the
 *    browser's own find-in-page — so the search box is not a nicety here, it is the replacement for
 *    the thing collapsing took away. It matches question *and* answer text, and expands its hits.
 * 2. **Categories.** Twenty-two flat questions is a wall; five labelled groups with a sticky rail is
 *    a table of contents. The groups come from `##` headings in the markdown, so translators get them
 *    as ordinary text.
 * 3. **Deep links.** Every question has a slug id and the URL updates as you open one, so a support
 *    answer can be linked to directly instead of described.
 */
export function FaqContent({doc}: {doc: FaqDoc}) {
  const t = useT()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<Set<string>>(() => new Set())
  const [activeCategory, setActiveCategory] = useState<string | undefined>(doc.categories[0]?.id)
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({})

  // Built once per document rather than per keystroke: `toPlainText` runs over every answer, which is
  // wasted work to repeat on each of the ~20 renders a typed query produces.
  //
  // Question and answer only — deliberately *not* the category title. Folding the title in meant every
  // question in "Money & governance" answered a search for "governance", so a query for one topic word
  // returned four unrelated questions alongside the real hit. Navigating by topic is the rail's job.
  const index = useMemo(
    () =>
      doc.categories.flatMap((c) =>
        c.questions.map((q) => ({
          id: q.id,
          haystack: normalizeForSearch(`${q.question} ${toPlainText(q.answer)}`),
        })),
      ),
    [doc],
  )

  const matches = useMemo(() => {
    const terms = normalizeForSearch(query).split(/\s+/).filter(Boolean)
    if (!terms.length) return undefined
    // Every term must appear somewhere in the entry, in any order — "data safe" and "safe data" find
    // the same question. Substring rather than word-boundary matching, so "encrypt" finds
    // "encryption".
    return new Set(
      index.filter((e) => terms.every((term) => e.haystack.includes(term))).map((e) => e.id),
    )
  }, [index, query])

  const visibleCategories = useMemo(
    () =>
      doc.categories
        .map((c) => ({...c, questions: c.questions.filter((q) => !matches || matches.has(q.id))}))
        .filter((c) => c.questions.length > 0),
    [doc, matches],
  )

  const resultCount = visibleCategories.reduce((n, c) => n + c.questions.length, 0)

  const toggle = (q: FaqQuestion) => {
    setOpen((prev) => {
      const next = new Set(prev)
      if (next.has(q.id)) next.delete(q.id)
      else next.add(q.id)
      return next
    })
    // `replaceState` rather than a router push: opening a question should be linkable, but it is not
    // a navigation, and pushing would make Back walk through every card the reader expanded.
    if (typeof window !== 'undefined' && !open.has(q.id)) {
      window.history.replaceState(null, '', `#${q.id}`)
    }
  }

  // A search that returns three questions and leaves them all shut has answered nothing — the reader
  // then has to click each one. Any hit set small enough to read at once is opened outright.
  useEffect(() => {
    if (!matches || matches.size === 0 || matches.size > 6) return
    setOpen((prev) => new Set([...prev, ...matches]))
  }, [matches])

  // Deep links, on mount *and* on `hashchange`.
  //
  // The mount case is the shared link opened cold. The `hashchange` case is the same link followed by
  // someone already on /faq — a same-document navigation, so the component never remounts and the
  // browser scrolls to a question that is still collapsed. Back/forward between two question anchors
  // has the same shape. The rail's own `#cat-` links land here too and are ignored, since no question
  // carries that id.
  useEffect(() => {
    const openFromHash = () => {
      const id = decodeURIComponent(window.location.hash.replace('#', ''))
      if (!id) return
      setOpen((prev) => new Set([...prev, id]))
      // Deferred a frame: the panel has to be expanded before its position is worth measuring, or the
      // scroll lands short by the height of the answer.
      requestAnimationFrame(() =>
        document.getElementById(id)?.scrollIntoView({block: 'start', behavior: 'smooth'}),
      )
    }
    openFromHash()
    window.addEventListener('hashchange', openFromHash)
    return () => window.removeEventListener('hashchange', openFromHash)
  }, [])

  // Scroll-spy for the rail: the active category is the last one whose heading has crossed a line
  // near the top of the viewport.
  //
  // Not an IntersectionObserver, which is the reflex here and is wrong for it. An observer only fires
  // on a *crossing*, so once a section taller than the trigger band has scrolled past, nothing
  // intersects the band and the highlight sticks on whatever last entered it — which on this page
  // means the rail says "The basics" while you are reading "Vision & roadmap". Answers expand and
  // collapse under the reader too, moving every section below them, and a position check re-derives
  // the answer from scratch on the next scroll frame where an observer would need re-observing.
  useEffect(() => {
    const update = () => {
      const line = 140
      let active: string | undefined
      for (const [id, el] of Object.entries(sectionRefs.current)) {
        if (el && el.getBoundingClientRect().top <= line) active = id
      }
      setActiveCategory(active ?? visibleCategories[0]?.id)
    }
    update()
    window.addEventListener('scroll', update, {passive: true})
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [visibleCategories])

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 pt-12 pb-24">
      {/* ── Header ── */}
      <div className="mb-8">
        <h1 className={cn(pageTitle, 'mb-5 max-w-3xl')}>
          {t('faq.title', 'Frequently asked questions')}
        </h1>
        {/* One sentence in the markdown now. It was a six-line pitch that filled a phone's first
            screen before the search field; the pitch is `/about`'s job. */}
        {doc.intro && (
          <MarkdownBody className="max-w-2xl text-lead/7! text-fg-muted">{doc.intro}</MarkdownBody>
        )}
      </div>

      {/* ── Search ── */}
      {/* The shared search field (`Input searchIcon`): icon, clear button, pill, focus edge. This
          page had its own, with a card corner, a ring for an edge and a different focus. */}
      <Input
        searchIcon
        value={query}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setQuery(e.target.value)}
        placeholder={t('faq.search.placeholder', 'Search the FAQ…')}
        aria-label={t('faq.search.label', 'Search the FAQ')}
        className="w-full max-w-xl"
      />
      {/* Announced, not just shown: filtering happens with focus still in the input, so a screen
          reader user gets no signal that the page below them changed. */}
      <p aria-live="polite" className="mt-3 min-h-5 text-small text-fg-subtle">
        {query &&
          (resultCount === 0
            ? t('faq.search.none', 'No questions match. Try another word.')
            : // A separate key for one hit rather than one string with `{count}`. `t()` has no
              // pluralisation, so the single template renders "1 passende Fragen" in German and
              // "1 questions correspondantes" in French — wrong in both, and a search for a specific
              // term lands on exactly one hit often enough to be the common case.
              resultCount === 1
              ? t('faq.search.count_one', '1 matching question')
              : t('faq.search.count', '{count} matching questions', {count: resultCount}))}
      </p>

      {/* The rail's stand-in below `lg`. Left out while searching: the results are the page then, and
          a list of topics above them would be in the way. */}
      {!query && (
        <TopicIndex
          label={t('faq.nav.label', 'FAQ categories')}
          topics={doc.categories
            .filter((c) => c.title)
            .map((c) => ({href: `#cat-${c.id}`, title: c.title}))}
          className="mt-4"
        />
      )}

      {/* ── Body ── */}
      <div className="mt-8 grid gap-10 lg:grid-cols-[190px_minmax(0,1fr)] lg:gap-14">
        {/* The rail. Hidden below `lg` — at tablet width it either steals the column the answers need
            or wraps into a chip row that duplicates the section headings two lines below it. */}
        <nav aria-label={t('faq.nav.label', 'FAQ categories')} className="hidden lg:block">
          <div className="sticky top-24">
            {/* No label over the list, as in `DocPage`: "Topics" in small capitals said nothing the
                list did not. */}
            {/* `list-none pl-0 mt-0` — globals.css puts a disc and a 1.25rem indent on every `ul`. */}
            <ul className="mt-0 list-none space-y-1 pl-0">
              {doc.categories.map((c) => {
                const active = c.id === activeCategory
                const empty = !visibleCategories.some((v) => v.id === c.id)
                return (
                  <li key={c.id}>
                    <a
                      href={`#cat-${c.id}`}
                      className={cn(
                        'block border-l-2 py-1.5 pl-3 text-small transition-colors',
                        active
                          ? 'border-accent font-semibold text-accent-fg'
                          : 'border-line text-fg-muted hover:border-line hover:text-fg',
                        // Dimmed rather than removed while searching: a rail whose items disappear as
                        // you type reads as breakage, and the layout jumping is worse than a grey row.
                        empty && 'opacity-40',
                      )}
                    >
                      {c.title}
                    </a>
                  </li>
                )
              })}
            </ul>
          </div>
        </nav>

        <div className="min-w-0 max-w-2xl">
          {visibleCategories.map((category, i) => (
            <section
              key={category.id}
              id={`cat-${category.id}`}
              ref={(el) => {
                sectionRefs.current[category.id] = el
              }}
              className={cn('scroll-mt-24', i > 0 && 'mt-12')}
            >
              {/* The shared `sectionTitle`, as `DocPage` and `/help` use. It was an uppercase eyebrow
                  with a gradient rule; see the note in `doc-page.tsx` on why that went. A real `h2`,
                  so the categories are in the document outline. */}
              {category.title && (
                <h2 className={cn(sectionTitle, 'mb-2 mt-0')}>{category.title}</h2>
              )}
              {/* Rows between hairlines: each `FaqItem` draws its own bottom edge, this the top one. */}
              <div className="border-t border-line">
                {category.questions.map((q) => (
                  <FaqItem key={q.id} item={q} open={open.has(q.id)} onToggle={() => toggle(q)} />
                ))}
              </div>
            </section>
          ))}

          {resultCount === 0 && (
            <div className={cn(surface, 'px-6 py-12 text-center')}>
              <MagnifyingGlassIcon
                className="mx-auto mb-4 size-8 text-fg-subtle"
                strokeWidth={1.5}
                aria-hidden
              />
              <p className="font-semibold text-fg">
                {t('faq.empty.title', 'Nothing here matches that.')}
              </p>
              <p className="mx-auto mt-2 max-w-sm text-small text-fg-muted">
                {t(
                  'faq.empty.text',
                  'Try a broader word, or ask us directly, we answer every message.',
                )}
              </p>
              <Link href="/contact" className={cn(buttonClass('md', 'primary'), 'mt-5 gap-2')}>
                {t('faq.empty.cta', 'Ask a question')}
              </Link>
            </div>
          )}

          {/* Under the answers, where a reader who did not find theirs arrives, and under the empty
              state of a search. Not at the top: the page already opens on a search field, and two
              fields to type into would each need explaining. */}
          <AskBox page="faq" className="mt-12" />
        </div>
      </div>

      {/* Outside the grid, not inside the answer column: the answer column is ~520px once the rail
          and the app sidebar are subtracted, which is narrow enough that a two-column closing block
          placed in it wraps its own headline to three words a line. The finale spans the page, the
          way the closing strip on /about does. */}
      <StillStuck />
    </div>
  )
}

/**
 * The closing block.
 *
 * An FAQ that ends on its last answer leaves the reader whose question was not on the list with
 * nowhere to go, and that reader is the one most worth catching. Dark, like the closing strip on
 * `/about`, so the page ends on something rather than trailing off.
 */
function StillStuck() {
  const t = useT()

  return (
    // Capped below `lg` so the band ends where the rows above it do.
    <div className="relative mt-14 max-w-2xl overflow-hidden rounded-media bg-surface-inverse px-7 py-10 sm:px-10 lg:max-w-none">
      {/* Text over buttons at every width. Side by side, the French and German buttons took more
          than half the band and broke the heading into three short lines. */}
      <div className="relative flex flex-col gap-7">
        <div className="max-w-lg">
          {/* A gold lifebuoy and a "Still stuck" eyebrow sat here, saying what the heading under
              them says. */}
          {/* The question box sits right above this band and already says "ask": the band is the
              way to a person, and says so, instead of asking a second time. */}
          <h2 className={cn(sectionTitle, 'mt-0 mb-3 text-fg-inverse')}>
            {t('faq.stuck.person_title', 'Would you rather ask a person?')}
          </h2>
          <p className="text-body leading-relaxed text-fg-inverse/70">
            {t(
              'faq.stuck.person_text',
              'Write to the team. Our answer will likely end up here for the next reader.',
            )}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-3">
          <Link href="/contact" className={buttonClass('md', 'primary')}>
            {t('faq.stuck.contact', 'Contact us')}
          </Link>
          <a
            href={discordLink}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(buttonClass('md', 'secondary'), 'gap-2')}
          >
            <ChatBubbleLeftRightIcon className="size-icon-sm" strokeWidth={2} />
            {t('faq.stuck.discord', 'Ask on Discord')}
          </a>
        </div>
      </div>
    </div>
  )
}
