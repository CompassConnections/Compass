import {Column, DataFor, Row, TableName, Tables} from 'common/supabase/utils'
import {sortBy} from 'lodash'

import {pgp, SupabaseDirectClient} from './init'

/**
 * Insert a single record into a database table
 *
 * Inserts a new record with the provided values and returns the inserted row.
 * Uses pg-promise helpers for efficient query generation.
 *
 * @template T - Database table name type
 * @template ColumnValues - Type of values to insert (based on table schema)
 * @param db - Supabase direct client instance
 * @param table - Name of the table to insert into
 * @param values - Object containing column-value pairs to insert
 * @returns The inserted row with generated values populated
 * @throws Will throw an error if insertion fails
 *
 * @example
 * ```typescript
 * const newUser = await insert(pg, 'users', {
 *   name: 'John Doe',
 *   email: 'john@example.com'
 * })
 * ```
 */
export async function insert<T extends TableName, ColumnValues extends Tables[T]['Insert']>(
  db: SupabaseDirectClient,
  table: T,
  values: ColumnValues,
) {
  const columnNames = Object.keys(values)
  const cs = new pgp.helpers.ColumnSet(columnNames, {table})
  const query = pgp.helpers.insert(values, cs)
  // Hack to properly cast values.
  const q = query.replace(/::(\w*)'/g, "'::$1")
  return await db.one<Row<T>>(q + ` returning *`)
}

/**
 * Bulk insert multiple records into a database table
 *
 * Efficiently inserts multiple records in a single query using pg-promise helpers.
 * Returns all inserted rows with generated values populated.
 *
 * @template T - Database table name type
 * @template ColumnValues - Type of values to insert (based on table schema)
 * @param db - Supabase direct client instance
 * @param table - Name of the table to insert into
 * @param values - Array of objects containing column-value pairs to insert
 * @returns Array of inserted rows with generated values populated
 * @throws Will throw an error if insertion fails
 *
 * @example
 * ```typescript
 * const newUsers = await bulkInsert(pg, 'users', [
 *   {name: 'John Doe', email: 'john@example.com'},
 *   {name: 'Jane Smith', email: 'jane@example.com'}
 * ])
 * ```
 */
export async function bulkInsert<T extends TableName, ColumnValues extends Tables[T]['Insert']>(
  db: SupabaseDirectClient,
  table: T,
  values: ColumnValues[],
) {
  if (values.length == 0) {
    return []
  }
  const columnNames = Object.keys(values[0])
  const cs = new pgp.helpers.ColumnSet(columnNames, {table})
  const query = pgp.helpers.insert(values, cs)
  // Hack to properly cast values.
  const q = query.replace(/::(\w*)'/g, "'::$1")
  // Return ids, for fk linking in subsequent ops.
  return await db.manyOrNone<Row<T>>(q + ` returning *`)
}

export async function update<T extends TableName, ColumnValues extends Tables[T]['Update']>(
  db: SupabaseDirectClient,
  table: T,
  idField: Column<T>,
  values: ColumnValues,
) {
  const columnNames = Object.keys(values)
  const cs = new pgp.helpers.ColumnSet(columnNames, {table})
  if (!(idField in values)) {
    throw new Error(`missing ${idField} in values for ${columnNames}`)
  }
  const clause = pgp.as.format(`$(idField:name) = $(id)`, {
    idField,
    id: values[idField as keyof ColumnValues],
  })
  const query = pgp.helpers.update(values, cs) + ` WHERE ${clause}`
  // Hack to properly cast values.
  const q = query.replace(/::(\w*)'/g, "'::$1")
  return await db.one<Row<T>>(q + ` returning *`)
}

export async function bulkUpdate<T extends TableName, ColumnValues extends Tables[T]['Update']>(
  db: SupabaseDirectClient,
  table: T,
  idFields: Column<T>[],
  values: ColumnValues[],
) {
  if (values.length) {
    const columnNames = Object.keys(values[0])
    const cs = new pgp.helpers.ColumnSet(columnNames, {table})
    const clause = idFields.map((f) => `v.${f} = t.${f}`).join(' and ')
    const query = pgp.helpers.update(values, cs) + ` WHERE ${clause}`
    // Hack to properly cast values.
    const q = query.replace(/::(\w*)'/g, "'::$1")
    await db.none(q)
  }
}

export async function bulkUpsert<
  T extends TableName,
  ColumnValues extends Tables[T]['Insert'],
  Col extends Column<T>,
>(
  db: SupabaseDirectClient,
  table: T,
  idField: Col | Col[],
  values: ColumnValues[],
  onConflict?: string,
) {
  if (!values.length) return

  const columnNames = Object.keys(values[0])
  const cs = new pgp.helpers.ColumnSet(columnNames, {table})
  const baseQuery = pgp.helpers.insert(values, cs)
  // Hack to properly cast values.
  const baseQueryReplaced = baseQuery.replace(/::(\w*)'/g, "'::$1")

  const primaryKey = Array.isArray(idField) ? idField.join(', ') : idField
  const upsertAssigns = cs.assignColumns({from: 'excluded', skip: idField})
  const query =
    `${baseQueryReplaced} on ` +
    (onConflict ? onConflict : `conflict(${primaryKey})`) +
    ' ' +
    (upsertAssigns ? `do update set ${upsertAssigns}` : `do nothing`)

  await db.none(query)
}

// Replacement for BulkWriter
export async function bulkUpdateData<T extends TableName>(
  db: SupabaseDirectClient,
  table: T,
  // TODO: explicit id field
  updates: (Partial<DataFor<T>> & {id: string})[],
) {
  if (updates.length > 0) {
    // Each tuple is fully escaped by pg-promise ($(id) as a value, $(update:json) serialized
    // and quoted) before being joined. The previous version interpolated `id` raw and used
    // `.replace("'", "''")`, which only escapes the FIRST quote — both a correctness bug and
    // an injection vector if any id/value contained a quote.
    const values = updates
      .map(({id, ...update}) => pgp.as.format(`($(id), $(update:json)::jsonb)`, {id, update}))
      .join(',\n')

    await db.none(
      pgp.as.format(
        `update $(table:name) as c
        set data = data || v.update
      from (values $(values:raw)) as v(id, update)
      where c.id = v.id`,
        {table, values},
      ),
    )
  }
}

// Replacement for firebase updateDoc. Updates just the data field (what firebase would've replicated to)
export async function updateData<T extends TableName>(
  db: SupabaseDirectClient,
  table: T,
  idField: Column<T>,
  data: DataUpdate<T>,
) {
  const {[idField]: id, ...rest} = data
  if (!id) throw new Error(`Missing id field ${idField} in data`)

  const basic: Partial<DataFor<T>> = {}
  const extras: string[] = []
  for (const key in rest) {
    const val = rest[key as keyof typeof rest]
    if (typeof val === 'function') {
      extras.push(val(key))
    } else {
      basic[key as keyof typeof rest] = val
    }
  }
  const sortedExtraOperations = sortBy(extras, (statement) => (statement.startsWith('-') ? -1 : 1))

  // `id` is bound as a value ($(id)) and `table`/`idField` as escaped identifiers (:name)
  // rather than interpolated into the SQL text — otherwise an attacker-controlled id (e.g. a
  // path param routed here via updatePrivateUser/updateUser) could break out of the
  // `where ... = '...'` literal and run arbitrary SQL. The extra operations are already
  // escaped by the FieldVal helpers that produced them.
  return await db.one<Row<T>>(
    `update $(table:name) set data = data
    ${sortedExtraOperations.join('\n')}
    || $(basic:json)
    where $(idField:name) = $(id) returning *`,
    {table, idField, id, basic},
  )
}

/*
 * this attempts to copy the firebase syntax
 * each returns a function that takes the field name and returns a sql string that updateData can handle
 */
export const FieldVal = {
  increment: (n: number) => (fieldName: string) =>
    `|| jsonb_build_object('${fieldName}', (data->'${fieldName}')::numeric + ${n})`,

  delete: () => (fieldName: string) => `- '${fieldName}'`,

  // Adds the values to a list kept as a set, like Firebase's arrayUnion: any copy already stored is
  // taken out before the values are appended, so repeating the call changes nothing and a list that
  // held duplicates comes out with one. It replaces `arrayConcat`, a plain append: called in a loop
  // on the block endpoint, that one grew another member's row by one more copy each time.
  arrayUnion:
    (...values: string[]) =>
    (fieldName: string) => {
      return pgp.as.format(
        `|| jsonb_build_object($1, (coalesce(data->$1, '[]'::jsonb) - array[$2:list]::text[]) || $2:json)`,
        [fieldName, values],
      )
    },

  arrayRemove:
    (...values: string[]) =>
    (fieldName: string) => {
      // Build the text[] with an array[...] constructor whose elements are individually
      // escaped by pg-promise (:list), rather than interpolating the joined values into the
      // SQL with :raw, which does no escaping and let a value like `a'}'::text[]); drop ...`
      // break out of the literal.
      return pgp.as.format(
        `|| jsonb_build_object($1, coalesce(data->$1,'[]'::jsonb) - array[$2:list]::text[])`,
        [fieldName, values],
      )
    },
}

type ValOrFieldVal<R extends Record<string, any>> = {
  [key in keyof R]?: R[key] | ((fieldName: string) => string)
}

export type DataUpdate<T extends TableName> = ValOrFieldVal<DataFor<T>>
