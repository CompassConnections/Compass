import {getLookingForFilters} from 'web/components/filters/use-filters'

// The band of kid-desire answers that "Who I'm looking for" derives from the member's own answer.
const profile = (over: Record<string, unknown>) =>
  ({
    pref_relation_styles: ['relationship'],
    wants_kids_strength: 0,
    ...over,
  }) as any

describe('getLookingForFilters', () => {
  it('narrows by kid desire for a member seeking a relationship', () => {
    expect(getLookingForFilters(profile({}))).toMatchObject({
      wants_kids_range_min: 0,
      wants_kids_range_max: 2,
    })
    expect(
      getLookingForFilters(profile({pref_relation_styles: ['friendship', 'relationship']})),
    ).toMatchObject({wants_kids_range_min: 0, wants_kids_range_max: 2})
  })

  // The profile form asks everyone about children, whatever they are looking for.
  it.each([[['friendship']], [['friendship', 'collaboration']], [[]], [null]])(
    'leaves kid desire out when the member seeks %j',
    (styles) => {
      const filters = getLookingForFilters(profile({pref_relation_styles: styles}))
      expect(filters.wants_kids_range_min).toBeUndefined()
      expect(filters.wants_kids_range_max).toBeUndefined()
    },
  )
})
