import {PencilIcon} from '@heroicons/react/24/outline'
import {Profile} from 'common/profiles/profile'
import {isVeganDiet} from 'common/spaces'
import Link from 'next/link'
import React, {ReactNode} from 'react'
import {buttonClass} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {Section} from 'web/components/profile/section'
import {DottedList} from 'web/components/profile-about'
import {Tooltip} from 'web/components/widgets/tooltip'
import {useViewAs} from 'web/hooks/use-user'
import {useLocale, useT} from 'web/lib/locale'
import {
  covidSection,
  impactSection,
  impactSectionHeading,
  SpaceSection,
  veganSection,
  veganSectionHeading,
} from 'web/lib/spaces/profile-sections'

/**
 * Why the member is vegan, and why they live for others: the space fields' own sections, under the
 * bio and before the photos (docs/spaces.md §8.1). The words come from `web/lib/spaces/profile-
 * sections.ts`, shared with the export; this only lays them out.
 *
 * Nothing to do for visibility: the vegan columns share the diet's audience and the Impact ones the
 * `impact` field's, and the API sends them blank to a reader (or a "view as" preview) they are hidden
 * from. The Impact paths come with `profile.spaces`, which the API redacts as the `spaces` field. With
 * nothing left, the builders return null and no section is drawn.
 */
export function ProfileSpaceSections(props: {profile: Profile; isCurrentUser: boolean}) {
  const {profile, isCurrentUser} = props
  const t = useT()
  const {locale} = useLocale()
  const viewAs = useViewAs()

  const vegan = veganSection(profile, t, locale)
  const impact = impactSection(profile, t)
  const covid = covidSection(profile, t)

  // The owner's invitation, on their own profile only: a preview shows what the reader gets, and a
  // reader gets no prompt. It leads to the field in the profile form (`/profile#<field id>`).
  const isOwner = isCurrentUser && !viewAs
  const askVegan = isOwner && isVeganDiet(profile.diet) && !profile.diet_details?.trim()
  const askImpact =
    isOwner &&
    !!profile.spaces?.some((s) => s.space === 'impact') &&
    !profile.impact_details?.trim()
  const askCovid = isOwner && !!profile.covid_conscious && !profile.covid_details?.trim()

  return (
    <>
      {vegan ? (
        <SpaceSectionView
          section={vegan}
          edit={
            isOwner
              ? {
                  href: '/profile#diet-details',
                  label: t('profile.vegan_section.edit', 'Edit your vegan answers'),
                }
              : undefined
          }
        >
          {askVegan && (
            <OwnWordsPrompt href="/profile#diet-details">
              {t('profile.vegan_section.add_words', 'Add your own words')}
            </OwnWordsPrompt>
          )}
        </SpaceSectionView>
      ) : (
        askVegan && (
          // Under the heading the section will have, as the endorsements' invitation sits under
          // "Endorsements": alone, the pill did not say which section it would fill.
          <Section
            title={veganSectionHeading(profile.vegan_since, true, t)}
            testId="profile-vegan-section-prompt"
          >
            <OwnWordsPrompt href="/profile#diet-details">
              {t('profile.vegan_section.add_why', "Add why you're vegan")}
            </OwnWordsPrompt>
          </Section>
        )
      )}
      {impact ? (
        // The facts can be there without the words: the invitation then sits under the lines.
        <SpaceSectionView
          section={impact}
          edit={
            isOwner
              ? {
                  href: '/profile#impact-details',
                  label: t('profile.impact_section.edit', 'Edit your answers on doing good'),
                }
              : undefined
          }
        >
          {askImpact && (
            <OwnWordsPrompt href="/profile#impact-details">
              {t('profile.impact_section.add_why', 'Add why you take doing good seriously')}
            </OwnWordsPrompt>
          )}
        </SpaceSectionView>
      ) : (
        askImpact && (
          <Section
            title={impactSectionHeading(true, false, t)}
            testId="profile-impact-section-prompt"
          >
            <OwnWordsPrompt href="/profile#impact-details">
              {t('profile.impact_section.add_why', 'Add why you take doing good seriously')}
            </OwnWordsPrompt>
          </Section>
        )
      )}
      {covid ? (
        // The precautions or the partner needs can be there without the why: the invitation then
        // sits under them, as in the Impact section.
        <SpaceSectionView
          section={covid}
          edit={
            isOwner
              ? {
                  href: '/profile#covid-details',
                  label: t('profile.covid_section.edit', 'Edit your covid-conscious answers'),
                }
              : undefined
          }
        >
          {askCovid && (
            <OwnWordsPrompt href="/profile#covid-details">
              {t('profile.covid_section.add_why', "Add why you're covid-conscious")}
            </OwnWordsPrompt>
          )}
        </SpaceSectionView>
      ) : (
        askCovid && (
          <Section
            title={t('profile.covid_section.why', "Why I'm covid-conscious")}
            testId="profile-covid-conscious-section-prompt"
          >
            <OwnWordsPrompt href="/profile#covid-details">
              {t('profile.covid_section.add_why', "Add why you're covid-conscious")}
            </OwnWordsPrompt>
          </Section>
        )
      )}
    </>
  )
}

