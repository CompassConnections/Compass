# Adding a new profile field

A profile field is any variable associated with a user profile (age, politics, diet, orientation, etc.).

## Field types

Choose the right storage type before starting:

| Kind                 | DB type               | Example fields                        |
| -------------------- | --------------------- | ------------------------------------- |
| Single-select choice | `TEXT`                | `gender`, `mbti`, `education_level`   |
| Multi-select choices | `TEXT[]`              | `diet`, `religion`, `orientation`     |
| Free text            | `TEXT`                | `political_details`, `gender_details` |
| Numeric              | `INTEGER` / `NUMERIC` | `age`, `drinks_per_month`             |

Array fields need a GIN index; scalar choice/text fields use btree.

**The Big Five and its aspects.** The five traits are five `SMALLINT` columns (`big5_openness`, ...), 0 to 100.
Each trait has two aspects from the Big Five Aspect Scales, ten more columns (`big5_aspect_intellect`, ...),
listed once in `common/src/profiles/big5-aspects.ts`. The traits come first: the form shows a trait's two
aspect sliders once the trait has a score. Each aspect is a score of its own, 0 to 100, as the linked test
reports it: the two need not average to the trait, one can be filled without the other, and moving a slider
moves nothing else, so a member copies their results as they are. "Clear aspects" empties one trait's pair,
and "Reset" empties everything. The profile import keeps an aspect only with its trait's score
(`normalizeBig5Aspects`). The database and the API schema hold each column to 0 to 100 and nothing more, so the
profile lists an aspect only under a trait that has a score, as a "Big Five aspects" row under the trait
scores. They are part of the `big5` field,
so they follow its audience. They have no filter and no part in the compatibility
score ([`product-principles.md`](product-principles.md), "Matching on personality types"), so steps 5 to 10 and
13 do not apply to them.

---

## Step-by-step checklist

### 1. `common/src/choices.ts`

For choice fields, add a choices constant and its inverse:

```ts
export const MY_CHOICES = {
  'Label A': 'value_a',
  'Label B': 'value_b',
} as const

export const INVERTED_MY_CHOICES = invert(MY_CHOICES)
export type MyChoiceTuple = {
  [K in keyof typeof MY_CHOICES]: [K, (typeof MY_CHOICES)[K]]
}[keyof typeof MY_CHOICES]
```

**"Show more" pattern** — when the list is long and a few choices cover most cases (such as the common orientations),
export defaults and extras so the UI can collapse the uncommon ones:

```ts
export const DEFAULT_MY_CHOICES = [MY_CHOICES.ValueA, MY_CHOICES.ValueB]
export const EXTRA_MY_CHOICES = Object.values(MY_CHOICES).filter(
  (v) => !DEFAULT_MY_CHOICES.includes(v as any),
)
```

Gender is a variation on it. Five values are stored: `female`, `male`, `non-binary`, `trans-woman`, `trans-man`.
The profile form shows the first three plus a "Trans" switch next to Woman / Man (`splitGender` / `joinGender`
in `common/src/gender.ts`). Wherever someone picks who they are looking for, in the form and in the search filter
(`GendersPicker`), the same three options are followed by one "Trans too" switch, shown once Women or Men is ticked
and off until it is pressed: Women alone is stored `female`, Women with the switch is `female` and `trans-woman`
(`splitGenders` / `joinGenders`). It is always in sight rather than behind a link, so that leaving trans people out is
a choice the member can see. A stored list the switch cannot say (only trans women, or the pair for one of Women /
Men and not the other) is shown as five checkboxes and kept as it is.

Cis and trans can also be chosen one by one, asked for in proposal 82 of `/vote` by a member open to trans men and
not to cis men. A quiet "Cis and trans separately" link after the options opens the same five checkboxes, in the
order Women (cis), Women (trans), Men (cis), Men (trans), Non-binary. Opening them rewrites nothing: Men ticked is
still `male`, now labelled "Men (cis)" because a bare "Men" next to "Men (trans)" would read as every man. So cis
stays the default: one click on a gender stores the cis value, and trans is always something the member adds or
picks. "Fewer options" goes back to the three options, and is only shown while the list is one the switch can say.
The "(cis)" label exists in this picker alone (`profile.gender.only_cis`); a reader of the profile sees "men".

