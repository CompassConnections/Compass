-- Every question asked to the help assistant, with its answer (docs/ai-assistant.md). The box sits on
-- /help, /faq and /contact; the answer comes from a language model reading the public pages.
--
-- Read on /admin/assistant: what was asked, what was answered, and above all what the pages do not
-- answer, which is the list of help entries to write.
--
-- `user_id` is the asker when signed in, `ip` the address the question came from. Both are kept so
-- that the hourly limits can be counted here, across the API's instances, and so that an abuse of
-- the box can be traced. A row goes with its account when the account is deleted, and after
-- 12 months otherwise (the daily job).
create table if not exists assistant_questions (
  id bigint generated always as identity primary key,
  created_time timestamptz not null default now(),
  user_id text references users (id) on delete cascade,
  ip text,
  question text not null,
  -- Null when the model gave nothing to show: it was down, slow, or its answer did not parse.
  answer text,
  -- False when the pages did not hold the answer, and when the model failed.
  answered boolean not null default false,
  -- The pages the answer linked, as paths ('/help').
  sources text[] not null default '{}',
  -- The language of the interface the question was asked in.
  locale text,
  -- Where the box was: 'help', 'faq' or 'contact'.
  page text not null
);

-- The limits count an account's rows, or an address's, over the last hour, and all rows over a day.
create index if not exists assistant_questions_created_time_idx
  on assistant_questions (created_time desc);
create index if not exists assistant_questions_user_id_idx
  on assistant_questions (user_id, created_time desc) where user_id is not null;
create index if not exists assistant_questions_ip_idx
  on assistant_questions (ip, created_time desc) where ip is not null;

-- Read and written by the API only.
alter table assistant_questions enable row level security;

revoke all on table assistant_questions from anon, authenticated;
