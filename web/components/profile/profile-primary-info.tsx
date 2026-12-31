import {convertGender, Gender} from 'common/gender'
import {getLocationText} from 'common/geodb'
import {Profile} from 'common/profiles/profile'
import {buildArray} from 'common/util/array'
import {capitalize} from 'lodash'
import React from 'react'
import {useT} from 'web/lib/locale'

import {ProfileLocation} from './profile-location'

/**
 * Place, age, gender and pronouns as one editorial line separated by hairline slashes.
 *
 * The icons this used to carry were doing no work — nobody needs a pictogram to parse "32" as an age
 * once it sits in this sequence — and four of them turned the line under the name into visual clutter
 * at exactly the point the eye should be moving fastest.
 *
 * Now sentence case at body size, under the name, with a gap between the facts and no slashes. As
 * tracked capitals above the name it was set like the "Looking for" and "Status" labels further
 * down, though it is three facts about the person and not a label; the slashes were chrome of the
 * kind docs/ui-guidelines.md §3 rejects, and a long city in capitals wrapped on a phone.
 */
export default function ProfilePrimaryInfo(props: {profile: Profile; short?: boolean}) {
  const {profile, short = false} = props
  const t = useT()

  const parts = buildArray<React.ReactNode>(
    // Checked here rather than left to ProfileLocation: a component that renders null still counts as
    // an entry, which would leave the line starting on a stray separator.
    !!getLocationText(profile) && <ProfileLocation profile={profile} hideIcon />,
    profile.age && String(profile.age),
    // Height is not here: it lives in the Details rail, where a number people filter on belongs.
    // In this line it read as a headline fact and pushed the eye past the gender that follows it.
    !short &&
      profile.gender &&
      capitalize(t(`profile.gender.${profile.gender}`, convertGender(profile.gender as Gender))),
    // The member's own words, so as typed: no capital put on "she/her". After the gender, and there
    // without it when the gender is hidden from this reader.
    !short && profile.pronouns?.trim(),
  )

  if (parts.length === 0) return null

  return (
    <div
      // The gap is the separator, as in the keywords row. `fg-muted`, not `fg-subtle`: these are
      // facts to read, one step back from the name.
      // `fg` since 2026-12-05: where someone lives, their age and gender decide whether the rest is
      // read at all, like the goals under the rule below, whose values are `fg` at this same size.
      // The step back from the name is the size, some five times smaller; the colour added a
      // second step that left these dimmer than the Details rail. The keywords stay `fg-muted`.
      className="text-body text-fg flex flex-wrap items-center gap-x-6 gap-y-1"
      data-testid="profile-gender-location-height-inches"
    >
      {parts.map((part, i) => (
        <React.Fragment key={i}>
          {/* `ink-500/50` rather than `ink-400`: the latter is the one neutral grey in a warm ramp
              (#A0A0A0 light, #646464 dark) and read as a different, colder family than the text it
              separates. Half-strength ink-500 stays warm and still steps back. */}
          {/* The slash that sat between the parts is gone: the gap separates them. */}
          <span>{part}</span>
        </React.Fragment>
      ))}
    </div>
  )
}