How the choice is worded for a reader: a gender sought with its trans counterpart is "women (cis and trans)", a
gender sought alone stays "women", the trans option alone is "women (trans)" (`collapseTransGenders`). When a
trans member and someone looking for their gender without the pair are compared, the gender dealbreaker names that
("They have not included trans women in who they want to meet", or "You have not included ...") rather than "You
are not each other's preferred gender" (`getTransLeftOut`), on the profile, in the breakdown and beside a first
message.

Anything more specific is the
member's own word in the free-text `gender_details`, shown on the profile but ignored by filters and matching.
Values from the older twenty-option list are folded onto the five by `normalizeGender` (the same table as the
`simplify_genders` migration).

**Pronouns** (`profiles.pronouns`) are free text and nothing else: how the member asks to be addressed, in
their own words, held to 30 characters (`MAX_PRONOUNS_LENGTH` in `common/src/gender.ts`, the same number in the
column's check constraint) by the form, the API schema and the database. In the form they sit in Basics, behind
an "Add pronouns" link in the gender row, and open from the start once they hold something. They are shown as
typed in the line under the name, after the gender (`ProfilePrimaryInfo`), and in the same line of the profile
export. They are a field of their own in `PROFILE_FIELDS`, not a column of `gender`, so a member can hide their
gender and still say how to address them. The profile import fills them only when the text states them, never
from the gender. No filter, no keyword search and no part in matching, so steps 1, 5 to 10, 12 and 13 do not
apply to them.

### 2. `common/src/supabase/schema.ts`

Add the column to the `Row`, `Insert`, and `Update` blocks of the `profiles` table (around line 1115):

```ts
// Row:
my_field: string | null          // scalar
my_field: string[] | null        // array
my_field_details: string | null  // free-text companion

// Insert / Update (same but optional):
my_field ? : string | null
```

### 3. Database migration

Run `npx supabase migration new add_<field>` and fill in the new file in `supabase/migrations/`:

```sql
ALTER TABLE profiles
    ADD COLUMN IF NOT EXISTS my_field         TEXT, -- scalar
    ADD COLUMN IF NOT EXISTS my_field         TEXT[], -- array
    ADD COLUMN IF NOT EXISTS my_field_details TEXT;
-- free-text companion

-- Array fields need GIN; scalar choice/text fields use btree:
CREATE INDEX IF NOT EXISTS profiles_my_field_gin ON profiles USING GIN (my_field);
CREATE INDEX IF NOT EXISTS idx_profiles_my_field ON profiles USING btree (my_field);
```

Run it (user runs this, not Claude):

```bash
yarn test:db:reset
```

### 4. `common/src/api/zod-types.ts`

Add to `optionalProfilesSchema`:

```ts
my_field: z.string().optional().nullable(),           // scalar
    my_field
:
z.array(z.string()).optional().nullable(),  // array
    my_field_details
:
z.string().optional().nullable(),   // free-text
```

### 4b. `common/src/profiles/visibility.ts`

Place the column in `PROFILE_FIELDS`, so its owner can choose who sees it
([`profile-visibility.md`](profile-visibility.md)): add it to an existing field's `columns` when it is
part of the same form control (a `_details` companion, a second coordinate), or add a new field with
its form section. A column that is a setting and not content goes in `ALWAYS_SHOWN_COLUMNS` instead.
`common/tests/unit/profile-visibility.test.ts` fails until the column is placed; unplaced, it would be
sent to nobody but its owner. A new field also needs a name in `useFieldNames`
(`web/components/profile/profile-access.tsx`) and, in the form, `<FieldLabel field="my_field">` in place
of the plain label.

### 5. `backend/api/src/get-profiles.ts`

Use `fieldWhere('my_field', clause, values, unsetPasses)` rather than a bare `where(...)`, so a profile
that hides the field from members is treated as not having answered. `unsetPasses` is whether this
filter lets a blank profile through.

Add a filter WHERE clause. The column is already selected automatically (see step 2).

**Scalar choice:**

```ts
my_field?.length && where(`my_field = ANY($(my_field))`, {my_field}),
```

**Array (allow profiles with no value set):**

```ts
my_field?.length &&
where(`my_field IS NULL OR my_field = '{}' OR my_field && $(my_field)`, {my_field}),
```

**Keyword search** — add to `textFields` (free text) or `arrayChoiceFields` / `choiceFields` (choices):

```ts
// free text:
const textFields = [..., 'my_field_details'
]

// single-select choice:
const choiceFields = [..., {field: 'my_field', choices: MY_CHOICES}
]

// multi-select choice:
const arrayChoiceFields = [..., {field: 'my_field', choices: MY_CHOICES}
]
```

Also add `my_field?: string[]` to `profileQueryType`.

### 5b. `backend/api/src/llm-extract-profile.ts`

The profile import (text, link or voice) and the drafts of [`prebuilt-profiles.md`](prebuilt-profiles.md) fill only
the fields named here:

- describe the field in `PROFILE_FIELDS`, the schema sent to Gemini;
- add its column to `toArray`, `toString`, `toNumber` or `toBoolean` in `validateProfileFields`, and its choices to
  `validChoices`;
- when the form asks it only under another answer (the vegan fields, the covid ones), drop it there without that
  answer;
- bump `PROMPT_VERSION`.

Leave out a field its owner could not edit in the form, such as the Impact ones, shown to members of that space only.

How the page behind a link is read before the model sees it is in [`profile-import.md`](profile-import.md).

### 6. `common/src/api/schema.ts`

Add to the `get-profiles` props:

```ts
my_field: arraybeSchema.optional(),   // array
    my_field
:
z.string().optional(),      // scalar
```

### 7. `common/src/filters.ts`

Add to the `FilterFields` Pick and set a default in `initialFilters`:

```ts
// in FilterFields Pick:
|
'my_field'

// in initialFilters:
my_field: undefined,
```

### 8. `common/src/filters-format.ts`

Add a branch in the array-value formatter so filter chips display human-readable labels:

```ts
} else
if (key === 'my_field') {
    value = value.map(
        (s) => translate(`profile.my_field.${s}`, INVERTED_MY_CHOICES[s] ?? s),
    )
}
```

Also add `my_field: ''` to `filterLabels`.

### 9. `web/components/filters/my-field-filter.tsx` (new file)

Follow the pattern of `orientation-filter.tsx`:

- `MyFieldFilterText` — renders the chip summary ("Any X", specific labels, or "Multiple")
- `MyFieldFilter` — renders `<MultiCheckbox>` with optional "show more" button

**"Show more" pattern:**

```tsx
const [showAll, setShowAll] = useState(
  selected.some((v) => !DEFAULT_MY_CHOICES.includes(v)) ||
    EXTRA_MY_CHOICES.includes(profile?.my_field as any),
)
const visibleChoices = Object.fromEntries(
  Object.entries(MY_CHOICES).filter(
    ([, v]) => showAll || DEFAULT_MY_CHOICES.includes(v) || selected.includes(v),
  ),
)
// ...
{
  !showAll && (
    <button type="button" onClick={() => setShowAll(true)}>
      {t('filter.my_field.show_more', 'Show more options')}
    </button>
  )
}
```

### 10. `web/components/filters/filters.tsx`

Import and add a `<FilterSection>` for the new filter. Keep imports sorted alphabetically.

### 11. `web/components/optional-profile-form.tsx`

Add the field to the profile edit form. Free-text companion fields use `<Input placeholder={t(...)} />`.

**"Show more" in the form** uses the same pattern as the filter (§9) but reads `profile.my_field` to decide whether to
expand by default.

**Fields that depend on the connection type.** Only "Relationship style" (`pref_romantic_styles`) is hidden unless
"Relationship" is ticked under "Who I'm looking for", because it describes the relationship sought and the profile page
shows it under that goal. Everything else is offered to everyone, including Orientation, Kids and Desire for children:
they say who someone is, and a member looking for friends may want them on their profile too. Do not hide a field that
the profile page shows whatever the member is looking for, or a member who unticks "Relationship" keeps the answer on
their profile and loses the means to change it. The price of asking everyone is that an answer no longer implies a
relationship is sought, so anything that compares two members on it has to check that itself: desire for children
counts in the compatibility score, the two-way search and the "Who I'm looking for" preset only when a relationship
is sought (see [`filters.md`](filters.md) and [`compatibility-score.md`](compatibility-score.md)).

### 12. `web/lib/profile/profile-details.ts` and `web/components/profile-about.tsx`

The row's words go in `profile-details.ts`, as a builder that returns a `DetailRow` (or null when there is
nothing to show), following `religionRow` or `orientationRow`. Add it to `getDetailRows` (or
`getPersonalityRows`) at its place in the page order. The profile page and the profile export
(docs/profile-export.md) both read these builders, so the field appears in both:

