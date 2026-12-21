// Spaces (docs/spaces.md) are covered against real Postgres in tests/integration/spaces.integration.test.ts.
// Plain functions, not `jest.fn`, so the suite's mock reset leaves them alone. Nobody is in a space, so who finds and writes to whom is as it was before spaces existed.
jest.mock('shared/spaces', () => ({
  canReachUsers: async () => true,
  getProfileSpaces: async () => ({}),
  getSpaceMemberships: async () => [],
  findableBySql: () => 'true',
  inSpaceSql: () => 'true',
  openToEveryoneSql: () => 'true',
  removeSpaceMember: async () => true,
}))
import * as profilesModule from 'api/get-profiles'
import {MIN_BIO_LENGTH} from 'common/constants'
import {Profile} from 'common/profiles/profile'
import * as supabaseInit from 'shared/supabase/init'
import * as sqlBuilder from 'shared/supabase/sql-builder'

describe('getProfiles', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.spyOn(profilesModule, 'getProfileCols').mockResolvedValue(null)
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  describe('when given valid input', () => {
    it('should successfully return profile information and count', async () => {
      const mockProfiles = [
        {
          diet: ['Jonathon Hammon'],
          has_kids: 0,
        },
        {
          diet: ['Joseph Hammon'],
          has_kids: 1,
        },
        {
          diet: ['Jolene Hammon'],
          has_kids: 2,
        },
      ] as Profile[]
      const props = {
        limit: 2,
        orderBy: 'last_online_time' as const,
        projection: 'full' as const,
      }
      const mockReq = {} as any

      jest
        .spyOn(profilesModule, 'loadProfiles')
        .mockResolvedValue({profiles: mockProfiles, count: 3})

      const results: any = await profilesModule.getProfiles(props, mockReq, mockReq)

      expect(results.status).toEqual('success')
      expect(results.profiles).toEqual(mockProfiles)
      expect(results.profiles[0]).toEqual(mockProfiles[0])
      expect(profilesModule.loadProfiles).toHaveBeenCalledWith(props)
      expect(profilesModule.loadProfiles).toHaveBeenCalledTimes(1)
    })
  })

  describe('when an error occurs', () => {
    it('should not return profile information', async () => {
      jest.spyOn(profilesModule, 'loadProfiles').mockRejectedValue(null)

      const props = {
        limit: 2,
        orderBy: 'last_online_time' as const,
        projection: 'full' as const,
      }
      const mockReq = {} as any
      const results: any = await profilesModule.getProfiles(props, mockReq, mockReq)

      expect(results.status).toEqual('fail')
      expect(results.profiles).toEqual([])
      expect(profilesModule.loadProfiles).toHaveBeenCalledWith(props)
      expect(profilesModule.loadProfiles).toHaveBeenCalledTimes(1)
    })
  })

  describe('when ordering by compatibility score', () => {
    const props = {
      limit: 20,
      orderBy: 'compatibility_score' as const,
      compatibleWithUserId: 'someone-else',
      projection: 'card' as const,
    }

    it("refuses a non-admin asking for another member's scores", async () => {
      jest.spyOn(profilesModule, 'loadProfiles').mockResolvedValue({profiles: [], count: 0})

      await expect(
        profilesModule.getProfiles(props as any, {uid: 'me'} as any, {} as any),
      ).rejects.toMatchObject({code: 403})
      expect(profilesModule.loadProfiles).not.toHaveBeenCalled()
    })

    it('lets a member order by their own scores', async () => {
      jest.spyOn(profilesModule, 'loadProfiles').mockResolvedValue({profiles: [], count: 0})

      await profilesModule.getProfiles(
        {...props, compatibleWithUserId: 'me'} as any,
        {uid: 'me'} as any,
        {} as any,
      )

      expect(profilesModule.loadProfiles).toHaveBeenCalledWith(
        expect.objectContaining({compatibleWithUserId: 'me'}),
      )
    })
  })
})

