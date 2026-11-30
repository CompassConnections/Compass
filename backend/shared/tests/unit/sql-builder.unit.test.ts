import {
  buildSql,
  from,
  groupBy,
  join,
  leftJoin,
  limit,
  orderBy,
  renderSql,
  select,
  where,
  withClause,
} from 'shared/supabase/sql-builder'

describe('renderSql', () => {
  it('writes the clauses in SQL order, whatever order they are given in', () => {
    const sql = renderSql(
      limit(10, 20),
      orderBy('created_time desc'),
      groupBy('users.id'),
      where('users.id = $1', ['abc']),
      leftJoin('profiles on profiles.user_id = users.id'),
      join('private_users on private_users.id = users.id'),
      from('users'),
      select('users.id'),
      withClause('recent as (select 1)'),
    )

    expect(sql).toBe(
      [
        'with recent as (select 1)',
        'select users.id',
        'from users',
        'join private_users on private_users.id = users.id',
        'left join profiles on profiles.user_id = users.id',
        "where (users.id = 'abc')",
        'group by users.id',
        'order by created_time desc',
        'limit 10',
        'offset 20',
      ].join('\n'),
    )
  })

  it('ands the conditions together, each in its own parentheses', () => {
    // Without the parentheses, `a or b` and `c` would read as `a or (b and c)`.
    const sql = renderSql(
      select('*'),
      from('profiles'),
      where('age < 30 or age > 60'),
      where('city = $1', ['Paris']),
    )

    expect(sql).toContain("where (age < 30 or age > 60) and (city = 'Paris')")
  })

  it('joins repeated clauses of the same kind', () => {
    const sql = renderSql(
      withClause('a as (select 1)'),
      withClause('b as (select 2)'),
      select('id'),
      select('name'),
      from('users'),
      join('a on true'),
      join('b on true'),
      leftJoin('c on true'),
      leftJoin('d on true'),
      groupBy('id'),
      groupBy('name'),
      orderBy('id'),
      orderBy('name desc'),
    )

    expect(sql).toBe(
      [
        'with a as (select 1), b as (select 2)',
        'select id, name',
        'from users',
        'join a on true join b on true',
        'left join c on true left join d on true',
        'group by id, name',
        'order by id, name desc',
      ].join('\n'),
    )
  })

  it('escapes the values it is given, so a quote cannot end the string', () => {
    const sql = renderSql(select('*'), from('users'), where('name = $1', ["o'; drop table users"]))

    expect(sql).toContain("where (name = 'o''; drop table users')")
  })

  it('fills named values in every clause that takes them', () => {
    const sql = renderSql(
      withClause('mine as (select * from likes where creator_id = ${id})', {id: 'u1'}),
      select('*'),
      from('unnest(${ids}) as t(id)', {ids: ['a', 'b']}),
      join('users on users.id = ${id}', {id: 'u1'}),
      leftJoin('mine on mine.target_id = ${id}', {id: 'u2'}),
      orderBy('users.id = ${id} desc', {id: 'u1'}),
    )

    expect(sql).toBe(
      [
        "with mine as (select * from likes where creator_id = 'u1')",
        'select *',
        "from unnest(array['a','b']) as t(id)",
        "join users on users.id = 'u1'",
        "left join mine on mine.target_id = 'u2'",
        "order by users.id = 'u1' desc",
      ].join('\n'),
    )
  })

  it('skips the parts that are switched off', () => {
    const onlyAdults = false
    const city = ''
    const sql = renderSql(
      select('*'),
      from('profiles'),
      onlyAdults && where('age >= 18'),
      city && where('city = $1', [city]),
      undefined,
      [where('looking_for_matches'), [orderBy('id')]],
    )

    expect(sql).toBe('select *\nfrom profiles\nwhere (looking_for_matches)\norder by id')
  })

  it('keeps the last table, limit and offset when several are given', () => {
    const sql = renderSql(select('*'), from('users'), limit(5, 10), from('profiles'), limit(2, 4))

    expect(sql).toBe('select *\nfrom profiles\nlimit 2\noffset 4')
  })

  it('leaves the offset out when there is no limit', () => {
    expect(renderSql(select('*'), from('users'), {offset: 20})).toBe('select *\nfrom users')
    expect(renderSql(select('*'), from('users'), limit(3))).toBe('select *\nfrom users\nlimit 3')
  })

  it('truncates a fractional limit and offset to whole rows', () => {
    expect(renderSql(select('*'), from('users'), limit(10.9, 5.5))).toBe(
      'select *\nfrom users\nlimit 10\noffset 5',
    )
  })

  // limit and offset are written into the SQL text, not bound, so only a number may get through.
  it('refuses a limit or an offset that is not a finite number', () => {
    const injected = '1; drop table users' as unknown as number

    expect(() => renderSql(select('*'), from('users'), limit(injected))).toThrow(
      'limit must be a finite number',
    )
    expect(() => renderSql(select('*'), from('users'), limit(10, injected))).toThrow(
      'offset must be a finite number',
    )
    expect(() => renderSql(select('*'), from('users'), limit(Infinity))).toThrow(
      'limit must be a finite number',
    )
    expect(() => renderSql(select('*'), from('users'), limit(10, NaN))).not.toThrow()
  })
})

describe('buildSql', () => {
  it('merges builders, so a base query can be extended', () => {
    const base = buildSql(select('id'), from('users'), where('not is_banned'))
    const extended = buildSql(base, select('name'), where('created_time > now()'), limit(1))

    expect(extended).toEqual({
      with: [],
      select: ['id', 'name'],
      from: 'users',
      join: [],
      leftJoin: [],
      where: ['not is_banned', 'created_time > now()'],
      orderBy: [],
      groupBy: [],
      limit: 1,
      offset: undefined,
    })
    // The base is left as it was, so it can be reused for a second query.
    expect(base.select).toEqual(['id'])
    expect(base.where).toEqual(['not is_banned'])
  })

  it('accepts plain parts as well as builders', () => {
    expect(renderSql({select: 'count(*)', from: 'users', where: 'not is_banned'})).toBe(
      'select count(*)\nfrom users\nwhere (not is_banned)',
    )
  })
})
