import {pgp} from 'shared/supabase/init'
import {FieldVal, updateData} from 'shared/supabase/utils'

/** The SQL `updateData` sends, with its values written in, as Postgres would receive it. */
const sqlOf = async (data: Record<string, unknown>) => {
  let sent = ''
  const db = {
    one: async (query: string, values: unknown) => {
      sent = pgp.as.format(query, values).replace(/\s+/g, ' ').trim()
      return {}
    },
  }
  await updateData(db as any, 'private_users', 'id', data as any)
  return sent
}

describe('FieldVal.arrayUnion', () => {
  it('takes out any copy already stored before appending, so the list stays a set', async () => {
    const sql = await sqlOf({id: 'me', blockedUserIds: FieldVal.arrayUnion('other')})

    expect(sql).toBe(
      `update "private_users" set data = data ` +
        `|| jsonb_build_object('blockedUserIds', (coalesce(data->'blockedUserIds', '[]'::jsonb) - array['other']::text[]) || '["other"]') ` +
        `|| '{}' where "id" = 'me' returning *`,
    )
  })

  it('takes several values', () => {
    expect(FieldVal.arrayUnion('a', 'b')('ids')).toBe(
      `|| jsonb_build_object('ids', (coalesce(data->'ids', '[]'::jsonb) - array['a','b']::text[]) || '["a","b"]')`,
    )
  })

  it('escapes a value, in the list it removes and in the list it appends', () => {
    const sql = FieldVal.arrayUnion(`a']::text[]); drop table users; --`)('ids')

    expect(sql).toContain(`array['a'']::text[]); drop table users; --']::text[]`)
    expect(sql).toContain(`'["a'']::text[]); drop table users; --"]'`)
  })
})

describe('FieldVal.arrayRemove', () => {
  it('takes every copy of the value out of the list', async () => {
    const sql = await sqlOf({id: 'me', blockedUserIds: FieldVal.arrayRemove('other')})

    expect(sql).toContain(
      `|| jsonb_build_object('blockedUserIds', coalesce(data->'blockedUserIds','[]'::jsonb) - array['other']::text[])`,
    )
  })
})
