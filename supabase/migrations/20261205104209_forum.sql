-- The forum (docs/forum.md): threads, their flat replies, and who muted which thread.
--
-- Members only, reading included. The browser's Supabase client is anon-only, so anything anon can
-- read is public: every table gets row level security with no policy, and the default grants are
-- dropped for anon and authenticated, table and sequence, because TRUNCATE ignores RLS (as for
-- `place_suggestions`). Every read and write goes through an authed API endpoint, which applies the
-- space wall (the `vegan` and `impact` categories) and the ban.

create table if not exists forum_threads (
  id bigint generated always as identity primary key,
  created_time timestamptz not null default now(),
  -- Null once the author has deleted their account: the thread stays, because other members'
  -- replies hang from it (the rule of proposals).
  user_id text references users (id) on delete set null,
  -- One of FORUM_CATEGORIES in common/src/forum.ts. A new category is a new migration.
  category text not null,
  title text not null,
  content jsonb not null,
  edited_time timestamptz,
  -- Moderation: a hidden thread is "Removed by a moderator" to members, and the API does not return
  -- its title or body to them; a locked thread takes no new reply.
  hidden boolean not null default false,
  locked boolean not null default false,
  -- What the list is ordered by: the thread's creation, then each reply.
  last_activity_time timestamptz not null default now(),
  constraint forum_threads_category_check check (
    category in ('spreading', 'using', 'ideas', 'local', 'vegan', 'impact', 'contributing')
  ),
  constraint forum_threads_title_length check (char_length(title) between 1 and 120)
);

create index if not exists forum_threads_category_activity_idx
  on forum_threads (category, last_activity_time desc);
create index if not exists forum_threads_activity_idx on forum_threads (last_activity_time desc);
create index if not exists forum_threads_user_id_idx on forum_threads (user_id);

create table if not exists forum_replies (
  id bigint generated always as identity primary key,
  thread_id bigint not null references forum_threads (id) on delete cascade,
  created_time timestamptz not null default now(),
  -- A reply goes with its author's account.
  user_id text not null references users (id) on delete cascade,
  content jsonb not null,
  edited_time timestamptz,
  hidden boolean not null default false
);

create index if not exists forum_replies_thread_idx on forum_replies (thread_id, created_time);
create index if not exists forum_replies_user_id_idx on forum_replies (user_id);

-- The author of a thread and everyone who replied to it are subscribed to it; a row here exists only
-- once one of them muted it or was notified, as for `vote_subscriptions`. `last_notified_time` holds
-- the "at most one a day per thread" throttle.
create table if not exists forum_subscriptions (
  user_id text not null references users (id) on delete cascade,
  thread_id bigint not null references forum_threads (id) on delete cascade,
  muted boolean not null default false,
  last_notified_time timestamptz,
  created_time timestamptz not null default now(),
  primary key (user_id, thread_id)
);

create index if not exists forum_subscriptions_thread_idx on forum_subscriptions (thread_id);

alter table forum_threads enable row level security;
alter table forum_replies enable row level security;
alter table forum_subscriptions enable row level security;

revoke all on table forum_threads from anon, authenticated;
revoke all on table forum_replies from anon, authenticated;
revoke all on table forum_subscriptions from anon, authenticated;

revoke all on sequence forum_threads_id_seq from anon, authenticated;
revoke all on sequence forum_replies_id_seq from anon, authenticated;