```ts
export function myFieldRow(profile: Profile, t: Translate): DetailRow | null {
  const values = (profile as any).my_field as string[] | null | undefined
  const details = (profile as any).my_field_details as string | null | undefined
  if (!values?.length && !details) return null
  return {
    key: 'my_field',
    title: t('profile.my_field_label', 'My Field'),
    text: values?.length ? formatChoiceList(values, 'my_field', INVERTED_MY_CHOICES, t) : null,
    details: details ? `"${details}"` : undefined,
  }
}
```

Then a one-line component in `profile-about.tsx`, placed in `ProfileAbout`'s list:

```tsx
function MyField(props: {profile: Profile}) {
  const t = useT()
  return <DetailRowView row={myFieldRow(props.profile, t)} />
}
```

The last row of the list, "Activity" ("Active 4 days ago · Updated 2 weeks ago · Joined 2 years ago",
all three relative), is not a field and has no builder: it is the `Activity` component in `profile-about.tsx`, read
from the last-online time, `profiles.last_modification_time` and `profiles.created_time`. It is drawn
after hydration only (the dates are relative to now, and the page is statically generated), and the
export leaves it out. `last_modification_time` moves on any write to the row except the daily age
refresh, so a write that is not the member's own edit (a moderator removing a photo, an admin opening a
member to search, renaming an interest the member holds) also reads as "Updated". The row therefore
leaves "Updated" out when it is later than the member was last active, which no edit of theirs can be.

