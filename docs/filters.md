- Seeking — the type of connection someone is looking for (friendship, relationship, collaboration, etc.).
- Living — where someone currently lives, with a selectable search radius (10-2000 mi, the same ladder
  `profiles.pref_max_distance` offers), plus a country dropdown (the countries members actually live
  in, from `get-countries`) for searches no circle round a single city can express.
- Age — age range.
- Gender — woman, man or non-binary, with trans women and trans men behind "Show trans genders" (multi-select).
- Orientation — sexual orientation (multi-select of seven, with all but the first three hidden behind "Show more").
- Status — current relationship status (e.g., single, in a relationship).
- Style — preferred romantic relationship structure (e.g., monogamous, polyamorous).
- Has Kids — whether someone currently has children.
- Wants Kids — how strongly someone wants children in the future, as an interval over the five answers
  the profile records (`wants_kids_range_min` / `wants_kids_range_max`).
- Grew Up — the location where someone was raised, with a selectable radius.
- Education — highest level of education completed.
- Work — based on professional field or occupation keywords.
- Interests — hobbies or topics someone is interested in.
- Causes — social, environmental, or ethical causes someone cares about.
- Diet — dietary lifestyle (e.g., vegan, vegetarian, omnivore).
- Drinks — typical alcohol consumption frequency.
- Smoker — smoking status.
- Languages — by languages spoken.
- Politics — political beliefs or ideological alignment.
- Religion — religious belief or affiliation.
- Neurotype — neurodivergence identity (multi-select with extended list hidden behind "Show more").
- MBTI — Myers–Briggs personality type.
- Big Five — ranges of the Big Five personality traits.
- Last Active — how recently they were active on the platform.
- Compatibility — a minimum stored compatibility score with the searcher (`compatibility_min`, in
  percent, on the point estimate the card shows). The one filter that reads `compatibility_scores`
  rather than the profile; pairs with no row (a dealbreaker between them) never pass. Shown only to
  members with a profile, first in the Advanced group. Its main use is a saved search: the email
  alert then fires on new members above the threshold instead of on everyone who clears the
  dealbreakers. The alert job reads live scores on both sides of its diff, so a score that crosses
  the threshold without a profile edit does not raise an alert by itself.

The panel splits them in two. The likely dealbreakers are always visible: Seeking, Age, Gender, Living,
plus Status, Style and Wants Kids for members looking for a relationship. These match
`CORE_FILTER_KEYS` in `profile-grid.tsx`, which the empty state keeps when it suggests what to relax;
Languages and Orientation are the exceptions and count as refinements in the panel. Everything else is a
nice-to-have and sits under "More filters", in collapsed groups (Background, Lifestyle, Values &
Beliefs, Personality, Advanced).

Two toggles sit above the list, both of which write a whole search rather than one field:

- **Who I'm looking for** — copies the "Who I'm looking for" section of your own profile into the
  search: gender, age range, connection type, a band of kid-desire answers within 2 of your own (see
  `getWantsKidsRange`), and — when you set a maximum distance — your own city at that radius (see
  `getLookingForLocation`). It also sets the language you are reading the app in, which is the one
  entry not read off the profile. Replaces the current search rather than merging into it. The
  location is its own state rather than a filter field, so anything applying these has to set it
  alongside them or the "Living" section's effect clears `lat`/`lon`/`radius` straight back out.
- **Two-way search** (`twoWay`) — makes the search mutual. On top of everything you asked for, a
  profile also has to accept _you_: their preferred gender has to include yours, your age has to fall
  in their range, your connection types have to overlap theirs, you have to sit inside the maximum
  distance they stated on their profile (`profiles.pref_max_distance`), and their kid desire has to be
  within 2 of yours. Anything a profile left unstated passes — silence is not a rejection — except
  preferred gender, where a blank is read as the most common answer, "the other sex": a woman
  searching sees profiles that named women plus men who left it blank, a man sees profiles that named
  men plus women who left it blank, and a searcher of any other gender only sees profiles that named
  theirs. When the connection filter is "relationship" and nothing else, "men and women" is read the
  same way as a blank, since that answer nearly always means friendship with one and romance with the
  other. Each check is skipped entirely when your own profile has nothing to compare with.
  Implemented as extra
  WHERE clauses in `backend/api/src/get-profiles.ts` (`twoWayWhereClauses`), which costs one extra
  query to read your own profile and only when the toggle is on.
