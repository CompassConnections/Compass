-- Tokens taken ahead by an API instance (backend/shared/src/rate-limit/store.ts).
--
-- `rate_limit_take` is asked once per request, and one question is a round trip from the API to the
-- database: about 30 ms on production, on every call, and a page load sends a dozen calls at once.
-- With this function an instance takes several tokens of a bucket in one question and answers the
-- next calls from its own memory. The count stays shared: every token an instance hands out was
-- taken here first.
--
-- Like `rate_limit_take`, with one more number per bucket: `p_wants[i]`, how many tokens the instance
-- would like. When every bucket holds its cost, each gives
--
--   greatest(cost, least(want, floor(tokens * p_share)))
--
-- so never less than the call needs, never more than was asked, and never more than a share of what
-- the bucket holds. The share is what keeps several instances from emptying a bucket between them
-- while each holds tokens it may never use: the less a bucket holds, the less it gives ahead, down
-- to the cost alone.
--
-- Returns one row. `granted[i]` is what was taken from `p_keys[i]`, the cost included. A refusal
-- writes nothing and answers as `rate_limit_take` does, with `granted` null.
--
-- The rows are inserted and locked in key order, as there, so the two functions cannot deadlock
-- with each other. The keys of one call must be distinct.
create or replace function rate_limit_lease(
  p_keys text[],
  p_capacities double precision[],
  p_refills double precision[],
  p_costs double precision[],
  p_wants double precision[],
  p_share double precision
) returns table (
  allowed boolean,
  retry_after_seconds double precision,
  refused_key text,
  granted double precision[]
)
language plpgsql
set search_path to 'public'
as $$
declare
  v_now timestamptz;
  v_refused text;
  v_retry double precision;
  v_granted double precision[];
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
    return query
    select false, coalesce(v_retry, 86400::double precision), v_refused, null::double precision[];
    return;
  end if;

  with refilled as (
    select
      a.key,
      a.ord,
      a.cost,
      a.want,
      least(
        a.capacity,
        r.tokens + greatest(0, extract(epoch from (v_now - r.updated_at))) * a.refill
      ) as tokens
    from unnest(p_keys, p_capacities, p_refills, p_costs, p_wants)
      with ordinality as a (key, capacity, refill, cost, want, ord)
    join rate_limits r on r.key = a.key
  ),
  given as (
    select
      f.key,
      f.ord,
      f.tokens,
      greatest(f.cost, least(f.want, floor(f.tokens * p_share))) as amount
    from refilled f
  ),
  written as (
    update rate_limits r
    set tokens = g.tokens - g.amount, updated_at = v_now
    from given g
    where r.key = g.key
    returning 1
  )
  select array_agg(g.amount order by g.ord)
  into v_granted
  from given g;

  return query select true, 0::double precision, null::text, v_granted;
end;
$$;

-- As for `rate_limit_take`: Supabase grants `execute` on new functions to these roles by default.
revoke all on function rate_limit_lease(
  text[], double precision[], double precision[], double precision[], double precision[],
  double precision
)
from public, anon, authenticated;

grant execute on function rate_limit_lease(
  text[], double precision[], double precision[], double precision[], double precision[],
  double precision
)
to service_role;
