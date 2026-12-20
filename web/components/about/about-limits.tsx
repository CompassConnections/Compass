import {Fragment} from 'react'
import {AboutBlock, AboutPart, AboutSubheading, AboutText} from 'web/components/about/about-layout'
import {useAboutPart} from 'web/components/about/about-parts'
import {WhereMembersLive} from 'web/components/about/about-who-is-here'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {useT} from 'web/lib/locale'

/**
 * Part 8: what Compass is not good at yet. A plain list, kept current. It is the one place on the
 * page that states how thinly members are spread and that one person does most of the work: each
 * used to be said in another part as well. The countries
 * members live in go with the first line, the one about the spread: in the margin beside it, and
 * straight under it on a phone, not after the whole list.
 *
 * Each limit is a sub-heading and a paragraph, as the questions of "What you control" are on
 * `/how-it-works`, so the two pages set this level one way. An item title takes no full stop, even
 * when it is a whole sentence (docs/ui-guidelines.md).
 *
 * The rules for it (docs/ui-redesign-plan.md, phase 6): no line is softened into a selling point,
 * each ends on a fact or on what the member can do, never on a promise, and a line is removed the
 * week it stops being true. The number of countries is read live from `/stats`, and the first line
 * has a wording without its figure for when it cannot be read.
 *
 * Two lines are switched off and kept below as comments: the split between men and women, and the
 * effort a profile takes. The first needs the live figures, and is left out without them, since it
 * would then be a claim the page cannot back: to bring it back, read `men` and `women` again from
 * `data?.genderRatio?.male` and `.female`.
 */
export function AboutLimits() {
  const t = useT()
  const part = useAboutPart('limits')
  const {data} = useAPIGetter('stats', {})

  const limits = [
    {
      limit: t('about.limits.few_title', 'There may be few people for you'),
      text: data?.countryCount
        ? t(
            'about.limits.few_text',
            'Our members are spread across {countries} countries, so you may not find many people close by. Save a search and we email you the day someone who fits joins.',
            {countries: data.countryCount},
          )
        : t(
            'about.limits.few_text_plain',
            'Our members are spread across many countries, so you may not find many people close by. Save a search and we email you the day someone who fits joins.',
          ),
    },
    // Only with the live figures, and only while they differ: without them the line would be a
    // claim the page cannot back.
    // ...(men && women && men !== women
    //   ? [
    //       {
    //         limit: t('about.limits.gender_title', 'Men and women are not here in equal numbers'),
    //         text: t(
    //           'about.limits.gender_text',
    //           'Today it is {men}% men and {women}% women, among those who state one or the other. [The current figures](/stats) are public, so you can look before you join.',
    //           {men, women},
    //         ),
    //       },
    //     ]
    //   : []),
    // {
    //   limit: t('about.limits.effort_title', 'It takes effort before it gives anything back'),
    //   text: t(
    //     'about.limits.effort_text',
    //     'A profile worth reading takes twenty minutes or more, and a first message cannot be a “hey”. Some people leave at that step, and that is the trade.',
    //   ),
    // },
    {
      limit: t('about.limits.identity_title', "We can't guarantee everyone is genuine"),
      text: t(
        'about.limits.identity_text.v3',
        'For the reasons written in the previous section, Compass is extremely safe, but a few bad actors may slip through the cracks. We intend to add stricter ID / photo verification if junk appears or members request it. The [safety guide](/safety) shows how to check someone yourself.',
      ),
    },
    {
      limit: t('about.limits.one_title', 'Mostly built by one person'),
      text: t(
        'about.limits.one_text',
        "Martin is the solo founder, which means that he wrote most of the code. We don't yet have a moderation team, which would be required as we scale. He is looking to expand the team, especially for community growth: see the [careers page](/careers).",
      ),
    },
  ]

  return (
    <AboutPart {...part}>
      {limits.map((l, i) => (
        <Fragment key={l.limit}>
          {/* No extra space above the first: it follows the part's own heading. */}
          <AboutSubheading className={i === 0 ? 'pt-0' : undefined}>{l.limit}</AboutSubheading>
          {/* Where members live, with the first line, which is the one about the spread. */}
          <AboutBlock aside={i === 0 ? <WhereMembersLive /> : undefined} asideRunsOn={i === 0}>
            <AboutText>{l.text}</AboutText>
          </AboutBlock>
        </Fragment>
      ))}
    </AboutPart>
  )
}
