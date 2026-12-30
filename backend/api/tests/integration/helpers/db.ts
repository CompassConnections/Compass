import {deleteBlock, insertBlock} from 'shared/supabase/blocks'
import {createSupabaseDirectClient, SupabaseTransaction} from 'shared/supabase/init'
import {insert} from 'shared/supabase/utils'

const INTEGRATION_DB = 'compass_integration'

export const getTestDb = () => createSupabaseDirectClient()

/**
 * Empties every public table. This also clears the rows the migrations insert into `banned_networks`,
 * since that table has a foreign key to `users`, so a test must seed everything it relies on.
 *
 * Only the tables that hold a row are emptied, with `delete` and not `truncate`: a test writes to a
 * handful of the 80 or so, and truncating them all took about 135 ms before each test, most of the
 * suite's time. Foreign keys and triggers are off while it deletes (`session_replication_role`, for
 * this transaction only), so the order of the tables does not matter and no trigger writes a row
 * back. Every sequence that was used starts again from 1, so ids are the same in every test.
 */
export async function resetDb() {
  const pg = getTestDb()

  // Asks Postgres rather than trusting the connection string: this must never run anywhere else.
  const {current_database: connectedTo} = await pg.one('select current_database()')
  if (connectedTo !== INTEGRATION_DB) {
    throw new Error(`Refusing to truncate "${connectedTo}": expected "${INTEGRATION_DB}"`)
  }

  await pg.none(`
    do $$
    declare
      name text;
      has_rows boolean;
    begin
      set local session_replication_role = replica;
      for name in select tablename from pg_tables where schemaname = 'public' loop
        execute format('select exists (select from public.%I)', name) into has_rows;
        if has_rows then execute format('delete from public.%I', name); end if;
      end loop;
      for name in
        select sequencename from pg_sequences where schemaname = 'public' and last_value is not null
      loop
        execute format('alter sequence public.%I restart', name);
      end loop;
    end $$`)
}

type SeedUserOptions = {
  /** Columns on `users`, such as `is_banned_from_posting`. */
  user?: Record<string, unknown>
  /** Columns on `profiles`, such as `visibility`. */
  profile?: Record<string, unknown>
}

export async function seedUser(id: string, {user, profile}: SeedUserOptions = {}) {
  const pg = getTestDb()
  await insert(pg, 'users', {
    id,
    name: `Name ${id}`,
    username: `username_${id}`,
    data: {},
    ...user,
  } as any)
  await insert(pg, 'private_users', {
    id,
    data: {id, blockedUserIds: [], blockedByUserIds: []},
  } as any)
  await insert(pg, 'profiles', {user_id: id, ...profile} as any)
}

/**
 * `blocker` blocks `blocked`: one row of `user_blocks` (docs/blocks.md), where every reader looks.
 * Not the two lists in `private_users.data`, which nothing reads any more.
 */
export const seedBlock = (blocker: string, blocked: string) =>
  insertBlock(getTestDb(), blocker, blocked)

/** Takes back what `seedBlock` did. */
export const removeBlock = (blocker: string, blocked: string) =>
  deleteBlock(getTestDb(), blocker, blocked)

/** Runs `fn` as the role the browser's anon key connects with, so RLS and grants apply. */
export const asAnon = <T>(fn: (tx: SupabaseTransaction) => Promise<T>) =>
  getTestDb().tx(async (tx) => {
    await tx.none('set local role anon')
    return fn(tx)
  })