describe('loadProfiles', () => {
  let mockPg: any
  beforeEach(() => {
    jest.clearAllMocks()
    mockPg = {
      map: jest.fn().mockResolvedValue([]),
      one: jest.fn().mockResolvedValue(0),
      oneOrNone: jest.fn().mockResolvedValue(null),
      manyOrNone: jest.fn().mockResolvedValue([]),
    }

    jest.spyOn(supabaseInit, 'createSupabaseDirectClient').mockReturnValue(mockPg)
    jest.spyOn(profilesModule, 'getProfileCols').mockResolvedValue(null)
  })
  afterEach(() => {
    jest.restoreAllMocks()
  })

  describe('when given valid input', () => {
    describe('should call pg.map with an SQL query', () => {
      it('successfully', async () => {
        const mockProps = {
          limit: 10,
          name: 'John',
          is_smoker: true,
          projection: 'full' as const,
        }

        ;(mockPg.map as jest.Mock).mockResolvedValue([])
        ;(mockPg.one as jest.Mock).mockResolvedValue(1)
        jest.spyOn(sqlBuilder, 'renderSql')
        jest.spyOn(sqlBuilder, 'select')
        jest.spyOn(sqlBuilder, 'from')
        jest.spyOn(sqlBuilder, 'where')
        jest.spyOn(sqlBuilder, 'join')

        await profilesModule.loadProfiles(mockProps)

        const [query, _values, _cb] = mockPg.map.mock.calls[0]

        expect(mockPg.map.mock.calls).toHaveLength(1)
        expect(query).toContain('select')
        expect(query).toContain('from profiles')
        expect(query).toContain('where')
        expect(query).toContain('limit 10')
        expect(query).toContain(`John`)
        expect(query).toContain(`is_smoker`)
        expect(query).not.toContain(`pref_gender`)
        expect(query).not.toContain(`(age)`)
        expect(query).not.toContain(`drinks_per_month`)
        expect(query).not.toContain(`has_kids`)
        expect(sqlBuilder.renderSql).toBeCalledTimes(3)
        expect(sqlBuilder.select).toBeCalledTimes(3)
        expect(sqlBuilder.from).toBeCalledTimes(2)
        // The store reviewers' account is never in the grid (docs/demo-account.md).
        expect(query).toContain(`not users.is_demo`)
        expect(sqlBuilder.where).toBeCalledTimes(8)
        expect(sqlBuilder.join).toBeCalledTimes(1)
      })

      it('that contains a gender filter', async () => {
        await profilesModule.loadProfiles({
          genders: ['Electrical_gender'],
        })

        const [query, _values, _cb] = mockPg.map.mock.calls[0]

        expect(mockPg.map.mock.calls).toHaveLength(1)
        expect(query).toContain(`gender`)
        expect(query).toContain(`Electrical_gender`)
      })

      it('that contains a education level filter', async () => {
        await profilesModule.loadProfiles({
          education_levels: ['High School'],
        })

        const [query, _values, _cb] = mockPg.map.mock.calls[0]

        expect(mockPg.map.mock.calls).toHaveLength(1)
        expect(query).toContain(`education_level`)
        expect(query).toContain(`High School`)
      })

      // docs/covid-conscious-space.md §5: yes, no or either. A tick is set when the column is true,
      // and a member who keeps it from members counts as not having ticked.
      it('that asks for members who ticked Disabled', async () => {
        await profilesModule.loadProfiles({has_disability: true})

        const [query] = mockPg.map.mock.calls[0]

        expect(query).toContain(`(has_disability is true) AND`)
        expect(query).not.toContain(`has_chronic_illness`)
        expect(query).not.toContain(`covid_conscious is`)
      })

      it('that asks for members who did not tick, a hidden tick included', async () => {
        await profilesModule.loadProfiles({has_chronic_illness: false, covid_conscious: false})

        const [query] = mockPg.map.mock.calls[0]

        expect(query).toContain(`(has_chronic_illness is not true) OR NOT (`)
        expect(query).toContain(`(covid_conscious is not true) OR NOT (`)
        expect(query).not.toContain(`has_disability`)
      })

      it('that contains a country filter', async () => {
        await profilesModule.loadProfiles({
          country: 'USA',
        })

        const [query, _values, _cb] = mockPg.map.mock.calls[0]

        expect(mockPg.map.mock.calls).toHaveLength(1)
        expect(query).toContain(`profiles.country = `)
        expect(query).toContain(`USA`)
      })

      it('that combines a country with a city radius', async () => {
        await profilesModule.loadProfiles({
          country: 'USA',
          lat: 37.77,
          lon: -122.44,
          radius: 500,
        })

        const [query, _values, _cb] = mockPg.map.mock.calls[0]

        expect(query).toContain(`profiles.country = `)
        expect(query).toContain(`city_latitude BETWEEN`)
      })

      it('that contains a prefer gender filter', async () => {
        await profilesModule.loadProfiles({
          pref_gender: ['female'],
        })

        const [query, _values, _cb] = mockPg.map.mock.calls[0]
        console.log(query)

        expect(mockPg.map.mock.calls).toHaveLength(1)
        expect(query).toContain(`pref_gender`)
        expect(query).toContain(`female`)
      })

      describe('with two-way search on', () => {
        const viewer = {
          gender: 'female',
          age: null,
          city_latitude: null,
          city_longitude: null,
          pref_relation_styles: null,
          wants_kids_strength: null,
        }

        it('as a woman, keeps people who named women plus men who left it blank', async () => {
          mockPg.oneOrNone = jest.fn().mockResolvedValue(viewer)

          await profilesModule.loadProfiles({userId: 'viewer-id', twoWay: true})

          const [query] = mockPg.map.mock.calls[0]
          expect(query).toContain(`'female' = ANY(profiles.pref_gender)`)
          expect(query).toContain(`profiles.pref_gender IS NULL OR profiles.pref_gender = '{}'`)
          expect(query).toContain(`profiles.gender = 'male'`)
          expect(query).not.toContain(`@> '{male,female}'`)
        })

        it('as a man, keeps people who named men plus women who left it blank', async () => {
          mockPg.oneOrNone = jest.fn().mockResolvedValue({...viewer, gender: 'male'})

          await profilesModule.loadProfiles({userId: 'viewer-id', twoWay: true})

          const [query] = mockPg.map.mock.calls[0]
          expect(query).toContain(`'male' = ANY(profiles.pref_gender)`)
          expect(query).toContain(`profiles.gender = 'female'`)
        })

        it('does not read "men and women" as the other sex unless the search is relationship-only', async () => {
          mockPg.oneOrNone = jest.fn().mockResolvedValue({...viewer, gender: 'male'})

          await profilesModule.loadProfiles({
            userId: 'viewer-id',
            twoWay: true,
            pref_relation_styles: ['relationship', 'friendship'],
          })

          const [query] = mockPg.map.mock.calls[0]
          expect(query).not.toContain(`@> '{male,female}'`)
        })

        it('in a relationship-only search, reads "men and women" as the other sex', async () => {
          mockPg.oneOrNone = jest.fn().mockResolvedValue({...viewer, gender: 'male'})

          await profilesModule.loadProfiles({
            userId: 'viewer-id',
            twoWay: true,
            pref_relation_styles: ['relationship'],
          })

          const [query] = mockPg.map.mock.calls[0]
          // A man who listed both only passes if he is a woman — i.e. he does not — while a woman who
          // listed both does.
          expect(query).toContain(`OR profiles.pref_gender @> '{male,female}'`)
          expect(query).toContain(`THEN profiles.gender = 'female'`)
          expect(query).toContain(`ELSE 'male' = ANY(profiles.pref_gender)`)
        })

        it('as any other gender, only keeps people who named it', async () => {
          mockPg.oneOrNone = jest.fn().mockResolvedValue({...viewer, gender: 'non-binary'})

          await profilesModule.loadProfiles({userId: 'viewer-id', twoWay: true})

          const [query] = mockPg.map.mock.calls[0]
          expect(query).toContain(`'non-binary' = ANY(profiles.pref_gender)`)
          expect(query).not.toContain(`pref_gender IS NULL`)
          expect(query).not.toContain(`profiles.gender = `)
        })

        it('skips the gender check when the searcher has no gender on file', async () => {
          mockPg.oneOrNone = jest.fn().mockResolvedValue({...viewer, gender: null})

          await profilesModule.loadProfiles({userId: 'viewer-id', twoWay: true})

          const [query] = mockPg.map.mock.calls[0]
          expect(query).not.toContain(`ANY(profiles.pref_gender)`)
        })

        it('checks kid desire between two people who both seek a relationship', async () => {
          mockPg.oneOrNone = jest.fn().mockResolvedValue({
            ...viewer,
            pref_relation_styles: ['relationship', 'friendship'],
            wants_kids_strength: 0,
          })

          await profilesModule.loadProfiles({userId: 'viewer-id', twoWay: true})

          const [query] = mockPg.map.mock.calls[0]
          // A candidate who is not seeking a relationship passes whatever their answer.
          expect(query).toContain(
            `NOT ('relationship' = ANY(COALESCE(profiles.pref_relation_styles, '{}')))`,
          )
          expect(query).toContain(
            `profiles.wants_kids_strength >= 0 AND profiles.wants_kids_strength <= 2`,
          )
        })

        it('skips the kid desire check when the searcher is not seeking a relationship', async () => {
          mockPg.oneOrNone = jest.fn().mockResolvedValue({
            ...viewer,
            pref_relation_styles: ['friendship'],
            wants_kids_strength: 0,
          })

          await profilesModule.loadProfiles({userId: 'viewer-id', twoWay: true})

          const [query] = mockPg.map.mock.calls[0]
          expect(query).not.toContain(`wants_kids_strength`)
        })
      })

      it('that contains a minimum age filter', async () => {
        await profilesModule.loadProfiles({
          pref_age_min: 20,
        })

        const [query, _values, _cb] = mockPg.map.mock.calls[0]

        expect(mockPg.map.mock.calls).toHaveLength(1)
        expect(query).toContain(`age`)
        expect(query).toContain(`>= 20`)
      })

      it('that contains a maximum age filter', async () => {
        await profilesModule.loadProfiles({
          pref_age_max: 40,
        })

        const [query, _values, _cb] = mockPg.map.mock.calls[0]

        expect(mockPg.map.mock.calls).toHaveLength(1)
        expect(query).toContain(`age`)
        expect(query).toContain(`<= 40`)
      })

      it('that contains a minimum compatibility filter against the searcher', async () => {
        await profilesModule.loadProfiles({
          userId: 'searcher-id',
          compatibility_min: 70,
        })

        const [query, _values, _cb] = mockPg.map.mock.calls[0]

        expect(query).toContain('compatibility_scores cs')
        expect(query).toContain(`'searcher-id'`)
        expect(query).toContain('cs.score >= 0.7')
      })

      it('ignores a minimum compatibility filter with nobody to score against', async () => {
        await profilesModule.loadProfiles({
          compatibility_min: 70,
        })

        const [query, _values, _cb] = mockPg.map.mock.calls[0]

        expect(query).not.toContain('compatibility_scores')
        expect(query).not.toContain('cs.score')
      })

      it('that contains a minimum drinks per month filter', async () => {
        await profilesModule.loadProfiles({
          drinks_min: 4,
        })

        const [query, _values, _cb] = mockPg.map.mock.calls[0]

        expect(mockPg.map.mock.calls).toHaveLength(1)
        expect(query).toContain(`drinks_per_month`)
        expect(query).toContain('4')
      })

      it('that contains a maximum drinks per month filter', async () => {
        await profilesModule.loadProfiles({
          drinks_max: 20,
        })

        const [query, _values, _cb] = mockPg.map.mock.calls[0]

        expect(mockPg.map.mock.calls).toHaveLength(1)
        expect(query).toContain(`drinks_per_month`)
        expect(query).toContain('20')
      })

      it('that contains a relationship style filter', async () => {
        await profilesModule.loadProfiles({
          pref_relation_styles: ['Chill and relaxing'],
        })

        const [query, _values, _cb] = mockPg.map.mock.calls[0]

        expect(mockPg.map.mock.calls).toHaveLength(1)
        expect(query).toContain(`pref_relation_styles`)
        expect(query).toContain('Chill and relaxing')
      })

      it('that contains a romantic style filter', async () => {
        await profilesModule.loadProfiles({
          pref_romantic_styles: ['Sexy'],
        })

        const [query, _values, _cb] = mockPg.map.mock.calls[0]

        expect(mockPg.map.mock.calls).toHaveLength(1)
        expect(query).toContain(`pref_romantic_styles`)
        expect(query).toContain('Sexy')
      })

      it('that contains a diet filter', async () => {
        await profilesModule.loadProfiles({
          diet: ['Glutton'],
        })

        const [query, _values, _cb] = mockPg.map.mock.calls[0]

        expect(mockPg.map.mock.calls).toHaveLength(1)
        expect(query).toContain(`diet`)
        expect(query).toContain('Glutton')
      })

      it('that contains a political beliefs filter', async () => {
        await profilesModule.loadProfiles({
          political_beliefs: ['For the people'],
        })

        const [query, _values, _cb] = mockPg.map.mock.calls[0]

        expect(mockPg.map.mock.calls).toHaveLength(1)
        expect(query).toContain(`political_beliefs`)
        expect(query).toContain('For the people')
      })

      it('that contains a religion filter', async () => {
        await profilesModule.loadProfiles({
          religion: ['The blood god'],
        })

        const [query, _values, _cb] = mockPg.map.mock.calls[0]

        expect(mockPg.map.mock.calls).toHaveLength(1)
        expect(query).toContain(`religion`)
        expect(query).toContain('The blood god')
      })

      it('that contains a has kids filter', async () => {
        await profilesModule.loadProfiles({
          has_kids: 3,
        })

        const [query, _values, _cb] = mockPg.map.mock.calls[0]

        expect(mockPg.map.mock.calls).toHaveLength(1)
        expect(query).toContain(`has_kids`)
        expect(query).toContain('> 0')
      })

      it('should return profiles from the database', async () => {
        const mockProfiles = [
          {
            diet: ['Jonathon Hammon'],
            is_smoker: true,
            has_kids: 0,
          },
          {
            diet: ['Joseph Hammon'],
            is_smoker: false,
            has_kids: 1,
          },
          {
            diet: ['Jolene Hammon'],
            is_smoker: true,
            has_kids: 2,
          },
        ] as Profile[]
        const props = {} as any

        ;(mockPg.map as jest.Mock).mockResolvedValue(mockProfiles)
        ;(mockPg.one as jest.Mock).mockResolvedValue(1)

        const results = await profilesModule.loadProfiles(props)

        // Each row is rebuilt as the searcher may read it (per-field visibility), so the card's bio
        // snippet is on the copy rather than written back onto the row from the database.
        expect(results).toEqual({
          profiles: mockProfiles.map((profile) => ({...profile, bio_snippet: ''})),
          count: 1,
        })
      })
    })
  })

  describe('when there is nobody to be compatible with', () => {
    it('falls back to newest first instead of throwing', async () => {
      ;(mockPg.map as jest.Mock).mockResolvedValue([])
      ;(mockPg.one as jest.Mock).mockResolvedValue(0)

      await profilesModule.loadProfiles({orderBy: 'compatibility_score'})

      const [query] = mockPg.map.mock.calls[0]
      expect(query).toContain('profiles.created_time DESC')
      expect(query).not.toContain('compatibility_scores')
    })
  })

  describe('when using the card projection', () => {
    const bio = {
      type: 'doc',
      content: [{type: 'paragraph', content: [{type: 'text', text: 'Hello there'}]}],
    }

    it('selects only the columns the card renders', async () => {
      ;(mockPg.map as jest.Mock).mockResolvedValue([])
      ;(mockPg.one as jest.Mock).mockResolvedValue(0)

      await profilesModule.loadProfiles({projection: 'card'})

      const [query] = mockPg.map.mock.calls[0]

      expect(query).toContain('profiles.headline')
      expect(query).toContain('profiles.pinned_url')
      // Heavy fields the card never reads.
      expect(query).not.toContain('profiles.photo_urls')
      expect(query).not.toContain('profiles.image_descriptions')
      expect(query).not.toContain('profiles.links')
    })

    it('still filters out sparse profiles without that join', async () => {
      ;(mockPg.map as jest.Mock).mockResolvedValue([])
      ;(mockPg.one as jest.Mock).mockResolvedValue(0)

      await profilesModule.loadProfiles({projection: 'card'})

      const [query] = mockPg.map.mock.calls[0]

      // The sparse-profile filter must not depend on the output joins.
      expect(query).not.toContain('array_length(profile_work.work, 1)')
      expect(query).toContain('FROM profile_work')
      expect(query).toContain(`bio_length >= ${MIN_BIO_LENGTH}`)
    })

    // The rule for "a profile a member would come across" is one function, so the search and the
    // average number of words per profile (stats) count the same profiles.
    it('lists by default the profiles with a bio or a headline shown to members, and says so in one place', async () => {
      ;(mockPg.map as jest.Mock).mockResolvedValue([])
      ;(mockPg.one as jest.Mock).mockResolvedValue(0)

      await profilesModule.loadProfiles({projection: 'card'})

      const [query] = mockPg.map.mock.calls[0]
      expect(query).toContain(profilesModule.shownInSearchSql())
      expect(profilesModule.shownInSearchSql()).toBe(
        `(bio_length >= ${MIN_BIO_LENGTH} AND coalesce(profiles.field_visibility ->> 'bio', 'member') in ('public', 'member')) OR (headline IS NOT NULL AND coalesce(profiles.field_visibility ->> 'headline', 'member') in ('public', 'member'))`,
      )
    })

    it('writes the same rule over an aliased profiles table', () => {
      expect(profilesModule.shownInSearchSql('p')).toBe(
        `(p.bio_length >= ${MIN_BIO_LENGTH} AND coalesce(p.field_visibility ->> 'bio', 'member') in ('public', 'member')) OR (p.headline IS NOT NULL AND coalesce(p.field_visibility ->> 'headline', 'member') in ('public', 'member'))`,
      )
    })

    it('keeps the work join for the full projection', async () => {
      ;(mockPg.map as jest.Mock).mockResolvedValue([])
      ;(mockPg.one as jest.Mock).mockResolvedValue(0)

      await profilesModule.loadProfiles({projection: 'full'})

      const [query] = mockPg.map.mock.calls[0]

      expect(query).toContain('AS work')
    })

    it('replaces the rich-text bio with a plain-text snippet', async () => {
      ;(mockPg.map as jest.Mock).mockResolvedValue([{bio} as any])
      ;(mockPg.one as jest.Mock).mockResolvedValue(1)

      const {profiles} = await profilesModule.loadProfiles({projection: 'card'})

      expect(profiles[0].bio_snippet).toEqual('Hello there')
      expect(profiles[0]).not.toHaveProperty('bio')
    })

    it('truncates a long bio', async () => {
      const longBio = {
        type: 'doc',
        content: [{type: 'paragraph', content: [{type: 'text', text: 'a'.repeat(1000)}]}],
      }
      ;(mockPg.map as jest.Mock).mockResolvedValue([{bio: longBio} as any])
      ;(mockPg.one as jest.Mock).mockResolvedValue(1)

      const {profiles} = await profilesModule.loadProfiles({projection: 'card'})

      expect(profiles[0].bio_snippet).toEqual(`${'a'.repeat(600)}…`)
    })

    it("truncates a member's long words about a space, and leaves short or missing ones alone", async () => {
      ;(mockPg.map as jest.Mock).mockResolvedValue([
        {bio, diet_details: 'a'.repeat(1000), impact_details: 'I give.\nA lot.'} as any,
        {bio, diet_details: null} as any,
      ])
      ;(mockPg.one as jest.Mock).mockResolvedValue(2)

      const {profiles} = await profilesModule.loadProfiles({projection: 'card'})

      expect(profiles[0].diet_details).toEqual(`${'a'.repeat(600)}…`)
      expect(profiles[0].impact_details).toEqual('I give.\nA lot.')
      expect(profiles[1].diet_details).toBeNull()
      expect(profiles[1]).not.toHaveProperty('impact_details')
    })

    it('sends the words whole in the full projection', async () => {
      ;(mockPg.map as jest.Mock).mockResolvedValue([{bio, diet_details: 'a'.repeat(1000)} as any])
      ;(mockPg.one as jest.Mock).mockResolvedValue(1)

      const {profiles} = await profilesModule.loadProfiles({projection: 'full'})

      expect(profiles[0].diet_details).toEqual('a'.repeat(1000))
    })

    describe('preamble stripping', () => {
      const para = (text: string, marks?: {type: string}[]) => ({
        type: 'paragraph',
        content: [{type: 'text', text, ...(marks ? {marks} : {})}],
      })
      const bold = [{type: 'bold'}]

      const snippetOf = async (content: any[]) => {
        ;(mockPg.map as jest.Mock).mockResolvedValue([{bio: {type: 'doc', content}} as any])
        ;(mockPg.one as jest.Mock).mockResolvedValue(1)
        const {profiles} = await profilesModule.loadProfiles({projection: 'card'})
        return profiles[0].bio_snippet
      }

      it('drops an opening editorial note about the document', async () => {
        const note =
          '(NOTE: This date-me doc was designed to be read on google docs with comments enabled. ' +
          'For a smoother experience, read the original here: https://docs.google.com/document/d/1Cuyr3)'

        expect(await snippetOf([para(note), para('I am a software engineer.')])).toEqual(
          'I am a software engineer.',
        )
      })

      it('drops an opening note even when it is not parenthesised', async () => {
        expect(
          await snippetOf([para('NOTE: read the original doc instead.'), para('Hi, I am Sam.')]),
        ).toEqual('Hi, I am Sam.')
      })

      it('drops a leading bracketed status line', async () => {
        expect(
          await snippetOf([para('[profile updated 2 Aug 2026]'), para('Hi, I am Raskia.')]),
        ).toEqual('Hi, I am Raskia.')
      })

      it('drops a leading bracketed aside written inline with the first paragraph', async () => {
        expect(await snippetOf([para('[profile updated 2 Aug 2026] Hi, I am Raskia.')])).toEqual(
          'Hi, I am Raskia.',
        )
      })

      it('drops a leading heading node', async () => {
        expect(
          await snippetOf([
            {type: 'heading', attrs: {level: 1}, content: [{type: 'text', text: 'Introduction'}]},
            para('I live in Melbourne.'),
          ]),
        ).toEqual('I live in Melbourne.')
      })

      it('drops a bold enumerated heading that is not a heading node', async () => {
        expect(
          await snippetOf([para('1. Introduction', bold), para('I live in Melbourne.')]),
        ).toEqual('I live in Melbourne.')
      })

      it('drops an "About me" or "Summary" label', async () => {
        expect(await snippetOf([para('About Me'), para('I am Otito.')])).toEqual('I am Otito.')
        expect(await snippetOf([para('summary:'), para('I am Otito.')])).toEqual('I am Otito.')
      })

      it('drops several stacked preliminaries', async () => {
        expect(
          await snippetOf([
            {type: 'heading', attrs: {level: 1}, content: [{type: 'text', text: 'My date-me doc'}]},
            para('[updated 2 Aug 2026]'),
            para('About me', bold),
            para('I am Otito.'),
          ]),
        ).toEqual('I am Otito.')
      })

      it('keeps prose that merely starts with a bold phrase or a bracketed word', async () => {
        expect(
          await snippetOf([
            {
              type: 'paragraph',
              content: [
                {type: 'text', text: 'Hi!', marks: bold},
                {type: 'text', text: " I'm a software engineer in Melbourne."},
              ],
            },
          ]),
        ).toEqual("Hi! I'm a software engineer in Melbourne.")
      })

      it('keeps a heading deeper in the bio', async () => {
        expect(
          await snippetOf([
            para('I am Otito.'),
            {type: 'heading', attrs: {level: 2}, content: [{type: 'text', text: 'My values'}]},
            para('Honesty.'),
          ]),
        ).toEqual('I am Otito. My values Honesty.')
      })

      it('drops preliminary lines separated by hard breaks inside one paragraph', async () => {
        // The real shape of a bio pasted out of a doc: no paragraph nodes, just hardBreak pairs.
        const br = {type: 'hardBreak'}

        expect(
          await snippetOf([
            {
              type: 'paragraph',
              content: [
                {type: 'text', text: '[profile updated '},
                {type: 'text', text: '2 Aug 2026', marks: bold},
                {type: 'text', text: ']'},
                br,
                br,
                {type: 'text', text: '1. Introduction', marks: bold},
                br,
                br,
                {type: 'text', text: 'Hello!'},
                br,
                br,
                {type: 'text', text: 'I am a 30 y/o engineer.'},
              ],
            },
          ]),
        ).toEqual('Hello! I am a 30 y/o engineer.')
      })

      it('falls back to the whole bio when it is nothing but a preliminary', async () => {
        expect(await snippetOf([para('About me')])).toEqual('About me')
      })
    })
  })

  describe('when ordering by compatibility score', () => {
    it('keeps unscored profiles, ranked last, newest first among themselves', async () => {
      ;(mockPg.map as jest.Mock).mockResolvedValue([])
      ;(mockPg.one as jest.Mock).mockResolvedValue(0)

      await profilesModule.loadProfiles({
        orderBy: 'compatibility_score',
        compatibleWithUserId: 'user-1',
      })

      const [query] = mockPg.map.mock.calls[0]

      expect(query).toContain('left join compatibility_scores cs')
      expect(query).not.toContain('cs.score IS NOT NULL')
      // Ranked by the low edge of the likely range, the point estimate breaking ties, then recency.
      expect(query).toContain(
        'coalesce(cs.score_low, cs.score, -1) DESC, coalesce(cs.score, -1) DESC, profiles.created_time DESC',
      )
    })
  })
})

