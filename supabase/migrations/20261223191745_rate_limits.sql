-- The rate limiter's store, shared by every API instance (backend/shared/src/rate-limit).
--
-- Until now the only limit was a counter in the memory of each instance: 120 calls a minute per
-- account, on the routes that asked for it. Ten instances made it 1,200, a new instance started at
-- zero, and nothing could count a day. The paid calls (voice transcription, profile extraction) sat
-- behind that counter alone.
--
-- One row per bucket. A bucket holds tokens up to its capacity and refills at a steady rate; a call
-- takes its cost from every bucket it names, or from none of them.

-- Unlogged: its writes skip the write-ahead log, which is most of what a row updated on every request
-- would cost. Postgres empties an unlogged table after a crash or an unclean restart: every bucket is
-- then full again, the daily quotas included. A clean restart loses nothing. The table is not copied
-- to a read replica and is not in a point-in-time restore; nothing reads it from either.
--
-- `fillfactor = 50` leaves half of each page free, so an update can put the new row version on the
-- same page and touch no index (a HOT update). No index on `updated_at`: the daily cleanup reads the
-- whole table once, and an index on a column every request rewrites would cost every request.
create unlogged table if not exists rate_limits (
  -- 'u:read:<uid>', 'a:public:<address>', 'q:transcribe:u:<uid>', 'g:transcribe:new'
  key text primary key,
  tokens double precision not null,
  updated_at timestamptz not null default now()
)
with (fillfactor = 50);

-- Read and written by the API only. The keys hold account ids and IP addresses, and the browser's
-- Supabase client is the anon role.
alter table rate_limits enable row level security;

revoke all on table rate_limits from anon, authenticated;

-- Takes `p_costs[i]` tokens from the bucket `p_keys[i]`, for every i, or from none.
--
-- A bucket that does not exist yet starts full. Each bucket is first refilled for the time since it
-- was last written: `p_refills[i]` tokens a second, up to `p_capacities[i]`. The capacity and the
-- refill are arguments and not columns, so changing a limit is a change of the API's constants: the
-- next call applies the new numbers to the tokens the row holds.
--
-- Returns one row. `allowed` says whether the tokens were taken. When they were not,
-- `retry_after_seconds` is how long until the bucket that needs the longest wait holds its cost, and
-- `refused_key` is that bucket. A refusal writes nothing.
--
-- Two calls at once on the same bucket: the second waits for the first one's row lock and then reads
-- the row as the first left it, so the two cannot both take the last token. Rows are inserted and
-- locked in key order, so two calls that share several buckets cannot deadlock. The keys of one call
-- must be distinct.
create or replace function rate_limit_take(
  p_keys text[],
  p_capacities double precision[],
  p_refills double precision[],
  p_costs double precision[]
) returns table (allowed boolean, retry_after_seconds double precision, refused_key text)
language plpgsql
set search_path to 'public'
as $$
declare
  v_now timestamptz;
  v_refused text;
  v_retry double precision;
begin
  insert into rate_limits (key, tokens, updated_at)
  select b.key, b.capacity, clock_timestamp()
  from unnest(p_keys, p_capacities) as b (key, capacity)
  order by b.key
  on conflict (key) do nothing;

  perform 1
  from rate_limits r
  where r.key = any (p_keys)
  order by r.key
  for update;

  -- Read after the locks are held, so it is not earlier than what a call we waited for wrote.
  v_now := clock_timestamp();

  select b.key, (b.cost - b.tokens) / nullif(b.refill, 0)
  into v_refused, v_retry
  from (
    select
      a.key,
      a.cost,
      a.refill,
      least(
        a.capacity,
        r.tokens + greatest(0, extract(epoch from (v_now - r.updated_at))) * a.refill
      ) as tokens
    from unnest(p_keys, p_capacities, p_refills, p_costs) as a (key, capacity, refill, cost)
    join rate_limits r on r.key = a.key
  ) b
  where b.tokens < b.cost
  -- The longest wait first. A bucket that never refills has none to give: it sorts first.
  order by 2 desc nulls first
  limit 1;

  if v_refused is not null then
    return query select false, coalesce(v_retry, 86400::double precision), v_refused;
    return;
  end if;

  update rate_limits r
  set
    tokens = least(
      a.capacity,
      r.tokens + greatest(0, extract(epoch from (v_now - r.updated_at))) * a.refill
    ) - a.cost,
    updated_at = v_now
  from unnest(p_keys, p_capacities, p_refills, p_costs) as a (key, capacity, refill, cost)
  where r.key = a.key;

  return query select true, 0::double precision, null::text;
end;
$$;

-- Supabase grants `execute` on new functions to these roles by default. The function runs as its
-- caller, who cannot write the table, but there is no reason to leave the door.
revoke all on function rate_limit_take(text[], double precision[], double precision[], double precision[])
from public, anon, authenticated;

grant execute on function rate_limit_take(text[], double precision[], double precision[], double precision[])
to service_role;

-- A profile extraction in progress, and its result for a day (backend/api/src/llm-extract-profile.ts).
--
-- The form starts an extraction and then asks once a second whether it is done. Both the "in
-- progress" mark and the result were files in the temporary folder of one instance, so a poll that
-- reached another instance found neither and started the extraction again, paying the model twice.
--
-- Logged, unlike `rate_limits`: losing it would lose an extraction a member is waiting for.
create table if not exists profile_extractions (
  -- sha256 of the prompt version, the caller's id and the request, as before.
  cache_key text primary key,
  -- The Firebase account that asked. No key to `users`: most callers are signing up and have no row.
  uid text not null,
  status text not null check (status in ('pending', 'success', 'error')),
  -- What the endpoint answers once done: {profile, status, error?}. Null while pending.
  result jsonb,
  created_time timestamptz not null default now(),
  updated_time timestamptz not null default now()
);

-- The daily cleanup deletes by age.
create index if not exists profile_extractions_created_time_idx on profile_extractions (created_time);

alter table profile_extractions enable row level security;

revoke all on table profile_extractions from anon, authenticated;