/**
 * One section: the heading, the reasons on one line, the member's words at the bio's size, then the
 * quiet labelled facts. No card and no tint: it is prose, like the bio above it.
 */
function SpaceSectionView(props: {
  section: SpaceSection
  /** On the owner's own profile: where the pencil leads, and what it is called. */
  edit?: {href: string; label: string}
  children?: ReactNode
}) {
  const {section, edit, children} = props
  // Ticked answers sit beside their label, in one grid. A fact that is the member's own sentences
  // ("What I need in a partner or friends") is prose: its label above it, the text at the bio's size.
  const lines = section.facts.filter((fact) => !fact.prose)
  const prose = section.facts.filter((fact) => fact.prose)
  return (
    <Section title={section.heading} testId={`profile-${section.key}-section`}>
      {/* The row the bio has (`BioBlock`): the text, then the owner's pencil at its top right. */}
      <Row className="w-full">
        <Col className="min-w-0 grow gap-4">
          {/* One sentence: "For the animals, the environment, and my health". */}
          {/* Medium weight, as the facts line of a card in the space: it is the ticked answers in
            one line, and in the weight of the words under it the two read as one voice. */}
          {section.reasons && (
            <div className="text-body text-fg font-medium">{section.reasons}</div>
          )}
          {section.words && (
            // Plain text as the member typed it: rendered as text, never as HTML, line breaks kept.
            <div className="text-body text-fg leading-relaxed whitespace-pre-line wrap-break-word">
              {section.words}
            </div>
          )}
          {lines.length > 0 && (
            // Label and value, the label column lining the lines up, as in the Details rail. A fixed
            // width, the rail's, so the vegan and Impact sections share one column: `auto` sized each
            // to its own longest label, and in French the two started some 40px apart.
            <dl className="text-small grid grid-cols-[84px_minmax(0,1fr)] gap-x-4 gap-y-1">
              {lines.map((fact) => (
                <React.Fragment key={fact.key}>
                  <dt className="text-fg-subtle">{fact.label}</dt>
                  <dd className="text-fg-muted">
                    <DottedList items={fact.items} />
                  </dd>
                </React.Fragment>
              ))}
            </dl>
          )}
          {prose.map((fact) => (
            <Col key={fact.key} className="gap-1.5">
              <div className="text-small text-fg-subtle">{fact.label}</div>
              <div className="text-body text-fg leading-relaxed whitespace-pre-line wrap-break-word">
                {fact.items.join('\n')}
              </div>
            </Col>
          ))}
          {children}
        </Col>
        {edit && <EditSectionLink href={edit.href} label={edit.label} />}
      </Row>
    </Section>
  )
}

/**
 * The owner's pencil, the bio's (`BioBlock`) in the same place and the same colours. The bio's opens
 * its editor in place; these answers are fields of the profile form, so this one is a link to them
 * (`/profile#diet-details`, `/profile#impact-details`, which scroll to the field and focus it).
 */
function EditSectionLink(props: {href: string; label: string}) {
  const {href, label} = props
  return (
    <Tooltip text={label} noTap className={'h-fit'}>
      <Link
        href={href}
        aria-label={label}
        className="text-fg-subtle hover:text-fg flex cursor-pointer items-center transition-colors"
        data-testid="profile-space-section-edit"
      >
        <PencilIcon className="size-icon" aria-hidden="true" />
      </Link>
    </Tooltip>
  )
}

/**
 * The owner's invitation to write their why: the endorsements section's empty state, a quiet pill
 * under the section's heading (or under the section, when it already has reasons but no words).
 */
function OwnWordsPrompt(props: {href: string; children: ReactNode}) {
  const {href, children} = props
  return (
    <div>
      <Link
        href={href}
        className={buttonClass('sm', 'quiet')}
        data-testid="profile-own-words-prompt"
      >
        {children}
      </Link>
    </div>
  )
}
