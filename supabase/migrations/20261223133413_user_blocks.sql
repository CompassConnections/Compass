-- Blocks between members, one row per block (docs/blocks.md).
--
-- Until now a block was two entries in the JSON of `private_users`: the blocked member's id in the
-- blocker's `data.blockedUserIds`, and the blocker's id in the blocked member's
-- `data.blockedByUserIds`. A list in a JSON value cannot refuse a second copy, has no index, and is
-- rewritten whole on every change: the block endpoint could be called in a loop to grow another
-- member's record without end, and every check of a block loaded both members' whole records.
--
-- Here the pair is the primary key, so a block exists once or not at all, and "is there a block
-- between these two" is two index lookups. The API reads blocks from this table only.
--
-- `created_time` is when the block was made. The rows copied from the lists below carry the time of
-- this migration: the lists never recorded one.
create table if not exists user_blocks (
  blocker_id text not null references users (id) on delete cascade,
  blocked_id text not null references users (id) on delete cascade,
  created_time timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint user_blocks_not_self check (blocker_id <> blocked_id)
);

-- "Who blocked this member": the primary key answers by blocker, this one by blocked.
create index if not exists user_blocks_blocked_id_idx on user_blocks (blocked_id);

-- Read and written by the API only. The browser's Supabase client is the anon role, so anything it
-- could read here would be public.
alter table user_blocks enable row level security;

revoke all on table user_blocks from anon, authenticated;

-- The bridge from the lists to the table, for as long as something still writes the lists.
--
-- Merging applies this migration before the API that reads the table is deployed, and that API may
-- be rolled back afterwards. In both cases an API that knows only the lists is running against this
-- schema, and the blocks and unblocks it makes must reach the table. So a change of a member's
-- `data.blockedUserIds` is copied here: an id that entered the list becomes a row, an id that left
-- it loses its row.
--
-- It copies the change, not the list: a row whose id was in the list neither before nor after is
-- left alone, so an update that carries the same list, or no list at all, deletes nothing.
-- `blockedByUserIds` is not read: it is the mirror of someone else's `blockedUserIds`, written in
-- the same transaction, and that other row fires this trigger itself.
--
-- An id that is not a member (an account since deleted) or the member's own id is skipped, as the
-- foreign key and the check would refuse it. A list that is not an array counts as empty.
--
-- To be dropped, with the two keys, once no deployed API writes the lists (docs/blocks.md).
create or replace function mirror_blocks_from_private_user() returns trigger
language plpgsql
set search_path to 'public'
as $$
declare
  old_ids jsonb := case when jsonb_typeof(old.data -> 'blockedUserIds') = 'array'
                        then old.data -> 'blockedUserIds' else '[]'::jsonb end;
  new_ids jsonb := case when jsonb_typeof(new.data -> 'blockedUserIds') = 'array'
                        then new.data -> 'blockedUserIds' else '[]'::jsonb end;
begin
  insert into user_blocks (blocker_id, blocked_id)
  select distinct new.id, u.id
  from jsonb_array_elements_text(new_ids) as added (id)
       join users u on u.id = added.id
  where not old_ids ? added.id
    and added.id <> new.id
  on conflict do nothing;

  delete from user_blocks ub
  where ub.blocker_id = new.id
    and old_ids ? ub.blocked_id
    and not new_ids ? ub.blocked_id;

  return null;
end;
$$;

drop trigger if exists private_users_mirror_blocks on private_users;

-- Only when the list itself changed: the row is updated for many other reasons (notification
-- settings, the locale, a hold), and none of those should cost a statement here.
create trigger private_users_mirror_blocks
  after update of data on private_users
  for each row
  when (old.data -> 'blockedUserIds' is distinct from new.data -> 'blockedUserIds')
  execute function mirror_blocks_from_private_user();

-- The blocks that exist today, from each member's own `blockedUserIds`: the side the API has always
-- gone by (`isBlockedBetween`), `blockedByUserIds` being its mirror. A list that holds an id several
-- times gives one row. An id that is no longer a member gives none.
--
-- The trigger is created first and the lists are locked against writes while they are copied, so a
-- block or an unblock made by the running API lands either before the copy, which then reads it, or
-- after it, where the trigger carries it over. Without the lock, an unblock committed while the copy
-- runs would find no row to delete, and the copy would then write the block back. The lock is taken
-- in a block of its own so that it holds whether or not this file runs as one transaction; it waits
-- for writes in flight and lasts for one pass over `private_users`.
do $$
begin
  lock table private_users in share row exclusive mode;

  insert into user_blocks (blocker_id, blocked_id)
  select distinct pu.id, u.id
  from private_users pu
       cross join lateral jsonb_array_elements_text(
         case when jsonb_typeof(pu.data -> 'blockedUserIds') = 'array'
              then pu.data -> 'blockedUserIds' else '[]'::jsonb end
       ) as blocked (id)
       join users u on u.id = blocked.id
  where blocked.id <> pu.id
  on conflict do nothing;
end;
$$;