### 13. `web/components/filters/use-filters.ts`

If the field reflects the viewer's own profile data (like `diet`, `religion`), add it to `yourFilters` and
`isYourFilters` so the "My Filters" preset works:

```ts
// yourFilters:
my_field: you?.my_field?.length ? you.my_field : undefined,

// isYourFilters:
isEqual(new Set(filters.my_field), new Set(you.my_field)) &&
```

Skip this step if the field isn't part of the viewer's profile (e.g., a filter-only concept).

### 14. `tests/e2e/backend/utils/userInformation.ts`

Add the field to `UserAccountInformationForSeeding` with realistic faker values so E2E seeds work.

### 15. Translations

Add keys to `common/messages/fr.json` (alphabetically sorted). Required key groups for a
typical choice field:

| Key pattern                            | English fallback      | Notes                            |
| -------------------------------------- | --------------------- | -------------------------------- |
| `filter.any_my_field`                  | `'Any X'`             | chip when nothing selected       |
| `filter.my_field.show_more`            | `'Show more options'` | show-more button in filter       |
| `profile.my_field`                     | `'X'`                 | section heading in profile-about |
| `profile.my_field.<value>`             | label                 | one per choice value             |
| `profile.my_field.details_placeholder` | `'Details about…'`    | form input placeholder           |
| `profile.my_field.show_more`           | `'Show more options'` | show-more button in form         |
| `profile.optional.my_field`            | `'X'`                 | form section label               |

Translation key naming: values use the DB value (e.g., `gray-asexual`, not `gray_asexual`). The `toKey()` helper in
`common/src/parsing.ts` converts spaces to underscores and lowercases — the `translationPrefix` prop on
`<MultiCheckbox>` uses this automatically.

---

## Quick reference: which files change per field type

| File                        | Scalar choice       | Array choices         | Free text only |
| --------------------------- | ------------------- | --------------------- | -------------- |
| `choices.ts`                | ✓                   | ✓                     | —              |
| `schema.ts`                 | ✓                   | ✓                     | ✓              |
| Migration SQL               | ✓                   | ✓                     | ✓              |
| `zod-types.ts`              | ✓                   | ✓                     | ✓              |
| `get-profiles.ts` (filter)  | ✓                   | ✓                     | —              |
| `get-profiles.ts` (search)  | ✓ (choiceFields)    | ✓ (arrayChoiceFields) | ✓ (textFields) |
| `api/schema.ts`             | ✓                   | ✓                     | —              |
| `filters.ts`                | ✓                   | ✓                     | —              |
| `filters-format.ts`         | ✓                   | ✓                     | —              |
| `*-filter.tsx` (new)        | ✓                   | ✓                     | —              |
| `filters.tsx`               | ✓                   | ✓                     | —              |
| `optional-profile-form.tsx` | ✓                   | ✓                     | ✓              |
| `profile-details.ts`        | ✓                   | ✓                     | ✓              |
| `profile-about.tsx`         | ✓                   | ✓                     | ✓              |
| `use-filters.ts`            | if self-referential | if self-referential   | —              |
| `userInformation.ts`        | ✓                   | ✓                     | ✓              |
| Translation JSONs           | ✓                   | ✓                     | ✓              |