describe('loadProfiles and per-field visibility', () => {
  let mockPg: any
  const queryOf = () => mockPg.map.mock.calls[0][0] as string
  const hiddenTest = (field: string) =>
    `coalesce(profiles.field_visibility ->> '${field}', 'member') in ('public', 'member')`

  beforeEach(() => {
    jest.resetAllMocks()
    mockPg = {
      map: jest.fn().mockResolvedValue([]),
      one: jest.fn().mockResolvedValue(0),
      oneOrNone: jest.fn().mockResolvedValue(null),
      manyOrNone: jest.fn().mockResolvedValue([]),
    }
    jest.spyOn(supabaseInit, 'createSupabaseDirectClient').mockReturnValue(mockPg)
    jest.spyOn(profilesModule, 'getProfileCols').mockResolvedValue(null)
  })
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('leaves a profile out of a filter on a field its owner keeps from members', async () => {
    await profilesModule.loadProfiles({userId: 'searcher', political_beliefs: ['green']})
    const query = queryOf()
    expect(query).toContain('political_beliefs &&')
    expect(query).toContain(`) AND ${hiddenTest('political_beliefs')}`)
  })

  it('lets a hidden field through a filter that lets a blank one through', async () => {
    await profilesModule.loadProfiles({userId: 'searcher', pref_gender: ['female']})
    expect(queryOf()).toContain(`OR NOT (${hiddenTest('pref_gender')})`)
  })

  it('counts a keyword match only on fields members can see', async () => {
    await profilesModule.loadProfiles({userId: 'searcher', name: 'chess'})
    const query = queryOf()
    expect(query).toContain(`AND ${hiddenTest('headline')}`)
    expect(query).toContain(`AND ${hiddenTest('interests')}`)
    expect(query).toContain(`AND ${hiddenTest('accessibility_notes')}`)
  })

  it('judges "has a photo" by what the card will show', async () => {
    await profilesModule.loadProfiles({userId: 'searcher', hasPhoto: true})
    expect(queryOf()).toContain(`AND ${hiddenTest('photos')}`)
  })

  it('lets a searcher filter on a field they hide themselves', async () => {
    // No reciprocity: what the searcher shows of their own profile does not limit their filters.
    await profilesModule.loadProfiles({userId: 'searcher', political_beliefs: ['green']})
    expect(queryOf()).toContain('political_beliefs &&')
    expect(mockPg.oneOrNone).not.toHaveBeenCalled()
  })

  it('redacts each row for the searcher, using whether they were approved', async () => {
    const row = (viewer_approved: boolean) => ({
      user_id: 'someone',
      visibility: 'public',
      field_visibility: {neurotype: 'connected', photos: 'connected', diet: 'only_me'},
      neurotype: ['adhd'],
      diet: ['vegan'],
      pinned_url: 'https://example.com/a.jpg',
      headline: 'Hello',
      viewer_approved,
      user: {id: 'someone', name: 'Some One', avatarUrl: 'https://example.com/a.jpg'},
    })
    mockPg.map.mockResolvedValue([row(false), row(true)])

    const {profiles} = await profilesModule.loadProfiles({userId: 'searcher'})
    const [stranger, approved] = profiles as any[]

    expect(stranger.headline).toBe('Hello')
    expect(stranger.neurotype).toBeNull()
    expect(stranger.pinned_url).toBeNull()
    expect(stranger.user.avatarUrl).toBe('')
    expect(stranger.shares_more).toBe(true)

    expect(approved.neurotype).toEqual(['adhd'])
    expect(approved.pinned_url).toBe('https://example.com/a.jpg')
    expect(approved.user.avatarUrl).toBe('https://example.com/a.jpg')
    expect(approved.diet).toBeNull()

    for (const profile of [stranger, approved]) {
      expect(profile).not.toHaveProperty('viewer_approved')
      expect(profile).not.toHaveProperty('field_visibility')
    }
  })
})
